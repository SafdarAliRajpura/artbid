import http from 'node:http';
import { env } from './config/env.js';
import { connectDB, disconnectDB, ensureIndexes } from './config/db.js';
import { createApp } from './app.js';
import { initSocket } from './sockets/index.js';
import { registerNotificationListeners } from './services/notificationListeners.js';
import { registerAdminFeed } from './services/adminFeed.js';
import { startAuctionScheduler, stopAuctionScheduler } from './services/auctionLifecycle.js';
import { backfillPalettes } from './services/paletteBackfill.js';

async function start() {
  await connectDB();

  const app = createApp(); // importing the app compiles every model
  await ensureIndexes();
  console.log('✔ Database indexes ensured');

  const server = http.createServer(app);
  const io = initSocket(server);
  registerNotificationListeners();
  registerAdminFeed();

  server.listen(env.port, () => {
    console.log(`✔ ArtBid API running on http://localhost:${env.port} (${env.nodeEnv})`);
    if (!env.smtpUrl) console.log('ℹ SMTP_URL not set: emails are previewed in this terminal');
    startAuctionScheduler();
    // older works get their Colour Match palette in the background, once things have settled
    setTimeout(() => backfillPalettes().catch((err) => console.error('✖ Palette backfill failed:', err.message)), 15_000).unref();
  });

  const shutdown = (signal) => {
    console.log(`\n${signal} received — shutting down gracefully…`);
    stopAuctionScheduler();
    io.close();
    server.close(async () => {
      await disconnectDB();
      console.log('✔ Closed HTTP server and MongoDB connection');
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

process.on('unhandledRejection', (reason) => {
  console.error('✖ Unhandled promise rejection:', reason);
});

// Last line of defence: log the bug, then exit so the platform restarts a clean process.
// (Handlers are written not to throw; reaching this means a real bug.)
process.on('uncaughtException', (err) => {
  console.error('✖ Uncaught exception:', err);
  setTimeout(() => process.exit(1), 500).unref();
});

start().catch((err) => {
  console.error('✖ Failed to start server:', err.message);
  process.exit(1);
});
