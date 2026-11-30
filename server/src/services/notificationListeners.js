import { Artwork, Bid, User } from '../models/index.js';
import { NOTIFICATION_TYPES } from '../config/constants.js';
import { env } from '../config/env.js';
import { formatRupees } from '../utils/money.js';
import { auctionEvents, AUCTION_EVENTS } from './auctionEvents.js';
import { notify, notifyCoalesced } from './notification.service.js';
import { sendEmail } from './email.service.js';
import { winnerEmail, soldEmail } from './emailTemplates.js';

let registered = false;

/** Listeners must never crash the engine: every handler is isolated and logged. */
const safely = (label, fn) => (payload) =>
  Promise.resolve()
    .then(() => fn(payload))
    .catch((err) => console.error(`✖ Notification listener (${label}) failed:`, err.message));

async function artworkInfo(auction) {
  const artwork = await Artwork.findById(auction.artwork).select('title images');
  return { title: artwork?.title ?? 'an artwork', imageUrl: artwork?.images?.[0]?.url ?? '' };
}

function baseData(auction, art, amount) {
  return {
    auctionId: String(auction._id),
    artworkId: String(auction.artwork),
    title: art.title,
    imageUrl: art.imageUrl,
    amount,
  };
}

async function onBidPlaced({ auction, bid, bidder, previousBidderId }) {
  const art = await artworkInfo(auction);
  const link = `/auctions/${auction._id}`;
  const data = baseData(auction, art, bid.amount);
  const tasks = [];

  if (previousBidderId && !previousBidderId.equals(bidder._id)) {
    tasks.push(
      notifyCoalesced({
        user: previousBidderId,
        type: NOTIFICATION_TYPES.OUTBID,
        title: "You've been outbid",
        message: (count) =>
          `${count > 1 ? `Outbid ${count} times. ` : ''}"${art.title}" is now at ${formatRupees(bid.amount)}. Bid ${formatRupees(auction.nextMinBid)} to lead again.`,
        link,
        data,
      })
    );
  }

  tasks.push(
    notifyCoalesced({
      user: auction.artist,
      type: NOTIFICATION_TYPES.NEW_BID,
      title: 'New bid on your artwork',
      message: (count) =>
        count > 1
          ? `${count} new bids on "${art.title}". It now stands at ${formatRupees(bid.amount)}.`
          : `"${art.title}" now stands at ${formatRupees(bid.amount)}.`,
      link,
      data,
    })
  );

  await Promise.all(tasks);
}

async function onStarted({ auction }) {
  // Skip "start now" auctions: the artist just created them
  if (auction.createdAt && auction.startTime - auction.createdAt < 60_000) return;

  const art = await artworkInfo(auction);
  await notify({
    user: auction.artist,
    type: NOTIFICATION_TYPES.AUCTION_STARTED,
    title: 'Your auction is live',
    message: `Bidding has opened on "${art.title}" at ${formatRupees(auction.startingPrice)}.`,
    link: `/auctions/${auction._id}`,
    data: baseData(auction, art, auction.startingPrice),
  });
}

async function sendResultEmails(auction, art) {
  const people = await User.find({ _id: { $in: [auction.winner, auction.artist] } }).select('name email');
  const winner = people.find((u) => u._id.equals(auction.winner));
  const artist = people.find((u) => u._id.equals(auction.artist));
  const url = `${env.appUrl}/auctions/${auction._id}`;

  if (winner) {
    await sendEmail({
      to: winner.email,
      ...winnerEmail({
        name: winner.name,
        title: art.title,
        amount: auction.currentPrice,
        url: `${env.appUrl}/me/payments/${auction._id}`,
        artistName: artist?.name,
        payWithinHours: env.paymentWindowHours,
      }),
    });
  }
  if (artist && winner) {
    await sendEmail({
      to: artist.email,
      ...soldEmail({
        name: artist.name,
        title: art.title,
        amount: auction.currentPrice,
        url,
        buyerName: winner.name,
        buyerEmail: winner.email,
      }),
    });
  }
}

async function onEnded({ auction }) {
  const art = await artworkInfo(auction);
  const link = `/auctions/${auction._id}`;
  const data = baseData(auction, art, auction.currentPrice);

  if (!auction.winner) {
    await notify({
      user: auction.artist,
      type: NOTIFICATION_TYPES.AUCTION_UNSOLD,
      title: 'Auction ended without bids',
      message: `"${art.title}" is available again. You can schedule a new auction anytime.`,
      link,
      data,
    });
    return;
  }

  const winner = await User.findById(auction.winner).select('name');
  const bidderIds = await Bid.distinct('bidder', { auction: auction._id });
  const losers = bidderIds.filter((id) => !id.equals(auction.winner));

  await Promise.all([
    notify({
      user: auction.winner,
      type: NOTIFICATION_TYPES.AUCTION_WON,
      title: 'You won the auction!',
      message: `"${art.title}" is yours for ${formatRupees(auction.currentPrice)}. Complete your payment within ${env.paymentWindowHours} hours.`,
      link: `/me/payments/${auction._id}`,
      data,
    }),
    notify({
      user: auction.artist,
      type: NOTIFICATION_TYPES.AUCTION_SOLD,
      title: 'Your artwork sold',
      message: `"${art.title}" sold to ${winner?.name ?? 'a collector'} for ${formatRupees(auction.currentPrice)}.`,
      link,
      data,
    }),
    ...losers.map((user) =>
      notify({
        user,
        type: NOTIFICATION_TYPES.AUCTION_LOST,
        title: 'Auction ended',
        message: `"${art.title}" sold for ${formatRupees(auction.currentPrice)}. Thanks for bidding.`,
        link,
        data,
      })
    ),
  ]);

  await sendResultEmails(auction, art).catch((err) => console.error('✖ Result email failed:', err.message));
}

export function registerNotificationListeners() {
  if (registered) return;
  registered = true;

  auctionEvents.on(AUCTION_EVENTS.BID_PLACED, safely('bid', onBidPlaced));
  auctionEvents.on(AUCTION_EVENTS.STARTED, safely('started', onStarted));
  auctionEvents.on(AUCTION_EVENTS.ENDED, safely('ended', onEnded));
  console.log('✔ Notification listeners registered');
}
