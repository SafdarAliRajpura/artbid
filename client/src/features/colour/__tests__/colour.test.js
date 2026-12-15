import { describe, expect, it } from 'vitest';
import { colourDistance, colourName, formatColours, fromOklab, inkOn, oklab, paletteFromPixels, parseColours } from '../colour';

const fill = (count, rgb) => Array.from({ length: count }, () => rgb);

describe('colour match helpers', () => {
  it('reads and writes the colours in the URL', () => {
    expect(parseColours('B23A30,#2f5d8a,nope,b23a30')).toEqual(['#b23a30', '#2f5d8a']);
    expect(parseColours('111111,222222,333333,444444')).toHaveLength(3);
    expect(parseColours(null)).toEqual([]);
    expect(formatColours(['#b23a30', '#2f5d8a'])).toBe('b23a30,2f5d8a');
  });

  it('names colours the way people would', () => {
    expect(colourName('#a1292a')).toBe('red');
    expect(colourName('#2d506f')).toBe('blue');
    expect(colourName('#9aa98b')).toBe('sage');
    expect(colourName('#b95a40')).toBe('terracotta');
    expect(colourName('#fefefe')).toBe('white');
  });

  it('round-trips through OKLab and picks readable ink', () => {
    for (const hex of ['#336699', '#b5473a', '#ffffff', '#000000']) expect(fromOklab(oklab(hex))).toBe(hex);
    expect(colourDistance('#336699', '#336699')).toBe(0);
    expect(inkOn('#efe6d2')).toBe('#111111');
    expect(inkOn('#2e3566')).toBe('#ffffff');
  });

  it('reads a photo’s palette the way the server reads an artwork’s', () => {
    // same pixels as the server test (server/tests/colour.test.js), same answer
    const palette = paletteFromPixels([...fill(700, [40, 80, 160]), ...fill(250, [245, 242, 235]), ...fill(50, [190, 40, 40])]);
    expect(palette.map((c) => c.weight)).toEqual([0.7, 0.25, 0.05]);
    expect(colourDistance(palette[0].hex, '#2850a0')).toBeLessThan(0.03);
    expect(colourDistance(palette[2].hex, '#be2828')).toBeLessThan(0.03);
  });
});
