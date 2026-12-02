import { Auction, User } from '../models/index.js';
import { AUCTION_PAYMENT, AUCTION_STATUS, NOTIFICATION_TYPES } from '../config/constants.js';
import { env } from '../config/env.js';
import { formatRupees } from '../utils/money.js';
import { notify } from './notification.service.js';
import { sendEmail } from './email.service.js';
import { paymentReminderEmail } from './emailTemplates.js';

const BATCH = 20;

/** Reminds the winner of an unpaid lot (notification + email). Returns the updated auction. */
export async function remindWinner(auction) {
  const doc = auction.artwork?.title ? auction : await Auction.findById(auction._id).populate('artwork', 'title');
  const winner = await User.findById(doc.winner).select('name email isActive');
  if (!winner) return null;

  const title = doc.artwork?.title ?? 'your artwork';
  const hoursLeft = doc.paymentDueAt ? Math.max(0, Math.ceil((doc.paymentDueAt.getTime() - Date.now()) / 3_600_000)) : 0;
  const url = `${env.appUrl}/me/payments/${doc._id}`;

  await notify({
    user: winner._id,
    type: NOTIFICATION_TYPES.SYSTEM,
    title: 'Your payment is still due',
    message: `"${title}" is waiting for your payment of ${formatRupees(doc.currentPrice)}.${hoursLeft ? ` About ${hoursLeft} hour${hoursLeft === 1 ? '' : 's'} left.` : ''}`,
    link: `/me/payments/${doc._id}`,
  }).catch(() => {});
  if (winner.isActive) {
    await sendEmail({
      to: winner.email,
      ...paymentReminderEmail({ name: winner.name, title, amount: doc.currentPrice, url, hoursLeft }),
    }).catch((err) => console.error('✖ Payment reminder email failed:', err.message));
  }

  return Auction.findByIdAndUpdate(doc._id, { $inc: { remindersSent: 1 }, $set: { lastReminderAt: new Date() } }, { new: true });
}

/** The automatic reminder: once per lot, PAYMENT_REMINDER_HOURS after it was won. */
export async function sendDueReminders(now = new Date()) {
  if (!env.paymentReminderHours) return 0;
  const cutoff = new Date(now.getTime() - env.paymentReminderHours * 3_600_000);
  // only recent wins: lots that ended long ago (before reminders existed) are left to the admin
  const oldest = new Date(now.getTime() - (env.paymentWindowHours + 24) * 3_600_000);
  const due = await Auction.find({
    status: AUCTION_STATUS.ENDED,
    paymentStatus: AUCTION_PAYMENT.AWAITING,
    winner: { $ne: null },
    autoReminderSent: { $ne: true },
    endedAt: { $lte: cutoff, $gte: oldest },
  })
    .select('_id')
    .limit(BATCH);

  let sent = 0;
  for (const { _id } of due) {
    // claim it first, so two servers (or two ticks) never send the same reminder twice
    const claimed = await Auction.findOneAndUpdate(
      { _id, autoReminderSent: { $ne: true }, paymentStatus: AUCTION_PAYMENT.AWAITING },
      { $set: { autoReminderSent: true } },
      { new: true }
    ).populate('artwork', 'title');
    if (claimed && (await remindWinner(claimed))) sent += 1;
  }
  return sent;
}
