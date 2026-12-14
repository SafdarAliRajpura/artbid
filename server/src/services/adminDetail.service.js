import {
  AdminAction,
  ArtistProfile,
  Artwork,
  Auction,
  Bid,
  ContactMessage,
  Payment,
  PaymentEvent,
  User,
} from '../models/index.js';
import { AUCTION_PAYMENT, AUCTION_STATUS, CONTACT_TOPICS, ROLES } from '../config/constants.js';
import { env } from '../config/env.js';
import { findRunnerUp, netSaleStages } from './sales.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegex } from '../utils/strings.js';
import { formatRupees } from '../utils/money.js';

/**
 * The admin dashboard's detail panels (a user, an auction, a payment: everything about it in one
 * place) and its search-everything box.
 */

const PROFILE_FIELDS = 'displayName slug avatarUrl isVerified';

const historyFor = (targetType, targetId) =>
  AdminAction.find({ targetType, targetId }).sort({ createdAt: -1 }).limit(20).populate('admin', 'name avatarUrl').lean();

const actionRow = (a) => ({
  id: String(a._id),
  action: a.action,
  summary: a.summary,
  reason: a.reason,
  admin: a.admin?.name ?? 'An admin',
  at: a.createdAt,
});

const paymentRow = (p) => ({
  id: String(p._id),
  auctionId: String(p.auction?._id ?? p.auction),
  title: p.artwork?.title ?? 'Artwork',
  amount: p.amount / 100,
  amountRefunded: p.amountRefunded / 100,
  status: p.status,
  method: p.method,
  reference: p.razorpayPaymentId,
  duplicate: p.duplicate,
  paidAt: p.paidAt,
  createdAt: p.createdAt,
});

/** Whether a lot is past its payment deadline, still unpaid. */
export const isOverdue = (a, now = Date.now()) =>
  a.status === AUCTION_STATUS.ENDED &&
  a.paymentStatus === AUCTION_PAYMENT.AWAITING &&
  a.paymentDueAt &&
  new Date(a.paymentDueAt).getTime() < now;

/* ---------- user ---------- */

export async function userDetail(userId) {
  const user = await User.findById(userId).select('name email role avatarUrl isActive createdAt lastLoginAt').lean();
  if (!user || user.role === ROLES.ADMIN) throw ApiError.notFound('User not found'); // admin accounts stay private
  const id = user._id;

  const [profile, bids, wins, payments, messages, actions, artworks, sales] = await Promise.all([
    user.role === ROLES.ARTIST
      ? ArtistProfile.findOne({ user: id }).select(`${PROFILE_FIELDS} location bio createdAt`).lean()
      : null,
    Bid.find({ bidder: id })
      .sort({ createdAt: -1 })
      .limit(15)
      .populate({
        path: 'auction',
        select: 'artwork status highestBidder currentPrice',
        populate: { path: 'artwork', select: 'title images' },
      })
      .lean(),
    Auction.find({ winner: id }).sort({ endedAt: -1 }).limit(10).populate('artwork', 'title images').lean(),
    Payment.find({ buyer: id }).sort({ createdAt: -1 }).limit(10).populate('artwork', 'title').lean(),
    ContactMessage.find({ $or: [{ user: id }, { email: user.email }] })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean(),
    historyFor('user', id),
    user.role === ROLES.ARTIST
      ? Artwork.find({ artist: id }).sort({ createdAt: -1 }).limit(12).select('title images status hidden').lean()
      : [],
    user.role === ROLES.ARTIST
      ? Auction.aggregate([
          { $match: { artist: id, paymentStatus: AUCTION_PAYMENT.PAID } },
          ...netSaleStages(),
          { $group: { _id: null, count: { $sum: 1 }, total: { $sum: '$net' } } },
        ])
      : [],
  ]);
  const profileHistory = profile ? await historyFor('artist', profile._id) : [];
  // real totals: the lists below only carry the latest few
  const [bidCount, winCount, paymentCount, artworkCount] = await Promise.all([
    Bid.countDocuments({ bidder: id }),
    Auction.countDocuments({ winner: id }),
    Payment.countDocuments({ buyer: id }),
    user.role === ROLES.ARTIST ? Artwork.countDocuments({ artist: id }) : 0,
  ]);

  return {
    id: String(id),
    name: user.name,
    email: user.email,
    role: user.role,
    avatarUrl: user.avatarUrl,
    isActive: user.isActive,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
    profile: profile
      ? {
          id: String(profile._id),
          displayName: profile.displayName,
          slug: profile.slug,
          isVerified: profile.isVerified,
          location: profile.location ?? '',
          bio: profile.bio ?? '',
        }
      : null,
    stats: {
      bids: bidCount,
      wins: winCount,
      sales: sales[0]?.count ?? 0,
      raised: sales[0]?.total ?? 0,
      artworks: artworkCount,
      payments: paymentCount,
    },
    bids: bids.map((b) => ({
      id: String(b._id),
      amount: b.amount,
      at: b.createdAt,
      auctionId: String(b.auction?._id ?? ''),
      title: b.auction?.artwork?.title ?? 'Artwork',
      image: b.auction?.artwork?.images?.[0] ?? null,
      leading: Boolean(
        b.auction &&
        b.auction.status === AUCTION_STATUS.LIVE &&
        String(b.auction.highestBidder) === String(id) &&
        b.amount === b.auction.currentPrice
      ),
    })),
    wins: wins.map((a) => ({
      auctionId: String(a._id),
      title: a.artwork?.title ?? 'Artwork',
      image: a.artwork?.images?.[0] ?? null,
      price: a.currentPrice,
      paymentStatus: a.paymentStatus,
      overdue: Boolean(isOverdue(a)),
      endedAt: a.endedAt,
    })),
    payments: payments.map(paymentRow),
    artworks: artworks.map((w) => ({
      id: String(w._id),
      title: w.title,
      image: w.images?.[0] ?? null,
      status: w.status,
      hidden: Boolean(w.hidden),
    })),
    messages: messages.map((m) => ({
      id: String(m._id),
      topic: CONTACT_TOPICS[m.topic] ?? m.topic,
      message: m.message,
      handledAt: m.handledAt,
      at: m.createdAt,
    })),
    history: [...actions, ...profileHistory].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map(actionRow),
  };
}

/* ---------- auction ---------- */

export async function auctionDetail(auctionId) {
  const a = await Auction.findById(auctionId)
    .populate('artwork', 'title description medium images hidden hiddenReason')
    .populate('profile', PROFILE_FIELDS)
    .populate('winner highestBidder', 'name email')
    .populate('passedOver', 'name')
    .lean();
  if (!a) throw ApiError.notFound('Auction not found');

  const [latestBids, payments, actions] = await Promise.all([
    // the newest (and so highest) 300 bids; a busy lot's opening bids are the ones left out
    Bid.find({ auction: a._id }).sort({ createdAt: -1, _id: -1 }).limit(300).populate('bidder', 'name').lean(),
    Payment.find({ auction: a._id }).sort({ createdAt: -1 }).populate('artwork', 'title').populate('buyer', 'name').lean(),
    historyFor('auction', a._id),
  ]);

  const bids = latestBids.reverse(); // oldest first, as the timeline reads

  // who "offer to the runner-up" would pick: the same rule the action itself uses
  const runnerUp = a.winner && a.paymentStatus === AUCTION_PAYMENT.AWAITING ? await findRunnerUp(a) : null;

  return {
    id: String(a._id),
    title: a.artwork?.title ?? 'Artwork',
    artworkId: String(a.artwork?._id ?? ''),
    description: a.artwork?.description ?? '',
    medium: a.artwork?.medium ?? '',
    image: a.artwork?.images?.[0] ?? null,
    artworkHidden: Boolean(a.artwork?.hidden),
    artist: a.profile ? { name: a.profile.displayName, slug: a.profile.slug, isVerified: a.profile.isVerified } : null,
    artistId: String(a.artist),
    status: a.status,
    startingPrice: a.startingPrice,
    minIncrement: a.minIncrement,
    currentPrice: a.currentPrice,
    bidCount: a.bidCount,
    startTime: a.startTime,
    endTime: a.endTime,
    endedAt: a.endedAt,
    winner: a.winner ? { id: String(a.winner._id), name: a.winner.name, email: a.winner.email } : null,
    leader: a.highestBidder ? { id: String(a.highestBidder._id), name: a.highestBidder.name } : null,
    paymentStatus: a.paymentStatus,
    paymentDueAt: a.paymentDueAt,
    paidAt: a.paidAt,
    overdue: Boolean(isOverdue(a)),
    remindersSent: a.remindersSent ?? 0,
    lastReminderAt: a.lastReminderAt ?? null,
    passedOver: (a.passedOver ?? []).map((u) => u.name),
    runnerUp: runnerUp ? { id: String(runnerUp.bidder._id), name: runnerUp.bidder.name, amount: runnerUp.amount } : null,
    paymentWindowHours: env.paymentWindowHours,
    cancelledBy: a.cancelledBy,
    cancelReason: a.cancelReason,
    bids: bids.map((b) => ({
      id: String(b._id),
      amount: b.amount,
      bidder: b.bidder?.name ?? 'A collector',
      bidderId: String(b.bidder?._id ?? ''),
      at: b.createdAt,
    })),
    payments: payments.map((p) => ({ ...paymentRow(p), buyer: p.buyer?.name ?? '' })),
    history: actions.map(actionRow),
  };
}

/* ---------- payment ---------- */

export async function paymentDetail(paymentId) {
  const p = await Payment.findById(paymentId)
    .populate('artwork', 'title images')
    .populate('buyer', 'name email')
    .populate('seller', 'name email')
    .populate('auction', 'status paymentStatus currentPrice')
    .lean();
  if (!p) throw ApiError.notFound('Payment not found');

  const [events, actions] = await Promise.all([
    PaymentEvent.find({
      $or: [{ orderId: p.razorpayOrderId }, ...(p.razorpayPaymentId ? [{ paymentId: p.razorpayPaymentId }] : [])],
    })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean(),
    historyFor('payment', p._id),
  ]);
  const pending = (p.refunds ?? []).filter((r) => r.status === 'pending').reduce((sum, r) => sum + r.amount, 0);

  return {
    ...paymentRow(p),
    image: p.artwork?.images?.[0] ?? null,
    orderId: p.razorpayOrderId,
    confirmedBy: p.confirmedBy,
    failureReason: p.failureReason,
    refundable: ['paid', 'partially_refunded'].includes(p.status) ? (p.amount - p.amountRefunded - pending) / 100 : 0,
    buyer: p.buyer ? { id: String(p.buyer._id), name: p.buyer.name, email: p.buyer.email } : null,
    seller: p.seller ? { id: String(p.seller._id), name: p.seller.name, email: p.seller.email } : null,
    refunds: (p.refunds ?? []).map((r) => ({ id: r.razorpayRefundId, amount: r.amount / 100, status: r.status, at: r.at })),
    events: events.map((e) => ({ id: String(e._id), type: e.type, at: e.createdAt })),
    history: actions.map(actionRow),
  };
}

/* ---------- search everything ---------- */

const PAGES = [
  { label: 'Overview', to: '/admin', words: 'overview dashboard home vault' },
  { label: 'Live floor', to: '/admin/live', words: 'live floor now bids' },
  { label: 'Auctions', to: '/admin/auctions', words: 'auctions lots cancel overdue' },
  { label: 'Users', to: '/admin/users', words: 'users members collectors artists accounts' },
  { label: 'Artworks', to: '/admin/artworks', words: 'artworks hide hidden moderate' },
  { label: 'Payments', to: '/admin/payments', words: 'payments refunds money razorpay' },
  { label: 'Messages', to: '/admin/messages', words: 'messages contact inbox support' },
  { label: 'Homepage', to: '/admin/homepage', words: 'homepage featured spotlight pinned announcement banner curate' },
  { label: 'Health', to: '/admin/health', words: 'health status system webhook email uptime' },
  { label: 'Action log', to: '/admin/log', words: 'action log history audit' },
];

export async function search(q) {
  const text = q.trim();
  const pattern = { $regex: escapeRegex(text), $options: 'i' };
  const lower = text.toLowerCase();

  const [users, artworks, payments, messages] = await Promise.all([
    User.find({ role: { $ne: ROLES.ADMIN }, $or: [{ name: pattern }, { email: pattern }] })
      .limit(6)
      .select('name email role avatarUrl isActive')
      .lean(),
    Artwork.find({ title: pattern }).limit(6).select('title images status hidden').populate('profile', 'displayName').lean(),
    /^(pay|order)_/i.test(text)
      ? Payment.find({ $or: [{ razorpayPaymentId: pattern }, { razorpayOrderId: pattern }] })
          .limit(6)
          .populate('artwork', 'title')
          .lean()
      : [],
    ContactMessage.find({ $or: [{ name: pattern }, { email: pattern }, { reference: pattern }] })
      .sort({ createdAt: -1 })
      .limit(4)
      .lean(),
  ]);
  const auctions = artworks.length
    ? await Auction.find({ artwork: { $in: artworks.map((w) => w._id) } })
        .sort({ createdAt: -1 })
        .limit(6)
        .populate('artwork', 'title images')
        .lean()
    : [];

  return {
    pages: PAGES.filter((p) => p.words.includes(lower) || p.label.toLowerCase().includes(lower)).map(({ label, to }) => ({
      label,
      to,
    })),
    users: users.map((u) => ({
      id: String(u._id),
      name: u.name,
      email: u.email,
      role: u.role,
      avatarUrl: u.avatarUrl,
      isActive: u.isActive,
    })),
    auctions: auctions.map((a) => ({
      id: String(a._id),
      title: a.artwork?.title ?? 'Artwork',
      image: a.artwork?.images?.[0] ?? null,
      status: a.status,
      price: a.currentPrice,
    })),
    artworks: artworks.map((w) => ({
      id: String(w._id),
      title: w.title,
      image: w.images?.[0] ?? null,
      artist: w.profile?.displayName ?? '',
      hidden: Boolean(w.hidden),
    })),
    payments: payments.map((p) => ({
      id: String(p._id),
      title: p.artwork?.title ?? 'Artwork',
      amount: formatRupees(p.amount / 100),
      reference: p.razorpayPaymentId ?? p.razorpayOrderId,
      status: p.status,
    })),
    messages: messages.map((m) => ({
      id: String(m._id),
      name: m.name,
      topic: CONTACT_TOPICS[m.topic] ?? m.topic,
      handled: Boolean(m.handledAt),
    })),
  };
}
