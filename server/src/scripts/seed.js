import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { User, ArtistProfile, Artwork, Auction, Bid, Notification, Payment, PaymentEvent, ContactMessage, AdminAction, SiteSettings, EmailFailure } from '../models/index.js';
import { seedHistory, ADMIN } from './seedHistory.js';
import { ROLES, ARTWORK_STATUS, AUCTION_STATUS, NOTIFICATION_TYPES } from '../config/constants.js';
import { slugify } from '../utils/strings.js';
import { isLocalMongoUri, redactMongoUri } from '../utils/mongoUri.js';

if (env.isProd) {
  console.error('✖ Refusing to seed a production database.');
  process.exit(1);
}

// NODE_ENV alone is not enough: running this locally with the Atlas URI in .env would wipe
// production and recreate demo accounts with a published password. Only seed local databases
// unless the operator explicitly opts in.
if (!isLocalMongoUri(env.mongoUri) && process.env.SEED_ALLOW_REMOTE !== 'yes') {
  console.error(
    `✖ Refusing to seed a non-local database (${redactMongoUri(env.mongoUri)}).\n` +
      '  Seeding deletes all data and creates demo accounts with a public password.\n' +
      '  If you really mean it, run again with SEED_ALLOW_REMOTE=yes.'
  );
  process.exit(1);
}

const PASSWORD = 'Password@123';
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const NOW = Date.now();
const at = (offsetMs) => new Date(NOW + offsetMs);
const { ObjectId } = mongoose.Types;
const rupees = (n) => `₹${n.toLocaleString('en-IN')}`;

const ARTISTS = [
  {
    name: 'Meera Kapadia',
    email: 'meera@artbid.test',
    profile: {
      displayName: 'Meera Kapadia',
      slug: 'meera-kapadia',
      location: 'Ahmedabad, India',
      bio: 'Digital painter exploring warm light, old pols and festival skies of Gujarat.',
      specialties: ['digital-painting', 'illustration'],
      isVerified: true,
    },
  },
  {
    name: 'Arjun Desai',
    email: 'arjun@artbid.test',
    profile: {
      displayName: 'Arjun Desai',
      slug: 'arjun-desai',
      location: 'Mumbai, India',
      bio: 'Photographer and creative coder. Monsoons, coastlines and the algorithms hidden in them.',
      specialties: ['photography', 'generative'],
      isVerified: true,
    },
  },
  {
    name: 'Zoya Merchant',
    email: 'zoya@artbid.test',
    profile: {
      displayName: 'Zoya Merchant',
      slug: 'zoya-merchant',
      location: 'Pune, India',
      bio: '3D artist building glowing, impossible objects and paper-cut cityscapes.',
      specialties: ['3d', 'mixed-media'],
      isVerified: false,
    },
  },
];

const BIDDERS = [
  { name: 'Rohan Shah', email: 'rohan@artbid.test' },
  { name: 'Aisha Khan', email: 'aisha@artbid.test' },
];

// artist = index into ARTISTS
const ARTWORKS = [
  { artist: 0, title: 'Saffron Dusk', medium: 'digital-painting', tags: ['sunset', 'ahmedabad', 'warm'], year: 2026, w: 900, h: 1125, description: 'The last light of a Gujarat evening, layered in saffron and smoke.' },
  { artist: 0, title: 'Kite Festival Morning', medium: 'illustration', tags: ['uttarayan', 'kites', 'festival'], year: 2026, w: 1200, h: 900, description: 'Rooftops alive with colour on the first morning of Uttarayan.' },
  { artist: 0, title: 'Pol House Window', medium: 'digital-painting', tags: ['heritage', 'architecture'], year: 2025, w: 900, h: 1200, description: 'A carved wooden window from the old city, painted from memory.' },
  { artist: 1, title: 'Monsoon Study No. 4', medium: 'photography', tags: ['monsoon', 'rain', 'mumbai'], year: 2026, w: 900, h: 1125, description: 'Long exposure of the first heavy rain over the city.' },
  { artist: 1, title: 'Tidal Algorithms', medium: 'generative', tags: ['code-art', 'ocean', 'abstract'], year: 2026, w: 1000, h: 1000, description: 'Generated from 30 days of tide data off the Konkan coast.' },
  { artist: 1, title: 'Marine Drive, 5:42 am', medium: 'photography', tags: ['city', 'dawn'], year: 2025, w: 1200, h: 800, description: 'The Queen’s Necklace before the city wakes.' },
  { artist: 2, title: 'Ink & Ember', medium: '3d', tags: ['abstract', 'fire', 'sculpture'], year: 2026, w: 900, h: 1125, description: 'A sculpted flame frozen in dark glass.' },
  { artist: 2, title: 'Glasshouse Dreams', medium: '3d', tags: ['botanical', 'render'], year: 2026, w: 1000, h: 1250, description: 'An impossible greenhouse grown entirely in light.' },
  { artist: 2, title: 'Paper Cities', medium: 'mixed-media', tags: ['collage', 'urban'], year: 2025, w: 1200, h: 900, description: 'Hand-cut paper skylines, scanned and lit digitally.' },
];

// artwork = index into ARTWORKS. Offsets relative to now.
const AUCTIONS = [
  { artwork: 0, startingPrice: 25000, minIncrement: 500, start: -2 * HOUR, end: 45 * MIN, bids: 6 },
  { artwork: 3, startingPrice: 15000, minIncrement: 500, start: -1 * DAY, end: 3 * HOUR, bids: 4 },
  { artwork: 6, startingPrice: 40000, minIncrement: 1000, start: -30 * MIN, end: 26 * HOUR, bids: 3 },
  { artwork: 1, startingPrice: 18000, minIncrement: 500, start: 2 * HOUR, end: 2 * DAY, bids: 0 },
  { artwork: 7, startingPrice: 55000, minIncrement: 1000, start: 1 * DAY, end: 4 * DAY, bids: 0 },
  { artwork: 4, startingPrice: 30000, minIncrement: 1000, start: -4 * DAY, end: -1 * DAY, bids: 7 },
  { artwork: 8, startingPrice: 12000, minIncrement: 500, start: -2 * DAY, end: -2 * HOUR, bids: 5 },
];
// Artworks 2 and 5 stay "available" (no auction yet).

const image = (title, w, h) => ({
  url: `https://picsum.photos/seed/${slugify(title)}/${w}/${h}`,
  publicId: '',
  width: w,
  height: h,
});

function buildBids(auctionId, plan, startTime, endTime, bidders) {
  const windowStart = startTime.getTime() + MIN;
  const windowEnd = Math.min(NOW, endTime.getTime()) - MIN;
  const step = (windowEnd - windowStart) / Math.max(plan.bids, 1);

  const bids = [];
  let amount = plan.startingPrice;
  for (let i = 0; i < plan.bids; i++) {
    if (i > 0) amount += plan.minIncrement * (1 + (i % 3));
    bids.push({
      _id: new ObjectId(),
      auction: auctionId,
      bidder: bidders[i % bidders.length]._id,
      amount,
      createdAt: new Date(Math.round(windowStart + step * i + step / 2)),
    });
  }
  return bids;
}

async function run() {
  await connectDB();

  const models = [SiteSettings, EmailFailure, AdminAction, ContactMessage, PaymentEvent, Payment, Notification, Bid, Auction, Artwork, ArtistProfile, User];
  console.log('… clearing collections');
  for (const Model of models) await Model.deleteMany({});
  for (const Model of models) await Model.syncIndexes();

  const passwordHash = await User.hashPassword(PASSWORD);

  const artistUsers = await User.create(
    ARTISTS.map((a) => ({ name: a.name, email: a.email, passwordHash, role: ROLES.ARTIST }))
  );
  const bidders = await User.create(
    BIDDERS.map((b) => ({ name: b.name, email: b.email, passwordHash, role: ROLES.BIDDER }))
  );
  const profiles = await ArtistProfile.create(
    ARTISTS.map((a, i) => ({ ...a.profile, user: artistUsers[i]._id }))
  );
  const artworks = await Artwork.create(
    ARTWORKS.map((w) => ({
      artist: artistUsers[w.artist]._id,
      profile: profiles[w.artist]._id,
      title: w.title,
      description: w.description,
      medium: w.medium,
      tags: w.tags,
      year: w.year,
      dimensions: { width: w.w, height: w.h, unit: 'px' },
      images: [image(w.title, w.w, w.h)],
      status: ARTWORK_STATUS.AVAILABLE,
    }))
  );

  const notifications = [];
  let bidTotal = 0;

  for (const plan of AUCTIONS) {
    const artwork = artworks[plan.artwork];
    const auctionId = new ObjectId();
    const startTime = at(plan.start);
    const endTime = at(plan.end);

    const status =
      endTime.getTime() <= NOW
        ? AUCTION_STATUS.ENDED
        : startTime.getTime() <= NOW
          ? AUCTION_STATUS.LIVE
          : AUCTION_STATUS.SCHEDULED;

    const bids = status === AUCTION_STATUS.SCHEDULED ? [] : buildBids(auctionId, plan, startTime, endTime, bidders);
    const top = bids.at(-1) ?? null;
    const ended = status === AUCTION_STATUS.ENDED;

    await Auction.create({
      _id: auctionId,
      artwork: artwork._id,
      artist: artwork.artist,
      profile: artwork.profile,
      startingPrice: plan.startingPrice,
      currentPrice: top?.amount ?? plan.startingPrice,
      minIncrement: plan.minIncrement,
      startTime,
      endTime,
      status,
      bidCount: bids.length,
      highestBid: top?._id ?? null,
      highestBidder: top?.bidder ?? null,
      winner: ended ? (top?.bidder ?? null) : null,
      winningBid: ended ? (top?._id ?? null) : null,
      endedAt: ended ? endTime : null,
    });

    if (bids.length) {
      await Bid.collection.insertMany(bids); // raw insert keeps historical createdAt values
      bidTotal += bids.length;
    }

    artwork.status = ended
      ? top
        ? ARTWORK_STATUS.SOLD
        : ARTWORK_STATUS.AVAILABLE
      : ARTWORK_STATUS.IN_AUCTION;
    await artwork.save();

    if (!top) continue;

    const link = `/auctions/${auctionId}`;
    const data = { auctionId: String(auctionId), artworkId: String(artwork._id), amount: top.amount };
    const otherBidders = [...new Set(bids.map((b) => String(b.bidder)))].filter(
      (id) => id !== String(top.bidder)
    );

    if (ended) {
      notifications.push(
        {
          user: top.bidder,
          type: NOTIFICATION_TYPES.AUCTION_WON,
          title: 'You won the auction!',
          message: `"${artwork.title}" is yours for ${rupees(top.amount)}.`,
          link,
          data,
        },
        {
          user: artwork.artist,
          type: NOTIFICATION_TYPES.AUCTION_SOLD,
          title: 'Your artwork sold',
          message: `"${artwork.title}" sold for ${rupees(top.amount)}.`,
          link,
          data,
        },
        ...otherBidders.map((user) => ({
          user,
          type: NOTIFICATION_TYPES.AUCTION_LOST,
          title: 'Auction ended',
          message: `"${artwork.title}" sold to another collector for ${rupees(top.amount)}.`,
          link,
          data,
        }))
      );
    } else {
      notifications.push(
        ...otherBidders.map((user) => ({
          user,
          type: NOTIFICATION_TYPES.OUTBID,
          title: "You've been outbid",
          message: `The bid on "${artwork.title}" is now ${rupees(top.amount)}.`,
          link,
          data,
        }))
      );
    }
  }

  if (notifications.length) await Notification.create(notifications);

  const history = await seedHistory({ now: NOW, passwordHash, artistUsers, profiles, bidders });

  console.log('\n✔ Seed complete');
  console.log(
    `  ${artworks.length} artworks · ${AUCTIONS.length} auctions · ${bidTotal} bids · ${notifications.length} notifications\n` +
      `  history: ${history.auctions} past auctions · ${history.bids} bids · ${history.payments} payments · ${history.messages} messages\n`
  );
  console.table([
    ...ARTISTS.map((a) => ({ name: a.name, email: a.email, role: ROLES.ARTIST, password: PASSWORD })),
    ...BIDDERS.map((b) => ({ name: b.name, email: b.email, role: ROLES.BIDDER, password: PASSWORD })),
    { name: ADMIN.name, email: ADMIN.email, role: ROLES.ADMIN, password: PASSWORD },
  ]);
}

run()
  .then(() => disconnectDB())
  .then(() => process.exit(0))
  .catch(async (err) => {
    console.error('✖ Seed failed:', err);
    await disconnectDB().catch(() => {});
    process.exit(1);
  });
