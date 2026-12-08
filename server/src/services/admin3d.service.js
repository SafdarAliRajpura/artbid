import { Auction, Bid, Payment, User } from '../models/index.js';
import { AUCTION_STATUS, PAYMENT_STATUS } from '../config/constants.js';

/**
 * Data for the dashboard's 3D views: the bid constellation, the bid lights (when people bid), the
 * auction clock and the money flow. Shapes are small and ready to draw.
 */

const DAY_MS = 86_400_000;
const TZ = 'Asia/Kolkata';
const PAID = [PAYMENT_STATUS.PAID, PAYMENT_STATUS.PARTIALLY_REFUNDED, PAYMENT_STATUS.REFUNDED];

const imageOf = (artwork) => {
  const image = artwork?.images?.[0];
  return image ? { url: image.url, width: image.width, height: image.height } : null;
};

/* ---------- bid constellation ---------- */

const MAX_COLLECTORS = 60;

export async function constellation({ days = 7, now = new Date() } = {}) {
  const from = new Date(now.getTime() - days * DAY_MS);
  const pairs = await Bid.aggregate([
    { $match: { createdAt: { $gte: from } } },
    {
      $group: {
        _id: { bidder: '$bidder', auction: '$auction' },
        bids: { $sum: 1 },
        top: { $max: '$amount' },
        last: { $max: '$createdAt' },
      },
    },
  ]);

  // the busiest collectors, and only the lots they touched
  const perCollector = new Map();
  for (const p of pairs) {
    const id = String(p._id.bidder);
    perCollector.set(id, (perCollector.get(id) ?? 0) + p.bids);
  }
  const keep = new Set(
    [...perCollector.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, MAX_COLLECTORS)
      .map(([id]) => id)
  );
  const kept = pairs.filter((p) => keep.has(String(p._id.bidder)));
  const auctionIds = [...new Set(kept.map((p) => String(p._id.auction)))];

  const [users, auctions] = await Promise.all([
    User.find({ _id: { $in: [...keep] } })
      .select('name avatarUrl createdAt isActive')
      .lean(),
    Auction.find({ _id: { $in: auctionIds } })
      .select('artwork profile artist status currentPrice bidCount')
      .populate('artwork', 'title images')
      .populate('profile', 'displayName')
      .lean(),
  ]);
  const auctionById = new Map(auctions.map((a) => [String(a._id), a]));

  const collectors = users.map((u) => {
    const id = String(u._id);
    const mine = kept.filter((p) => String(p._id.bidder) === id);
    const bids = mine.reduce((sum, p) => sum + p.bids, 0);
    const artists = new Set(mine.map((p) => String(auctionById.get(String(p._id.auction))?.artist ?? '')));
    const flags = [];
    // every bid on one artist's lots, several times over: worth a look (shill bidding)
    if (bids >= 3 && artists.size === 1) flags.push('one-artist');
    // a brand-new account bidding hard straight away
    if (now - new Date(u.createdAt) < DAY_MS && bids >= 5) flags.push('new-and-busy');
    return {
      id,
      name: u.name,
      avatarUrl: u.avatarUrl,
      bids,
      lots: mine.length,
      joinedAt: u.createdAt,
      active: u.isActive,
      flags,
    };
  });

  return {
    days,
    collectors: collectors.sort((a, b) => b.bids - a.bids),
    lots: auctions.map((a) => ({
      id: String(a._id),
      title: a.artwork?.title ?? 'Artwork',
      image: imageOf(a.artwork),
      artist: a.profile?.displayName ?? '',
      artistId: String(a.artist),
      status: a.status,
      price: a.currentPrice,
      bids: a.bidCount,
    })),
    links: kept.map((p) => ({
      collector: String(p._id.bidder),
      lot: String(p._id.auction),
      bids: p.bids,
      top: p.top,
      last: p.last,
    })),
  };
}

/* ---------- bid landscape: when people bid ---------- */

export async function bidHeatmap({ days = 30, now = new Date() } = {}) {
  const from = new Date(now.getTime() - days * DAY_MS);
  const rows = await Bid.aggregate([
    { $match: { createdAt: { $gte: from } } },
    {
      $group: {
        _id: {
          day: { $isoDayOfWeek: { date: '$createdAt', timezone: TZ } },
          hour: { $hour: { date: '$createdAt', timezone: TZ } },
        },
        count: { $sum: 1 },
      },
    },
  ]);
  // grid[day][hour], day 0 = Monday
  const grid = Array.from({ length: 7 }, () => Array(24).fill(0));
  for (const r of rows) grid[r._id.day - 1][r._id.hour] = r.count;
  let busiest = null;
  let total = 0;
  grid.forEach((hours, day) =>
    hours.forEach((count, hour) => {
      total += count;
      if (count && (!busiest || count > busiest.count)) busiest = { day, hour, count };
    })
  );
  return { days, grid, max: busiest?.count ?? 0, total, busiest };
}

/* ---------- auction clock ---------- */

/**
 * The lots the auction clock shows: every live one, those opening within `ahead` days, and those
 * that closed in the last `back` days. Cancelled lots stay off the clock.
 */
export async function auctionClock({ back = 1, ahead = 7, now = new Date(), limit = 90 } = {}) {
  const auctions = await Auction.find({
    $or: [
      { status: AUCTION_STATUS.LIVE },
      { status: AUCTION_STATUS.SCHEDULED, startTime: { $lte: new Date(now.getTime() + ahead * DAY_MS) } },
      { status: AUCTION_STATUS.ENDED, endTime: { $gte: new Date(now.getTime() - back * DAY_MS) } },
    ],
  })
    .sort({ endTime: 1 })
    .limit(limit)
    .select('artwork profile status startTime endTime startingPrice currentPrice bidCount winner')
    .populate('artwork', 'title images')
    .populate('profile', 'displayName')
    .lean();
  return {
    now,
    items: auctions.map((a) => ({
      id: String(a._id),
      title: a.artwork?.title ?? 'Artwork',
      image: imageOf(a.artwork),
      artist: a.profile?.displayName ?? '',
      status: a.status,
      startTime: a.startTime,
      endTime: a.endTime,
      price: a.status === AUCTION_STATUS.SCHEDULED ? a.startingPrice : a.currentPrice,
      bids: a.bidCount,
      sold: a.status === AUCTION_STATUS.ENDED && Boolean(a.winner),
    })),
  };
}

/* ---------- money flow: collectors → artworks → artists ---------- */

export async function moneyFlow({ days = 30, now = new Date() } = {}) {
  const from = new Date(now.getTime() - days * DAY_MS);
  const payments = await Payment.find({ paidAt: { $gte: from }, duplicate: false, status: { $in: PAID } })
    .populate('buyer', 'name avatarUrl')
    .populate('seller', 'name avatarUrl')
    .populate('artwork', 'title images')
    .lean();

  const collectors = new Map();
  const artworks = new Map();
  const artists = new Map();
  const add = (map, id, fields, amount) => {
    const node = map.get(id) ?? { id, total: 0, ...fields };
    node.total += amount;
    map.set(id, node);
  };
  const flows = payments.map((p) => {
    const amount = p.amount / 100;
    const refunded = p.amountRefunded / 100;
    const collector = String(p.buyer?._id ?? 'unknown');
    const artwork = String(p.artwork?._id ?? 'unknown');
    const artist = String(p.seller?._id ?? 'unknown');
    add(collectors, collector, { name: p.buyer?.name ?? 'Collector' }, amount);
    add(artworks, artwork, { title: p.artwork?.title ?? 'Artwork', image: imageOf(p.artwork) }, amount);
    add(artists, artist, { name: p.seller?.name ?? 'Artist' }, amount);
    return {
      id: String(p._id),
      auctionId: String(p.auction),
      collector,
      artwork,
      artist,
      amount,
      refunded,
      paidAt: p.paidAt,
      // everything a row needs, so each sale reads as one sentence
      collectorName: p.buyer?.name ?? 'Collector',
      collectorAvatar: p.buyer?.avatarUrl ?? '',
      artworkTitle: p.artwork?.title ?? 'Artwork',
      image: imageOf(p.artwork),
      artistName: p.seller?.name ?? 'Artist',
      artistAvatar: p.seller?.avatarUrl ?? '',
    };
  });
  const byTotal = (map) => [...map.values()].sort((a, b) => b.total - a.total);
  flows.sort((a, b) => new Date(b.paidAt) - new Date(a.paidAt));

  return {
    days,
    collectors: byTotal(collectors),
    artworks: byTotal(artworks),
    artists: byTotal(artists),
    flows,
    totals: {
      paid: flows.reduce((s, f) => s + f.amount, 0),
      refunded: flows.reduce((s, f) => s + f.refunded, 0),
      payments: flows.length,
    },
  };
}
