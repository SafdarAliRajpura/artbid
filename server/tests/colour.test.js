import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { Artwork } from '../src/models/index.js';
import { UPLOAD_DIR } from '../src/config/paths.js';
import { extractPalette, paletteFromPixels } from '../src/services/palette.js';
import { backfillPalettes, paletteSourceUrl } from '../src/services/paletteBackfill.js';
import { colourMatch } from '../src/services/colourMatch.js';
import { colourDistance } from '../src/utils/colour.js';
import { app, createUser, loginAgent } from './helpers.js';

const written = [];
afterAll(() => Promise.all(written.map((file) => fs.rm(file, { force: true }))));

const fill = (count, rgb) => Array.from({ length: count }, () => rgb);
const near = (a, b) => colourDistance(a, b) < 0.03;

/** An image split into colour blocks: [['#hex', share], …] stacked top to bottom. */
async function blocks(spec, width = 60, height = 100) {
  let top = 0;
  const layers = [];
  for (const [hex, share] of spec) {
    const h = Math.round(height * share);
    if (!h) continue;
    layers.push({ input: { create: { width, height: h, channels: 3, background: hex } }, top, left: 0 });
    top += h;
  }
  return sharp({ create: { width, height, channels: 3, background: spec[0][0] } })
    .composite(layers)
    .png()
    .toBuffer();
}

describe('palettes', () => {
  it('finds the main colours and how much of the picture each covers', () => {
    const palette = paletteFromPixels([
      ...fill(700, [40, 80, 160]), // blue
      ...fill(250, [245, 242, 235]), // off-white
      ...fill(50, [190, 40, 40]), // a little red
    ]);
    expect(palette).toHaveLength(3);
    expect(near(palette[0].hex, '#2850a0')).toBe(true);
    expect(palette.map((c) => c.weight)).toEqual([0.7, 0.25, 0.05]);
    expect(near(palette[2].hex, '#be2828')).toBe(true);
  });

  it('keeps a small accent that differs, over another shade of what is already there', () => {
    const palette = paletteFromPixels([
      ...fill(300, [92, 58, 48]),
      ...fill(250, [118, 98, 87]),
      ...fill(200, [80, 66, 60]),
      ...fill(150, [135, 115, 100]),
      ...fill(60, [104, 78, 66]),
      ...fill(40, [200, 60, 40]), // the apples
    ]);
    expect(palette.some((c) => near(c.hex, '#c83c28'))).toBe(true);
  });

  it('reads palettes from image files', async () => {
    const palette = await extractPalette(await blocks([['#1d3f8f', 0.6], ['#e8d9a8', 0.4]]));
    // resizing blends the row where the blocks meet, so the shares are close rather than exact
    expect(palette[0].weight).toBeCloseTo(0.6, 1);
    expect(palette[1].weight).toBeCloseTo(0.4, 1);
    expect(near(palette[0].hex, '#1d3f8f')).toBe(true);
    expect(await extractPalette(Buffer.from('not an image'))).toBeNull();
  });
});

describe('colour match', () => {
  async function work(title, palette, extra = {}) {
    const { user, profile } = await createUser({ role: 'artist' });
    return Artwork.create({
      artist: user._id,
      profile: profile._id,
      title,
      medium: 'painting',
      images: [{ url: 'https://example.com/w.webp', width: 10, height: 10 }],
      palette,
      ...extra,
    });
  }

  it('scores colours by closeness and by how much of the picture they cover', () => {
    const red = '#b5473a';
    const mostlyRed = colourMatch([{ hex: '#b84a3c', weight: 0.6 }], [red]);
    const touchOfRed = colourMatch([{ hex: '#b84a3c', weight: 0.05 }, { hex: '#2f5d8a', weight: 0.9 }], [red]);
    const noRed = colourMatch([{ hex: '#2f5d8a', weight: 1 }], [red]);
    expect(mostlyRed.score).toBeGreaterThan(touchOfRed.score);
    expect(mostlyRed.hits).toEqual([{ wanted: red, hex: '#b84a3c' }]);
    expect(noRed).toEqual({ score: 0, hits: [] });
  });

  it('ranks public works by the colours asked for', async () => {
    await work('Brick Kiln', [{ hex: '#b24a36', weight: 0.55 }, { hex: '#efe6d6', weight: 0.3 }]);
    await work('Harbour at Dusk', [{ hex: '#2f5a8c', weight: 0.7 }, { hex: '#d9a441', weight: 0.1 }]);
    await work('Rust and Sea', [{ hex: '#2f5a8c', weight: 0.5 }, { hex: '#b5503c', weight: 0.2 }]);
    await work('Hidden Red', [{ hex: '#b5473a', weight: 0.9 }], { hidden: true });
    // not reached by the background job yet: its main tone stands in
    await work('Old Upload', undefined, { images: [{ url: 'https://example.com/o.webp', width: 10, height: 10, color: '#b04436' }] });

    const res = await request(app).get('/api/artworks/by-colour?colours=b5473a').expect(200);
    const titles = res.body.data.map((a) => a.title);
    expect(titles[0]).toBe('Brick Kiln');
    expect(titles).toEqual(expect.arrayContaining(['Rust and Sea', 'Old Upload']));
    expect(titles).not.toContain('Harbour at Dusk');
    expect(titles).not.toContain('Hidden Red');
    expect(res.body.meta.total).toBe(titles.length);
    expect(res.body.data[0].colourMatch.hits[0]).toEqual({ wanted: '#b5473a', hex: '#b24a36' });
    expect(res.body.data[0].profile.displayName).toBeTruthy();

    // two colours: the work with both comes first
    const both = await request(app).get('/api/artworks/by-colour?colours=%23b5473a,2f5a8c').expect(200);
    expect(both.body.data[0].title).toBe('Rust and Sea');

    // three colours: only works carrying at least two of them
    const three = await request(app).get('/api/artworks/by-colour?colours=b5473a,2f5a8c,efe6d6').expect(200);
    expect(three.body.data.map((a) => a.title).sort()).toEqual(['Brick Kiln', 'Rust and Sea']);
  });

  it('checks the colours it is given', async () => {
    await request(app).get('/api/artworks/by-colour').expect(400);
    await request(app).get('/api/artworks/by-colour?colours=red').expect(400);
    await request(app).get('/api/artworks/by-colour?colours=111111,222222,333333,444444').expect(400);
  });

  it('works out the palette when an artwork is uploaded', async () => {
    const { user } = await createUser({ role: 'artist' });
    const agent = await loginAgent(user);
    const res = await agent
      .post('/api/artworks')
      .field('title', 'Indigo Field')
      .field('medium', 'painting')
      .attach('images', await blocks([['#22346e', 0.7], ['#e9dfc8', 0.3]]), 'field.png')
      .expect(201);
    written.push(path.join(UPLOAD_DIR, res.body.data.images[0].url.replace(/^\/uploads\//, '')));
    const { palette } = await Artwork.findById(res.body.data.id).lean();
    expect(palette[0].weight).toBeCloseTo(0.7, 1);
    expect(palette[1].weight).toBeCloseTo(0.3, 1);
    expect(near(palette[0].hex, '#22346e')).toBe(true);
  });

  it('fills in missing palettes in the background', async () => {
    const name = `palette-test-${Date.now()}.png`;
    const file = path.join(UPLOAD_DIR, 'artworks', name);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, await blocks([['#7a2e4a', 0.5], ['#d8c9a3', 0.5]]));
    written.push(file);

    const missing = await work('Plum Study', undefined, { images: [{ url: `/uploads/artworks/${name}`, width: 60, height: 100 }] });
    const unreadable = await work('Gone', undefined, { images: [{ url: '/uploads/artworks/missing.png', width: 1, height: 1 }] });
    const done = await work('Done', [{ hex: '#000000', weight: 1 }]);

    const quiet = { log() {}, warn() {} };
    expect(await backfillPalettes({ pauseMs: 0, log: quiet })).toBe(1);
    expect((await Artwork.findById(missing._id).lean()).palette).toHaveLength(2);
    expect((await Artwork.findById(unreadable._id).lean()).palette).toBeUndefined();
    expect((await Artwork.findById(done._id).lean()).palette).toEqual([{ hex: '#000000', weight: 1 }]);
    // the unreadable one isn't retried in a loop
    expect(await backfillPalettes({ pauseMs: 0, log: quiet })).toBe(0);
  });

  it('asks Cloudinary for a small copy', () => {
    expect(paletteSourceUrl('https://res.cloudinary.com/demo/image/upload/v1/artbid/x.webp')).toBe(
      'https://res.cloudinary.com/demo/image/upload/f_jpg,w_400/v1/artbid/x.webp'
    );
    expect(paletteSourceUrl('https://example.com/x.webp')).toBe('https://example.com/x.webp');
  });
});
