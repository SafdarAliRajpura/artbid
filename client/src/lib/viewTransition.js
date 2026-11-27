/**
 * Shared-element page transitions (View Transitions API, via React Router's `viewTransition`).
 * Clicking an artwork glides its image from the card into the detail page. Browsers without
 * the API simply navigate as before.
 *
 * Only the clicked image gets the transition name — the same artwork can appear several times
 * on a page (hero, wall, grid), and duplicate names would cancel the transition.
 */
export const HERO_TRANSITION = 'artwork-hero';

const findImage = (link) =>
  link.querySelector('img') ?? link.closest('figure, article, [data-vt-scope]')?.querySelector('img') ?? null;

/** Tags the image belonging to a clicked link, unless the click was cancelled (no navigation). */
export function markHeroImage(event) {
  if (event.defaultPrevented || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
  const img = findImage(event.currentTarget);
  if (img) img.style.viewTransitionName = HERO_TRANSITION;
}

/** What the detail page needs to show the image instantly, before its own data arrives. */
const previewOf = (image) =>
  image?.url ? { preview: { url: image.url, width: image.width, height: image.height } } : undefined;

/**
 * Props for a <Link> that opens an artwork or auction with the image gliding into place.
 * Pass `onClick` to run your own handler first (it may call preventDefault to cancel).
 */
export function artLinkProps(image, { onClick } = {}) {
  return {
    viewTransition: true,
    state: previewOf(image),
    onClick: (event) => {
      onClick?.(event);
      markHeroImage(event);
    },
  };
}

/** The preview image handed over by artLinkProps, if this page was opened from a card. */
export const previewFromState = (state) => (state?.preview?.url ? state.preview : null);
