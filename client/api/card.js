import { cardResponse } from './_card.js';

const API_ORIGIN = (process.env.API_ORIGIN || 'https://artbid-api.onrender.com').replace(/\/$/, '');

/** GET /api/card?type=artworks|auctions&id=…&format=og|story → a designed PNG of the lot. */
export default async function handler(req, res) {
  const siteOrigin = `https://${req.headers['x-forwarded-host'] ?? req.headers.host}`;
  try {
    const { body, headers } = await cardResponse({ query: req.query ?? {}, siteOrigin, apiOrigin: API_ORIGIN });
    for (const [key, value] of Object.entries(headers)) res.setHeader(key, value);
    res.status(200).send(body);
  } catch (err) {
    console.error('share card failed', err);
    // The static preview image beats a broken one
    res.setHeader('Cache-Control', 'public, s-maxage=60');
    res.redirect(302, '/og-default.png');
  }
}
