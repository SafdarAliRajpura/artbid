/** GET /sitemap.xml (rewritten here): public pages plus current artworks, auctions and artists. */
import { EXHIBITIONS } from '../src/features/exhibitions/exhibitions.js';

const API_ORIGIN = (process.env.API_ORIGIN || 'https://artbid-api.onrender.com').replace(/\/$/, '');
const TIMEOUT_MS = 8000;

const STATIC_PATHS = [
  '/',
  '/artworks',
  '/auctions',
  '/exhibitions',
  '/virtual-gallery',
  ...EXHIBITIONS.map((e) => `/exhibitions/${e.slug}`),
  '/about',
  '/how-it-works',
  '/terms',
  '/privacy',
  '/refunds',
  '/delivery',
  '/contact',
];

async function list(path) {
  try {
    const response = await fetch(`${API_ORIGIN}${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    return response.ok ? ((await response.json()).data ?? []) : [];
  } catch {
    return [];
  }
}

const escapeXml = (value) => String(value).replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]);

export function buildSitemap(siteOrigin, { artworks = [], auctions = [], artists = [] }) {
  const entries = [
    ...STATIC_PATHS.map((path) => ({ path })),
    ...artworks.map((a) => ({ path: `/artworks/${a.id}`, lastmod: a.updatedAt })),
    ...auctions.map((a) => ({ path: `/auctions/${a.id}`, lastmod: a.updatedAt })),
    ...artists.map((a) => ({ path: `/artists/${a.slug}`, lastmod: a.updatedAt })),
  ];
  const urls = entries
    .map(({ path, lastmod }) => {
      const date = lastmod ? `<lastmod>${new Date(lastmod).toISOString().slice(0, 10)}</lastmod>` : '';
      return `  <url><loc>${escapeXml(siteOrigin + path)}</loc>${date}</url>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export default async function handler(req, res) {
  const siteOrigin = `https://${req.headers['x-forwarded-host'] ?? req.headers.host}`;
  const [artworks, live, scheduled, ended, artists] = await Promise.all([
    list('/api/artworks?limit=48'),
    list('/api/auctions?status=live&limit=48'),
    list('/api/auctions?status=scheduled&limit=48'),
    list('/api/auctions?status=ended&limit=48'),
    list('/api/artists?limit=50'),
  ]);

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.status(200).send(buildSitemap(siteOrigin, { artworks, auctions: [...live, ...scheduled, ...ended], artists }));
}
