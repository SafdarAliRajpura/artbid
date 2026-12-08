/**
 * Site-wide entrance motion, in every browser:
 *
 * - `data-reveal` on an element: it rises into view the first time it scrolls on screen.
 * - `data-reveal-stagger` on a container: each child does the same, cascading when several
 *   appear together (a row of cards), including children added later ("Load more").
 * - Images fade in as they finish loading instead of popping in.
 * - Browsers without scroll-driven animations get the same entrance for the homepage's `.reveal`.
 *
 * Content is only hidden once this has started (it adds `reveal-ready` to <html>), so without
 * JavaScript, IntersectionObserver or with reduced motion everything simply shows.
 */

const TARGETS = '[data-reveal]:not(.is-revealed), [data-reveal-stagger] > :not(.is-revealed)';
// the homepage's `.reveal` sections use scroll-driven CSS; browsers without it get this instead
const FALLBACK_TARGETS = `${TARGETS}, .reveal:not(.is-revealed)`;
const STEP_MS = 70;
const MAX_STEPS = 8;

/** Delay for the n-th element revealed in the same batch: a short cascade, capped. */
export const revealDelay = (n) => Math.min(n, MAX_STEPS) * STEP_MS;

export function startReveal(root = document.body) {
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reduced || typeof IntersectionObserver === 'undefined' || typeof MutationObserver === 'undefined') {
    return () => {};
  }
  document.documentElement.classList.add('reveal-ready');
  const scrollTimeline = window.CSS?.supports?.('animation-timeline: view()') ?? false;
  if (!scrollTimeline) document.documentElement.classList.add('reveal-fallback');
  const targets = scrollTimeline ? TARGETS : FALLBACK_TARGETS;

  const seen = new WeakSet();
  const revealed = new WeakSet();
  const io = new IntersectionObserver(
    (entries) => {
      let n = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target;
        el.style.setProperty('--reveal-delay', `${revealDelay(n++)}ms`);
        el.classList.add('is-revealed');
        revealed.add(el);
        io.unobserve(el);
      }
    },
    { rootMargin: '0px 0px -6% 0px', threshold: 0.06 }
  );

  const fadeImage = (img) => {
    if (seen.has(img)) return;
    seen.add(img);
    if (img.complete || img.hasAttribute('data-no-fade')) return;
    img.dataset.fade = 'pending';
    const done = () => {
      img.dataset.fade = 'in';
      setTimeout(() => img.removeAttribute('data-fade'), 700);
    };
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', done, { once: true });
  };

  const scan = () => {
    for (const el of root.querySelectorAll(targets)) {
      if (seen.has(el)) continue;
      seen.add(el);
      io.observe(el);
    }
    for (const img of root.querySelectorAll('img:not([data-fade])')) fadeImage(img);
  };

  // pages render and load data after this starts: rescan (once per frame at most) as the DOM grows.
  // React rewrites `class` when an element's className changes (a card turning amber once its data
  // arrives), which drops is-revealed and would hide it again: put it back, without replaying.
  let queued = 0;
  const mo = new MutationObserver((records) => {
    let grew = false;
    for (const { type, target } of records) {
      if (type === 'childList') grew = true;
      else if (revealed.has(target) && !target.classList.contains('is-revealed')) {
        target.style.animation = 'none';
        target.classList.add('is-revealed');
      }
    }
    if (grew && !queued) queued = requestAnimationFrame(() => ((queued = 0), scan()));
  });
  mo.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  scan();

  return () => {
    mo.disconnect();
    io.disconnect();
    cancelAnimationFrame(queued);
    document.documentElement.classList.remove('reveal-ready', 'reveal-fallback');
  };
}
