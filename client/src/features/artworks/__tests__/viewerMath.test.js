import { describe, expect, it } from 'vitest';
import { clampPan, fitSize, neededWidth, printToSofaRatio, zoomAt } from '../viewerMath';

const view = { width: 1000, height: 800 };

describe('viewer geometry', () => {
  it('fits portrait and landscape images inside the viewport', () => {
    expect(fitSize(1000, 800, 0.8)).toEqual({ width: 640, height: 800 });
    expect(fitSize(1000, 800, 2)).toEqual({ width: 1000, height: 500 });
  });

  it('keeps the point under the cursor fixed while zooming', () => {
    const fitted = fitSize(1000, 800, 1); // 800 × 800
    const next = zoomAt({ x: 0, y: 0, scale: 1 }, 2, 200, 100, fitted, view);
    // The image point that was at (200, 100) from the centre is still there after zooming
    const imagePoint = { x: (200 - 0) / 1, y: (100 - 0) / 1 };
    expect(next.x + imagePoint.x * next.scale).toBeCloseTo(200);
    expect(next.y + imagePoint.y * next.scale).toBeCloseTo(100);
  });

  it('never pans into empty space and recentres at 1×', () => {
    const fitted = fitSize(1000, 800, 1);
    expect(clampPan({ x: 5000, y: -5000, scale: 2 }, fitted, view)).toEqual({ x: 300, y: -400, scale: 2 });
    expect(zoomAt({ x: 120, y: 40, scale: 2 }, 0.1, 0, 0, fitted, view)).toEqual({ x: 0, y: 0, scale: 1 });
  });

  it('requests sharper files as you zoom, capped at the stored size', () => {
    expect(neededWidth(640, 1, 1)).toBe(800);
    expect(neededWidth(640, 3, 2)).toBe(2400);
  });

  it('scales prints against the reference sofa', () => {
    expect(printToSofaRatio(105)).toBeCloseTo(0.5);
  });
});
