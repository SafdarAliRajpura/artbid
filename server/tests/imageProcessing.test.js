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
