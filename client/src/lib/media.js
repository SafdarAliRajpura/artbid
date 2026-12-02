export const MEDIUM_LABELS = Object.freeze({
  'digital-painting': 'Digital painting',
  painting: 'Painting',
  printmaking: 'Printmaking',
  illustration: 'Illustration',
  '3d': '3D',
  photography: 'Photography',
  generative: 'Generative',
  'pixel-art': 'Pixel art',
  'mixed-media': 'Mixed media',
  other: 'Other',
});

export const MEDIUMS = Object.keys(MEDIUM_LABELS);
export const mediumLabel = (medium) => MEDIUM_LABELS[medium] ?? medium;

export const ARTWORK_STATUS_LABELS = Object.freeze({
  available: 'Available',
  in_auction: 'In auction',
  sold: 'Sold',
});

export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'];
export const ACCEPT_ATTR = ACCEPTED_IMAGE_TYPES.join(',');
export const MAX_UPLOAD_MB = 10;
export const MAX_IMAGES = 6;

export const aspectRatioOf = (image) =>
  image?.width && image?.height ? `${image.width} / ${image.height}` : '4 / 5';

/** height ÷ width, used by the masonry layout */
export const artworkRatio = (artwork) => {
  const cover = artwork.coverImage ?? artwork.images?.[0];
  return cover?.width && cover?.height ? cover.height / cover.width : 1.25;
};

export const parseTags = (text) =>
  [...new Set(String(text).split(',').map((t) => t.trim().toLowerCase()).filter(Boolean))];
