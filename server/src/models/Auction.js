import mongoose from 'mongoose';
import { AUCTION_PAYMENT, AUCTION_STATUS, LIMITS } from '../config/constants.js';
import { toJSONPlugin } from './plugins/toJSON.js';

const { Schema } = mongoose;

const wholeNumber = {
  validator: Number.isInteger,
  message: '{PATH} must be a whole number',
};

const auctionSchema = new Schema(
  {
    artwork: { type: Schema.Types.ObjectId, ref: 'Artwork', required: true, index: true },
    artist: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    profile: { type: Schema.Types.ObjectId, ref: 'ArtistProfile', required: true },

    startingPrice: { type: Number, required: true, min: 1, max: LIMITS.MAX_PRICE, validate: wholeNumber },
    currentPrice: { type: Number, required: true, min: 0, validate: wholeNumber },
    minIncrement: {
      type: Number,
      default: LIMITS.DEFAULT_MIN_INCREMENT,
      min: 1,
      validate: wholeNumber,
    },

    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
    status: {
      type: String,
      enum: Object.values(AUCTION_STATUS),
      default: AUCTION_STATUS.SCHEDULED,
    },

    bidCount: { type: Number, default: 0, min: 0 },
    highestBid: { type: Schema.Types.ObjectId, ref: 'Bid', default: null },
    highestBidder: { type: Schema.Types.ObjectId, ref: 'User', default: null },

    winner: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    winningBid: { type: Schema.Types.ObjectId, ref: 'Bid', default: null },
    endedAt: { type: Date, default: null },

    // The winner's payment (private: never part of public auction payloads)
    paymentStatus: { type: String, enum: Object.values(AUCTION_PAYMENT), default: AUCTION_PAYMENT.NONE },
    paymentDueAt: { type: Date, default: null },
    paidAt: { type: Date, default: null },
    // Copied from the artwork so public lists can skip lots whose artwork an admin hid
    artworkHidden: { type: Boolean, default: false },
    cancelledBy: { type: String, enum: ['', 'artist', 'admin'], default: '' },
    cancelReason: { type: String, trim: true, maxlength: 300, default: '' },
    // payment reminders to the winner (the automatic one after a day, and any an admin sends)
    remindersSent: { type: Number, default: 0 },
    lastReminderAt: { type: Date, default: null },
    autoReminderSent: { type: Boolean, default: false },
    // winners who didn't pay in time and lost the lot to the next bidder (by an admin)
    passedOver: { type: [{ type: Schema.Types.ObjectId, ref: 'User' }], default: [] },
  },
  { timestamps: true }
);

auctionSchema.plugin(toJSONPlugin);

auctionSchema.index({ status: 1, endTime: 1 });   // closer job (Part 8)
auctionSchema.index({ status: 1, startTime: 1 }); // starter job (Part 6)
auctionSchema.index({ paymentStatus: 1, autoReminderSent: 1, endedAt: 1 }); // payment reminders

auctionSchema.pre('validate', function auctionPreValidate() {
  if (this.isNew && this.currentPrice == null) this.currentPrice = this.startingPrice;
  if (this.startTime && this.endTime && this.endTime <= this.startTime) {
    this.invalidate('endTime', 'End time must be after start time');
  }
});

/** Minimum amount the next bid must reach. */
auctionSchema.virtual('nextMinBid').get(function nextMinBid() {
  if (this.startingPrice == null) return undefined;
  return this.bidCount > 0 ? this.currentPrice + this.minIncrement : this.startingPrice;
});

/** Status implied by the clock (cancelled/ended are terminal). Used by Part 6. */
auctionSchema.methods.statusAt = function statusAt(now = new Date()) {
  if (this.status === AUCTION_STATUS.CANCELLED || this.status === AUCTION_STATUS.ENDED) return this.status;
  if (now >= this.endTime) return AUCTION_STATUS.ENDED;
  if (now >= this.startTime) return AUCTION_STATUS.LIVE;
  return AUCTION_STATUS.SCHEDULED;
};

export const Auction = mongoose.models.Auction || mongoose.model('Auction', auctionSchema);
