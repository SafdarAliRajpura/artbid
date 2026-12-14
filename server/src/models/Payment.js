import mongoose from 'mongoose';
import { PAYMENT_STATUS } from '../config/constants.js';
import { toJSONPlugin } from './plugins/toJSON.js';

const { Schema } = mongoose;

const wholePaise = { validator: Number.isInteger, message: 'Amounts are stored in whole paise' };

const refundSchema = new Schema(
  {
    razorpayRefundId: { type: String, required: true },
    amount: { type: Number, required: true, min: 0, validate: wholePaise },
    status: { type: String, enum: ['pending', 'processed', 'failed'], default: 'pending' },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

/**
 * One Razorpay order for a won auction, and what happened to it. Amounts are in paise (₹1 = 100)
 * and always come from the winning bid in the database, never from the browser. Card details are
 * never seen or stored: Razorpay handles them.
 */
const paymentSchema = new Schema(
  {
    auction: { type: Schema.Types.ObjectId, ref: 'Auction', required: true },
    artwork: { type: Schema.Types.ObjectId, ref: 'Artwork', required: true },
    buyer: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    seller: { type: Schema.Types.ObjectId, ref: 'User', required: true },

    amount: { type: Number, required: true, min: 100, validate: wholePaise },
    currency: { type: String, default: 'INR' },

    razorpayOrderId: { type: String, required: true, unique: true },
    razorpayPaymentId: { type: String, default: null },
    status: { type: String, enum: Object.values(PAYMENT_STATUS), default: PAYMENT_STATUS.CREATED },
    method: { type: String, default: '' }, // card, upi, netbanking, wallet…
    failureReason: { type: String, default: '' },
    confirmedBy: { type: String, enum: ['', 'checkout', 'webhook'], default: '' },
    paidAt: { type: Date, default: null },

    // Set while this order can still be paid; unique, so one auction never has two open orders
    openOrderFor: { type: Schema.Types.ObjectId, default: null },
    // Paid after the lot was already paid by another order: refunded automatically
    duplicate: { type: Boolean, default: false },

    amountRefunded: { type: Number, default: 0, min: 0, validate: wholePaise },
    refunds: { type: [refundSchema], default: [] },
    // Set while an admin's refund is being sent to Razorpay, so two at once can't both go through
    refundLockedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

paymentSchema.plugin(toJSONPlugin);

paymentSchema.index({ razorpayPaymentId: 1 }, { unique: true, partialFilterExpression: { razorpayPaymentId: { $type: 'string' } } });
paymentSchema.index({ openOrderFor: 1 }, { unique: true, partialFilterExpression: { openOrderFor: { $type: 'objectId' } } });
paymentSchema.index({ auction: 1, buyer: 1, status: 1 });
paymentSchema.index({ buyer: 1, createdAt: -1 });

export const Payment = mongoose.models.Payment || mongoose.model('Payment', paymentSchema);
