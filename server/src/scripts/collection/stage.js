import fs from 'node:fs';
import mongoose from 'mongoose';
import { Artwork, Auction, Bid, Notification, Payment } from '../../models/index.js';
import {
  ARTWORK_STATUS,
  AUCTION_PAYMENT,
  AUCTION_STATUS,
  NOTIFICATION_TYPES,
  PAYMENT_STATUS,
} from '../../config/constants.js';
import { ARTISTS, CATALOGUE, ARCHIVE } from './catalogue.js';

/**
 * Puts the sample collection on the site: artworks, their auctions (live, upcoming, recently
 * sold, and ~75 days of older sales), bids, payments and notifications, all timed from `now`.
 * Used by the local seed and by the non-destructive refresh script. Expects the artists and
 * collectors to exist already; deterministic for a given `now`.
 */

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const { ObjectId } = mongoose.Types;
const METHODS = ['upi', 'upi', 'card', 'netbanking', 'upi', 'wallet', 'card'];
const rupees = (n) => `₹${n.toLocaleString('en-IN')}`;

export const IMAGES = JSON.parse(fs.readFileSync(new URL('./images.json', import.meta.url), 'utf8'));

export function imageFor(slug) {
  const img = IMAGES[slug];
  if (!img) throw new Error(`No image for "${slug}" in images.json`);
  // publicId stays empty: these files are shared by every seed, so deleting an artwork must not delete them
  return { url: img.url, publicId: '', width: img.width, height: img.height, ...(img.color && { color: img.color }) };
}

/** Square face crop of an artwork, for an avatar (Cloudinary transformation). */
export const avatarFrom = (slug) =>
  IMAGES[slug]?.url.replace('/image/upload/', '/image/upload/c_thumb,g_face,w_320,h_320,f_auto,q_auto/') ?? '';

/** Small deterministic random numbers (mulberry32). */
function random(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A document with the model's defaults applied and validated, ready for a raw insert. */
function doc(Model, fields, timestamps) {
  const d = new Model(fields);
  const err = d.validateSync();
  if (err) throw err;
  return { ...d.toObject({ depopulate: true, virtuals: false, versionKey: false, transform: false }), ...timestamps };
}

/**
 * @param {object} opts
 * @param {number} opts.now                 time to schedule from (ms)
 * @param {Record<string,{user,profile}>} opts.artists   keyed like ARTISTS
 * @param {Array<{_id, joinedAt: Date}>} opts.collectors  who can bid
 */
export async function stageCollection({ now, artists, collectors }) {
  const rand = random(20261202);
  const at = (offset) => new Date(now + offset);

  const artworks = [];
  const auctions = [];
  const bids = [];
  const payments = [];
  const notifications = [];

  /** Bids from `count` collectors who had joined by then, never the same person twice in a row. */
  function placeBids(auctionId, { price, step, count, from, to }) {
    const list = [];
    let amount = price;
    let leader = null;
    for (let i = 0; i < count; i += 1) {
      if (i > 0) amount += step * (1 + Math.floor(rand() * 3));
      const time = new Date(from + ((to - from) * (i + 0.5 + rand() * 0.4)) / (count + 0.5));
      const eligible = collectors.filter((c) => c.joinedAt <= time && String(c._id) !== String(leader?._id));
      const bidder = eligible[Math.floor(rand() * eligible.length)] ?? collectors[0];
      leader = bidder;
      list.push({ _id: new ObjectId(), auction: auctionId, bidder: bidder._id, amount, createdAt: time });
    }
    bids.push(...list);
    return list;
  }

  function addArtwork(work, { status, createdAt }) {
    const a = artists[work.artist];
    const fields = {
      _id: new ObjectId(),
      artist: a.user._id,
      profile: a.profile._id,
      title: work.title,
      description: work.description ?? `${work.title}, by ${ARTISTS[work.artist].name}.`,
      medium: work.medium,
      tags: work.tags,
      ...(work.year && { year: work.year }),
      images: [imageFor(work.slug)],
      status,
    };
    const img = fields.images[0];
    fields.dimensions = { width: img.width, height: img.height, unit: 'px' };
    const d = doc(Artwork, fields, { createdAt, updatedAt: createdAt });
    artworks.push(d);
    return d;
  }

  function addPayment({ auction, artwork, buyer, amount, paidAt, refunded, n }) {
    const paise = amount * 100;
    const ref = String(n).padStart(4, '0');
    payments.push(
      doc(
        Payment,
        {
          auction: auction._id,
          artwork: artwork._id,
          buyer,
          seller: artwork.artist,
          amount: paise,
          currency: 'INR',
          razorpayOrderId: `order_seed${ref}`,
          razorpayPaymentId: `pay_seed${ref}`,
          status: refunded ? PAYMENT_STATUS.REFUNDED : PAYMENT_STATUS.PAID,
          method: METHODS[n % METHODS.length],
          confirmedBy: 'checkout',
          paidAt,
          amountRefunded: refunded ? paise : 0,
          refunds: refunded
            ? [
                {
                  razorpayRefundId: `rfnd_seed${ref}`,
                  amount: paise,
                  status: 'processed',
                  at: new Date(paidAt.getTime() + DAY),
                },
              ]
            : [],
        },
        { createdAt: new Date(paidAt.getTime() - 5 * MIN), updatedAt: paidAt }
      )
    );
  }

  function notifyEnded(auction, artwork, list) {
    const top = list.at(-1);
    const link = `/auctions/${auction._id}`;
    const data = { auctionId: String(auction._id), artworkId: String(artwork._id), amount: top.amount };
    const createdAt = auction.endTime;
    const others = [...new Set(list.map((b) => String(b.bidder)))].filter((id) => id !== String(top.bidder));
    notifications.push(
      {
        user: top.bidder,
        type: NOTIFICATION_TYPES.AUCTION_WON,
        title: 'You won the auction!',
        message: `"${artwork.title}" is yours for ${rupees(top.amount)}.`,
        link,
        data,
        createdAt,
      },
      {
        user: artwork.artist,
        type: NOTIFICATION_TYPES.AUCTION_SOLD,
        title: 'Your artwork sold',
        message: `"${artwork.title}" sold for ${rupees(top.amount)}.`,
        link,
        data,
        createdAt,
      },
      ...others.map((user) => ({
        user,
        type: NOTIFICATION_TYPES.AUCTION_LOST,
        title: 'Auction ended',
        message: `"${artwork.title}" sold to another collector for ${rupees(top.amount)}.`,
        link,
        data,
        createdAt,
      }))
    );
  }

  function notifyOutbid(auction, artwork, list) {
    const top = list.at(-1);
    const link = `/auctions/${auction._id}`;
    const data = { auctionId: String(auction._id), artworkId: String(artwork._id), amount: top.amount };
    const others = [...new Set(list.map((b) => String(b.bidder)))].filter((id) => id !== String(top.bidder));
    notifications.push(
      ...others.map((user) => ({
        user,
        type: NOTIFICATION_TYPES.OUTBID,
        title: "You've been outbid",
        message: `The bid on "${artwork.title}" is now ${rupees(top.amount)}.`,
        link,
        data,
        createdAt: top.createdAt,
      }))
    );
  }

  let paymentNo = 0;

  // ---- the current catalogue: live, upcoming, just sold, available
  for (const work of CATALOGUE) {
    const [kind, a, b, count = 0, payState] = work.lot ?? [];
    const step = work.step ?? (work.price >= 20000 ? 1000 : 500);

    if (!kind) {
      addArtwork(work, { status: ARTWORK_STATUS.AVAILABLE, createdAt: at(-(5 + rand() * 30) * DAY) });
      continue;
    }

    const startTime = kind === 'soon' ? at(a * HOUR) : kind === 'live' ? at(-a * HOUR) : at(-(a + b) * HOUR);
    const endTime = kind === 'soon' ? at((a + b) * HOUR) : kind === 'live' ? at(b * HOUR) : at(-a * HOUR);
    const listed = new Date(Math.min(startTime.getTime(), now) - (1 + rand() * 4) * DAY);
    const ended = kind === 'sold';
    const auctionId = new ObjectId();
    const list =
      kind === 'soon'
        ? []
        : placeBids(auctionId, {
            price: work.price,
            step,
            count,
            from: startTime.getTime(),
            to: Math.min(now, endTime.getTime()) - 2 * MIN,
          });
    const top = list.at(-1) ?? null;
    const sold = ended && top;

    const artwork = addArtwork(work, {
      status: ended ? (sold ? ARTWORK_STATUS.SOLD : ARTWORK_STATUS.AVAILABLE) : ARTWORK_STATUS.IN_AUCTION,
      createdAt: listed,
    });
    const paidAt = sold && payState === 'paid' ? new Date(endTime.getTime() + (1 + rand() * 6) * HOUR) : null;
    const auction = doc(
      Auction,
      {
        _id: auctionId,
        artwork: artwork._id,
        artist: artwork.artist,
        profile: artwork.profile,
        startingPrice: work.price,
        currentPrice: top?.amount ?? work.price,
        minIncrement: step,
        startTime,
        endTime,
        status: ended ? AUCTION_STATUS.ENDED : kind === 'live' ? AUCTION_STATUS.LIVE : AUCTION_STATUS.SCHEDULED,
        bidCount: list.length,
        highestBid: top?._id ?? null,
        highestBidder: top?.bidder ?? null,
        winner: ended ? (top?.bidder ?? null) : null,
        winningBid: ended ? (top?._id ?? null) : null,
        endedAt: ended ? endTime : null,
        paymentStatus: !sold ? AUCTION_PAYMENT.NONE : paidAt ? AUCTION_PAYMENT.PAID : AUCTION_PAYMENT.AWAITING,
        paymentDueAt: sold ? new Date(endTime.getTime() + 2 * DAY) : null,
        paidAt,
      },
      { createdAt: listed, updatedAt: paidAt ?? (ended ? endTime : listed) }
    );
    auctions.push(auction);

    if (paidAt)
      addPayment({ auction, artwork, buyer: top.bidder, amount: top.amount, paidAt, refunded: false, n: paymentNo++ });
    if (sold) notifyEnded(auction, artwork, list);
    else if (top) notifyOutbid(auction, artwork, list);
  }

  // ---- older sales, spread over the last ~75 days (busier recently)
  ARCHIVE.forEach((work, i) => {
    const step = work.price >= 20000 ? 1000 : 500;
    const endedDaysAgo = Math.max(7.5, 75 * (1 - Math.sqrt((i + 1) / ARCHIVE.length)) + rand() * 2);
    const endTime = at(-endedDaysAgo * DAY);
    const startTime = new Date(endTime.getTime() - (2 + Math.floor(rand() * 3)) * DAY);
    const unsold = i % 9 === 4; // a few lots end without a bid
    const auctionId = new ObjectId();
    const list = unsold
      ? []
      : placeBids(auctionId, {
          price: work.price,
          step,
          count: 3 + Math.floor(rand() * 7),
          from: startTime.getTime(),
          to: endTime.getTime(),
        });
    const top = list.at(-1) ?? null;
    const refunded = Boolean(top) && i === 7;
    const overdue = Boolean(top) && i === 17; // won but never paid: shows up on the admin's overdue list
    const paidAt = top && !overdue ? new Date(endTime.getTime() + (1 + rand() * 20) * HOUR) : null;

    const artwork = addArtwork(work, {
      status: top ? ARTWORK_STATUS.SOLD : ARTWORK_STATUS.AVAILABLE,
      createdAt: new Date(startTime.getTime() - DAY),
    });
    const auction = doc(
      Auction,
      {
        _id: auctionId,
        artwork: artwork._id,
        artist: artwork.artist,
        profile: artwork.profile,
        startingPrice: work.price,
        currentPrice: top?.amount ?? work.price,
        minIncrement: step,
        startTime,
        endTime,
        status: AUCTION_STATUS.ENDED,
        bidCount: list.length,
        highestBid: top?._id ?? null,
        highestBidder: top?.bidder ?? null,
        winner: top?.bidder ?? null,
        winningBid: top?._id ?? null,
        endedAt: endTime,
        paymentStatus: !top
          ? AUCTION_PAYMENT.NONE
          : overdue
            ? AUCTION_PAYMENT.AWAITING
            : refunded
              ? AUCTION_PAYMENT.REFUNDED
              : AUCTION_PAYMENT.PAID,
        paymentDueAt: top ? new Date(endTime.getTime() + 2 * DAY) : null,
        paidAt,
        // the overdue winner was already reminded once; don't email them again on every refresh
        autoReminderSent: overdue,
      },
      { createdAt: new Date(startTime.getTime() - 2 * HOUR), updatedAt: paidAt ?? endTime }
    );
    auctions.push(auction);
    if (paidAt)
      addPayment({ auction, artwork, buyer: top.bidder, amount: top.amount, paidAt, refunded, n: paymentNo++ });
  });

  // raw inserts keep the historical timestamps
  await Artwork.collection.insertMany(artworks);
  await Auction.collection.insertMany(auctions);
  if (bids.length) await Bid.collection.insertMany(bids);
  if (payments.length) await Payment.collection.insertMany(payments);
  if (notifications.length)
    await Notification.collection.insertMany(
      notifications.map((n) => doc(Notification, n, { createdAt: n.createdAt }))
    );

  const count = (s) => auctions.filter((x) => x.status === s).length;
  return {
    artworks: artworks.length,
    live: count(AUCTION_STATUS.LIVE),
    upcoming: count(AUCTION_STATUS.SCHEDULED),
    ended: count(AUCTION_STATUS.ENDED),
    bids: bids.length,
    payments: payments.length,
    notifications: notifications.length,
  };
}
