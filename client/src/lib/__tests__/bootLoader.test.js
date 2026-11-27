import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

function setupBootDom() {
  document.body.innerHTML = `
    <div id="boot-loader" role="status" aria-live="polite" aria-label="Loading ArtBid">
      <div class="boot-door-l"></div>
      <div class="boot-door-r"></div>
      <p id="boot-status">Preparing the gallery\u2026</p>
    </div>
    <div id="root" aria-busy="true"></div>
  `;
}

describe('bootLoader', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetModules();
    window.sessionStorage.clear();
    document.body.innerHTML = '';
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('does nothing when #boot-loader does not exist', async () => {
    document.body.innerHTML = '<div id="root" aria-busy="true"></div>';
    const { hideBootLoader } = await import('@/lib/bootLoader');

    expect(() => hideBootLoader()).not.toThrow();
    vi.advanceTimersByTime(5000);
    expect(document.getElementById('root').getAttribute('aria-busy')).toBe('true');
  });

  it('enforces minimum visible time, adds boot-done, clears aria-busy, and is idempotent', async () => {
    setupBootDom();
    const { startBootLoaderTimers, hideBootLoader } = await import('@/lib/bootLoader');

    startBootLoaderTimers();
    hideBootLoader();
    hideBootLoader();

    const loader = document.getElementById('boot-loader');
    const root = document.getElementById('root');

    // Before 1100 ms first-visit minimum, loader stays visible
    vi.advanceTimersByTime(1099);
    expect(loader.classList.contains('boot-done')).toBe(false);
    expect(root.hasAttribute('aria-busy')).toBe(true);

    // At 1100 ms, exit begins
    vi.advanceTimersByTime(1);
    expect(loader.classList.contains('boot-done')).toBe(true);
    expect(root.hasAttribute('aria-busy')).toBe(false);

    // Calling again while dismissing does not re-trigger or throw
    expect(() => hideBootLoader()).not.toThrow();

    // Removed from DOM after fallback timer (1200 ms)
    vi.advanceTimersByTime(1200);
    expect(document.getElementById('boot-loader')).toBeNull();
  });

  it('uses shorter 350 ms minimum on subsequent visits in the same session', async () => {
    window.sessionStorage.setItem('artbid_boot_seen', '1');
    setupBootDom();
    const { startBootLoaderTimers, hideBootLoader } = await import('@/lib/bootLoader');

    startBootLoaderTimers();
    hideBootLoader();

    const loader = document.getElementById('boot-loader');
    vi.advanceTimersByTime(349);
    expect(loader.classList.contains('boot-done')).toBe(false);

    vi.advanceTimersByTime(1);
    expect(loader.classList.contains('boot-done')).toBe(true);
    expect(document.getElementById('root').hasAttribute('aria-busy')).toBe(false);
  });

  it('updates #boot-status at 3000 ms and auto-hides at the 8000 ms safety cap', async () => {
    setupBootDom();
    const { startBootLoaderTimers } = await import('@/lib/bootLoader');

    startBootLoaderTimers();

    const status = document.getElementById('boot-status');
    const loader = document.getElementById('boot-loader');
    const root = document.getElementById('root');

    expect(status.textContent).toBe('Preparing the gallery\u2026');

    vi.advanceTimersByTime(3000);
    expect(status.textContent).toBe('Waking up the gallery\u2026 the first visit can take a few seconds.');
    expect(loader.classList.contains('boot-done')).toBe(false);

    vi.advanceTimersByTime(4999);
    expect(loader.classList.contains('boot-done')).toBe(false);

    vi.advanceTimersByTime(1);
    expect(loader.classList.contains('boot-done')).toBe(true);
    expect(root.hasAttribute('aria-busy')).toBe(false);

    vi.advanceTimersByTime(1200);
    expect(document.getElementById('boot-loader')).toBeNull();
  });

  it('reports milestones to the progress controller: app on start, done on dismiss', async () => {
    setupBootDom();
    const mark = vi.fn();
    window.__artbidBoot = { mark };
    const { startBootLoaderTimers, hideBootLoader, markBootStage } = await import('@/lib/bootLoader');

    startBootLoaderTimers();
    expect(mark).toHaveBeenLastCalledWith('app');
    markBootStage('shell');
    expect(mark).toHaveBeenLastCalledWith('shell');

    hideBootLoader();
    vi.advanceTimersByTime(1100);
    expect(mark).toHaveBeenLastCalledWith('done');
    delete window.__artbidBoot;
  });

  it('never throws when the progress controller is missing or broken', async () => {
    setupBootDom();
    window.__artbidBoot = {
      mark() {
        throw new Error('boom');
      },
    };
    const { markBootStage, startBootLoaderTimers } = await import('@/lib/bootLoader');
    expect(() => markBootStage('shell')).not.toThrow();
    expect(() => startBootLoaderTimers()).not.toThrow();
    delete window.__artbidBoot;
    expect(() => markBootStage('shell')).not.toThrow();
  });
});
