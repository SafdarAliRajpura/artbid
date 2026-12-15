/**
 * Link-preview pages for chat apps and social networks. Their crawlers (WhatsApp, Facebook,
 * X, Slack, Discord, LinkedIn…) don't run JavaScript, so the SPA's index.html would preview
 * every link as the same generic page. vercel.json routes ONLY those crawlers here; people and
 * search engines always get the normal app. (Files starting with "_" are not Vercel functions.)
 */
import { imageUrl } from '../src/lib/images.js';

export const SITE_NAME = 'ArtBid';
export const DEFAULT_DESCRIPTION = 'Live art auctions. Discover great artists and bid on original work in real time.';

const OBJECT_ID = /^[a-f\d]{24}$/i;
const SLUG = /^[a-z0-9-]{1,80}$/;

const escapeHtml = (value = '') =>
  String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const clip = (text = '', max = 200) => {
  const clean = String(text).replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
};

const rupees = (n) => `₹${Number(n ?? 0).toLocaleString('en-IN')}`;

/** Which API resource a public URL points at, or null for anything unexpected. */
export function resolveTarget(type, id) {
  if ((type === 'artworks' || type === 'auctions') && OBJECT_ID.test(id ?? '')) return { type, id, api: `/api/${type}/${id}` };
  if (type === 'artists' && SLUG.test(id ?? '')) return { type, id, api: `/api/artists/${id}` };
  return null;
}

/** Preview data { title, description, image, imageAlt, kind } from an API record. */
export function previewFor(type, data) {
  if (!data) return null;
  if (type === 'artworks') {
    const artist = data.profile?.displayName;
    return {
      kind: 'article',
      title: artist ? `${data.title} by ${artist}` : data.title,
      description: clip(data.description) || `An original work on ${SITE_NAME}.`,
      image: data.coverImage ?? data.images?.[0],
      imageAlt: data.title,
    };
  }
  if (type === 'auctions') {
    const art = data.artwork ?? {};
    const artist = data.profile?.displayName;
    const price = data.bidCount ? `Current bid ${rupees(data.currentPrice)}` : `Starting at ${rupees(data.startingPrice)}`;
    const state = { live: 'Live auction', scheduled: 'Opening soon', ended: 'Auction ended', cancelled: 'Auction cancelled' }[data.status] ?? 'Auction';
    return {
      kind: 'article',
      title: `${art.title ?? 'Artwork'} · ${state}`,
      description: clip([price, artist && `by ${artist}`, art.description].filter(Boolean).join(' · ')),
      image: art.coverImage ?? art.images?.[0],
      imageAlt: art.title,
    };
  }
  if (type === 'artists') {
    return {
      kind: 'profile',
      title: `${data.displayName} · Artist`,
      description: clip(data.bio) || `${data.displayName} on ${SITE_NAME}.`,
      image: data.coverUrl || data.avatarUrl || null,
      imageAlt: data.displayName,
    };
  }
  return null;
}

/** The designed share card (api/card.js) for an artwork or auction, used as its preview image. */
export function withCard(preview, siteOrigin, target) {
  if (!preview || (target?.type !== 'artworks' && target?.type !== 'auctions')) return preview;
  return { ...preview, image: `${siteOrigin}/api/card?type=${target.type}&id=${target.id}`, imageSize: [1200, 630] };
}

/** Complete HTML document with Open Graph / Twitter tags. */
export function renderShareHtml({ siteOrigin, path, preview }) {
  const url = `${siteOrigin}${path}`;
  const title = preview?.title ? `${preview.title} · ${SITE_NAME}` : `${SITE_NAME} — Live Art Auctions`;
  const description = preview?.description || DEFAULT_DESCRIPTION;
  const image = preview?.image ? imageUrl(preview.image, 1200) : `${siteOrigin}/og-default.png`;
  const tags = [
    ['property', 'og:type', preview?.kind ?? 'website'],
    ['property', 'og:site_name', SITE_NAME],
    ['property', 'og:title', title],
    ['property', 'og:description', description],
    ['property', 'og:url', url],
    ['property', 'og:image', image],
    ...(preview?.imageSize
      ? [
          ['property', 'og:image:width', String(preview.imageSize[0])],
          ['property', 'og:image:height', String(preview.imageSize[1])],
        ]
      : []),
    ['property', 'og:image:alt', preview?.imageAlt ?? SITE_NAME],
    ['name', 'twitter:card', 'summary_large_image'],
    ['name', 'twitter:title', title],
    ['name', 'twitter:description', description],
    ['name', 'twitter:image', image],
    ['name', 'description', description],
  ]
    .map(([attr, key, value]) => `<meta ${attr}="${key}" content="${escapeHtml(value)}">`)
    .join('\n    ');

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>${escapeHtml(title)}</title>
    ${tags}
    <link rel="canonical" href="${escapeHtml(url)}">
  </head>
  <body>
    <h1>${escapeHtml(title)}</h1>
    <p>${escapeHtml(description)}</p>
    <p><a href="${escapeHtml(url)}">View on ${SITE_NAME}</a></p>
  </body>
</html>`;
}
