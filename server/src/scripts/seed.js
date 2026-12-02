import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import {
  User,
  ArtistProfile,
  Artwork,
  Auction,
  Bid,
  Notification,
  Payment,
  PaymentEvent,
  ContactMessage,
  AdminAction,
  SiteSettings,
  EmailFailure,
} from '../models/index.js';
import { ROLES } from '../config/constants.js';
import { isLocalMongoUri, redactMongoUri } from '../utils/mongoUri.js';
import { ARTISTS, COLLECTORS } from './collection/catalogue.js';
import { ensurePeople } from './collection/people.js';
import { stageCollection } from './collection/stage.js';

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
const ADMIN = { name: 'Kavya Iyer', email: 'admin@artbid.test' };
const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;
const NOW = Date.now();
const at = (offset) => new Date(NOW + offset);
const { ObjectId } = mongoose.Types;

/** A few contact-form messages for the admin inbox. */
async function seedMessages(admin) {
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
}

async function run() {
  await connectDB();

  const models = [
    SiteSettings,
    EmailFailure,
    AdminAction,
    ContactMessage,
    PaymentEvent,
    Payment,
    Notification,
    Bid,
    Auction,
    Artwork,
    ArtistProfile,
    User,
  ];
  console.log('… clearing collections');
  for (const Model of models) await Model.deleteMany({});
  for (const Model of models) await Model.syncIndexes();

  const passwordHash = await User.hashPassword(PASSWORD);
  const admin = await User.create({ ...ADMIN, passwordHash, role: ROLES.ADMIN });
  await User.collection.updateOne({ _id: admin._id }, { $set: { createdAt: at(-92 * DAY) } });

  const people = await ensurePeople({ now: NOW, passwordHash });
  const staged = await stageCollection({ now: NOW, ...people });
  await seedMessages(admin);

  console.log('\n✔ Seed complete');
  console.log(
    `  ${staged.artworks} artworks · ${staged.live} live, ${staged.upcoming} upcoming, ${staged.ended} ended auctions\n` +
      `  ${staged.bids} bids · ${staged.payments} payments · ${staged.notifications} notifications\n`
  );
  console.table([
    ...Object.values(ARTISTS).map((a) => ({ name: a.name, email: a.email, role: ROLES.ARTIST, password: PASSWORD })),
    ...COLLECTORS.map((c) => ({ name: c.name, email: c.email, role: ROLES.BIDDER, password: PASSWORD })),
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
