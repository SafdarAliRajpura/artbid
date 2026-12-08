import { randomUUID } from 'node:crypto';
import { ArtistProfile, Artwork, Auction, siteSettings } from '../models/index.js';
import { ADMIN_ACTIONS, AUCTION_STATUS } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';
import { logAction } from './admin.service.js';
import { aiEnabled } from './ai/claude.js';

/**
 * Site-wide choices: the announcement banner and the homepage's featured lot, artist of the week
 * and pinned works. The public read only ever returns what is valid right now (a featured lot
 * that ended, or a pinned work that was hidden, simply drops out and the homepage picks again).
 */

const OPEN = [AUCTION_STATUS.SCHEDULED, AUCTION_STATUS.LIVE];

const activeAnnouncement = (a, now = new Date()) =>
  a && (!a.startsAt || a.startsAt <= now) && (!a.endsAt || a.endsAt > now) ? a : null;

const announcementView = (a) =>
  a
    ? {
        key: a.key,
        text: a.text,
        link: a.link,
        linkLabel: a.linkLabel,
        tone: a.tone,
        startsAt: a.startsAt,
        endsAt: a.endsAt,
        postedAt: a.postedAt,
      }
    : null;

/** GET /api/site — what every visitor's page needs. */
export async function publicSite() {
  const s = await siteSettings();
  const [featured, spotlight, pinned] = await Promise.all([
    s.featuredAuction
      ? Auction.findOne({ _id: s.featuredAuction, status: { $in: OPEN }, artworkHidden: { $ne: true } })
          .select('_id')
          .lean()
      : null,
    s.spotlightProfile ? ArtistProfile.findById(s.spotlightProfile).select('slug').lean() : null,
    s.pinnedArtworks.length
      ? Artwork.find({ _id: { $in: s.pinnedArtworks }, hidden: { $ne: true } })
          .select('_id')
          .lean()
      : [],
  ]);
  const visible = new Set(pinned.map((w) => String(w._id)));
  return {
    announcement: announcementView(activeAnnouncement(s.announcement)),
    curation: {
      featuredAuctionId: featured ? String(featured._id) : null,
      spotlightSlug: spotlight?.slug ?? null,
      pinnedArtworkIds: s.pinnedArtworks.map(String).filter((id) => visible.has(id)), // in the admin's order
    },
    // the AI curator and Ask the gallery are on (the site hides them when they're not)
    ai: aiEnabled(),
  };
}

/** GET /api/admin/site — the same, with names and pictures, and the announcement even if scheduled. */
export async function adminSite() {
  const s = await siteSettings();
  const [featured, spotlight, pinned] = await Promise.all([
    s.featuredAuction
      ? Auction.findById(s.featuredAuction).populate('artwork', 'title images').populate('profile', 'displayName').lean()
      : null,
    s.spotlightProfile ? ArtistProfile.findById(s.spotlightProfile).select('displayName slug avatarUrl isVerified').lean() : null,
    s.pinnedArtworks.length
      ? Artwork.find({ _id: { $in: s.pinnedArtworks } })
          .select('title images hidden')
          .populate('profile', 'displayName')
          .lean()
      : [],
  ]);
  const byId = new Map(pinned.map((w) => [String(w._id), w]));
  const now = new Date();
  return {
    announcement: s.announcement
      ? {
          ...announcementView(s.announcement),
          state: activeAnnouncement(s.announcement, now) ? 'live' : s.announcement.startsAt > now ? 'scheduled' : 'ended',
        }
      : null,
    featured: featured
      ? {
          id: String(featured._id),
          title: featured.artwork?.title ?? 'Artwork',
          image: featured.artwork?.images?.[0] ?? null,
          artist: featured.profile?.displayName ?? '',
          status: featured.status,
          active: OPEN.includes(featured.status) && !featured.artworkHidden,
        }
      : null,
    spotlight: spotlight
      ? {
          id: String(spotlight._id),
          name: spotlight.displayName,
          slug: spotlight.slug,
          avatarUrl: spotlight.avatarUrl,
          isVerified: spotlight.isVerified,
        }
      : null,
    pinned: s.pinnedArtworks
      .map((id) => byId.get(String(id)))
      .filter(Boolean)
      .map((w) => ({
        id: String(w._id),
        title: w.title,
        image: w.images?.[0] ?? null,
        artist: w.profile?.displayName ?? '',
        hidden: Boolean(w.hidden),
      })),
    updatedAt: s.updatedAt,
  };
}

/** PUT /api/admin/site/curation — null means "choose automatically". */
export async function updateCuration(admin, { featuredAuctionId, spotlightProfileId, pinnedArtworkIds }) {
  if (
    featuredAuctionId &&
    !(await Auction.exists({ _id: featuredAuctionId, status: { $in: OPEN }, artworkHidden: { $ne: true } }))
  ) {
    throw ApiError.badRequest('The featured lot must be a live or upcoming auction', [
      { field: 'featuredAuctionId', in: 'body', message: 'Pick a live or upcoming auction' },
    ]);
  }
  if (spotlightProfileId && !(await ArtistProfile.exists({ _id: spotlightProfileId }))) {
    throw ApiError.badRequest('Artist not found', [{ field: 'spotlightProfileId', in: 'body', message: 'Artist not found' }]);
  }
  const unique = [...new Set(pinnedArtworkIds)];
  if (unique.length) {
    const found = await Artwork.countDocuments({ _id: { $in: unique }, hidden: { $ne: true } });
    if (found !== unique.length)
      throw ApiError.badRequest('Some pinned artworks are missing or hidden', [
        { field: 'pinnedArtworkIds', in: 'body', message: 'Pick visible artworks' },
      ]);
  }

  const s = await siteSettings();
  s.featuredAuction = featuredAuctionId ?? null;
  s.spotlightProfile = spotlightProfileId ?? null;
  s.pinnedArtworks = unique;
  await s.save();

  const parts = [
    featuredAuctionId ? 'a featured lot' : 'automatic featured lot',
    spotlightProfileId ? 'an artist of the week' : 'weekly artist rotation',
    `${unique.length} pinned work${unique.length === 1 ? '' : 's'}`,
  ];
  await logAction(admin, {
    action: ADMIN_ACTIONS.HOMEPAGE_UPDATED,
    targetType: 'site',
    targetId: s._id,
    summary: `updated the homepage: ${parts.join(', ')}`,
  });
  return adminSite();
}

/** PUT /api/admin/site/announcement — replaces any current one; a new key shows it to everyone again. */
export async function postAnnouncement(admin, { text, link, linkLabel, tone, startsAt, endsAt }) {
  if (startsAt && endsAt && endsAt <= startsAt) {
    throw ApiError.badRequest('The end must be after the start', [
      { field: 'endsAt', in: 'body', message: 'Must be after the start' },
    ]);
  }
  const s = await siteSettings();
  s.announcement = {
    key: randomUUID(),
    text,
    link: link ?? '',
    linkLabel: linkLabel ?? '',
    tone,
    startsAt: startsAt ?? null,
    endsAt: endsAt ?? null,
    postedAt: new Date(),
  };
  await s.save();
  await logAction(admin, {
    action: ADMIN_ACTIONS.ANNOUNCEMENT_POSTED,
    targetType: 'site',
    targetId: s._id,
    summary: `posted an announcement: "${text.slice(0, 80)}"`,
  });
  return adminSite();
}

export async function removeAnnouncement(admin) {
  const s = await siteSettings();
  if (!s.announcement) throw ApiError.conflict('There is no announcement to remove');
  const text = s.announcement.text;
  s.announcement = null;
  await s.save();
  await logAction(admin, {
    action: ADMIN_ACTIONS.ANNOUNCEMENT_REMOVED,
    targetType: 'site',
    targetId: s._id,
    summary: `removed the announcement "${text.slice(0, 80)}"`,
  });
  return adminSite();
}
