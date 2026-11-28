import { describe, expect, it } from 'vitest';
import {
  STATIONS,
  demoClock,
  demoPrice,
  formatMinSec,
  sampleKeyframes,
  scrollProgress,
  stationAt,
  stationProgress,
} from '../stations';

describe('how-it-works journey', () => {
  it('covers the scroll with four back-to-back stations', () => {
    expect(STATIONS).toHaveLength(4);
    STATIONS.slice(1).forEach((s, i) => expect(s.start).toBe(STATIONS[i].end));
    expect(STATIONS.at(-1).end).toBe(1);
  });

  it('knows which station is on screen and how far through it you are', () => {
    expect(stationAt(0)).toBe(-1);
    expect(stationAt(0.2)).toBe(0);
    expect(stationAt(0.6)).toBe(2);
    expect(stationAt(1)).toBe(3);
    expect(stationProgress(0.41, 1)).toBeCloseTo(0.5, 1);
  });

  it('turns a tall section into 0–1 scroll progress', () => {
    expect(scrollProgress(0, 5000, 1000)).toBe(0);
    expect(scrollProgress(-2000, 5000, 1000)).toBe(0.5);
    expect(scrollProgress(-9000, 5000, 1000)).toBe(1);
    expect(scrollProgress(300, 5000, 1000)).toBe(0);
  });

  it('blends keyframes smoothly and holds the ends', () => {
    const frames = [
      { at: 0, x: 0, y: 10 },
      { at: 1, x: 10, y: 20 },
    ];
    expect(sampleKeyframes(frames, -1)).toMatchObject({ x: 0, y: 10 });
    expect(sampleKeyframes(frames, 0.5)).toMatchObject({ x: 5, y: 15 });
    expect(sampleKeyframes(frames, 0.25).x).toBeLessThan(2.5); // eased in
    expect(sampleKeyframes(frames, 2)).toMatchObject({ x: 10, y: 20 });
  });

  it('raises the demo price only while bidding, in whole raises', () => {
    expect(demoPrice(0.4)).toBe(48000);
    expect(demoPrice(0.64) % 1000).toBe(0);
    expect(demoPrice(0.64)).toBeGreaterThan(48000);
    expect(demoPrice(0.9)).toBe(56000);
  });

  it('runs the demo clock down to zero by the win', () => {
    expect(demoClock(0.1)).toBe(180000);
    expect(demoClock(0.95)).toBe(0);
    expect(formatMinSec(demoClock(0.1))).toBe('3:00');
  });
});
