import { describe, expect, it } from 'vitest';
import { blendAt, processLockReason, revealFrames, SOFT_EDGE, stageName, wipeCentre, wipeMask } from '../process';

const artwork = {
  images: [{ url: 'final.webp', width: 800, height: 600 }],
  process: [
    { id: 's1', url: 'sketch.webp', label: 'Charcoal', note: 'Dawn light' },
    { id: 's2', url: 'wip.webp', label: '  ', note: '' },
  ],
};

describe('process reveal', () => {
  it('runs from the first stage to the finished piece', () => {
    const frames = revealFrames(artwork);
    expect(frames.map((f) => f.name)).toEqual(['Charcoal', 'Stage 2', 'Finished']);
    expect(frames.map((f) => f.key)).toEqual(['s1', 's2', 'finished']);
    expect(frames.at(-1).url).toBe('final.webp');
    expect(revealFrames({ ...artwork, process: [] })).toEqual([]);
    expect(stageName({ label: '' }, 3)).toBe('Stage 4');
  });

  it('blends the right pair of frames along the way', () => {
    expect(blendAt(0, 3)).toEqual({ base: 0, next: 1, t: 0, nearest: 0 });
    expect(blendAt(1.25, 3)).toEqual({ base: 1, next: 2, t: 0.25, nearest: 1 });
    // the end is the last pair, fully blended (and never past it)
    expect(blendAt(2, 3)).toEqual({ base: 1, next: 2, t: 1, nearest: 2 });
    expect(blendAt(9, 3)).toEqual({ base: 1, next: 2, t: 1, nearest: 2 });
    expect(blendAt(-1, 3).t).toBe(0);
  });

  it('starts the wipe off one edge and ends it off the other', () => {
    expect(wipeCentre(0) + SOFT_EDGE).toBeLessThanOrEqual(0); // nothing of the later frame shows
    expect(wipeCentre(1) - SOFT_EDGE).toBeGreaterThanOrEqual(100); // all of it shows
    expect(wipeCentre(0.5)).toBeCloseTo(50);
    expect(wipeMask(0.5)).toBe('linear-gradient(90deg, #000 41.00%, transparent 59.00%)');
  });

  it('locks like the server: once sold, or once bidding has started', () => {
    expect(processLockReason({ status: 'available' })).toBe('');
    expect(processLockReason({ status: 'sold' })).toMatch(/sold/);
    const inAuction = (bidCount, status = 'live') => ({ status: 'in_auction', latestAuction: { status, bidCount } });
    expect(processLockReason(inAuction(0))).toBe('');
    expect(processLockReason(inAuction(2))).toMatch(/Bidding has started/);
    expect(processLockReason(inAuction(2, 'ended'))).toBe('');
  });
});
