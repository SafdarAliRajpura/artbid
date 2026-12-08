import { Artwork, Auction } from '../../models/index.js';
import { AUCTION_STATUS, MEDIUMS } from '../../config/constants.js';
import { PROFILE_PUBLIC_FIELDS } from '../artwork.service.js';
import { askJson } from './model.js';

/**
 * "Ask the gallery": a sentence ("a calm blue seascape under ₹30k, ending today") becomes
 * filters (the AI reads it), then the server ranks the public artworks against them: words in
 * the title, tags, description, artist and curator's keywords, the work's main colour, its
 * price and when its auction ends.
 */

const STATUSES = ['available', 'in_auction', 'sold'];
const SORTS = ['relevance', 'price_low', 'price_high', 'ending_soon', 'newest'];

const PLAN_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['summary', 'keywords', 'mediums', 'colors', 'status', 'minPrice', 'maxPrice', 'endingWithinHours', 'sort'],
  properties: {
    summary: { type: 'string', description: 'What is being looked for, in under 12 words' },
    keywords: { type: 'array', items: { type: 'string' } },
    mediums: { type: 'array', items: { type: 'string', enum: MEDIUMS } },
    colors: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'hex'],
        properties: { name: { type: 'string' }, hex: { type: 'string' } },
      },
    },
    status: { anyOf: [{ type: 'string', enum: STATUSES }, { type: 'null' }] },
    minPrice: { anyOf: [{ type: 'integer' }, { type: 'null' }] },
    maxPrice: { anyOf: [{ type: 'integer' }, { type: 'null' }] },
    endingWithinHours: { anyOf: [{ type: 'integer' }, { type: 'null' }] },
    sort: { type: 'string', enum: SORTS },
  },
};

const PLAN_SYSTEM = `You turn a collector's request into search filters for ArtBid, an online art auction house in India (prices in rupees). Reply with:
- summary: what they're looking for, under 12 words, sentence case, no full stop ("Calm blue seascapes under ₹30,000, closing today").
- keywords: 4-12 single lowercase words to match against titles, tags, descriptions and artist names: the subjects, places, styles, moods and artist surnames asked for, each with close synonyms (a "seascape" also gives sea, ocean, waves, coast, beach). Leave out words already covered by the other filters (colours, prices, mediums, "art", "painting").
- mediums: any of ${MEDIUMS.join(', ')} only when the request names a medium or technique ("oil" or "watercolour" means painting, "photo" means photography, "woodblock" or "etching" means printmaking). A subject is not a medium: seascapes, portraits and landscapes can be any medium, so leave mediums empty for them.
- colors: up to 3 colours asked for, each with the hex of how that colour typically looks in a painting (a muted, natural shade, not a pure screen colour like #0000ff).
- status: only when they ask about it: "in_auction" for "on auction", "live", "can bid now", "available to bid"; "available" for works not yet offered; "sold" for past sales. Otherwise null.
- minPrice / maxPrice: whole rupees ("30k" = 30000, "1.5 lakh" = 150000); null if not said.
- endingWithinHours: for "ending today/tonight/soon" (24), "this week" (168) and similar; null otherwise.
- sort: relevance unless they ask for cheapest (price_low), most expensive (price_high), ending soonest (ending_soon) or newest.
If the request is not about finding art, return empty filters and a summary of "Everything in the gallery".`;

/* ---------- reading the request (kept for a while: the same words give the same filters) ---------- */

const plans = new Map();
const PLAN_TTL_MS = 30 * 60_000;

const word = (s) =>
  String(s ?? '')
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}-]/gu, '');

/** The AI's reading of the request, made safe: known values only, sensible ranges. */
function tidyPlan(raw) {
  const price = (v) => (Number.isFinite(v) && v > 0 ? Math.round(v) : null);
  let minPrice = price(raw.minPrice);
  let maxPrice = price(raw.maxPrice);
  if (minPrice && maxPrice && minPrice > maxPrice) [minPrice, maxPrice] = [maxPrice, minPrice];
  const hours = Number.isFinite(raw.endingWithinHours) ? Math.min(Math.max(raw.endingWithinHours, 1), 24 * 30) : null;
  return {
    summary:
      String(raw.summary ?? '')
        .trim()
        .slice(0, 100) || 'Everything in the gallery',
    keywords: [...new Set((raw.keywords ?? []).map(word).filter((w) => w.length >= 2))].slice(0, 16),
    mediums: [...new Set((raw.mediums ?? []).filter((m) => MEDIUMS.includes(m)))],
    colors: (raw.colors ?? [])
      .filter((c) => /^#[0-9a-f]{6}$/i.test(c?.hex ?? ''))
      .slice(0, 3)
      .map((c) => ({
        name: String(c.name ?? '')
          .toLowerCase()
          .trim()
          .slice(0, 30),
        hex: c.hex.toLowerCase(),
      })),
    status: STATUSES.includes(raw.status) ? raw.status : hours ? 'in_auction' : null,
    minPrice,
    maxPrice,
    endingWithinHours: hours,
    sort: SORTS.includes(raw.sort) ? raw.sort : 'relevance',
  };
}

export async function readRequest(q) {
  const key = q.toLowerCase().replace(/\s+/g, ' ').trim();
  const kept = plans.get(key);
  if (kept && Date.now() - kept.at < PLAN_TTL_MS) return kept.plan;
  const raw = await askJson({
    label: 'search',
    system: PLAN_SYSTEM,
    content: [{ text: q }],
    schema: PLAN_SCHEMA,
    effort: 'minimal',
    maxTokens: 2000,
  });
  const plan = tidyPlan(raw);
  plans.set(key, { plan, at: Date.now() });
  if (plans.size > 300) plans.delete(plans.keys().next().value);
  return plan;
}

/* ---------- ranking ---------- */

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** Colour → OKLab, where straight-line distance is close to how different two colours look. */
export function oklab(hex) {
  const lin = rgb(hex).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const [r, g, b] = lin;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787995 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** Colour → [lightness, chroma, hue in degrees] (OKLCh). */
export function oklch(hex) {
  const [l, a, b] = oklab(hex);
  return [l, Math.hypot(a, b), ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360];
}

const NEUTRAL = 0.04; // below this chroma a colour reads as grey, black or white
const HUE_SPAN = 32; // degrees either side that still read as the same colour name

/**
 * How closely a work's tone matches a wanted colour, 0 (not at all) to 1. Colour names are
 * hues: "blue" is any clearly blue tone, muted or bright, dark or light. Black, white and grey
 * match on lightness among the near-greys.
 */
export function colourCloseness(tone, wanted) {
  const [lt, ct, ht] = oklch(tone);
  const [lw, cw, hw] = oklch(wanted);
  if (cw < NEUTRAL) return ct < NEUTRAL * 1.75 ? Math.max(0, 1 - Math.abs(lt - lw) / 0.4) : 0;
  if (ct < NEUTRAL * 0.75) return 0;
  const apart = Math.min(Math.abs(ht - hw), 360 - Math.abs(ht - hw));
  return Math.max(0, 1 - apart / HUE_SPAN);
}

export function colourDistance(a, b) {
  const [la, aa, ba] = oklab(a);
  const [lb, ab, bb] = oklab(b);
  // lightness matters less than hue here: "blue" means any blue, dark or light
  return Math.hypot((la - lb) * 0.5, aa - ab, ba - bb);
}

/** How well one artwork matches: a score and the reasons, or null if it doesn't. */
export function scoreArtwork(work, plan) {
  const fields = [
    [work.title, 3],
    [work.profile?.displayName, 3],
    [(work.curatorNote?.keywords ?? []).join(' '), 2.5],
    [(work.tags ?? []).join(' '), 2],
    [work.description, 1],
  ].map(([text, weight]) => [String(text ?? '').toLowerCase(), weight]);

  let score = 0;
  const matched = [];
  for (const kw of plan.keywords) {
    // a word's start, plurals folded in: "waves" finds "Wave", "sea" finds "seascape"
    const stem = kw.length > 4 ? kw.replace(/(es|s)$/, '') : kw;
    // keywords are letters, digits and hyphens only (see word()), so they're safe in a pattern
    const pattern = new RegExp(`(^|[^\\p{L}\\p{N}])${stem}`, 'u');
    const best = Math.max(0, ...fields.filter(([text]) => pattern.test(text)).map(([, w]) => w));
    if (best) {
      score += best;
      matched.push(kw);
    }
  }

  // its main colours: the curator's palette when there is one, else the colour of the image
  const tones = [...(work.curatorNote?.palette ?? []).map((c) => c.hex), work.images?.[0]?.color].filter(Boolean);
  const colours = [];
  for (const colour of plan.colors) {
    const closest = Math.max(0, ...tones.map((t) => colourCloseness(t, colour.hex)));
    if (closest > 0) {
      score += 1 + 2 * closest;
      colours.push(colour.name);
    }
  }

  const wanted = plan.keywords.length + plan.colors.length;
  if (wanted && !score) return null;
  return { score, matched, colours };
}

/** The price a collector would see: the live bid, the opening bid, or what it sold for. */
const priceOf = (lot) =>
  lot ? (lot.status === AUCTION_STATUS.SCHEDULED ? lot.startingPrice : lot.currentPrice) : null;

/** Runs a plan against the gallery: the best 24 public artworks, with why each one matched. */
export async function runPlan(plan, { now = new Date(), limit = 24 } = {}) {
  const filter = { hidden: { $ne: true } };
  if (plan.mediums.length) filter.medium = { $in: plan.mediums };
  if (plan.status) filter.status = plan.status;

  const works = await Artwork.find(filter)
    .select('+curatorNote')
    .sort({ createdAt: -1 })
    .limit(1000)
    .populate('profile', PROFILE_PUBLIC_FIELDS);

  const lots = await Auction.aggregate([
    { $match: { artwork: { $in: works.map((w) => w._id) }, status: { $ne: AUCTION_STATUS.CANCELLED } } },
    { $sort: { createdAt: -1 } },
    {
      $group: {
        _id: '$artwork',
        id: { $first: '$_id' },
        status: { $first: '$status' },
        startingPrice: { $first: '$startingPrice' },
        currentPrice: { $first: '$currentPrice' },
        endTime: { $first: '$endTime' },
      },
    },
  ]);
  const lotOf = new Map(lots.map((l) => [String(l._id), l]));
  const until = plan.endingWithinHours ? new Date(now.getTime() + plan.endingWithinHours * 3_600_000) : null;

  const hits = [];
  for (const work of works) {
    const lot = lotOf.get(String(work._id));
    const price = priceOf(lot);
    if ((plan.minPrice || plan.maxPrice) && price == null) continue;
    if (plan.minPrice && price < plan.minPrice) continue;
    if (plan.maxPrice && price > plan.maxPrice) continue;
    if (until && !(lot?.status === AUCTION_STATUS.LIVE && lot.endTime > now && lot.endTime <= until)) continue;
    const match = scoreArtwork(work, plan);
    if (!match) continue;
    hits.push({ work, lot, price, ...match });
  }

  const by = {
    relevance: (a, b) => b.score - a.score,
    price_low: (a, b) => (a.price ?? Infinity) - (b.price ?? Infinity),
    price_high: (a, b) => (b.price ?? -1) - (a.price ?? -1),
    ending_soon: (a, b) => (a.lot?.endTime ?? Infinity) - (b.lot?.endTime ?? Infinity),
    newest: (a, b) => b.work.createdAt - a.work.createdAt,
  };
  hits.sort((a, b) => by[plan.sort](a, b) || b.score - a.score);

  return {
    total: hits.length,
    items: hits.slice(0, limit).map(({ work, lot, price, matched, colours }) => {
      const { curatorNote, ...json } = work.toJSON();
      return {
        ...json,
        match: {
          words: matched.slice(0, 4),
          colours,
          mood: curatorNote?.mood ?? '',
          price,
          auction: lot ? { id: String(lot.id), status: lot.status, endTime: lot.endTime } : null,
        },
      };
    }),
  };
}

/**
 * Filters the AI may have guessed rather than been given, set aside one at a time (in this
 * order) when nothing matches everything. Words and prices are what people actually typed, so
 * those stay.
 */
const LOOSEN = [
  (p) => (p.status && !p.endingWithinHours ? { ...p, status: null } : null),
  (p) => (p.mediums.length ? { ...p, mediums: [] } : null),
  (p) => (p.colors.length && p.keywords.length ? { ...p, colors: [] } : null),
];

/** POST /api/ai/search. `asked` is the AI's full reading; `plan` is what was used. */
export async function askTheGallery(q) {
  const asked = await readRequest(q);
  let plan = asked;
  let found = await runPlan(plan);
  for (const loosen of LOOSEN) {
    if (found.total) break;
    const looser = loosen(plan);
    if (!looser) continue;
    plan = looser;
    found = await runPlan(plan);
  }
  return { query: q, asked, plan, total: found.total, items: found.items };
}
