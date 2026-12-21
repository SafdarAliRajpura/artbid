import { ArtistProfile, Artwork, Auction } from '../models/index.js';
import { ARTWORK_STATUS, AUCTION_PAYMENT, AUCTION_STATUS, ROLES } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, paginate } from '../utils/respond.js';
import { escapeRegex } from '../utils/strings.js';
import { findArtworksPage } from '../services/artwork.service.js';
import { saveImage, deleteImage } from '../services/storage/index.js';
import { netSaleStages } from '../services/sales.js';
import { artistDashboard, artistEarnings, artistInsights } from '../services/dashboard.service.js';

/**
 * The profile with its counts. The public page counts only what visitors can see; the artist's
 * own studio (own: true) also counts works ArtBid has hidden, as its artworks list shows them.
 */
async function withStats(profile, { own = false } = {}) {
  const shown = own ? {} : { hidden: { $ne: true } };
  const [artworks, sold, liveAuctions] = await Promise.all([
    Artwork.countDocuments({ profile: profile._id, ...shown }),
    Artwork.countDocuments({ profile: profile._id, status: ARTWORK_STATUS.SOLD, ...shown }),
    Auction.countDocuments({ profile: profile._id, status: AUCTION_STATUS.LIVE }),
  ]);
  return { ...profile.toJSON(), stats: { artworks, sold, liveAuctions } };
}

const SALES_CHART_SIZE = 8;

/**
 * The studio dashboard's numbers, over every auction the artist has run (the page itself only
 * lists the latest few):
 * - bidsReceived: every bid on their auctions
 * - raised: what buyers have actually paid, less any partial refund
 * - sales: their latest sold pieces (oldest first) for the chart; fully refunded sales left out
 */
async function studioInsights(profileId) {
  const [bids, raised, recent] = await Promise.all([
    Auction.aggregate([{ $match: { profile: profileId } }, { $group: { _id: null, total: { $sum: '$bidCount' } } }]),
    Auction.aggregate([
      { $match: { profile: profileId, paymentStatus: AUCTION_PAYMENT.PAID } },
      ...netSaleStages(),
      { $group: { _id: null, total: { $sum: '$net' } } },
    ]),
    Auction.find({
      profile: profileId,
      status: AUCTION_STATUS.ENDED,
      bidCount: { $gt: 0 },
      paymentStatus: { $ne: AUCTION_PAYMENT.REFUNDED },
    })
      .sort({ endedAt: -1, endTime: -1 })
      .limit(SALES_CHART_SIZE)
      .select('currentPrice endedAt endTime artwork')
      .populate('artwork', 'title')
      .lean(),
  ]);
  return {
    bidsReceived: bids[0]?.total ?? 0,
    raised: raised[0]?.total ?? 0,
    sales: recent.reverse().map((a) => ({
      id: String(a._id),
      title: a.artwork?.title ?? 'Artwork',
      price: a.currentPrice,
      date: a.endedAt ?? a.endTime,
    })),
  };
}

async function findMyProfile(req, extraSelect) {
  const query = ArtistProfile.findOne({ user: req.user._id }).populate('user', 'name createdAt');
  if (extraSelect) query.select(extraSelect);
  const profile = await query;
  if (!profile) throw ApiError.notFound('Artist profile not found');
  return profile;
}

/* ---------- public ---------- */

export async function listArtists(req, res) {
  const { q, page, limit } = req.valid.query;
  const filter = q ? { displayName: { $regex: escapeRegex(q), $options: 'i' } } : {};

  const [profiles, total] = await Promise.all([
    ArtistProfile.find(filter)
      .sort({ isVerified: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    ArtistProfile.countDocuments(filter),
  ]);

  const counts = await Artwork.aggregate([
    { $match: { profile: { $in: profiles.map((p) => p._id) }, hidden: { $ne: true } } },
    { $group: { _id: '$profile', count: { $sum: 1 } } },
  ]);
  const countByProfile = new Map(counts.map((c) => [String(c._id), c.count]));

  const items = profiles.map((profile) => ({
    ...profile.toJSON(),
    artworksCount: countByProfile.get(String(profile._id)) ?? 0,
  }));

  ok(res, items, paginate({ page, limit, total }));
}

export async function getArtist(req, res) {
  const profile = await ArtistProfile.findOne({ slug: req.valid.params.slug }).populate(
    'user',
    'name createdAt'
  );
  if (!profile) throw ApiError.notFound('Artist not found');
  ok(res, await withStats(profile));
}

export async function listArtistArtworks(req, res) {
  const profile = await ArtistProfile.findOne({ slug: req.valid.params.slug }).select('_id user');
  if (!profile) throw ApiError.notFound('Artist not found');

  const { medium, status, sort, page, limit } = req.valid.query;
  const filter = { profile: profile._id };
  // artworks an admin hid: only their artist (in the studio) and admins still see them
  const own = req.user && (req.user.role === ROLES.ADMIN || String(req.user._id) === String(profile.user));
  if (!own) filter.hidden = { $ne: true };
  if (medium) filter.medium = { $in: medium };
  if (status) filter.status = { $in: status };

  const { items, meta } = await findArtworksPage(filter, { sort, page, limit });
  ok(res, items, meta);
}

/* ---------- signed-in artist ---------- */

export async function getMyProfile(req, res) {
  const profile = await findMyProfile(req);
  const [withTotals, insights] = await Promise.all([withStats(profile, { own: true }), studioInsights(profile._id)]);
  ok(res, { ...withTotals, insights });
}

/** GET /artists/me/dashboard — what needs the artist now and what's on the block. */
export async function getMyDashboard(req, res) {
  const profile = await findMyProfile(req, '_id');
  ok(res, await artistDashboard(profile._id));
}

/** GET /artists/me/earnings — sold lots with their payment state, and the totals. */
export async function getMyEarnings(req, res) {
  const profile = await findMyProfile(req, '_id');
  const { page, limit, status } = req.valid.query;
  const { items, total, totals } = await artistEarnings(profile._id, { page, limit, status });
  ok(res, items, { ...paginate({ page, limit, total }), totals });
}

/** GET /artists/me/insights — how collectors respond to the artist's work. */
export async function getMyInsights(req, res) {
  const profile = await findMyProfile(req, '_id');
  ok(res, await artistInsights(profile._id));
}

export async function updateMyProfile(req, res) {
  const profile = await findMyProfile(req);
  const { socialLinks, ...fields } = req.valid.body;

  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) profile[key] = value;
  }
  if (socialLinks) {
    for (const [key, value] of Object.entries(socialLinks)) {
      if (value !== undefined) profile.socialLinks[key] = value;
    }
  }

  await profile.save(); // slug intentionally stays the same so links never break
  ok(res, await withStats(profile, { own: true }));
}

/** PUT /artists/me/avatar and /artists/me/cover — multipart field "image" */
export const uploadProfileImage = (kind) => async (req, res) => {
  if (!req.file) {
    throw ApiError.badRequest('Validation failed', [{ field: 'image', in: 'body', message: 'Choose an image to upload' }]);
  }

  const profile = await findMyProfile(req, '+avatarPublicId +coverPublicId');
  const saved = await saveImage(req.file.buffer, kind === 'avatar' ? 'avatars' : 'covers');

  const previousId = profile[`${kind}PublicId`];
  profile[`${kind}Url`] = saved.url;
  profile[`${kind}PublicId`] = saved.publicId;
  await profile.save();

  if (kind === 'avatar') {
    req.user.avatarUrl = saved.url;
    await req.user.save();
  }

  if (previousId) await deleteImage(previousId).catch(() => {});

  const result = await withStats(profile, { own: true });
  delete result.avatarPublicId;
  delete result.coverPublicId;
  ok(res, result);
};
