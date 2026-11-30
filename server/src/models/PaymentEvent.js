import mongoose from 'mongoose';

const { Schema } = mongoose;

/**
 * Every Razorpay webhook we handled, keyed by its event id. Razorpay may deliver the same event
 * more than once; the unique id makes handling it twice impossible. Also an audit trail.
 */
const paymentEventSchema = new Schema(
  {
    eventId: { type: String, required: true, unique: true },
    type: { type: String, required: true },
    orderId: { type: String, default: '' },
    paymentId: { type: String, default: '' },
    matched: { type: Boolean, default: false }, // false: not an ArtBid order (the Razorpay account is shared)
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Keep the audit trail for a year
paymentEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 365 * 24 * 60 * 60 });

export const PaymentEvent = mongoose.models.PaymentEvent || mongoose.model('PaymentEvent', paymentEventSchema);
