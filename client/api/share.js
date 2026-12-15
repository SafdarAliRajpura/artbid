import { previewFor, renderShareHtml, resolveTarget, withCard } from './_share.js';

const API_ORIGIN = (process.env.API_ORIGIN || 'https://artbid-api.onrender.com').replace(/\/$/, '');
/** Crawlers give up quickly; a cold API must not leave the preview empty — fall back instead. */
const API_TIMEOUT_MS = 6000;

/** GET /api/share?type=artworks|auctions|artists&id=… (only reached by link-preview crawlers). */
export default async function handler(req, res) {
  const { type, id } = req.query ?? {};
  const target = resolveTarget(String(type ?? ''), String(id ?? ''));
  const siteOrigin = `https://${req.headers['x-forwarded-host'] ?? req.headers.host}`;
  const path = target ? `/${target.type}/${target.id}` : '/';

  let preview = null;
  if (target) {
    try {
      const response = await fetch(`${API_ORIGIN}${target.api}`, { signal: AbortSignal.timeout(API_TIMEOUT_MS) });
      if (response.ok) preview = withCard(previewFor(target.type, (await response.json()).data), siteOrigin, target);
    } catch {
      // Timeout or network error: serve the generic preview rather than nothing
    }
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  // Cache at Vercel's edge: previews of a lot don't need to be live to the second
  res.setHeader('Cache-Control', preview ? 'public, s-maxage=600, stale-while-revalidate=86400' : 'public, s-maxage=60');
  res.status(200).send(renderShareHtml({ siteOrigin, path, preview }));
}
