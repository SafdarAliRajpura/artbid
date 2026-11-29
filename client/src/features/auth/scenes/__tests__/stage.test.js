import { describe, expect, it } from 'vitest';
import { H, W, coverTransform, planStrokes, solveArm, tipAt } from '../stage';

describe('scene stage', () => {
  it('always covers the box, whatever its shape', () => {
    for (const [cw, ch] of [
      [524, 700],
      [358, 224],
      [1200, 400],
    ]) {
      const { s, ox, oy } = coverTransform(cw, ch, [430, 420], 1.04);
      expect(ox).toBeLessThanOrEqual(0);
      expect(oy).toBeLessThanOrEqual(0);
      expect(ox + W * s).toBeGreaterThanOrEqual(cw - 1e-9);
      expect(oy + H * s).toBeGreaterThanOrEqual(ch - 1e-9);
    }
  });

  it('reaches a target in range, keeping the bone lengths', () => {
    const shoulder = { x: 0, y: 0 };
    const target = { x: 200, y: -120 };
    const { elbow, hand } = solveArm(shoulder, target, 175, 165);
    expect(Math.hypot(hand.x - target.x, hand.y - target.y)).toBeLessThan(1e-6);
    expect(Math.hypot(elbow.x, elbow.y)).toBeCloseTo(175, 6);
    expect(Math.hypot(hand.x - elbow.x, hand.y - elbow.y)).toBeCloseTo(165, 6);
  });

  it('straightens towards a target out of reach', () => {
    const { hand } = solveArm({ x: 0, y: 0 }, { x: 1000, y: 0 }, 175, 165);
    expect(hand.x).toBeCloseTo(340, 2);
    expect(hand.y).toBeCloseTo(0, 6);
  });

  it('plans the same strokes every time, inside the canvas, one after another', () => {
    const a = planStrokes(11, 328, 410);
    expect(planStrokes(11, 328, 410)).toEqual(a);
    expect(a.strokes).toHaveLength(26);
    for (const s of a.strokes) {
      for (const p of [s.a, s.b, s.c]) {
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(328);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeLessThanOrEqual(410);
      }
    }
    for (let i = 1; i < a.strokes.length; i++) expect(a.strokes[i].start).toBeGreaterThan(a.strokes[i - 1].end);
  });

  it('moves the brush smoothly from rest, through the strokes, and back', () => {
    const plan = planStrokes(11, 328, 410);
    const rest = { x: 150, y: 600 };
    expect(tipAt(plan, 0, rest)).toMatchObject({ x: 150, y: 600, down: false });
    const mid = plan.strokes[3];
    expect(tipAt(plan, (mid.start + mid.end) / 2, rest).down).toBe(true);
    expect(tipAt(plan, plan.end + 5, rest)).toMatchObject({ x: 150, y: 600, down: false });
    let prev = tipAt(plan, 0, rest);
    for (let t = 0.01; t < plan.end + 2; t += 0.01) {
      const p = tipAt(plan, t, rest);
      expect(Math.hypot(p.x - prev.x, p.y - prev.y)).toBeLessThan(25);
      prev = p;
    }
  });
});
