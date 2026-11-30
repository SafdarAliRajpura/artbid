import { describe, expect, it } from 'vitest';
import vercel from '../../../vercel.json';
import { paths } from '../paths';

/**
 * The live site only serves the app for addresses listed in client/vercel.json (everything else
 * is a real 404). A page that's missing there works when you click to it, but 404s on refresh or
 * from an email link. This keeps the two in step.
 */
const appRewrites = vercel.rewrites.filter((r) => r.destination === '/index.html' && !r.has);

/** Vercel's path syntax → RegExp: :name, :name?, :name*, :name(a|b). */
function toRegExp(source) {
  const pattern = source
    .replace(/[.]/g, '\\.')
    .replace(/\/:(\w+)\(([^)]+)\)/g, '/($2)')
    .replace(/\/:(\w+)\*/g, '(?:/.*)?')
    .replace(/\/:(\w+)\?/g, '(?:/[^/]+)?')
    .replace(/\/:(\w+)/g, '/[^/]+');
  return new RegExp(`^${pattern}$`);
}

const served = (url) => appRewrites.some((r) => toRegExp(r.source).test(url));

const pages = Object.entries(paths)
  .filter(([name]) => !['home', 'styleguide'].includes(name)) // "/" is served as index.html; the styleguide is dev-only
  .map(([name, value]) => [name, typeof value === 'function' ? value('x1') : value.split('?')[0]]);

describe('vercel.json serves every page', () => {
  it.each(pages)('%s (%s)', (_name, url) => {
    expect(served(url)).toBe(true);
  });

  it('still 404s for unknown addresses', () => {
    expect(served('/definitely-not-a-page')).toBe(false);
    expect(served('/me/secrets')).toBe(false);
  });
});
