import { describe, expect, it } from 'vitest';
import { hexToRgbTriplet, vividColor } from '../useAmbientColor';

const rgba = (pixels) => new Uint8ClampedArray(pixels.flatMap(([r, g, b]) => [r, g, b, 255]));

describe('ambient colour', () => {
  it('converts stored hex colours to CSS rgb triplets', () => {
    expect(hexToRgbTriplet('#c9a24d')).toBe('201 162 77');
    expect(hexToRgbTriplet('nope')).toBeNull();
  });

  it('picks the vivid tone of colourful art on a dark background, not muddy grey', () => {
    // 12 near-black pixels and 4 vivid orange ones
    const data = rgba([...Array(12).fill([12, 10, 10]), ...Array(4).fill([240, 120, 30])]);
    expect(vividColor(data)).toBe('240 120 30');
  });
});
