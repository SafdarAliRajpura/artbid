import { describe, expect, it } from 'vitest';
import { previewFor, renderShareHtml, resolveTarget, withCard } from '../../api/_share.js';
import { buildSitemap } from '../../api/sitemap.js';

const SITE = 'https://artbid-tau.vercel.app';

describe('link previews', () => {
  it('only accepts well-formed ids and slugs', () => {
    expect(resolveTarget('artworks', '6b07d5a7135f5bca8678fb55')).toMatchObject({ api: '/api/artworks/6b07d5a7135f5bca8678fb55' });
    expect(resolveTarget('artists', 'meera-kapadia')).toMatchObject({ api: '/api/artists/meera-kapadia' });
    expect(resolveTarget('artworks', '../../admin')).toBeNull();
    expect(resolveTarget('artists', 'Meera/../x')).toBeNull();
    expect(resolveTarget('users', '6b07d5a7135f5bca8678fb55')).toBeNull();
  });

  it('builds a rich auction preview', () => {
    const preview = previewFor('auctions', {
      status: 'live',
      bidCount: 3,
      currentPrice: 45000,
      startingPrice: 18000,
      profile: { displayName: 'Zoya Merchant' },
      artwork: { title: 'Ink & Ember', description: 'A sculpted flame.', coverImage: { url: 'https://picsum.photos/seed/ink/900/1125', width: 900 } },
    });
    expect(preview.title).toBe('Ink & Ember · Live auction');
    expect(preview.description).toBe('Current bid ₹45,000 · by Zoya Merchant · A sculpted flame.');
  });

  it('renders escaped Open Graph tags with a resized image', () => {
    const html = renderShareHtml({
      siteOrigin: SITE,
      path: '/artworks/abc',
      preview: { kind: 'article', title: 'Rain "&" <Shine>', description: 'x', image: { url: 'https://picsum.photos/seed/r/2400/1600', width: 2400 } },
    });
    expect(html).toContain('<meta property="og:title" content="Rain &quot;&amp;&quot; &lt;Shine&gt; · ArtBid">');
    expect(html).toContain('<meta property="og:image" content="https://picsum.photos/seed/r/1200/800">');
    expect(html).toContain('<meta property="og:url" content="https://artbid-tau.vercel.app/artworks/abc">');
    expect(html).not.toContain('<Shine>');
  });

  it('previews artworks and auctions with their designed share card', () => {
    const target = resolveTarget('auctions', '6b07d5a7135f5bca8678fb55');
    const preview = withCard({ kind: 'article', title: 'Ink', description: 'x', image: { url: 'https://picsum.photos/seed/i/900/900' } }, SITE, target);
    const html = renderShareHtml({ siteOrigin: SITE, path: '/auctions/6b07d5a7135f5bca8678fb55', preview });
    expect(html).toContain(`<meta property="og:image" content="${SITE}/api/card?type=auctions&amp;id=6b07d5a7135f5bca8678fb55">`);
    expect(html).toContain('<meta property="og:image:width" content="1200">');
    expect(html).toContain('<meta property="og:image:height" content="630">');
    // artists keep their own picture
    const artist = { kind: 'profile', title: 'Meera', image: 'https://picsum.photos/seed/m/800/800' };
    expect(withCard(artist, SITE, resolveTarget('artists', 'meera-kapadia'))).toBe(artist);
  });

  it('falls back to the default card when the API is unavailable', () => {
    const html = renderShareHtml({ siteOrigin: SITE, path: '/', preview: null });
    expect(html).toContain(`content="${SITE}/og-default.png"`);
    expect(html).toContain('og:type" content="website"');
  });
});

describe('sitemap', () => {
  it('lists public pages and current records', () => {
    const xml = buildSitemap(SITE, {
      artworks: [{ id: 'a1', updatedAt: '2026-11-26T10:00:00Z' }],
      auctions: [{ id: 'x1' }],
      artists: [{ slug: 'meera-kapadia' }],
    });
    expect(xml).toContain(`<loc>${SITE}/artworks/a1</loc><lastmod>2026-11-26</lastmod>`);
    expect(xml).toContain(`<loc>${SITE}/auctions/x1</loc>`);
    expect(xml).toContain(`<loc>${SITE}/artists/meera-kapadia</loc>`);
    expect(xml).toContain(`<loc>${SITE}/</loc>`);
  });
});
