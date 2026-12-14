/** 'smooth' unless the visitor asked their device to reduce motion; for scrollTo / scrollIntoView. */
export const scrollBehavior = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
