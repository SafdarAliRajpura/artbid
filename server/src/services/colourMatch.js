import { Artwork } from '../models/index.js';
import { colourDistance } from '../utils/colour.js';
import { PROFILE_PUBLIC_FIELDS, withAuctionInfo } from './artwork.service.js';

/**
 * Colour Match: public artworks ranked by how strongly they carry the colours asked for (a
 * swatch, a picked colour, or the colours of a photo of the reader's wall). A colour counts for
 * more the more of the picture it covers. The collection is small enough to rank in memory.
 */

export const MATCH_RADIUS = 0.15; // OKLab distance at which a tone stops counting as the colour
const HIT = 0.28; // a per-colour score at or above this means "has this colour"

/** The work's colours: its palette, or (until the background job reaches it) its main tone. */
export function tonesOf(work) {
  if (work.palette?.length) return work.palette;
  const tone = work.images?.[0]?.color;
  return tone ? [{ hex: tone, weight: 0.4 }] : [];
}

/**
 * How well a set of tones carries the wanted colours: a score from 0 to 1, and for each wanted
 * colour it has, the tone that matched it.
 */
export function colourMatch(tones, wanted) {
  let total = 0;
  const hits = [];
  for (const hex of wanted) {
    let best = 0;
    let closest = null;
    for (const tone of tones) {
      const closeness = Math.max(0, 1 - colourDistance(tone.hex, hex) / MATCH_RADIUS);
      const score = closeness * (0.35 + 0.65 * Math.sqrt(tone.weight ?? 0));
      if (score > best) [best, closest] = [score, tone.hex];
    }
    total += best;
    if (best >= HIT) hits.push({ wanted: hex, hex: closest });
  }
  return { score: Math.round((total / wanted.length) * 1000) / 1000, hits };
}

export async function findByColour({ colours, medium, status, limit = 24 }) {
  const filter = { hidden: { $ne: true } };
  if (medium) filter.medium = { $in: medium };
  if (status) filter.status = { $in: status };

  // with several colours, a work must carry at least half of them (two of three, one of two)
  const needed = Math.ceil(colours.length / 2);
  const works = await Artwork.find(filter).select('palette images.color createdAt').lean();
  const ranked = works
    .map((work) => ({ id: String(work._id), createdAt: work.createdAt, ...colourMatch(tonesOf(work), colours) }))
    .filter((m) => m.hits.length >= needed)
    .sort((a, b) => b.score - a.score || b.createdAt - a.createdAt);

  const top = ranked.slice(0, limit);
  const docs = await Artwork.find({ _id: { $in: top.map((m) => m.id) } })
    .select('-process')
    .populate('profile', PROFILE_PUBLIC_FIELDS);
  const byId = new Map(docs.map((doc) => [doc.id, doc]));
  const ordered = top.map((m) => byId.get(m.id)).filter(Boolean);
  const withInfo = await withAuctionInfo(ordered);

  const matchOf = new Map(top.map((m) => [m.id, m]));
  const items = withInfo.map((item) => {
    const json = typeof item.toJSON === 'function' ? item.toJSON() : item;
    const { score, hits } = matchOf.get(json.id);
    return { ...json, colourMatch: { score, hits } };
  });
  return { items, total: ranked.length };
}
