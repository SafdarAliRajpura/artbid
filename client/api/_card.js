/**
 * Share cards: designed PNGs of an artwork or auction, laid out by satori and drawn by resvg.
 * - "og" (1200×630) is the link preview chat apps and social networks show.
 * - "story" (1080×1920) is for WhatsApp status and Instagram stories, from the Share sheet.
 * The card states only public facts (status, price, dates), so anyone may make one for any lot.
 * Used by api/card.js on Vercel and by the Vite dev server locally. (Files starting with "_" are
 * not Vercel functions.)
 */
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import satori from 'satori';
import { Resvg, initWasm } from '@resvg/resvg-wasm';

export const CARD_SIZES = { og: { width: 1200, height: 630 }, story: { width: 1080, height: 1920 } };

const OBJECT_ID = /^[a-f\d]{24}$/i;
const API_TIMEOUT_MS = 6000;
const IMAGE_TIMEOUT_MS = 6000;

const INK = '#0b0b0d';
const PAPER = '#f3eee3';
const MUTED = '#a89f8e';
const SUBTLE = '#918979';
const GOLD = '#c9a24d';
const FRAME = 'linear-gradient(135deg, #e9cf8f, #c9a24d 35%, #85672c 68%, #c9a24d)';
const TONES = { live: '#f06a6e', info: '#7c9cc9', sold: GOLD, accent: GOLD, muted: SUBTLE };

const MEDIUMS = {
  'digital-painting': 'Digital painting',
  painting: 'Painting',
  printmaking: 'Printmaking',
  illustration: 'Illustration',
  '3d': '3D',
  photography: 'Photography',
  generative: 'Generative',
  'pixel-art': 'Pixel art',
  'mixed-media': 'Mixed media',
  other: 'Other',
};

/** `{ type, id, format, api }` from the query string, or null for anything unexpected. */
export function parseCardQuery({ type, id, format } = {}) {
  if (type !== 'artworks' && type !== 'auctions') return null;
  if (!OBJECT_ID.test(String(id ?? ''))) return null;
  return { type, id: String(id), format: format === 'story' ? 'story' : 'og', api: `/api/${type}/${id}` };
}

const clip = (text = '', max) => {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
};

export const rupees = (n) => `₹${Math.round(Number(n ?? 0)).toLocaleString('en-IN')}`;

const istParts = (date, options) =>
  Object.fromEntries(
    new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', ...options })
      .formatToParts(new Date(date))
      .map((p) => [p.type, p.value])
  );

/** "15 Dec · 9:00 pm IST" */
export function istMoment(date) {
  const p = istParts(date, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
  return `${p.day} ${p.month} · ${p.hour}:${p.minute} ${String(p.dayPeriod ?? '').toLowerCase()} IST`;
}

/** "14 Dec 2026" */
export function istDay(date) {
  const p = istParts(date, { day: 'numeric', month: 'short', year: 'numeric' });
  return `${p.day} ${p.month} ${p.year}`;
}

/** "Painting · 2024 · 60 × 90 cm" (pixel sizes of digital work aren't worth a line). */
function detailLine(artwork = {}) {
  const d = artwork.dimensions;
  const size = d?.width && d?.height && d.unit && d.unit !== 'px' ? `${d.width} × ${d.height} ${d.unit}` : null;
  return [MEDIUMS[artwork.medium] ?? null, artwork.year, size].filter(Boolean).join(' · ');
}

/** What the card says about an auction (its artwork may come separately, from the artwork page). */
function auctionModel(auction, artwork = auction.artwork ?? {}, profile = auction.profile) {
  const image = artwork.coverImage ?? artwork.images?.[0] ?? null;
  const base = {
    title: artwork.title || 'Artwork',
    artist: profile?.displayName ?? '',
    image,
    color: image?.color ?? null,
    detail: detailLine(artwork),
  };
  if (auction.status === 'live') {
    return {
      ...base,
      tone: 'live',
      eyebrow: 'Live auction',
      priceLabel: auction.bidCount ? 'Current bid' : 'Opening bid',
      price: auction.bidCount ? auction.currentPrice : auction.startingPrice,
      when: `Closes ${istMoment(auction.endTime)}`,
      cta: 'Bid live on',
    };
  }
  if (auction.status === 'scheduled') {
    return {
      ...base,
      tone: 'info',
      eyebrow: 'Upcoming auction',
      priceLabel: 'Opening bid',
      price: auction.startingPrice,
      when: `Opens ${istMoment(auction.startTime)}`,
      cta: 'Save the date on',
    };
  }
  if (auction.status === 'ended' && auction.winner) {
    return {
      ...base,
      tone: 'sold',
      eyebrow: 'Hammer down',
      priceLabel: 'Sold for',
      price: auction.currentPrice,
      when: `Sold at auction · ${istDay(auction.endedAt ?? auction.endTime)}`,
      cta: 'See the result on',
    };
  }
  return {
    ...base,
    tone: 'muted',
    eyebrow: auction.status === 'cancelled' ? 'Auction cancelled' : 'Auction closed',
    priceLabel: null,
    price: null,
    when: base.detail,
    cta: 'Discover more on',
  };
}

/** The card's content from an API record (`type` is "artworks" or "auctions"). */
export function cardModel(type, data) {
  if (!data) return null;
  if (type === 'auctions') return auctionModel(data);

  // An artwork: while it's under the hammer (or just sold), the card follows its auction
  const auction = data.latestAuction;
  if (auction && (auction.status === 'live' || auction.status === 'scheduled' || (auction.status === 'ended' && auction.winner && data.status === 'sold'))) {
    return auctionModel(auction, data, data.profile);
  }
  const image = data.coverImage ?? data.images?.[0] ?? null;
  return {
    title: data.title || 'Artwork',
    artist: data.profile?.displayName ?? '',
    image,
    color: image?.color ?? null,
    detail: detailLine(data),
    tone: data.status === 'sold' ? 'sold' : 'accent',
    eyebrow: data.status === 'sold' ? 'Sold' : 'Original artwork',
    priceLabel: null,
    price: null,
    when: detailLine(data),
    cta: 'View on',
  };
}

/** The card for a link we couldn't resolve: still on-brand, never broken. */
export const fallbackModel = () => ({
  title: 'Original art, won in real time.',
  artist: '',
  image: null,
  color: null,
  detail: '',
  tone: 'accent',
  eyebrow: 'Live art auctions',
  priceLabel: null,
  price: null,
  when: 'Discover independent artists and bid on original work.',
  cta: 'Step inside',
});

/**
 * JPEG/PNG URL for `image` at `width` (the renderer reads neither WebP nor AVIF).
 * Cloudinary converts on the fly; picsum is already JPEG; local uploads are made absolute.
 */
export function cardImageUrl(image, width, apiOrigin = '') {
  const url = typeof image === 'string' ? image : image?.url;
  if (!url) return null;
  const cloud = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/.exec(url);
  if (cloud) return `${cloud[1]}f_jpg,q_82,c_limit,w_${Math.round(width)}/${cloud[2]}`;
  if (url.startsWith('/')) return `${apiOrigin}${url}`;
  return url;
}

/** The image as a data: URL, or null when it can't be fetched in time (the card still renders). */
async function imageData(url) {
  if (!url) return null;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS) });
    const type = response.headers.get('content-type') ?? '';
    if (!response.ok || !/^image\/(jpeg|png)/.test(type)) return null;
    return `data:${type.split(';')[0]};base64,${Buffer.from(await response.arrayBuffer()).toString('base64')}`;
  } catch {
    return null;
  }
}

/** The API record behind a card, or null when the API is slow, asleep or says no. */
export async function fetchCardData(apiOrigin, query) {
  try {
    const response = await fetch(`${apiOrigin}${query.api}`, { signal: AbortSignal.timeout(API_TIMEOUT_MS) });
    if (!response.ok) return null;
    return (await response.json()).data ?? null;
  } catch {
    return null;
  }
}

// ── drawing ───────────────────────────────────────────────────────────────────────────────────

/** A satori element without JSX (Vercel bundles this file as plain JS). */
const h = (type, style, ...children) => ({ type, props: { style, children: children.flat().filter((c) => c != null && c !== false && c !== '') } });

/** Fit `image` inside a `box` × `boxHeight` area, keeping its shape. */
function fit(image, box, boxHeight) {
  const w = image?.width;
  const ht = image?.height;
  if (!w || !ht) return { width: box, height: boxHeight };
  const scale = Math.min(box / w, boxHeight / ht);
  return { width: Math.round(w * scale), height: Math.round(ht * scale) };
}

function wordmark(size) {
  return h(
    'div',
    { display: 'flex', alignItems: 'baseline', fontFamily: 'Cormorant', fontWeight: 600, fontSize: size, color: PAPER, letterSpacing: -0.5 },
    h('span', {}, 'Art'),
    h('span', { fontStyle: 'italic', color: GOLD }, 'Bid')
  );
}

/** The artwork in a gilt frame with a dark mat; an empty frame if the picture didn't load. */
function framed(src, size) {
  const picture = src
    ? { type: 'img', props: { src, width: size.width, height: size.height, style: { width: size.width, height: size.height, objectFit: 'cover' } } }
    : h('div', { display: 'flex', width: size.width, height: size.height, background: '#16161b' });
  return h(
    'div',
    { display: 'flex', padding: 12, backgroundImage: FRAME },
    h('div', { display: 'flex', padding: 10, background: '#0e0e11' }, picture)
  );
}

function eyebrow(model, size) {
  const color = TONES[model.tone] ?? GOLD;
  return h(
    'div',
    { display: 'flex', alignItems: 'center', gap: size * 0.6, fontFamily: 'Inter', fontWeight: 600, fontSize: size, letterSpacing: size * 0.18, textTransform: 'uppercase', color },
    model.tone === 'live' ? h('div', { display: 'flex', width: size * 0.6, height: size * 0.6, borderRadius: 999, background: color }) : null,
    model.eyebrow
  );
}

function priceBlock(model, labelSize, valueSize) {
  if (model.price == null) return null;
  return h(
    'div',
    { display: 'flex', flexDirection: 'column', gap: 4 },
    h('div', { display: 'flex', fontFamily: 'Inter', fontWeight: 500, fontSize: labelSize, letterSpacing: labelSize * 0.16, textTransform: 'uppercase', color: SUBTLE }, model.priceLabel),
    h('div', { display: 'flex', fontFamily: 'Inter', fontWeight: 600, fontSize: valueSize, color: GOLD, letterSpacing: -1 }, rupees(model.price))
  );
}

const glow = (color, at) =>
  color ? `radial-gradient(circle at ${at}, ${color}66 0%, ${color}22 35%, transparent 70%)` : `radial-gradient(circle at ${at}, rgba(201,162,77,0.18) 0%, transparent 65%)`;

/** The full canvas with the ambient glow; content goes in a padded box inside it. */
const canvas = (format, color, at, inner) =>
  h('div', { display: 'flex', ...CARD_SIZES[format], background: INK, backgroundImage: glow(color, at), color: PAPER }, inner);

function ogTree(model, src, host) {
  const size = fit(model.image, 470, 470);
  return canvas(
    'og',
    model.color,
    '22% 50%',
    h(
      'div',
      { display: 'flex', flex: 1, padding: 56 },
      h('div', { display: 'flex', width: 500, alignItems: 'center', justifyContent: 'center' }, model.image ? framed(src, size) : wordmark(150)),
      h(
        'div',
        { display: 'flex', flex: 1, flexDirection: 'column', justifyContent: 'space-between', paddingLeft: 52 },
        model.image ? wordmark(44) : h('div', { display: 'flex' }),
        h(
          'div',
          { display: 'flex', flexDirection: 'column', gap: 14 },
          eyebrow(model, 20),
          h('div', { display: 'flex', fontFamily: 'Cormorant', fontWeight: 600, fontSize: 60, lineHeight: 1.04, wordBreak: 'break-word' }, clip(model.title, 60)),
          model.artist ? h('div', { display: 'flex', fontFamily: 'Inter', fontWeight: 500, fontSize: 26, color: MUTED }, `by ${clip(model.artist, 40)}`) : null
        ),
        h(
          'div',
          { display: 'flex', flexDirection: 'column', gap: 12 },
          priceBlock(model, 17, 46),
          model.when ? h('div', { display: 'flex', fontFamily: 'Inter', fontWeight: 500, fontSize: 22, color: MUTED }, model.when) : null,
          h('div', { display: 'flex', fontFamily: 'Inter', fontWeight: 500, fontSize: 18, color: SUBTLE }, `${model.cta} ${host}`)
        )
      )
    )
  );
}

function storyTree(model, src, host) {
  const size = fit(model.image, 820, 860);
  return canvas(
    'story',
    model.color,
    '50% 34%',
    h(
      'div',
      { display: 'flex', flex: 1, flexDirection: 'column', alignItems: 'center', paddingTop: 90, paddingBottom: 100, paddingLeft: 90, paddingRight: 90 },
      wordmark(64),
      h('div', { display: 'flex', flex: 1, alignItems: 'center', justifyContent: 'center' }, model.image ? framed(src, size) : null),
      h(
        'div',
        { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18, textAlign: 'center' },
        eyebrow(model, 26),
        h('div', { display: 'flex', justifyContent: 'center', maxWidth: 900, fontFamily: 'Cormorant', fontWeight: 600, fontSize: 82, lineHeight: 1.04, textAlign: 'center', wordBreak: 'break-word' }, clip(model.title, 70)),
        model.artist ? h('div', { display: 'flex', fontFamily: 'Inter', fontWeight: 500, fontSize: 34, color: MUTED }, `by ${clip(model.artist, 40)}`) : null,
        h('div', { display: 'flex', width: 120, height: 2, background: GOLD, opacity: 0.6, marginTop: 22, marginBottom: 10 }),
        h('div', { display: 'flex', flexDirection: 'column', alignItems: 'center' }, priceBlock(model, 22, 72)),
        model.when ? h('div', { display: 'flex', fontFamily: 'Inter', fontWeight: 500, fontSize: 30, color: MUTED, marginTop: 6 }, model.when) : null,
        h('div', { display: 'flex', fontFamily: 'Inter', fontWeight: 500, fontSize: 28, color: SUBTLE, marginTop: 34 }, `${model.cta} ${host}`)
      )
    )
  );
}

// ── fonts and rendering ──────────────────────────────────────────────────────────────────────

// satori ignores a second file under the same name, but falls back to other names for glyphs a
// font lacks: so the latin-ext files (₹, ō, ł…) get names of their own.
const FONT_FILES = [
  ['Cormorant', 600, 'normal', 'cormorant-garamond-latin-600-normal.woff'],
  ['Cormorant', 600, 'italic', 'cormorant-garamond-latin-600-italic.woff'],
  ['Inter', 500, 'normal', 'inter-latin-500-normal.woff'],
  ['Inter', 600, 'normal', 'inter-latin-600-normal.woff'],
  ['CormorantExt', 600, 'normal', 'cormorant-garamond-latin-ext-600-normal.woff'],
  ['InterExt', 500, 'normal', 'inter-latin-ext-500-normal.woff'],
];

let fonts;
/** The card fonts (SIL Open Font License, see api/_fonts), read once per instance. */
export function loadCardFonts() {
  fonts ??= Promise.all(
    FONT_FILES.map(async ([name, weight, style, file]) => ({ name, weight, style, data: await readFile(new URL(`./_fonts/${file}`, import.meta.url)) }))
  ).catch((err) => {
    fonts = undefined; // try again next time
    throw err;
  });
  return fonts;
}

let resvgReady;
/** The PNG encoder's WebAssembly, loaded once per instance (vercel.json ships the file). */
function loadResvg() {
  resvgReady ??= readFile(createRequire(import.meta.url).resolve('@resvg/resvg-wasm/index_bg.wasm'))
    .then((wasm) => initWasm(wasm))
    .catch((err) => {
      if (!/already (been )?initiali[sz]ed/i.test(String(err?.message))) {
        resvgReady = undefined;
        throw err;
      }
    });
  return resvgReady;
}

/** The PNG for `model`. */
export async function renderCard({ model, format, siteOrigin, apiOrigin }) {
  const { width, height } = CARD_SIZES[format] ?? CARD_SIZES.og;
  const imageWidth = format === 'story' ? 1000 : 960;
  const [src, fontList] = await Promise.all([imageData(cardImageUrl(model.image, imageWidth, apiOrigin)), loadCardFonts(), loadResvg()]);
  const host = new URL(siteOrigin).host;
  const tree = format === 'story' ? storyTree(model, src, host) : ogTree(model, src, host);
  const svg = await satori(tree, { width, height, fonts: fontList });
  return Buffer.from(new Resvg(svg, { fitTo: { mode: 'original' } }).render().asPng());
}

/**
 * Everything a card request needs: `{ body, headers }`. Unknown or unreachable lots get the
 * on-brand fallback card (briefly cached), so a link preview never shows a broken image.
 */
export async function cardResponse({ query, siteOrigin, apiOrigin }) {
  const parsed = parseCardQuery(query);
  const data = parsed ? await fetchCardData(apiOrigin, parsed) : null;
  const model = parsed && data ? cardModel(parsed.type, data) : null;
  const format = parsed?.format ?? (query?.format === 'story' ? 'story' : 'og');
  const body = await renderCard({ model: model ?? fallbackModel(), format, siteOrigin, apiOrigin });
  // A live lot's price moves, so its card is refreshed every few minutes; settled ones keep longer
  const cache = !model
    ? 'public, s-maxage=60'
    : model.tone === 'live'
      ? 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600'
      : 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400';
  return { body, headers: { 'Content-Type': 'image/png', 'Cache-Control': cache } };
}
