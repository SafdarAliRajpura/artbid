import mongoose from 'mongoose';
import { Artwork, Auction, Bid, ContactMessage, Payment, User } from '../models/index.js';
import { ARTWORK_STATUS, AUCTION_PAYMENT, AUCTION_STATUS, PAYMENT_STATUS, ROLES } from '../config/constants.js';
import { slugify } from '../utils/strings.js';

/**
 * Local seed only: an admin account, a few more collectors, and about 75 days of finished sales
 * (with payments) so the admin dashboard's charts have a history to show. Deterministic: the
 * same numbers every time, so screenshots stay comparable.
 */

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const { ObjectId } = mongoose.Types;

export const ADMIN = { name: 'Kavya Iyer', email: 'admin@artbid.test' };

const MORE_COLLECTORS = [
  { name: 'Dev Patel', email: 'dev@artbid.test', daysAgo: 58 },
  { name: 'Isha Menon', email: 'isha@artbid.test', daysAgo: 47 },
  { name: 'Kabir Singh', email: 'kabir@artbid.test', daysAgo: 33 },
  { name: 'Neha Joshi', email: 'neha@artbid.test', daysAgo: 21 },
  { name: 'Vikram Rao', email: 'vikram@artbid.test', daysAgo: 12 },
  { name: 'Tara Nair', email: 'tara@artbid.test', daysAgo: 5 },
  { name: 'Sameer Ali', email: 'sameer@artbid.test', daysAgo: 2 },
];

// artist index (into the main seed's ARTISTS), title, medium, starting price
const PAST_WORKS = [
  [0, 'Lanterns over Manek Chowk', 'digital-painting', 14000],
  [1, 'Salt Pans at Noon', 'photography', 9000],
  [2, 'Origami Observatory', '3d', 26000],
  [0, 'Indigo Courtyard', 'illustration', 11000],
  [1, 'Fractal Monsoon', 'generative', 18000],
  [2, 'Neon Stepwell', 'mixed-media', 21000],
  [0, 'Chai at Dawn', 'digital-painting', 8000],
  [1, 'Fishing Boats, Versova', 'photography', 12000],
  [2, 'Glass Peacock', '3d', 32000],
  [0, 'Garba Night', 'illustration', 16000],
  [1, 'Signal & Noise', 'generative', 15000],
  [2, 'Folded Skyline', 'mixed-media', 19000],
  [0, 'Terracotta Rooftops', 'digital-painting', 13000],
  [1, 'Low Tide Patterns', 'photography', 10000],
  [2, 'Lotus Engine', '3d', 28000],
  [0, 'Market Umbrellas', 'illustration', 9000],
  [1, 'Rainfall Sonata', 'generative', 22000],
  [2, 'Midnight Atrium', 'mixed-media', 24000],
  [0, 'Sabarmati Mist', 'digital-painting', 17000],
  [1, 'Kolkata Tram, 6 am', 'photography', 11000],
  [2, 'Chrome Banyan', '3d', 30000],
  [0, 'Kite Strings', 'illustration', 12000],
  [1, 'Coastline Data', 'generative', 20000],
  [2, 'Paper Moon Bazaar', 'mixed-media', 18000],
];

const METHODS = ['upi', 'upi', 'card', 'netbanking', 'upi', 'wallet', 'card'];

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

export async function seedHistory({ now, passwordHash, artistUsers, profiles, bidders }) {
  const rand = random(20261202);
  const at = (offset) => new Date(now + offset);

  const admin = await User.create({ ...ADMIN, passwordHash, role: ROLES.ADMIN });
  const extra = await User.create(
    MORE_COLLECTORS.map((c) => ({ name: c.name, email: c.email, passwordHash, role: ROLES.BIDDER }))
  );
  const collectors = [...bidders, ...extra];

  // backdate sign-ups so the "new users" chart has a shape (timestamps can't be set on create)
  const joined = [
    ...artistUsers.map((u, i) => [u._id, 88 - i * 6]),
    ...bidders.map((u, i) => [u._id, 80 - i * 16]),
    ...extra.map((u, i) => [u._id, MORE_COLLECTORS[i].daysAgo]),
    [admin._id, 90],
  ];
  await User.collection.bulkWrite(
    joined.map(([_id, daysAgo]) => ({
      updateOne: { filter: { _id }, update: { $set: { createdAt: at(-daysAgo * DAY - Math.floor(rand() * 10) * HOUR) } } },
    }))
  );

  const artworks = [];
  const auctions = [];
  const bids = [];
  const payments = [];

  PAST_WORKS.forEach(([artistIndex, title, medium, startingPrice], i) => {
    const artworkId = new ObjectId();
    const auctionId = new ObjectId();
    const w = rand() > 0.5 ? 1200 : 900;
    const h = w === 1200 ? 900 : 1125;
    // spread over the last ~75 days, busier recently
    const endedDaysAgo = Math.max(1.2, 75 * (1 - Math.sqrt((i + 1) / PAST_WORKS.length)) + rand() * 2);
    const endTime = at(-endedDaysAgo * DAY);
    const startTime = new Date(endTime.getTime() - (2 + Math.floor(rand() * 3)) * DAY);
    const unsold = i % 9 === 4; // a few lots end without a bid
    const bidCount = unsold ? 0 : 3 + Math.floor(rand() * 7);
    const step = startingPrice >= 20000 ? 1000 : 500;

    let price = startingPrice;
    let leader = null;
    let lastBidId = null;
    for (let b = 0; b < bidCount; b += 1) {
      if (b > 0) price += step * (1 + Math.floor(rand() * 3));
      let bidder = collectors[Math.floor(rand() * collectors.length)];
      if (leader && String(bidder._id) === String(leader._id))
        bidder = collectors[(collectors.indexOf(bidder) + 1) % collectors.length];
      leader = bidder;
      lastBidId = new ObjectId();
      const span = endTime.getTime() - startTime.getTime();
      bids.push({
        _id: lastBidId,
        auction: auctionId,
        bidder: bidder._id,
        amount: price,
        createdAt: new Date(startTime.getTime() + (span * (b + 1)) / (bidCount + 1)),
      });
    }

    const sold = bidCount > 0;
    // most winners have paid; the latest two are still awaiting, one older sale was refunded
    const awaiting = sold && ((i >= PAST_WORKS.length - 3 && i % 2 === 1) || i === 17); // #17 is past its deadline
    const refunded = sold && i === 7;
    const paidAt = sold && !awaiting ? new Date(endTime.getTime() + (1 + rand() * 20) * HOUR) : null;

    artworks.push({
      _id: artworkId,
      artist: artistUsers[artistIndex]._id,
      profile: profiles[artistIndex]._id,
      title,
      description: `${title}, from the ArtBid archive.`,
      medium,
      tags: [medium.split('-')[0], 'archive'],
      year: 2025 + (i % 2),
      dimensions: { width: w, height: h, unit: 'px' },
      images: [{ url: `https://picsum.photos/seed/${slugify(title)}/${w}/${h}`, publicId: '', width: w, height: h }],
      status: sold ? ARTWORK_STATUS.SOLD : ARTWORK_STATUS.AVAILABLE,
      createdAt: new Date(startTime.getTime() - DAY),
      updatedAt: endTime,
    });

    auctions.push({
      _id: auctionId,
      artwork: artworkId,
      artist: artistUsers[artistIndex]._id,
      profile: profiles[artistIndex]._id,
      startingPrice,
      currentPrice: price,
      minIncrement: step,
      startTime,
      endTime,
      status: AUCTION_STATUS.ENDED,
      bidCount,
      highestBid: lastBidId,
      highestBidder: leader?._id ?? null,
      winner: leader?._id ?? null,
      winningBid: lastBidId,
      endedAt: endTime,
      paymentStatus: !sold
        ? AUCTION_PAYMENT.NONE
        : awaiting
          ? AUCTION_PAYMENT.AWAITING
          : refunded
            ? AUCTION_PAYMENT.REFUNDED
            : AUCTION_PAYMENT.PAID,
      paymentDueAt: sold ? new Date(endTime.getTime() + 2 * DAY) : null,
      paidAt,
      artworkHidden: false,
      cancelledBy: '',
      cancelReason: '',
      createdAt: new Date(startTime.getTime() - 2 * HOUR),
      updatedAt: paidAt ?? endTime,
    });

    if (paidAt) {
      const amount = price * 100;
      payments.push({
        _id: new ObjectId(),
        auction: auctionId,
        artwork: artworkId,
        buyer: leader._id,
        seller: artistUsers[artistIndex]._id,
        amount,
        currency: 'INR',
        razorpayOrderId: `order_seed${String(i).padStart(4, '0')}`,
        razorpayPaymentId: `pay_seed${String(i).padStart(4, '0')}`,
        status: refunded ? PAYMENT_STATUS.REFUNDED : PAYMENT_STATUS.PAID,
        method: METHODS[i % METHODS.length],
        failureReason: '',
        confirmedBy: 'checkout',
        paidAt,
        openOrderFor: null,
        duplicate: false,
        amountRefunded: refunded ? amount : 0,
        refunds: refunded
          ? [{ razorpayRefundId: `rfnd_seed${i}`, amount, status: 'processed', at: new Date(paidAt.getTime() + DAY) }]
          : [],
        createdAt: new Date(paidAt.getTime() - 5 * MIN),
        updatedAt: paidAt,
      });
    }
  });

  // raw inserts keep the historical timestamps
  await Artwork.collection.insertMany(artworks);
  await Auction.collection.insertMany(auctions);
  if (bids.length) await Bid.collection.insertMany(bids);
  if (payments.length) await Payment.collection.insertMany(payments);

  const messages = [
    {
      name: 'Riya Shah',
      email: 'riya@example.in',
      topic: 'payment',
      reference: 'pay_seed0003',
      message: 'My UPI payment went through but I would like a copy of the receipt for my records.',
      daysAgo: 0.2,
    },
    {
      name: 'Arnav Gupta',
      email: 'arnav@example.in',
      topic: 'auction',
      reference: '',
      message: 'Can an artist extend an auction if it has no bids yet? I would love more time to decide.',
      daysAgo: 1.4,
    },
    {
      name: 'Meghna Pillai',
      email: 'meghna@example.in',
      topic: 'account',
      reference: '',
      message: 'I signed up as a collector but I also paint. Can I switch my account to an artist one?',
      daysAgo: 3.5,
      handled: true,
    },
    {
      name: 'Farhan Qureshi',
      email: 'farhan@example.in',
      topic: 'bug',
      reference: '',
      message: 'The 3D gallery is a bit slow on my older laptop. Is there a lighter view?',
      daysAgo: 6,
      handled: true,
    },
  ];
  await ContactMessage.collection.insertMany(
    messages.map((m) => ({
      _id: new ObjectId(),
      name: m.name,
      email: m.email,
      topic: m.topic,
      reference: m.reference,
      message: m.message,
      user: null,
      ip: '',
      status: 'emailed',
      handledAt: m.handled ? at(-(m.daysAgo - 0.3) * DAY) : null,
      handledBy: m.handled ? admin._id : null,
      createdAt: at(-m.daysAgo * DAY),
      updatedAt: at(-m.daysAgo * DAY),
    }))
  );

  return {
    admin,
    collectors: extra,
    artworks: artworks.length,
    auctions: auctions.length,
    bids: bids.length,
    payments: payments.length,
    messages: messages.length,
  };
}
