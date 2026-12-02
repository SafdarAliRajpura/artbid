import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { User, Artwork, Auction, Bid, Notification, Payment, PaymentEvent } from '../models/index.js';
import { redactMongoUri } from '../utils/mongoUri.js';
import { ARTISTS } from './collection/catalogue.js';
import { ensurePeople } from './collection/people.js';
import { stageCollection } from './collection/stage.js';

/**
 * Refreshes the sample collection without touching anyone's account:
 *   - removes the artworks of the sample artists (and their auctions, bids, payments and
 *     the notifications about them)
 *   - makes sure the sample artists and collectors exist (new ones get a random password
 *     nobody knows, so they can't be signed into)
 *   - puts the collection back, with live and upcoming auctions timed from now
 *
 * Every other user, artwork, auction and payment stays as it is. Run it again whenever the
 * auctions have all ended:
 *
 *   MONGODB_URI="<your Atlas URI>" npm run refresh-collection -- --yes
 */

const confirmed = process.argv.includes('--yes');

async function run() {
  await connectDB();
  console.log(`Database: ${redactMongoUri(env.mongoUri)}`);

  const sampleEmails = Object.values(ARTISTS).map((a) => a.email);
  const sampleArtists = await User.find({ email: { $in: sampleEmails } }).select('_id');
  const artistIds = sampleArtists.map((u) => u._id);
  const artworkIds = await Artwork.find({ artist: { $in: artistIds } }).distinct('_id');
  const auctionIds = await Auction.find({ artwork: { $in: artworkIds } }).distinct('_id');
  const payments = await Payment.find({ auction: { $in: auctionIds } }).select('razorpayOrderId');
  const realPayments = payments.filter((p) => !p.razorpayOrderId?.startsWith('order_seed'));
  const auctionIdStrings = auctionIds.map(String);

  console.log(
    `\nThis will replace the sample collection:\n` +
      `  remove ${artworkIds.length} artworks by the ${artistIds.length} sample artists, ${auctionIds.length} auctions,\n` +
      `  their bids and notifications, and ${payments.length} payments (${realPayments.length} of them real checkouts)\n` +
      `  then add the collection again, scheduled from now. No account is removed; the sample artists' profiles are updated.`
  );
  if (!confirmed) {
    console.log('\nNothing changed. Run again with --yes to go ahead.');
    return;
  }

  const removed = {
    bids: (await Bid.deleteMany({ auction: { $in: auctionIds } })).deletedCount,
    paymentEvents: (
      await PaymentEvent.deleteMany({ orderId: { $in: payments.map((p) => p.razorpayOrderId).filter(Boolean) } })
    ).deletedCount,
    payments: (await Payment.deleteMany({ auction: { $in: auctionIds } })).deletedCount,
    notifications: (await Notification.deleteMany({ 'data.auctionId': { $in: auctionIdStrings } })).deletedCount,
    auctions: (await Auction.deleteMany({ _id: { $in: auctionIds } })).deletedCount,
    artworks: (await Artwork.deleteMany({ _id: { $in: artworkIds } })).deletedCount,
  };

  // new sample accounts get a password nobody knows; existing accounts keep theirs
  const passwordHash = await User.hashPassword(crypto.randomBytes(24).toString('base64url'));
  const now = Date.now();
  const people = await ensurePeople({ now, passwordHash });
  const staged = await stageCollection({ now, ...people });

  console.log('\n✔ Collection refreshed');
  console.table({ removed, added: { ...staged, accounts: people.created } });
}

run()
  .then(() => disconnectDB())
  .then(() => process.exit(0))
  .catch(async (err) => {
    console.error('✖ Refresh failed:', err);
    await disconnectDB().catch(() => {});
    process.exit(1);
  });
