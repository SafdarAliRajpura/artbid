export const ROLES = Object.freeze({
  ARTIST: 'artist',
  BIDDER: 'bidder',
});

export const MEDIUMS = Object.freeze([
  'digital-painting',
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
  SYSTEM: 'system',
});

export const LIMITS = Object.freeze({
  MAX_PRICE: 100_000_000,
  DEFAULT_MIN_INCREMENT: 100,
  MIN_AUCTION_MINUTES: 5,
  MAX_AUCTION_DAYS: 30,
  MAX_IMAGES: 6,
  MAX_TAGS: 10,
  MAX_SPECIALTIES: 8,
});
