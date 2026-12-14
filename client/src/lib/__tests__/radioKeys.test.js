import { describe, expect, it } from 'vitest';
import { radioKeyTarget } from '../radioKeys';

describe('radioKeyTarget', () => {
  it('moves forward and back with the arrows, wrapping at the ends', () => {
    expect(radioKeyTarget('ArrowRight', 0, 3)).toBe(1);
    expect(radioKeyTarget('ArrowDown', 2, 3)).toBe(0);
    expect(radioKeyTarget('ArrowLeft', 0, 3)).toBe(2);
    expect(radioKeyTarget('ArrowUp', 2, 3)).toBe(1);
  });

  it('jumps to the ends with Home and End', () => {
    expect(radioKeyTarget('Home', 2, 4)).toBe(0);
    expect(radioKeyTarget('End', 0, 4)).toBe(3);
  });

  it('ignores other keys and empty groups', () => {
    expect(radioKeyTarget('Enter', 1, 3)).toBeNull();
    expect(radioKeyTarget('a', 1, 3)).toBeNull();
    expect(radioKeyTarget('ArrowRight', 0, 0)).toBeNull();
  });
});
