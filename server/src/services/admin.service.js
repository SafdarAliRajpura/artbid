import { AdminAction, ArtistProfile, Artwork, Auction, Bid, ContactMessage, Payment, User } from '../models/index.js';
import {
  ADMIN_ACTIONS,
  ARTWORK_STATUS,
  AUCTION_PAYMENT,
  AUCTION_STATUS,
  CONTACT_TOPICS,
  NOTIFICATION_TYPES,
  PAYMENT_STATUS,
  ROLES,
} from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';
import { paginate } from '../utils/respond.js';
import { escapeRegex } from '../utils/strings.js';
import { formatRupees } from '../utils/money.js';
import { emitAuctionEvent, AUCTION_EVENTS } from './auctionEvents.js';
import { notify } from './notification.service.js';
import { refundPayment } from './payment.service.js';
import { publishActivity, ACTIVITY } from './adminFeed.js';
import { disconnectUser, viewerCounts } from '../sockets/index.js';
import { env } from '../config/env.js';
import { sendEmail } from './email.service.js';
import { runnerUpEmail } from './emailTemplates.js';
import { remindWinner } from './paymentReminders.js';
import { isOverdue } from './adminDetail.service.js';

/**
 * Everything behind /api/admin. Every route is admin-only (see routes/admin.routes.js), and every
 * change an admin makes is written to the action log first-hand, with its reason.
 */

const { SCHEDULED, LIVE, ENDED, CANCELLED } = AUCTION_STATUS;
const TZ = 'Asia/Kolkata'; // days are counted in Indian time
const DAY_MS = 24 * 60 * 60 * 1000;
const PROFILE_FIELDS = 'displayName slug avatarUrl';

/* ---------- action log ---------- */

export async function logAction(admin, { action, targetType, targetId, summary, reason = '' }) {
  const entry = await AdminAction.create({ admin: admin._id, action, targetType, targetId, summary, reason });
  publishActivity({ type: ACTIVITY.ADMIN, title: `${admin.name}: ${summary}`, detail: reason, link: '/admin/log' });
  return entry;
}

export async function listActions({ page, limit }) {
  const [items, total] = await Promise.all([
    AdminAction.find()
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('admin', 'name avatarUrl'),
    AdminAction.countDocuments(),
  ]);
  return { items, meta: paginate({ page, limit, total }) };
}

/* ---------- overview ---------- */

/** "2026-12-02" for a date, in Indian time. */
export function dayKey(date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

/** Midnight (Indian time) `daysAgo` days before `now`, as a Date. */
export function startOfDay(now, daysAgo = 0) {
  const key = dayKey(new Date(now.getTime() - daysAgo * DAY_MS));
  return new Date(`${key}T00:00:00+05:30`);
}

/** Every day in the range, oldest first, so the charts have no gaps. */
export function dayKeys(from, days) {
  return Array.from({ length: days }, (_, i) => dayKey(new Date(from.getTime() + i * DAY_MS + DAY_MS / 2)));
}

const byDay = (field) => ({ $dateToString: { format: '%Y-%m-%d', date: `$${field}`, timezone: TZ } });

/** Paid sales (the winning price of lots whose payment went through and wasn't refunded). */
const paidIn = (from, to) => ({ paymentStatus: AUCTION_PAYMENT.PAID, paidAt: { $gte: from, $lt: to } });

async function sumSales(from, to) {
  const [row] = await Auction.aggregate([
    { $match: paidIn(from, to) },
    { $group: { _id: null, total: { $sum: '$currentPrice' }, count: { $sum: 1 } } },
  ]);
  return { total: row?.total ?? 0, count: row?.count ?? 0 };
}

const countIn = (Model, field, from, to, extra = {}) => Model.countDocuments({ ...extra, [field]: { $gte: from, $lt: to } });

export async function overview({ days = 30, now = new Date() } = {}) {
  const from = startOfDay(now, days - 1);
  const prevFrom = new Date(from.getTime() - days * DAY_MS);
  const today = startOfDay(now);
  const notAdmin = { role: { $ne: ROLES.ADMIN } };

  const [
    sales,
    prevSales,
    awaiting,
    live,
    scheduled,
    bidsToday,
    bids,
    prevBids,
    newUsers,
    prevNewUsers,
    endedRows,
    salesByDay,
    bidsByDay,
    signupsByDay,
    mediums,
    topArtists,
    topLots,
    roleCounts,
    artworkCounts,
    openMessages,
  ] = await Promise.all([
    sumSales(from, now),
    sumSales(prevFrom, from),
    Auction.aggregate([
      { $match: { status: ENDED, winner: { $ne: null }, paymentStatus: AUCTION_PAYMENT.AWAITING } },
      {
        $group: {
          _id: null,
          total: { $sum: '$currentPrice' },
          count: { $sum: 1 },
          overdue: { $sum: { $cond: [{ $lt: ['$paymentDueAt', now] }, 1, 0] } },
        },
      },
    ]),
    Auction.countDocuments({ status: LIVE }),
    Auction.countDocuments({ status: SCHEDULED }),
    countIn(Bid, 'createdAt', today, now),
    countIn(Bid, 'createdAt', from, now),
    countIn(Bid, 'createdAt', prevFrom, from),
    countIn(User, 'createdAt', from, now, notAdmin),
    countIn(User, 'createdAt', prevFrom, from, notAdmin),
    Auction.aggregate([
      { $match: { status: ENDED, endedAt: { $gte: from, $lt: now } } },
      { $group: { _id: null, ended: { $sum: 1 }, sold: { $sum: { $cond: [{ $ne: ['$winner', null] }, 1, 0] } } } },
    ]),
    Auction.aggregate([
      { $match: paidIn(from, now) },
      { $group: { _id: byDay('paidAt'), total: { $sum: '$currentPrice' }, count: { $sum: 1 } } },
    ]),
    Bid.aggregate([
      { $match: { createdAt: { $gte: from, $lt: now } } },
      { $group: { _id: byDay('createdAt'), count: { $sum: 1 } } },
    ]),
    User.aggregate([
      { $match: { ...notAdmin, createdAt: { $gte: from, $lt: now } } },
      { $group: { _id: byDay('createdAt'), count: { $sum: 1 } } },
    ]),
    Auction.aggregate([
      { $match: paidIn(from, now) },
      {
        $lookup: {
          from: 'artworks',
          localField: 'artwork',
          foreignField: '_id',
          as: 'art',
          pipeline: [{ $project: { medium: 1 } }],
        },
      },
      {
        $group: { _id: { $ifNull: [{ $first: '$art.medium' }, 'other'] }, total: { $sum: '$currentPrice' }, count: { $sum: 1 } },
      },
      { $sort: { total: -1 } },
    ]),
    Auction.aggregate([
      { $match: paidIn(from, now) },
      { $group: { _id: '$profile', total: { $sum: '$currentPrice' }, count: { $sum: 1 } } },
      { $sort: { total: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: 'artistprofiles',
          localField: '_id',
          foreignField: '_id',
          as: 'p',
          pipeline: [{ $project: { displayName: 1, slug: 1, avatarUrl: 1 } }],
        },
      },
    ]),
    Auction.find({ status: ENDED, winner: { $ne: null }, endedAt: { $gte: from, $lt: now } })
      .sort({ currentPrice: -1 })
      .limit(5)
      .populate('artwork', 'title images')
      .populate('profile', PROFILE_FIELDS)
      .lean(),
    User.aggregate([
      {
        $group: {
          _id: '$role',
          count: { $sum: 1 },
          joined: { $sum: { $cond: [{ $and: [{ $gte: ['$createdAt', from] }, { $lt: ['$createdAt', now] }] }, 1, 0] } },
        },
      },
    ]),
    Artwork.aggregate([{ $group: { _id: '$hidden', count: { $sum: 1 } } }]),
    ContactMessage.countDocuments({ handledAt: null }),
  ]);

  const salesMap = new Map(salesByDay.map((r) => [r._id, r]));
  const bidsMap = new Map(bidsByDay.map((r) => [r._id, r.count]));
  const signupMap = new Map(signupsByDay.map((r) => [r._id, r.count]));
  const series = dayKeys(from, days).map((date) => ({
    date,
    sales: salesMap.get(date)?.total ?? 0,
    lots: salesMap.get(date)?.count ?? 0,
    bids: bidsMap.get(date) ?? 0,
    signups: signupMap.get(date) ?? 0,
  }));

  const roles = Object.fromEntries(roleCounts.map((r) => [r._id, r.count]));
  const joined = Object.fromEntries(roleCounts.map((r) => [r._id, r.joined]));
  const hiddenCount = artworkCounts.find((r) => r._id === true)?.count ?? 0;
  const ended = endedRows[0]?.ended ?? 0;
  const sold = endedRows[0]?.sold ?? 0;

  return {
    range: { days, from, to: now },
    kpis: {
      sales: { value: sales.total, previous: prevSales.total, lots: sales.count },
      awaiting: { value: awaiting[0]?.total ?? 0, lots: awaiting[0]?.count ?? 0, overdue: awaiting[0]?.overdue ?? 0 },
      live: { value: live, scheduled },
      bids: { value: bids, previous: prevBids, today: bidsToday },
      newUsers: { value: newUsers, previous: prevNewUsers },
      sellThrough: { value: ended ? Math.round((sold / ended) * 100) : null, sold, ended },
    },
    series,
    mediums: mediums.map((m) => ({ medium: m._id, total: m.total, count: m.count })),
    topArtists: topArtists.map((a) => ({
      name: a.p[0]?.displayName ?? 'Artist',
      slug: a.p[0]?.slug ?? '',
      avatarUrl: a.p[0]?.avatarUrl ?? '',
      total: a.total,
      count: a.count,
    })),
    topLots: topLots.map((a) => ({
      auctionId: String(a._id),
      title: a.artwork?.title ?? 'Artwork',
      image: a.artwork?.images?.[0] ?? null,
      artist: a.profile?.displayName ?? '',
      price: a.currentPrice,
      bids: a.bidCount,
      paymentStatus: a.paymentStatus,
    })),
    totals: {
      collectors: roles[ROLES.BIDDER] ?? 0,
      artists: roles[ROLES.ARTIST] ?? 0,
      admins: roles[ROLES.ADMIN] ?? 0,
      newCollectors: joined[ROLES.BIDDER] ?? 0, // joined in this period
      newArtists: joined[ROLES.ARTIST] ?? 0,
      artworks: artworkCounts.reduce((sum, r) => sum + r.count, 0),
      hiddenArtworks: hiddenCount,
      openMessages,
    },
  };
}

/* ---------- activity (the feed's history, before live updates take over) ---------- */

export async function recentActivity({ limit = 30 } = {}) {
  const [bids, users, payments, messages, auctions, actions] = await Promise.all([
    Bid.find()
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('bidder', 'name')
      .populate({ path: 'auction', select: 'artwork', populate: { path: 'artwork', select: 'title' } })
      .lean(),
    User.find({ role: { $ne: ROLES.ADMIN } })
      .sort({ createdAt: -1 })
      .limit(limit)
      .select('name role createdAt')
      .lean(),
    Payment.find({ paidAt: { $ne: null }, duplicate: false })
      .sort({ paidAt: -1 })
      .limit(limit)
      .populate('buyer', 'name')
      .populate('artwork', 'title')
      .lean(),
    ContactMessage.find().sort({ createdAt: -1 }).limit(limit).select('name topic createdAt').lean(),
    Auction.find({ status: { $in: [ENDED, CANCELLED] }, endedAt: { $ne: null } })
      .sort({ endedAt: -1 })
      .limit(limit)
      .populate('artwork', 'title')
      .lean(),
    AdminAction.find().sort({ createdAt: -1 }).limit(limit).populate('admin', 'name').lean(),
  ]);

  const items = [
    ...bids.map((b) => ({
      type: ACTIVITY.BID,
      title: `${b.bidder?.name ?? 'A collector'} bid ${formatRupees(b.amount)}`,
      detail: `on "${b.auction?.artwork?.title ?? 'an artwork'}"`,
      amount: b.amount,
      link: `/auctions/${b.auction?._id ?? ''}`,
      auctionId: String(b.auction?._id ?? ''),
      at: b.createdAt,
    })),
    ...users.map((u) => ({
      type: ACTIVITY.SIGNUP,
      title: `${u.name} joined`,
      detail: u.role === ROLES.ARTIST ? 'as an artist' : 'as a collector',
      role: u.role,
      at: u.createdAt,
    })),
    ...payments.map((p) => ({
      type: ACTIVITY.PAYMENT,
      title: `${p.buyer?.name ?? 'A collector'} paid ${formatRupees(p.amount / 100)}`,
      detail: `for "${p.artwork?.title ?? 'an artwork'}"`,
      amount: p.amount / 100,
      link: '/admin/payments',
      at: p.paidAt,
    })),
    ...messages.map((m) => ({
      type: ACTIVITY.MESSAGE,
      title: `New message from ${m.name}`,
      detail: CONTACT_TOPICS[m.topic] ?? 'Contact form',
      link: '/admin/messages',
      at: m.createdAt,
    })),
    ...auctions.map((a) =>
      a.status === CANCELLED
        ? {
            type: ACTIVITY.CANCELLED,
            title: a.cancelledBy === 'admin' ? 'An admin cancelled an auction' : 'An artist cancelled an auction',
            detail: `"${a.artwork?.title ?? 'an artwork'}"`,
            link: `/auctions/${a._id}`,
            auctionId: String(a._id),
            at: a.endedAt,
          }
        : {
            type: ACTIVITY.ENDED,
            title: a.winner ? `Sold for ${formatRupees(a.currentPrice)}` : 'Ended without a sale',
            detail: `"${a.artwork?.title ?? 'an artwork'}"`,
            amount: a.winner ? a.currentPrice : undefined,
            link: `/auctions/${a._id}`,
            auctionId: String(a._id),
            at: a.endedAt,
          }
    ),
    ...actions.map((x) => ({
      type: ACTIVITY.ADMIN,
      title: `${x.admin?.name ?? 'An admin'}: ${x.summary}`,
      detail: x.reason,
      link: '/admin/log',
      at: x.createdAt,
    })),
  ];

  return items
    .filter((item) => item.at)
    .sort((a, b) => new Date(b.at) - new Date(a.at))
    .slice(0, limit);
}

/* ---------- live floor ---------- */

export async function liveFloor() {
  const [live, next] = await Promise.all([
    Auction.find({ status: LIVE })
      .sort({ endTime: 1 })
      .limit(24)
      .populate('artwork', 'title images medium')
      .populate('profile', PROFILE_FIELDS)
      .lean(),
    Auction.find({ status: SCHEDULED })
      .sort({ startTime: 1 })
      .limit(3)
      .populate('artwork', 'title images')
      .populate('profile', PROFILE_FIELDS)
      .lean(),
  ]);
  const viewers = viewerCounts(live.map((a) => a._id));
  const shape = (a) => ({
    auctionId: String(a._id),
    title: a.artwork?.title ?? 'Artwork',
    image: a.artwork?.images?.[0] ?? null,
    medium: a.artwork?.medium ?? '',
    artist: a.profile?.displayName ?? '',
    status: a.status,
    startingPrice: a.startingPrice,
    currentPrice: a.currentPrice,
    bidCount: a.bidCount,
    startTime: a.startTime,
    endTime: a.endTime,
    viewers: viewers[String(a._id)] ?? 0,
  });
  return { live: live.map(shape), next: next.map(shape), serverTime: new Date().toISOString() };
}

/* ---------- auctions ---------- */

async function artworkIdsMatching(q) {
  const ids = await Artwork.find({ title: { $regex: escapeRegex(q), $options: 'i' } })
    .select('_id')
    .limit(200)
    .lean();
  return ids.map((a) => a._id);
}

const OVERDUE_FILTER = () => ({
  status: ENDED,
  paymentStatus: AUCTION_PAYMENT.AWAITING,
  winner: { $ne: null },
  paymentDueAt: { $lt: new Date() },
});

export async function listAuctions({ status, q, overdue, page, limit }) {
  const filter = {};
  if (status) filter.status = { $in: status };
  if (overdue) Object.assign(filter, OVERDUE_FILTER());
  if (q) filter.artwork = { $in: await artworkIdsMatching(q) };

  const [items, total, counts] = await Promise.all([
    Auction.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('artwork', 'title images hidden')
      .populate('profile', PROFILE_FIELDS)
      .populate('winner highestBidder', 'name')
      .lean(),
    Auction.countDocuments(filter),
    Auction.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);
  const overdueCount = await Auction.countDocuments(OVERDUE_FILTER());

  return {
    items: items.map((a) => ({
      id: String(a._id),
      title: a.artwork?.title ?? 'Artwork',
      image: a.artwork?.images?.[0] ?? null,
      artworkId: String(a.artwork?._id ?? ''),
      artworkHidden: Boolean(a.artwork?.hidden),
      artist: a.profile?.displayName ?? '',
      artistSlug: a.profile?.slug ?? '',
      status: a.status,
      startingPrice: a.startingPrice,
      currentPrice: a.currentPrice,
      bidCount: a.bidCount,
      startTime: a.startTime,
      endTime: a.endTime,
      leader: (a.winner ?? a.highestBidder)?.name ?? null,
      paymentStatus: a.paymentStatus,
      cancelledBy: a.cancelledBy,
      cancelReason: a.cancelReason,
      paymentDueAt: a.paymentDueAt,
      overdue: Boolean(isOverdue(a)),
      remindersSent: a.remindersSent ?? 0,
    })),
    meta: {
      ...paginate({ page, limit, total }),
      counts: { ...Object.fromEntries(counts.map((c) => [c._id, c.count])), overdue: overdueCount },
    },
  };
}

/**
 * Cancels a scheduled OR live auction. One atomic status change decides the race with bids and
 * with the closing job: a bid needs the auction to still be scheduled/live, and so does this.
 */
export async function cancelAuction(admin, auctionId, reason) {
  const now = new Date();
  const auction = await Auction.findOneAndUpdate(
    { _id: auctionId, status: { $in: [SCHEDULED, LIVE] }, endTime: { $gt: now } },
    { $set: { status: CANCELLED, endedAt: now, cancelledBy: 'admin', cancelReason: reason } },
    { new: true }
  ).populate('artwork', 'title');

  if (!auction) {
    if (!(await Auction.exists({ _id: auctionId }))) throw ApiError.notFound('Auction not found');
    throw ApiError.conflict('Only scheduled or live auctions can be cancelled');
  }

  await Artwork.updateOne(
    { _id: auction.artwork._id, status: ARTWORK_STATUS.IN_AUCTION },
    { $set: { status: ARTWORK_STATUS.AVAILABLE } }
  );

  const title = auction.artwork?.title ?? 'an artwork';
  const bidders = await Bid.distinct('bidder', { auction: auction._id });
  const link = `/auctions/${auction._id}`;
  await Promise.allSettled([
    notify({
      user: auction.artist,
      type: NOTIFICATION_TYPES.SYSTEM,
      title: 'Your auction was cancelled',
      message: `ArtBid cancelled the auction for "${title}". Reason: ${reason}`,
      link,
    }),
    ...bidders.map((user) =>
      notify({
        user,
        type: NOTIFICATION_TYPES.SYSTEM,
        title: 'An auction you bid on was cancelled',
        message: `The auction for "${title}" was cancelled, so no one wins it and nothing is charged.`,
        link,
      })
    ),
  ]);

  // relay to the room, the lobby and the admin feed (needs the artwork id, not the populated doc)
  const plain = auction.toObject();
  emitAuctionEvent(AUCTION_EVENTS.CANCELLED, { auction: { ...plain, artwork: { _id: auction.artwork._id, title } } });

  await logAction(admin, {
    action: ADMIN_ACTIONS.AUCTION_CANCELLED,
    targetType: 'auction',
    targetId: auction._id,
    summary: `cancelled the auction for "${title}"${bidders.length ? ` (${bidders.length} bidder${bidders.length === 1 ? '' : 's'} told)` : ''}`,
    reason,
  });
  return { id: auction.id, status: auction.status, cancelledBy: auction.cancelledBy, cancelReason: auction.cancelReason };
}

/* ---------- users ---------- */

export async function listUsers({ q, role, active, verified, page, limit }) {
  // admin accounts are personal: they never appear in the members list (or its counts)
  const members = { role: { $ne: ROLES.ADMIN } };
  const filter = { role: role ?? members.role };
  if (q) {
    const pattern = { $regex: escapeRegex(q), $options: 'i' };
    filter.$or = [{ name: pattern }, { email: pattern }];
  }
  if (active !== undefined) filter.isActive = active;
  if (verified !== undefined) {
    const ticked = await ArtistProfile.distinct('user', { isVerified: true });
    filter.role = ROLES.ARTIST;
    filter._id = verified ? { $in: ticked } : { $nin: ticked };
  }

  const [users, total, roleCounts, deactivated, verifiedCount] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select('name email role avatarUrl isActive createdAt lastLoginAt')
      .lean(),
    User.countDocuments(filter),
    User.aggregate([{ $match: members }, { $group: { _id: '$role', count: { $sum: 1 } } }]),
    User.countDocuments({ ...members, isActive: false }),
    ArtistProfile.countDocuments({ isVerified: true }),
  ]);

  const ids = users.map((u) => u._id);
  const [bidRows, winRows, artworkRows, profileRows, saleRows] = await Promise.all([
    Bid.aggregate([{ $match: { bidder: { $in: ids } } }, { $group: { _id: '$bidder', count: { $sum: 1 } } }]),
    Auction.aggregate([{ $match: { winner: { $in: ids } } }, { $group: { _id: '$winner', count: { $sum: 1 } } }]),
    Artwork.aggregate([{ $match: { artist: { $in: ids } } }, { $group: { _id: '$artist', count: { $sum: 1 } } }]),
    ArtistProfile.find({ user: { $in: ids } })
      .select('user isVerified slug')
      .lean(),
    Auction.aggregate([
      { $match: { artist: { $in: ids }, paymentStatus: AUCTION_PAYMENT.PAID } },
      { $group: { _id: '$artist', count: { $sum: 1 }, total: { $sum: '$currentPrice' } } },
    ]),
  ]);
  const lookup = (rows) => new Map(rows.map((r) => [String(r._id), r]));
  const [bidMap, winMap, artMap, saleMap] = [bidRows, winRows, artworkRows, saleRows].map(lookup);
  const profileMap = new Map(profileRows.map((p) => [String(p.user), p]));
  // the membership number: the order they joined in (admins aside), so the first member is No. 1
  const memberNos = await Promise.all(
    users.map(
      (u) =>
        User.countDocuments({
          ...members,
          $or: [{ createdAt: { $lt: u.createdAt } }, { createdAt: u.createdAt, _id: { $lt: u._id } }],
        }).then((before) => before + 1)
    )
  );

  return {
    items: users.map((u, i) => {
      const id = String(u._id);
      return {
        id,
        memberNo: memberNos[i],
        name: u.name,
        email: u.email,
        role: u.role,
        avatarUrl: u.avatarUrl,
        isActive: u.isActive,
        createdAt: u.createdAt,
        lastLoginAt: u.lastLoginAt,
        profile: profileMap.has(id)
          ? {
              id: String(profileMap.get(id)._id),
              isVerified: Boolean(profileMap.get(id).isVerified),
              slug: profileMap.get(id).slug,
            }
          : null,
        stats:
          u.role === ROLES.ARTIST
            ? { artworks: artMap.get(id)?.count ?? 0, sales: saleMap.get(id)?.count ?? 0, raised: saleMap.get(id)?.total ?? 0 }
            : { bids: bidMap.get(id)?.count ?? 0, wins: winMap.get(id)?.count ?? 0 },
      };
    }),
    meta: {
      ...paginate({ page, limit, total }),
      counts: { ...Object.fromEntries(roleCounts.map((c) => [c._id, c.count])), deactivated, verified: verifiedCount },
    },
  };
}

export async function setUserActive(admin, userId, { active, reason }) {
  if (admin._id.equals(userId)) throw ApiError.badRequest("You can't change your own account here");
  const user = await User.findById(userId);
  if (!user) throw ApiError.notFound('User not found');
  if (user.role === ROLES.ADMIN) throw ApiError.forbidden("Admin accounts can't be deactivated from the dashboard");
  if (user.isActive === active)
    throw ApiError.conflict(active ? 'This account is already active' : 'This account is already deactivated');

  user.isActive = active;
  await user.save();
  if (!active) disconnectUser(user._id); // the next API request is refused too (see middleware/auth.js)

  await logAction(admin, {
    action: active ? ADMIN_ACTIONS.USER_REACTIVATED : ADMIN_ACTIONS.USER_DEACTIVATED,
    targetType: 'user',
    targetId: user._id,
    summary: `${active ? 'reactivated' : 'deactivated'} ${user.name}'s account`,
    reason,
  });
  return { id: user.id, isActive: user.isActive };
}

/* ---------- artworks ---------- */

export async function listArtworks({ q, hidden, status, page, limit }) {
  const filter = {};
  if (q) filter.title = { $regex: escapeRegex(q), $options: 'i' };
  if (hidden !== undefined) filter.hidden = hidden;
  if (status) filter.status = status;

  const [items, total, groups] = await Promise.all([
    Artwork.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('profile', PROFILE_FIELDS)
      .lean(),
    Artwork.countDocuments(filter),
    Artwork.aggregate([{ $group: { _id: { status: '$status', hidden: '$hidden' }, count: { $sum: 1 } } }]),
  ]);

  // the plaques: how many are on show, in auction, sold and hidden (whatever the filters)
  const counts = { onShow: 0, available: 0, inAuction: 0, sold: 0, hidden: 0 };
  for (const g of groups) {
    if (g._id.hidden) counts.hidden += g.count;
    else counts.onShow += g.count;
    if (g._id.status === ARTWORK_STATUS.SOLD) counts.sold += g.count;
    else if (g._id.status === ARTWORK_STATUS.IN_AUCTION) counts.inAuction += g.count;
    else if (!g._id.hidden) counts.available += g.count;
  }

  // each work's latest auction (cancelled ones aside), for its wall label
  const lots = await Auction.aggregate([
    { $match: { artwork: { $in: items.map((w) => w._id) }, status: { $ne: CANCELLED } } },
    { $sort: { createdAt: -1 } },
    {
      $group: {
        _id: '$artwork',
        id: { $first: '$_id' },
        status: { $first: '$status' },
        currentPrice: { $first: '$currentPrice' },
        startingPrice: { $first: '$startingPrice' },
        bids: { $first: '$bidCount' },
        winner: { $first: '$winner' },
      },
    },
  ]);
  const lotOf = new Map(lots.map((l) => [String(l._id), l]));

  return {
    items: items.map((w) => {
      const lot = lotOf.get(String(w._id));
      return {
        id: String(w._id),
        title: w.title,
        image: w.images?.[0] ?? null,
        medium: w.medium,
        year: w.year ?? null,
        status: w.status,
        artistId: String(w.artist),
        artist: w.profile?.displayName ?? '',
        artistSlug: w.profile?.slug ?? '',
        hidden: Boolean(w.hidden),
        hiddenReason: w.hiddenReason ?? '',
        hiddenAt: w.hiddenAt ?? null,
        createdAt: w.createdAt,
        lot: lot
          ? {
              id: String(lot.id),
              status: lot.status,
              price: lot.status === SCHEDULED ? lot.startingPrice : lot.currentPrice,
              bids: lot.bids,
              sold: lot.status === ENDED && Boolean(lot.winner),
            }
          : null,
      };
    }),
    meta: { ...paginate({ page, limit, total }), hidden: counts.hidden, counts },
  };
}

export async function setArtworkHidden(admin, artworkId, { hidden, reason }) {
  const artwork = await Artwork.findById(artworkId);
  if (!artwork) throw ApiError.notFound('Artwork not found');
  if (artwork.hidden === hidden)
    throw ApiError.conflict(hidden ? 'This artwork is already hidden' : 'This artwork is already visible');
  if (hidden && (await Auction.exists({ artwork: artwork._id, status: { $in: [SCHEDULED, LIVE] } }))) {
    throw ApiError.conflict('This artwork is in a scheduled or live auction. Cancel the auction first.');
  }

  artwork.hidden = hidden;
  artwork.hiddenReason = hidden ? reason : '';
  artwork.hiddenAt = hidden ? new Date() : null;
  await artwork.save();
  await Auction.updateMany({ artwork: artwork._id }, { $set: { artworkHidden: hidden } });

  await notify({
    user: artwork.artist,
    type: NOTIFICATION_TYPES.SYSTEM,
    title: hidden ? 'One of your artworks was hidden' : 'Your artwork is visible again',
    message: hidden
      ? `"${artwork.title}" no longer appears on ArtBid's public pages. Reason: ${reason}`
      : `"${artwork.title}" is back on ArtBid's public pages.`,
    link: '/studio',
  }).catch(() => {});

  await logAction(admin, {
    action: hidden ? ADMIN_ACTIONS.ARTWORK_HIDDEN : ADMIN_ACTIONS.ARTWORK_SHOWN,
    targetType: 'artwork',
    targetId: artwork._id,
    summary: `${hidden ? 'hid' : 'made visible again'} "${artwork.title}"`,
    reason,
  });
  return { id: artwork.id, hidden: artwork.hidden, hiddenReason: artwork.hiddenReason };
}

/* ---------- payments ---------- */

export async function listPayments({ status, page, limit }) {
  const filter = { status: { $ne: PAYMENT_STATUS.CREATED } }; // unpaid open orders are just checkout attempts
  if (status) filter.status = { $in: status };

  const [items, total, totals] = await Promise.all([
    Payment.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('buyer', 'name email')
      .populate('artwork', 'title images')
      .populate('auction', 'profile')
      .lean(),
    Payment.countDocuments(filter),
    Payment.aggregate([
      { $match: { duplicate: false } },
      {
        $group: {
          _id: null,
          paid: {
            $sum: {
              $cond: [
                { $in: ['$status', [PAYMENT_STATUS.PAID, PAYMENT_STATUS.PARTIALLY_REFUNDED, PAYMENT_STATUS.REFUNDED]] },
                '$amount',
                0,
              ],
            },
          },
          refunded: { $sum: '$amountRefunded' },
          failed: { $sum: { $cond: [{ $eq: ['$status', PAYMENT_STATUS.FAILED] }, 1, 0] } },
          count: { $sum: { $cond: [{ $ne: ['$paidAt', null] }, 1, 0] } },
        },
      },
    ]),
  ]);

  const profiles = await ArtistProfile.find({ _id: { $in: items.map((p) => p.auction?.profile).filter(Boolean) } })
    .select('displayName slug')
    .lean();
  const profileMap = new Map(profiles.map((p) => [String(p._id), p]));
  const t = totals[0] ?? {};

  return {
    items: items.map((p) => {
      const pendingRefunds = (p.refunds ?? []).filter((r) => r.status === 'pending').reduce((sum, r) => sum + r.amount, 0);
      return {
        id: String(p._id),
        auctionId: String(p.auction?._id ?? ''),
        title: p.artwork?.title ?? 'Artwork',
        image: p.artwork?.images?.[0] ?? null,
        buyer: p.buyer ? { name: p.buyer.name, email: p.buyer.email } : null,
        artist: profileMap.get(String(p.auction?.profile))?.displayName ?? '',
        amount: p.amount / 100,
        amountRefunded: p.amountRefunded / 100,
        refundable: [PAYMENT_STATUS.PAID, PAYMENT_STATUS.PARTIALLY_REFUNDED].includes(p.status)
          ? (p.amount - p.amountRefunded - pendingRefunds) / 100
          : 0,
        status: p.status,
        method: p.method,
        reference: p.razorpayPaymentId,
        orderId: p.razorpayOrderId,
        duplicate: p.duplicate,
        failureReason: p.failureReason,
        refunds: (p.refunds ?? []).map((r) => ({ id: r.razorpayRefundId, amount: r.amount / 100, status: r.status, at: r.at })),
        paidAt: p.paidAt,
        createdAt: p.createdAt,
      };
    }),
    meta: {
      ...paginate({ page, limit, total }),
      totals: { paid: (t.paid ?? 0) / 100, refunded: (t.refunded ?? 0) / 100, failed: t.failed ?? 0, count: t.count ?? 0 },
    },
  };
}

export async function refund(admin, paymentId, { amount, reason }) {
  const { payment, refund: result } = await refundPayment(paymentId, {
    amount: amount == null ? undefined : Math.round(amount * 100),
    reason,
  });
  const populated = await Payment.findById(payment._id).populate('artwork', 'title').populate('auction', 'artist');
  const title = populated.artwork?.title ?? 'an artwork';
  const rupees = result.amount / 100;

  await Promise.allSettled([
    populated.auction?.artist &&
      notify({
        user: populated.auction.artist,
        type: NOTIFICATION_TYPES.SYSTEM,
        title: 'A sale was refunded',
        message: `ArtBid refunded ${formatRupees(rupees)} of the payment for "${title}". Reason: ${reason}`,
        link: `/auctions/${payment.auction}`,
      }),
    // a full, processed refund already tells the buyer (see applyRefund); otherwise say it's on its way
    payment.status !== PAYMENT_STATUS.REFUNDED &&
      notify({
        user: payment.buyer,
        type: NOTIFICATION_TYPES.SYSTEM,
        title: 'A refund is on its way',
        message: `${formatRupees(rupees)} for "${title}" is being refunded. It usually arrives in 5–7 working days.`,
        link: `/me/payments/${payment.auction}`,
      }),
  ]);

  await logAction(admin, {
    action: ADMIN_ACTIONS.PAYMENT_REFUNDED,
    targetType: 'payment',
    targetId: payment._id,
    summary: `refunded ${formatRupees(rupees)} for "${title}"`,
    reason,
  });
  return { id: String(payment._id), status: payment.status, refund: { ...result, amount: rupees } };
}

/* ---------- messages ---------- */

export async function listMessages({ state, page, limit }) {
  const filter = {};
  if (state === 'open') filter.handledAt = null;
  if (state === 'handled') filter.handledAt = { $ne: null };

  const [items, total, open] = await Promise.all([
    ContactMessage.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('handledBy', 'name')
      .populate('user', 'role')
      .lean(),
    ContactMessage.countDocuments(filter),
    ContactMessage.countDocuments({ handledAt: null }),
  ]);

  return {
    items: items.map((m) => ({
      id: String(m._id),
      name: m.name,
      email: m.email,
      topic: m.topic,
      topicLabel: CONTACT_TOPICS[m.topic] ?? m.topic,
      reference: m.reference,
      message: m.message,
      account: m.user ? { id: String(m.user._id), role: m.user.role } : null,
      delivery: m.status,
      handledAt: m.handledAt,
      handledBy: m.handledBy?.name ?? null,
      createdAt: m.createdAt,
    })),
    meta: { ...paginate({ page, limit, total }), open },
  };
}

export async function setMessageHandled(admin, messageId, { handled }) {
  const message = await ContactMessage.findById(messageId);
  if (!message) throw ApiError.notFound('Message not found');
  if (Boolean(message.handledAt) === handled)
    throw ApiError.conflict(handled ? 'Already marked handled' : 'This message is already open');

  message.handledAt = handled ? new Date() : null;
  message.handledBy = handled ? admin._id : null;
  await message.save();

  await logAction(admin, {
    action: handled ? ADMIN_ACTIONS.MESSAGE_HANDLED : ADMIN_ACTIONS.MESSAGE_REOPENED,
    targetType: 'message',
    targetId: message._id,
    summary: `${handled ? 'marked handled' : 'reopened'} the message from ${message.name}`,
  });
  return { id: message.id, handledAt: message.handledAt, handledBy: handled ? admin.name : null };
}

/* ---------- artists ---------- */

export async function setArtistVerified(admin, profileId, { verified, reason }) {
  const profile = await ArtistProfile.findById(profileId);
  if (!profile) throw ApiError.notFound('Artist not found');
  if (Boolean(profile.isVerified) === verified)
    throw ApiError.conflict(verified ? 'This artist is already verified' : 'This artist is not verified');
  profile.isVerified = verified;
  await profile.save();

  await notify({
    user: profile.user,
    type: NOTIFICATION_TYPES.SYSTEM,
    title: verified ? 'You are now a verified artist' : 'Your verified tick was removed',
    message: verified ? 'A gold tick now shows next to your name across ArtBid.' : `Reason: ${reason}`,
    link: `/artists/${profile.slug}`,
  }).catch(() => {});

  await logAction(admin, {
    action: verified ? ADMIN_ACTIONS.ARTIST_VERIFIED : ADMIN_ACTIONS.ARTIST_UNVERIFIED,
    targetType: 'artist',
    targetId: profile._id,
    summary: `${verified ? 'verified' : 'removed the verified tick from'} ${profile.displayName}`,
    reason,
  });
  return { id: profile.id, isVerified: profile.isVerified };
}

/* ---------- unpaid lots ---------- */

const unpaid = { status: ENDED, paymentStatus: AUCTION_PAYMENT.AWAITING, winner: { $ne: null } };

export async function remindAuction(admin, auctionId) {
  const auction = await Auction.findOne({ _id: auctionId, ...unpaid }).populate('artwork', 'title');
  if (!auction) throw ApiError.conflict('Only won lots that are still unpaid can get a reminder');
  const updated = await remindWinner(auction);
  if (!updated) throw ApiError.conflict("The winner's account no longer exists");
  await logAction(admin, {
    action: ADMIN_ACTIONS.PAYMENT_REMINDED,
    targetType: 'auction',
    targetId: auction._id,
    summary: `reminded the winner to pay for "${auction.artwork?.title ?? 'an artwork'}"`,
  });
  return { id: String(auction._id), remindersSent: updated.remindersSent, lastReminderAt: updated.lastReminderAt };
}

/** Reminds every winner whose payment deadline has passed. */
export async function remindOverdue(admin) {
  const overdue = await Auction.find({ ...unpaid, paymentDueAt: { $lt: new Date() } })
    .limit(50)
    .populate('artwork', 'title');
  let sent = 0;
  for (const auction of overdue) if (await remindWinner(auction)) sent += 1;
  if (sent) {
    await logAction(admin, {
      action: ADMIN_ACTIONS.PAYMENT_REMINDED,
      targetType: 'site',
      targetId: null,
      summary: `reminded ${sent} overdue winner${sent === 1 ? '' : 's'} to pay`,
    });
  }
  return { sent };
}

/**
 * The winner didn't pay in time: the lot passes to the next-highest bidder (someone else, not
 * passed over before, still active) at their own bid, with a fresh payment window. One atomic
 * update decides it, and markPaid only accepts the current winner's payment, so a late payment
 * from the first winner is refunded automatically.
 */
export async function passToRunnerUp(admin, auctionId, reason) {
  const now = new Date();
  const auction = await Auction.findById(auctionId).populate('artwork', 'title');
  if (!auction) throw ApiError.notFound('Auction not found');
  if (!(auction.status === ENDED && auction.paymentStatus === AUCTION_PAYMENT.AWAITING && auction.winner)) {
    throw ApiError.conflict('Only won lots that are still unpaid can pass to the runner-up');
  }
  if (!(auction.paymentDueAt && auction.paymentDueAt < now))
    throw ApiError.conflict("The winner's payment window hasn't closed yet");

  const skip = new Set([String(auction.winner), ...auction.passedOver.map(String)]);
  const bids = await Bid.find({ auction: auction._id }).sort({ amount: -1 }).populate('bidder', 'name email isActive').lean();
  const next = bids.find((b) => b.bidder?.isActive && !skip.has(String(b.bidder._id)));
  if (!next) throw ApiError.conflict('There is no other bidder to offer this lot to');

  const previousWinner = auction.winner;
  const updated = await Auction.findOneAndUpdate(
    { _id: auction._id, paymentStatus: AUCTION_PAYMENT.AWAITING, winner: previousWinner },
    {
      $set: {
        winner: next.bidder._id,
        winningBid: next._id,
        currentPrice: next.amount,
        paymentDueAt: new Date(now.getTime() + env.paymentWindowHours * 3_600_000),
        autoReminderSent: false,
        remindersSent: 0,
        lastReminderAt: null,
      },
      $push: { passedOver: previousWinner },
    },
    { new: true }
  );
  if (!updated) throw ApiError.conflict('This lot changed a moment ago. Please refresh and try again.');

  // the first winner's open checkout can no longer be used (a payment through it is refunded)
  await Payment.updateMany({ auction: auction._id, openOrderFor: auction._id }, { $set: { openOrderFor: null } });

  const title = auction.artwork?.title ?? 'an artwork';
  const payLink = `/me/payments/${auction._id}`;
  const previous = await User.findById(previousWinner).select('name');
  await Promise.allSettled([
    notify({
      user: next.bidder._id,
      type: NOTIFICATION_TYPES.AUCTION_WON,
      title: `"${title}" can be yours`,
      message: `The winner didn't pay in time, so the lot passes to you at your bid of ${formatRupees(next.amount)}. Please pay within ${env.paymentWindowHours} hours.`,
      link: payLink,
    }),
    sendEmail({
      to: next.bidder.email,
      ...runnerUpEmail({
        name: next.bidder.name,
        title,
        amount: next.amount,
        url: `${env.appUrl}${payLink}`,
        payWithinHours: env.paymentWindowHours,
      }),
    }),
    notify({
      user: previousWinner,
      type: NOTIFICATION_TYPES.SYSTEM,
      title: 'Your win has passed to another collector',
      message: `The payment window for "${title}" closed, so the lot was offered to the next bidder.`,
      link: `/auctions/${auction._id}`,
    }),
    notify({
      user: auction.artist,
      type: NOTIFICATION_TYPES.SYSTEM,
      title: 'Your lot has a new buyer',
      message: `The first winner of "${title}" didn't pay, so it passed to ${next.bidder.name} at ${formatRupees(next.amount)}.`,
      link: `/auctions/${auction._id}`,
    }),
  ]);

  await logAction(admin, {
    action: ADMIN_ACTIONS.LOT_PASSED_TO_RUNNER_UP,
    targetType: 'auction',
    targetId: auction._id,
    summary: `passed "${title}" from ${previous?.name ?? 'the winner'} to ${next.bidder.name} at ${formatRupees(next.amount)}`,
    reason,
  });
  return {
    id: String(updated._id),
    winner: next.bidder.name,
    currentPrice: updated.currentPrice,
    paymentDueAt: updated.paymentDueAt,
  };
}
