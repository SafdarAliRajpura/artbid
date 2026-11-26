import mongoose from 'mongoose';
import { toJSONPlugin } from './plugins/toJSON.js';

const { Schema } = mongoose;

const bidSchema = new Schema(
  {
    auction: { type: Schema.Types.ObjectId, ref: 'Auction', required: true },
    bidder: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    amount: {
      type: Number,
      required: true,
      min: 1,
      validate: { validator: Number.isInteger, message: 'Bid must be a whole number' },
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

bidSchema.plugin(toJSONPlugin);

// Two bids on the same auction can never share an amount → race-condition guard
bidSchema.index({ auction: 1, amount: -1 }, { unique: true });
bidSchema.index({ auction: 1, createdAt: -1 });
bidSchema.index({ bidder: 1, createdAt: -1 });

export const Bid = mongoose.models.Bid || mongoose.model('Bid', bidSchema);
