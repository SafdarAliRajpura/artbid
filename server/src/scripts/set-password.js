import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/index.js';
import { ROLES } from '../config/constants.js';
import { registerBody } from '../validators/auth.schemas.js';
import { redactMongoUri } from '../utils/mongoUri.js';

/**
 * For whoever holds the database connection string, when someone is locked out:
 *
 *   npm run set-password -- --admins               → lists the admin accounts (name and email)
 *   npm run set-password -- someone@example.com    → asks for a new password, twice, without showing it
 *
 * The password is typed at the prompt, never passed as an argument, so it stays out of shell history.
 * It follows the same rules as sign-up.
 */
const args = process.argv.slice(2);
const listAdmins = args.includes('--admins');
const email = args
  .find((a) => !a.startsWith('--'))
  ?.trim()
  .toLowerCase();

if (!listAdmins && !email) {
  console.error('Usage: npm run set-password -- --admins   |   npm run set-password -- <email>');
  process.exit(1);
}

/** Reads one line from the terminal without echoing it. */
function askHidden(question) {
  return new Promise((resolve, reject) => {
    const { stdin, stdout } = process;
    if (!stdin.isTTY) {
      reject(new Error('Run this in a terminal: it needs to ask for the password.'));
      return;
    }
    stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    let value = '';
    const done = (fn) => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.off('data', onData);
      stdout.write('\n');
      fn();
    };
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') return done(() => resolve(value));
        if (ch === '\u0003') return done(() => reject(new Error('Cancelled.')));
        if (ch === '\u0008' || ch === '\u007f') value = value.slice(0, -1);
        else if (ch >= ' ') value += ch;
      }
    };
    stdin.on('data', onData);
  });
}

async function run() {
  await connectDB();
  console.log(`… database: ${redactMongoUri(env.mongoUri)}`);

  if (listAdmins) {
    const admins = await User.find({ role: ROLES.ADMIN }).select('name email').lean();
    if (!admins.length) console.log('ℹ There are no admin accounts in this database.');
    for (const a of admins) console.log(`• ${a.name} <${a.email}>`);
    return;
  }

  const user = await User.findOne({ email });
  if (!user) {
    console.error(`✖ No account with the email ${email}. Try --admins to list the admin accounts.`);
    process.exitCode = 1;
    return;
  }

  const password = await askHidden(`New password for ${user.name} (${email}): `);
  const check = registerBody.shape.password.safeParse(password);
  if (!check.success) {
    console.error(`✖ ${check.error.issues[0].message}. Nothing was changed.`);
    process.exitCode = 1;
    return;
  }
  if ((await askHidden('Type it again: ')) !== password) {
    console.error('✖ The two passwords did not match. Nothing was changed.');
    process.exitCode = 1;
    return;
  }

  user.passwordHash = await User.hashPassword(password);
  user.passwordChangedAt = new Date(); // signs the account out everywhere
  await user.save();
  console.log(`✔ Password changed for ${user.name} (${email}). Sign in with it now.`);
}

run()
  .catch((err) => {
    console.error('✖ set-password failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => disconnectDB());
