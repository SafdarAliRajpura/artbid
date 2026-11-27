import { afterEach, describe, expect, it, vi } from 'vitest';
import { playBidPlaced, playGavel, setSoundEnabled, soundEnabled } from '../sound';

describe('auction sounds', () => {
  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('is silent by default and never creates audio until switched on', () => {
    const AudioContext = vi.fn();
    vi.stubGlobal('AudioContext', AudioContext);
    expect(soundEnabled()).toBe(false);
    playBidPlaced();
    playGavel();
    expect(AudioContext).not.toHaveBeenCalled();
  });

  it('remembers the choice', () => {
    setSoundEnabled(true);
    expect(soundEnabled()).toBe(true);
    setSoundEnabled(false);
    expect(soundEnabled()).toBe(false);
  });

  it('degrades quietly in browsers without Web Audio', () => {
    setSoundEnabled(true);
    expect(() => playBidPlaced()).not.toThrow();
  });
});
