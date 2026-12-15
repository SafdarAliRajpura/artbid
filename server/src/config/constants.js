export const ROLES = Object.freeze({
  ARTIST: 'artist',
  BIDDER: 'bidder',
  ADMIN: 'admin', // never chosen at sign-up: granted with `npm run make-admin`
});

/** What an admin did (kept in the admin action log). */
export const ADMIN_ACTIONS = Object.freeze({
  USER_DEACTIVATED: 'user.deactivated',
  USER_REACTIVATED: 'user.reactivated',
  AUCTION_CANCELLED: 'auction.cancelled',
  ARTWORK_HIDDEN: 'artwork.hidden',
  ARTWORK_SHOWN: 'artwork.shown',
  PAYMENT_REFUNDED: 'payment.refunded',
  MESSAGE_HANDLED: 'message.handled',
  MESSAGE_REOPENED: 'message.reopened',
  ARTIST_VERIFIED: 'artist.verified',
  ARTIST_UNVERIFIED: 'artist.unverified',
  HOMEPAGE_UPDATED: 'homepage.updated',
  ANNOUNCEMENT_POSTED: 'announcement.posted',
  ANNOUNCEMENT_REMOVED: 'announcement.removed',
  PAYMENT_REMINDED: 'payment.reminded',
  LOT_PASSED_TO_RUNNER_UP: 'lot.passed_to_runner_up',
});

export const MEDIUMS = Object.freeze([
  'digital-painting',
  'painting',
  'printmaking',
  'illustration',
  '3d',
  'photography',
  'generative',
  'pixel-art',
  'mixed-media',
  'other',
]);

export const ARTWORK_STATUS = Object.freeze({
  AVAILABLE: 'available',
  IN_AUCTION: 'in_auction',
  SOLD: 'sold',
});

export const AUCTION_STATUS = Object.freeze({
  SCHEDULED: 'scheduled',
  LIVE: 'live',
  ENDED: 'ended',
  CANCELLED: 'cancelled',
});

export const NOTIFICATION_TYPES = Object.freeze({
  OUTBID: 'outbid',
  NEW_BID: 'new_bid',               // to the artist
  AUCTION_STARTED: 'auction_started',
  AUCTION_WON: 'auction_won',
  AUCTION_LOST: 'auction_lost',
  AUCTION_SOLD: 'auction_sold',     // to the artist
  AUCTION_UNSOLD: 'auction_unsold', // to the artist
  PAYMENT_RECEIVED: 'payment_received', // to the buyer
  SALE_PAID: 'sale_paid',               // to the artist
  SYSTEM: 'system',
});

/** What a contact-form message is about (value → label shown in emails). */
export const CONTACT_TOPICS = Object.freeze({
  general: 'General question',
  auction: 'Bidding or an auction',
  payment: 'Payment',
  delivery: 'Delivery',
  account: 'My account',
  bug: 'Report a bug',
});

/** Where the winner's payment for an ended auction stands (kept on the auction). */
export const AUCTION_PAYMENT = Object.freeze({
  NONE: 'none',         // no winner, or ended before payments existed
  AWAITING: 'awaiting', // won, not paid yet
  PAID: 'paid',
  REFUNDED: 'refunded',
});

/** One Razorpay order and what happened to it. */
export const PAYMENT_STATUS = Object.freeze({
  CREATED: 'created',   // order created, checkout not completed
  FAILED: 'failed',     // last attempt failed; the same order can be retried
  PAID: 'paid',
  PARTIALLY_REFUNDED: 'partially_refunded',
  REFUNDED: 'refunded',
});

export const LIMITS = Object.freeze({
  MAX_PRICE: 100_000_000,
  DEFAULT_MIN_INCREMENT: 100,
  MIN_AUCTION_MINUTES: 5,
  MAX_AUCTION_DAYS: 30,
  MAX_IMAGES: 6,
  MAX_PROCESS_STAGES: 4, // sketches and works in progress shown before the finished piece
  MAX_TAGS: 10,
  MAX_SPECIALTIES: 8,
});
