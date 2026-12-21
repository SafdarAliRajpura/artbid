import { Artwork, Auction, Bid, Payment } from '../models/index.js';
import { ARTWORK_STATUS, AUCTION_PAYMENT, AUCTION_STATUS, PAYMENT_STATUS } from '../config/constants.js';
import { netSaleStages } from './sales.js';
import { BIDDER_PUBLIC_FIELDS, bidderAlias, isSameUser, publicBidder } from '../utils/bidderAlias.js';

/**
 * The numbers and lists behind the collector's and the artist's dashboards. Everything here is
 * worked out over the whole account (the pages themselves only list the latest few), and only
 * ever about the signed-in person: a buyer sees their own bids and wins, an artist their own lots.
 */

const { SCHEDULED, LIVE, ENDED } = AUCTION_STATUS;
const DAY_MS = 24 * 60 * 60 * 1000;
/** "Closing soon" for the needs-attention lists. */
export const SOON_MS = DAY_MS;
const OPEN_LIMIT = 6;
const RECENT_BIDS = 5;

/**
 * Whether a lot's artwork is hidden from this viewer. When ArtBid hides an artwork, the people
 * involved in its sale (the artist and the winning buyer) still see it, as on the auction page;
 * other bidders only see that it's hidden. Pass no viewer for the artist's own lots.
 */
const hiddenFrom = (auction, viewerId) =>
  Boolean(auction.artworkHidden) && Boolean(viewerId) && !isSameUser(auction.winner, viewerId);

/** The first image's display fields, or null when the artwork is hidden from the viewer. */
function cover(auction, hidden = false) {
  if (hidden) return null;
  const image = auction.artwork?.images?.[0];
  return image ? { url: image.url, width: image.width, height: image.height, color: image.color } : null;
}

const titleOf = (auction, hidden = false) => (hidden ? 'Hidden artwork' : auction.artwork?.title ?? 'Artwork');

/** Total refunded per auction (rupees), from this buyer's or this seller's real payments. */
async function refundsByAuction(match) {
  const rows = await Payment.find({ ...match, duplicate: false, amountRefunded: { $gt: 0 } })
    .select('auction amountRefunded')
    .lean();
  const totals = new Map();
  for (const row of rows) {
    const key = String(row.auction);
    totals.set(key, (totals.get(key) ?? 0) + row.amountRefunded / 100);
  }
  return totals;
}

/** How each paid lot was paid (card, upi…), for the receipts list. */
async function methodsByAuction(match) {
  const rows = await Payment.find({
    ...match,
    duplicate: false,
    status: { $in: [PAYMENT_STATUS.PAID, PAYMENT_STATUS.PARTIALLY_REFUNDED, PAYMENT_STATUS.REFUNDED] },
  })
    .select('auction method')
    .lean();
  return new Map(rows.map((row) => [String(row.auction), row.method || '']));
}

async function sumNet(match) {
  const [row] = await Auction.aggregate([
    { $match: { ...match, paymentStatus: AUCTION_PAYMENT.PAID } },
    ...netSaleStages(),
    { $group: { _id: null, total: { $sum: '$net' } } },
  ]);
  return row?.total ?? 0;
}

/* ------------------------------------------------------------------ collector */

/**
 * GET /users/me/dashboard: where the collector stands, what needs them now (a win to pay for, a
 * lot they've been outbid on that closes soon), the open lots they're in and their latest bids.
 */
export async function collectorDashboard(userId, now = new Date()) {
  const auctionIds = await Bid.distinct('auction', { bidder: userId });

  const [open, unpaid, wonCount, spent, recent] = await Promise.all([
    Auction.find({ _id: { $in: auctionIds }, status: { $in: [SCHEDULED, LIVE] } })
      .sort({ endTime: 1 })
      .populate('artwork', 'title images')
      .lean(),
    Auction.find({ status: ENDED, winner: userId, paymentStatus: AUCTION_PAYMENT.AWAITING })
      .sort({ paymentDueAt: 1 })
      .populate('artwork', 'title images')
      .lean(),
    Auction.countDocuments({ status: ENDED, winner: userId }),
    sumNet({ winner: userId }),
    Bid.find({ bidder: userId })
      .sort({ createdAt: -1, _id: -1 })
      .limit(RECENT_BIDS)
      .populate({ path: 'auction', select: 'artwork artworkHidden status winner', populate: { path: 'artwork', select: 'title' } })
      .lean(),
  ]);

  const myTop = new Map(
    (
      await Bid.aggregate([
        { $match: { bidder: userId, auction: { $in: open.map((a) => a._id) } } },
        { $group: { _id: '$auction', top: { $max: '$amount' } } },
      ])
    ).map((row) => [String(row._id), row.top])
  );

  const openRows = open.map((a) => ({
    auctionId: String(a._id),
    title: titleOf(a, hiddenFrom(a, userId)),
    image: cover(a, hiddenFrom(a, userId)),
    hidden: hiddenFrom(a, userId),
    status: a.status,
    state: isSameUser(a.highestBidder, userId) ? 'leading' : 'outbid',
    currentPrice: a.currentPrice,
    bidCount: a.bidCount,
    myTopBid: myTop.get(String(a._id)) ?? 0,
    startTime: a.startTime,
    endTime: a.endTime,
    viewerBidderId: bidderAlias(a._id, userId),
  }));

  const soon = now.getTime() + SOON_MS;
  const attention = [
    // their own wins: the buyer sees what they bought even if ArtBid has hidden it since
    ...unpaid.map((a) => ({
      kind: 'payment',
      auctionId: String(a._id),
      title: titleOf(a),
      image: cover(a),
      amount: a.currentPrice,
      dueAt: a.paymentDueAt,
    })),
    // a hidden lot's page isn't open to other bidders, so there's nothing to bid again on
    ...openRows
      .filter((row) => !row.hidden && row.status === LIVE && row.state === 'outbid' && new Date(row.endTime).getTime() <= soon)
      .map((row) => ({
        kind: 'outbid',
        auctionId: row.auctionId,
        title: row.title,
        image: row.image,
        currentPrice: row.currentPrice,
        myTopBid: row.myTopBid,
        endTime: row.endTime,
      })),
  ];

  return {
    counts: {
      joined: auctionIds.length,
      leading: openRows.filter((row) => row.state === 'leading').length,
      outbid: openRows.filter((row) => row.state === 'outbid').length,
      won: wonCount,
      awaitingPayment: unpaid.length,
      spent,
    },
    attention,
    open: openRows.slice(0, OPEN_LIMIT),
    openTotal: openRows.length,
    recentBids: recent
      .filter((bid) => bid.auction)
      .map((bid) => ({
        id: String(bid._id),
        auctionId: String(bid.auction._id),
        title: titleOf(bid.auction, hiddenFrom(bid.auction, userId)),
        hidden: hiddenFrom(bid.auction, userId),
        amount: bid.amount,
        at: bid.createdAt,
      })),
  };
}

/**
 * GET /users/me/purchases: every lot the collector won, newest first, with where its payment
 * stands (pay by, paid on, refunded) so the dashboard can list receipts and payments due.
 */
export async function collectorPurchases(userId, { page, limit }) {
  const match = { status: ENDED, winner: userId };
  const [total, rows, spent, awaitingRows] = await Promise.all([
    Auction.countDocuments(match),
    Auction.find(match)
      .sort({ endedAt: -1, endTime: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('artwork', 'title images medium')
      .populate('profile', 'displayName slug')
      .lean(),
    sumNet({ winner: userId }),
    Auction.find({ ...match, paymentStatus: AUCTION_PAYMENT.AWAITING }).select('currentPrice').lean(),
  ]);

  const ids = rows.map((a) => a._id);
  const [refunds, methods] = await Promise.all([
    refundsByAuction({ auction: { $in: ids }, buyer: userId }),
    methodsByAuction({ auction: { $in: ids }, buyer: userId }),
  ]);

  const items = rows.map((a) => {
    const id = String(a._id);
    return {
      id,
      auctionId: id,
      // the buyer still sees a win ArtBid has hidden since, but its artwork page is closed
      artworkId: a.artworkHidden ? null : String(a.artwork?._id ?? ''),
      title: titleOf(a),
      image: cover(a),
      medium: a.artwork?.medium ?? '',
      artist: a.profile ? { name: a.profile.displayName, slug: a.profile.slug } : null,
      price: a.currentPrice,
      // lots won before payments existed have no payment to make
      paymentStatus: a.paymentStatus,
      dueAt: a.paymentDueAt,
      paidAt: a.paidAt,
      refunded: refunds.get(id) ?? 0,
      method: methods.get(id) ?? '',
      endedAt: a.endedAt ?? a.endTime,
    };
  });

  return {
    items,
    total,
    totals: {
      won: total,
      spent,
      awaiting: awaitingRows.reduce((sum, a) => sum + a.currentPrice, 0),
      awaitingCount: awaitingRows.length,
    },
  };
}

/* ------------------------------------------------------------------ artist */

const IDLE_SAMPLE = 4;
const ON_BLOCK_LIMIT = 4;

/**
 * GET /artists/me/dashboard: what needs the artist now (lots closing within a day, buyers who
 * haven't paid, works ArtBid hid, works that aren't in any auction) and what's on the block.
 */
export async function artistDashboard(profileId, now = new Date()) {
  const [onBlock, unpaid, hidden, idleCount, idleSample] = await Promise.all([
    Auction.find({ profile: profileId, status: { $in: [SCHEDULED, LIVE] } })
      .sort({ status: 1, endTime: 1 }) // live before scheduled
      .populate('artwork', 'title images')
      .lean(),
    Auction.find({ profile: profileId, status: ENDED, paymentStatus: AUCTION_PAYMENT.AWAITING })
      .sort({ paymentDueAt: 1 })
      .populate('artwork', 'title images')
      .populate('winner', BIDDER_PUBLIC_FIELDS)
      .lean(),
    Artwork.find({ profile: profileId, hidden: true }).select('title hiddenReason').lean(),
    Artwork.countDocuments({ profile: profileId, status: ARTWORK_STATUS.AVAILABLE, hidden: { $ne: true } }),
    Artwork.find({ profile: profileId, status: ARTWORK_STATUS.AVAILABLE, hidden: { $ne: true } })
      .sort({ createdAt: -1 })
      .limit(IDLE_SAMPLE)
      .select('title images')
      .lean(),
  ]);

  const soon = now.getTime() + SOON_MS;
  const lots = onBlock.map((a) => ({
    auctionId: String(a._id),
    title: titleOf(a),
    image: cover(a),
    status: a.status,
    currentPrice: a.currentPrice,
    startingPrice: a.startingPrice,
    bidCount: a.bidCount,
    startTime: a.startTime,
    endTime: a.endTime,
  }));

  const attention = [
    ...lots
      .filter((lot) => lot.status === LIVE && new Date(lot.endTime).getTime() <= soon)
      .map((lot) => ({ kind: 'ending', ...lot })),
    ...unpaid.map((a) => ({
      kind: 'awaiting',
      auctionId: String(a._id),
      title: titleOf(a),
      image: cover(a),
      amount: a.currentPrice,
      dueAt: a.paymentDueAt,
      buyer: publicBidder(a._id, a.winner)?.name ?? null,
    })),
    ...hidden.map((w) => ({ kind: 'hidden', artworkId: String(w._id), title: w.title, reason: w.hiddenReason ?? '' })),
    ...(idleCount
      ? [
          {
            kind: 'idle',
            count: idleCount,
            works: idleSample.map((w) => ({
              artworkId: String(w._id),
              title: w.title,
              image: w.images?.[0] ? { url: w.images[0].url, width: w.images[0].width, height: w.images[0].height } : null,
            })),
          },
        ]
      : []),
  ];

  return { attention, onBlock: lots.slice(0, ON_BLOCK_LIMIT), onBlockTotal: lots.length };
}

/**
 * GET /artists/me/earnings: every lot of the artist's that found a buyer, newest first, with its
 * payment state, and the totals: received (paid, less refunds), awaiting payment, refunded.
 */
export async function artistEarnings(profileId, { page, limit, status }) {
  const match = { profile: profileId, status: ENDED, winner: { $ne: null } };
  if (status) match.paymentStatus = status;
  const sold = { profile: profileId, status: ENDED, winner: { $ne: null } };

  const [total, rows, received, awaitingRows, refundedCount, paidCount, soldIds] = await Promise.all([
    Auction.countDocuments(match),
    Auction.find(match)
      .sort({ endedAt: -1, endTime: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('artwork', 'title images')
      .populate('winner', BIDDER_PUBLIC_FIELDS)
      .lean(),
    sumNet({ profile: profileId }),
    Auction.find({ ...sold, paymentStatus: AUCTION_PAYMENT.AWAITING }).select('currentPrice').lean(),
    Auction.countDocuments({ ...sold, paymentStatus: AUCTION_PAYMENT.REFUNDED }),
    Auction.countDocuments({ ...sold, paymentStatus: AUCTION_PAYMENT.PAID }),
    Auction.distinct('_id', sold),
  ]);

  // refunds over every sale (full and partial), which also covers the rows on this page
  const refunds = await refundsByAuction({ auction: { $in: soldIds } });
  const refunded = [...refunds.values()].reduce((sum, n) => sum + n, 0);

  const items = rows.map((a) => {
    const id = String(a._id);
    const back = refunds.get(id) ?? 0;
    return {
      id,
      auctionId: id,
      title: titleOf(a),
      image: cover(a),
      buyer: publicBidder(a._id, a.winner)?.name ?? null,
      price: a.currentPrice,
      paymentStatus: a.paymentStatus,
      dueAt: a.paymentDueAt,
      paidAt: a.paidAt,
      refunded: back,
      net: a.paymentStatus === AUCTION_PAYMENT.PAID ? a.currentPrice - back : 0,
      endedAt: a.endedAt ?? a.endTime,
    };
  });

  return {
    items,
    total,
    totals: {
      received,
      paidCount,
      awaiting: awaitingRows.reduce((sum, a) => sum + a.currentPrice, 0),
      awaitingCount: awaitingRows.length,
      refunded,
      refundedCount,
    },
  };
}

const INSIGHT_DAYS = 30;
const TOP_WORKS = 5;

/** Midnight UTC `days - 1` days before today, and the day keys from then to today. */
function dayRange(days, now) {
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const start = new Date(end.getTime() - (days - 1) * DAY_MS);
  const keys = Array.from({ length: days }, (_, i) => new Date(start.getTime() + i * DAY_MS).toISOString().slice(0, 10));
  return { start, keys };
}

/**
 * GET /artists/me/insights: how collectors respond to the artist's work.
 * - bidsByDay: bids on their lots each day for the last 30 days (UTC days)
 * - topWorks: the works that drew the most bids, across every auction
 * - bidders: how many different collectors have bid on their work
 * - sellThrough: of their finished auctions, the share that found a buyer
 * - uplift: how far above the starting price their sold lots closed, on average (percent)
 * - avgBids: average bids per finished auction
 */
export async function artistInsights(profileId, now = new Date()) {
  const { start, keys } = dayRange(INSIGHT_DAYS, now);
  const auctionIds = await Auction.distinct('_id', { profile: profileId });

  const [byDay, bidders, finished, topWorks] = await Promise.all([
    Bid.aggregate([
      { $match: { auction: { $in: auctionIds }, createdAt: { $gte: start } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'UTC' } }, bids: { $sum: 1 } } },
    ]),
    Bid.distinct('bidder', { auction: { $in: auctionIds } }),
    Auction.find({ profile: profileId, status: ENDED }).select('winner bidCount startingPrice currentPrice').lean(),
    Auction.aggregate([
      { $match: { profile: profileId, bidCount: { $gt: 0 } } },
      { $group: { _id: '$artwork', bids: { $sum: '$bidCount' }, top: { $max: '$currentPrice' } } },
      { $sort: { bids: -1, top: -1 } },
      { $limit: TOP_WORKS },
      { $lookup: { from: Artwork.collection.name, localField: '_id', foreignField: '_id', as: 'artwork' } },
      { $unwind: '$artwork' },
      { $project: { bids: 1, top: 1, title: '$artwork.title', status: '$artwork.status' } },
    ]),
  ]);

  const counts = new Map(byDay.map((row) => [row._id, row.bids]));
  const sold = finished.filter((a) => a.winner);
  const average = (list) => (list.length ? list.reduce((sum, n) => sum + n, 0) / list.length : 0);

  return {
    days: INSIGHT_DAYS,
    bidsByDay: keys.map((date) => ({ date, bids: counts.get(date) ?? 0 })),
    bidsInPeriod: byDay.reduce((sum, row) => sum + row.bids, 0),
    topWorks: topWorks.map((w) => ({ artworkId: String(w._id), title: w.title, bids: w.bids, top: w.top, status: w.status })),
    bidders: bidders.length,
    finished: finished.length,
    sellThrough: finished.length ? Math.round((sold.length / finished.length) * 100) : null,
    uplift: sold.length
      ? Math.round(average(sold.map((a) => ((a.currentPrice - a.startingPrice) / a.startingPrice) * 100)))
      : null,
    avgBids: finished.length ? Math.round(average(finished.map((a) => a.bidCount)) * 10) / 10 : null,
  };
}
