import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { backfillPalettes } from '../services/paletteBackfill.js';
import { redactMongoUri } from '../utils/mongoUri.js';

/**
 * Works out the Colour Match palette of every artwork that doesn't have one yet:
 *
 *   npm run backfill-palettes
 *
 * The server also does this by itself shortly after it starts, so this is only for running it
 * by hand (say, against a local database).
 */
async function run() {
  await connectDB();
  console.log(`… database: ${redactMongoUri(env.mongoUri)}`);
  const added = await backfillPalettes({ pauseMs: 100 });
  console.log(added ? `✔ Done (${added} added)` : '✔ Every artwork already has a palette');
  await disconnectDB();
}

run().catch(async (err) => {
  console.error('✖', err.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
