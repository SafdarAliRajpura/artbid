import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { processImage } from '../src/services/storage/process.js';

const solid = (format, width = 40, height = 30) =>
  sharp({ create: { width, height, channels: 3, background: '#c9a24d' } })[format]().toBuffer();

describe('image upload processing', () => {
  it.each(['jpeg', 'png', 'webp', 'gif', 'avif'])('accepts real %s files and re-encodes them as WebP', async (format) => {
    const out = await processImage(await solid(format), 'artworks');
    expect((await sharp(out.buffer).metadata()).format).toBe('webp');
    expect(out.original).toEqual({ width: 40, height: 30 });
  });

  it('refuses SVG even when it claims to be an image', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>');
    await expect(processImage(svg, 'artworks')).rejects.toMatchObject({ statusCode: 400 });
  });

  it('refuses TIFF (a format we never accept)', async () => {
    await expect(processImage(await solid('tiff'), 'artworks')).rejects.toMatchObject({ statusCode: 400 });
  });

  it('refuses garbage bytes', async () => {
    await expect(processImage(Buffer.from('not an image at all'), 'avatars')).rejects.toMatchObject({ statusCode: 400 });
  });
});

describe('dominant colour', () => {
  it('records the dominant colour of an upload as #rrggbb', async () => {
    const red = await sharp({ create: { width: 30, height: 30, channels: 3, background: '#b02a20' } }).png().toBuffer();
    const out = await processImage(red, 'artworks');
    expect(out.color).toMatch(/^#[0-9a-f]{6}$/);
    // Dominant colour is bucketed by libvips, so allow a small tolerance per channel
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(out.color.slice(i, i + 2), 16));
    expect(Math.abs(r - 0xb0)).toBeLessThan(24);
    expect(Math.abs(g - 0x2a)).toBeLessThan(24);
    expect(Math.abs(b - 0x20)).toBeLessThan(24);
  });
});

describe('dominant colour on dark artwork', () => {
  it('finds the vivid tone instead of the black background', async () => {
    // Mostly black canvas with a bright orange band in the middle
    const band = await sharp({ create: { width: 40, height: 16, channels: 3, background: '#f07820' } }).png().toBuffer();
    const art = await sharp({ create: { width: 40, height: 40, channels: 3, background: '#0b0a0a' } })
      .composite([{ input: band, top: 12, left: 0 }])
      .png()
      .toBuffer();
    const { color } = await processImage(art, 'artworks');
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    expect(r).toBeGreaterThan(180);
    expect(b).toBeLessThan(90);
  });
});
