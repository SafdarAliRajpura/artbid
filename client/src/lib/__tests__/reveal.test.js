import { afterEach, describe, expect, it, vi } from 'vitest';
import { revealDelay, startReveal } from '../reveal';

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
  document.documentElement.className = '';
});

/** A controllable IntersectionObserver: `fire(elements)` reports them as on screen. */
function fakeObserver() {
  const observed = new Set();
  let callback;
  class IO {
    constructor(cb) {
      callback = cb;
    }
    observe(el) {
      observed.add(el);
    }
    unobserve(el) {
      observed.delete(el);
    }
    disconnect() {
      observed.clear();
    }
  }
  const fire = (elements) => callback(elements.map((target) => ({ target, isIntersecting: true })));
  return { IO, observed, fire };
}

describe('site-wide reveal', () => {
  it('cascades a batch, capped so long lists never wait too long', () => {
    expect(revealDelay(0)).toBe(0);
    expect(revealDelay(3)).toBe(210);
    expect(revealDelay(40)).toBe(revealDelay(8));
  });

  it('leaves everything visible when the browser lacks IntersectionObserver', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const stop = startReveal();
    expect(document.documentElement.classList.contains('reveal-ready')).toBe(false);
    stop();
  });

  it('reveals marked elements and staggered children as they reach the screen', () => {
    const { IO, observed, fire } = fakeObserver();
    vi.stubGlobal('IntersectionObserver', IO);
    document.body.innerHTML = `
      <section data-reveal id="s"></section>
      <ul data-reveal-stagger><li id="a"></li><li id="b"></li></ul>
      <p id="plain"></p>`;
    const stop = startReveal();
    const [s, a, b, plain] = ['s', 'a', 'b', 'plain'].map((id) => document.getElementById(id));

    expect(document.documentElement.classList.contains('reveal-ready')).toBe(true);
    expect([...observed]).toEqual(expect.arrayContaining([s, a, b]));
    expect(observed.has(plain)).toBe(false);

    fire([a, b]);
    expect(a.classList.contains('is-revealed')).toBe(true);
    expect(b.style.getPropertyValue('--reveal-delay')).toBe('70ms');
    expect(observed.has(a)).toBe(false);

    stop();
    expect(document.documentElement.classList.contains('reveal-ready')).toBe(false);
  });

  it('fades images in once they load', () => {
    const { IO } = fakeObserver();
    vi.stubGlobal('IntersectionObserver', IO);
    document.body.innerHTML = '<img id="i" alt="">';
    const img = document.getElementById('i');
    Object.defineProperty(img, 'complete', { value: false });
    const stop = startReveal();

    expect(img.dataset.fade).toBe('pending');
    img.dispatchEvent(new Event('load'));
    expect(img.dataset.fade).toBe('in');
    stop();
  });
});
