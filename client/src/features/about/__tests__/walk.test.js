import { describe, expect, it } from 'vitest';
import { easeToward, offsetFor, panelAt, walkProgress } from '../walk';

describe('gallery walk helpers', () => {
  it('measures progress through the pinned section', () => {
    expect(walkProgress(80, 80, 3000, 800)).toBe(0);
    expect(walkProgress(80 - 1100, 80, 3000, 800)).toBe(0.5);
    expect(walkProgress(-99999, 80, 3000, 800)).toBe(1);
    expect(walkProgress(500, 80, 3000, 800)).toBe(0);
  });

  it('glides toward the target and settles exactly on it', () => {
    let x = 0;
    for (let i = 0; i < 200; i += 1) x = easeToward(x, 1000);
    expect(x).toBe(1000);
    expect(easeToward(0, 1000)).toBeCloseTo(140, 6);
  });

  const panels = [
    { left: 0, width: 800 },
    { left: 800, width: 900 },
    { left: 1700, width: 900 },
  ];

  it('centres a panel, within the limits of the walk', () => {
    expect(offsetFor(panels[1], 1200, 1400)).toBe(650);
    expect(offsetFor(panels[0], 1200, 1400)).toBe(0);
    expect(offsetFor(panels[2], 1200, 1400)).toBe(1400);
  });

  it('knows which panel is in the middle of the screen', () => {
    expect(panelAt(0, panels, 1200)).toBe(0);
    expect(panelAt(650, panels, 1200)).toBe(1);
    expect(panelAt(1400, panels, 1200)).toBe(2);
  });
});
