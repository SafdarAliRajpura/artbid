import { afterEach, describe, expect, it, vi } from 'vitest';
import { revealRadius, switchTheme } from '../themeSwitch';

afterEach(() => {
  delete document.startViewTransition;
  delete document.documentElement.dataset.themeSwitch;
  document.documentElement.dataset.theme = 'night';
});

describe('theme switch', () => {
  it('measures the light out to the farthest corner', () => {
    expect(revealRadius(0, 0, 300, 400)).toBe(500);
    expect(revealRadius(1240, 32, 1280, 800)).toBe(Math.ceil(Math.hypot(1240, 768)));
  });

  it('switches instantly when the browser has no view transitions', () => {
    const commit = vi.fn();
    switchTheme('day', { x: 10, y: 10 }, commit);
    expect(commit).toHaveBeenCalledWith('day');
    expect(document.documentElement.dataset.theme).toBe('day');
    expect(document.documentElement.dataset.themeSwitch).toBeUndefined();
  });

  it('runs the light-switch transition from the toggle, then cleans up', async () => {
    let finish;
    const finished = new Promise((resolve) => (finish = resolve));
    document.startViewTransition = vi.fn((update) => {
      update();
      return { finished };
    });
    const commit = vi.fn();
    const root = document.documentElement;

    switchTheme('day', { x: 100, y: 20 }, commit);
    expect(document.startViewTransition).toHaveBeenCalledOnce();
    expect(commit).toHaveBeenCalledWith('day');
    expect(root.dataset.theme).toBe('day');
    expect(root.dataset.themeSwitch).toBe('to-day');
    expect(root.style.getPropertyValue('--switch-x')).toBe('100px');
    expect(root.style.getPropertyValue('--switch-y')).toBe('20px');

    finish();
    await finished;
    await Promise.resolve();
    expect(root.dataset.themeSwitch).toBeUndefined();

    switchTheme('night', { x: 100, y: 20 }, commit);
    expect(root.dataset.themeSwitch).toBe('to-night');
    expect(root.dataset.theme).toBe('night');
  });
});
