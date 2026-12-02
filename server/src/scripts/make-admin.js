import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/index.js';
import { ROLES } from '../config/constants.js';
import { redactMongoUri } from '../utils/mongoUri.js';

/**
 * Gives an existing account admin access (or takes it away):
 *
 *   npm run make-admin -- someone@example.com            → admin
 *   npm run make-admin -- someone@example.com --remove   → back to collector
 *
 * Admin is never something you can pick at sign-up: this script (run by whoever holds the
 * database connection string) is the only way in. The account keeps its password.
 */
const args = process.argv.slice(2);
const email = args
  .find((a) => !a.startsWith('--'))
  ?.trim()
  .toLowerCase();
const remove = args.includes('--remove');

if (!email) {
  console.error('Usage: npm run make-admin -- <email> [--remove]');
  process.exit(1);
}

async function run() {
  await connectDB();
  console.log(`… database: ${redactMongoUri(env.mongoUri)}`);

  const user = await User.findOne({ email });
  if (!user) {
    console.error(`✖ No account with the email ${email}. Sign up on the site first, then run this again.`);
    process.exitCode = 1;
    return;
  }

  if (remove) {
    if (user.role !== ROLES.ADMIN) {
      console.log(`ℹ ${user.name} (${email}) is not an admin. Nothing to do.`);
      return;
    }
    user.role = ROLES.BIDDER;
    await user.save();
    console.log(`✔ ${user.name} (${email}) is no longer an admin (now a collector).`);
    return;
  }

  if (user.role === ROLES.ADMIN) {
    console.log(`ℹ ${user.name} (${email}) is already an admin.`);
    return;
  }
  if (user.role === ROLES.ARTIST) {
    console.log('ℹ This was an artist account. Its artworks and auctions stay, but it can no longer sell.');
  }
  user.role = ROLES.ADMIN;
  user.isActive = true;
  await user.save();
  console.log(`✔ ${user.name} (${email}) is now an admin. Sign out and in again to open the dashboard at /admin.`);
}

run()
  .catch((err) => {
    console.error('✖ make-admin failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => disconnectDB());
