import { describe, expect, it } from 'vitest';
import { imageUrl, responsiveImage } from '../images';

const cloud = { url: 'https://res.cloudinary.com/demo/image/upload/v1795/artbid/artworks/abc.webp', width: 1600, height: 2000 };
const picsum = { url: 'https://picsum.photos/seed/kite/1200/900', width: 1200, height: 900 };
const local = { url: '/uploads/artworks/abc.webp', width: 1600, height: 2000 };

describe('imageUrl', () => {
  it('asks Cloudinary for the right width in an automatic format', () => {
    expect(imageUrl(cloud, 480)).toBe(
      'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_480/v1795/artbid/artworks/abc.webp'
    );
  });

  it('resizes picsum images keeping the aspect ratio, never upscaling', () => {
    expect(imageUrl(picsum, 600)).toBe('https://picsum.photos/seed/kite/600/450');
    expect(imageUrl(picsum, 5000)).toBe('https://picsum.photos/seed/kite/1200/900');
  });

  it('leaves images it cannot resize untouched', () => {
    expect(imageUrl(local, 300)).toBe('/uploads/artworks/abc.webp');
    expect(imageUrl('', 300)).toBe('');
  });
});

describe('responsiveImage', () => {
  it('builds a 1x/2x srcset for fixed-size slots', () => {
    const props = responsiveImage(cloud, { width: 64 });
    expect(props.src).toContain('w_128');
    expect(props.srcSet).toMatch(/w_64\/.* 1x, .*w_128\/.* 2x$/);
    expect(props.sizes).toBeUndefined();
  });

  it('builds a width srcset capped at the intrinsic size for fluid slots', () => {
    const props = responsiveImage(picsum, { sizes: '50vw' });
    const widths = props.srcSet.split(', ').map((entry) => Number(entry.split(' ')[1].replace('w', '')));
    expect(Math.max(...widths)).toBe(1200);
    expect(widths).not.toContain(1440);
    expect(props.sizes).toBe('50vw');
  });

  it('returns a plain src for non-resizable images', () => {
    expect(responsiveImage(local, { sizes: '50vw' })).toEqual({ src: local.url });
  });

  it('accepts bare URL strings (profile covers, avatars)', () => {
    expect(responsiveImage(cloud.url, { width: 40 }).srcSet).toContain('w_40');
  });
});
