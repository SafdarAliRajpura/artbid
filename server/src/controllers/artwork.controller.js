import { Artwork, Auction, ArtistProfile } from '../models/index.js';
import { ARTWORK_STATUS, AUCTION_STATUS, LIMITS, ROLES } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, created } from '../utils/respond.js';
import { findArtworksPage, PROFILE_PUBLIC_FIELDS } from '../services/artwork.service.js';
import { findByColour } from '../services/colourMatch.js';
import { saveImages, deleteImage } from '../services/storage/index.js';
import { BIDDER_PUBLIC_FIELDS, publicAuction } from '../utils/bidderAlias.js';
import { aiEnabled } from '../services/ai/model.js';
import { noteInBackground } from '../services/ai/curator.js';

async function findOwnedArtwork(req) {
  const artwork = await Artwork.findById(req.valid.params.id);
  if (!artwork) throw ApiError.notFound('Artwork not found');
  if (!artwork.artist.equals(req.user._id)) throw ApiError.forbidden('You can only manage your own artworks');
  return artwork;
}

/** Details (and process stages) can change until the work sells or collectors start bidding on it. */
async function assertEditable(artwork) {
  if (artwork.status === ARTWORK_STATUS.SOLD) throw ApiError.conflict('Sold artworks can no longer be edited');
  // No bait-and-switch: once collectors have bid, the lot's description is frozen
  if (
    artwork.status === ARTWORK_STATUS.IN_AUCTION &&
    (await Auction.exists({ artwork: artwork._id, status: { $in: [AUCTION_STATUS.SCHEDULED, AUCTION_STATUS.LIVE] }, bidCount: { $gt: 0 } }))
  ) {
    throw ApiError.conflict("Bidding has started, so this artwork's details are locked until the auction ends.");
  }
}

/* ---------- public ---------- */

/** Artworks an admin hid stay visible to their artist (and admins), and to no one else. */
const seesHidden = (user, artistId) => Boolean(user && (user.role === ROLES.ADMIN || (artistId && String(user._id) === String(artistId))));

export async function listArtworks(req, res) {
  const { q, medium, tag, tags, artist, status, sort, page, limit } = req.valid.query;

  const filter = {};
  if (q) filter.$text = { $search: q };
  if (medium) filter.medium = { $in: medium };
  if (tag) filter.tags = tag;
  if (tags) filter.tags = tag ? { $all: [tag], $in: tags } : { $in: tags };
  if (artist) filter.artist = artist;
  if (status) filter.status = { $in: status };
  if (!seesHidden(req.user, artist)) filter.hidden = { $ne: true };

  const { items, meta } = await findArtworksPage(filter, { sort, page, limit });
  ok(res, items, meta);
}

/** Colour Match: public works ranked by how strongly they carry the colours asked for. */
export async function listByColour(req, res) {
  const { items, total } = await findByColour(req.valid.query);
  ok(res, items, { total });
}

/** Mediums that have at least one public artwork, with counts (the gallery shows only these rooms). */
export async function listArtworkMediums(_req, res) {
  const rows = await Artwork.aggregate([
    { $match: { hidden: { $ne: true } } },
    { $group: { _id: '$medium', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
  ]);
  ok(res, rows.map((r) => ({ medium: r._id, count: r.count })));
}

export async function getArtwork(req, res) {
  const artwork = await Artwork.findById(req.valid.params.id).populate('profile', PROFILE_PUBLIC_FIELDS);
  if (!artwork || (artwork.hidden && !seesHidden(req.user, artwork.artist))) throw ApiError.notFound('Artwork not found');

  const latestAuction = await Auction.findOne({ artwork: artwork._id })
    .sort({ createdAt: -1 })
    .select('status startingPrice currentPrice minIncrement startTime endTime bidCount winner')
    .populate('winner', BIDDER_PUBLIC_FIELDS);

  // The winner is shown by display name only (never email or account id)
  ok(res, { ...artwork.toJSON(), latestAuction: latestAuction ? publicAuction(latestAuction) : null });
}

/* ---------- artist (owner) ---------- */

export async function createArtwork(req, res) {
  const files = req.files ?? [];
  if (!files.length) {
    throw ApiError.badRequest('Validation failed', [{ field: 'images', in: 'body', message: 'Add at least one image' }]);
  }

  const profile = await ArtistProfile.findOne({ user: req.user._id }).select('_id');
  if (!profile) throw ApiError.badRequest('Create your artist profile before uploading artworks');

  const images = await saveImages(files, 'artworks');

  try {
    const { title, description, medium, tags, year, width, height } = req.valid.body;
    const cover = images[0];

    const artwork = await Artwork.create({
      artist: req.user._id,
      profile: profile._id,
      title,
      description,
      medium,
      tags,
      year,
      dimensions:
        width && height
          ? { width, height, unit: 'px' }
          : { width: cover.original.width, height: cover.original.height, unit: 'px' },
      images: images.map(({ url, publicId, width: w, height: h, color }) => ({ url, publicId, width: w, height: h, ...(color && { color }) })),
      ...(cover.palette && { palette: cover.palette }),
      status: ARTWORK_STATUS.AVAILABLE,
    });

    await artwork.populate('profile', PROFILE_PUBLIC_FIELDS);
    created(res, artwork);
    // the curator writes its note now, so the artwork's page has one ready
    if (aiEnabled()) noteInBackground(artwork._id);
  } catch (err) {
    await Promise.allSettled(images.map((img) => deleteImage(img.publicId)));
    throw err;
  }
}

export async function updateArtwork(req, res) {
  const artwork = await findOwnedArtwork(req);
  await assertEditable(artwork);

  const { width, height, ...fields } = req.valid.body;
  for (const [key, value] of Object.entries(fields)) {
    if (value === null) artwork[key] = undefined; // null clears an optional field (e.g. year)
    else if (value !== undefined) artwork[key] = value;
  }
  if (width !== undefined || height !== undefined) {
    const next = {
      width: width === undefined ? artwork.dimensions?.width : width,
      height: height === undefined ? artwork.dimensions?.height : height,
    };
    // Dimensions only make sense as a pair: clearing either clears both
    artwork.dimensions = next.width && next.height ? { ...next, unit: 'px' } : undefined;
  }

  await artwork.save();
  await artwork.populate('profile', PROFILE_PUBLIC_FIELDS);
  ok(res, artwork);
}

export async function deleteArtwork(req, res) {
  const artwork = await findOwnedArtwork(req);

  if (artwork.status === ARTWORK_STATUS.IN_AUCTION) {
    throw ApiError.conflict('This artwork is in an auction and cannot be deleted');
  }
  if (artwork.status === ARTWORK_STATUS.SOLD) throw ApiError.conflict('Sold artworks cannot be deleted');
  if (await Auction.exists({ artwork: artwork._id })) {
    throw ApiError.conflict('Artworks with auction history cannot be deleted');
  }

  await artwork.deleteOne();
  await Promise.allSettled([...artwork.images, ...artwork.process].map((img) => deleteImage(img.publicId)));

  ok(res, { deleted: true, id: artwork.id });
}

/* ---------- process stages (owner) ---------- */

async function sendArtwork(res, artwork, status = 200) {
  await artwork.populate('profile', PROFILE_PUBLIC_FIELDS);
  (status === 201 ? created : ok)(res, artwork);
}

function findStage(artwork, stageId) {
  const stage = artwork.process.id(stageId);
  if (!stage) throw ApiError.notFound('That process stage no longer exists');
  return stage;
}

/** Adds a stage after the existing ones (multipart: "image", plus optional label and note). */
export async function addProcessStage(req, res) {
  if (!req.file) {
    throw ApiError.badRequest('Validation failed', [{ field: 'image', in: 'body', message: 'Choose an image for this stage' }]);
  }
  const artwork = await findOwnedArtwork(req);
  await assertEditable(artwork);
  if (artwork.process.length >= LIMITS.MAX_PROCESS_STAGES) {
    throw ApiError.conflict(`An artwork can show up to ${LIMITS.MAX_PROCESS_STAGES} process stages`);
  }

  const [image] = await saveImages([req.file], 'process');
  try {
    const { label = '', note = '' } = req.valid.body;
    const { url, publicId, width, height, color } = image;
    artwork.process.push({ url, publicId, width, height, ...(color && { color }), label, note });
    await artwork.save();
  } catch (err) {
    await deleteImage(image.publicId).catch(() => {});
    throw err;
  }
  await sendArtwork(res, artwork, 201);
}

export async function updateProcessStage(req, res) {
  const artwork = await findOwnedArtwork(req);
  await assertEditable(artwork);
  const stage = findStage(artwork, req.valid.params.stageId);
  const { label, note } = req.valid.body;
  if (label !== undefined) stage.label = label;
  if (note !== undefined) stage.note = note;
  await artwork.save();
  await sendArtwork(res, artwork);
}

export async function reorderProcess(req, res) {
  const artwork = await findOwnedArtwork(req);
  await assertEditable(artwork);
  const { ids } = req.valid.body;
  const current = artwork.process.map((stage) => stage.id);
  if (ids.length !== current.length || new Set(ids).size !== ids.length || !ids.every((id) => current.includes(id))) {
    throw ApiError.badRequest('Send every process stage once, in the new order');
  }
  // copies without the JSON transform, which would drop each stage's _id
  artwork.process = ids.map((id) => artwork.process.id(id).toObject({ transform: false, virtuals: false }));
  await artwork.save();
  await sendArtwork(res, artwork);
}

export async function removeProcessStage(req, res) {
  const artwork = await findOwnedArtwork(req);
  await assertEditable(artwork);
  const stage = findStage(artwork, req.valid.params.stageId);
  const { publicId } = stage;
  artwork.process.pull(stage._id);
  await artwork.save();
  await deleteImage(publicId).catch(() => {});
  await sendArtwork(res, artwork);
}
