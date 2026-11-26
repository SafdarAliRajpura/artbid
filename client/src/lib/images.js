/**
 * Responsive images. Uploads are stored at up to 2400 px, but most slots show them far
 * smaller (56 px thumbnails, 300 px cards). For Cloudinary we ask the CDN for the right
 * width in the best format the browser supports (AVIF/WebP via f_auto); seeded picsum
 * images are resized through their URL. Anything else (local /uploads) is used as-is.
 */

const CLOUDINARY = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/;
const PICSUM = /^https:\/\/picsum\.photos\/seed\/([^/]+)\/(\d+)\/(\d+)(.*)$/;

/** Candidate widths for srcset (CSS px × device pixels). */
export const SRCSET_WIDTHS = [240, 360, 480, 640, 800, 1080, 1440, 1920];

const urlOf = (image) => (typeof image === 'string' ? image : image?.url) || '';

export const isResizable = (image) => CLOUDINARY.test(urlOf(image)) || PICSUM.test(urlOf(image));

/** URL of `image` at (at most) `width` px wide. */
export function imageUrl(image, width) {
  const url = urlOf(image);
  const w = Math.max(1, Math.round(width));

  const cloud = CLOUDINARY.exec(url);
  if (cloud) return `${cloud[1]}f_auto,q_auto,c_limit,w_${w}/${cloud[2]}`;

  const picsum = PICSUM.exec(url);
  if (picsum) {
    const [, seed, ow, oh, rest] = picsum;
    const target = Math.min(w, Number(ow));
    return `https://picsum.photos/seed/${seed}/${target}/${Math.round((Number(oh) * target) / Number(ow))}${rest}`;
  }

  return url;
}

/**
 * Props for an <img>: `{ src, srcSet, sizes }`.
 * - `width`: the slot has a fixed CSS width (thumbnails, avatars, 3D frames) → 1x/2x srcset.
 * - `sizes`: the slot is fluid (grids, hero) → width-descriptor srcset the browser picks from.
 */
export function responsiveImage(image, { width, sizes } = {}) {
  const url = urlOf(image);
  if (!url || !isResizable(url)) return { src: url };

  const intrinsic = typeof image === 'object' && image?.width ? image.width : Infinity;

  if (width) {
    const one = Math.min(width, intrinsic);
    const two = Math.min(width * 2, intrinsic);
    return { src: imageUrl(url, two), srcSet: `${imageUrl(url, one)} 1x, ${imageUrl(url, two)} 2x` };
  }

  const widths = SRCSET_WIDTHS.filter((w) => w < intrinsic);
  if (Number.isFinite(intrinsic)) widths.push(intrinsic);
  return {
    src: imageUrl(url, Math.min(800, intrinsic)),
    srcSet: widths.map((w) => `${imageUrl(url, w)} ${w}w`).join(', '),
    sizes: sizes ?? '100vw',
  };
}

/** Common `sizes` values for the site's layouts. */
export const SIZES = {
  grid4: '(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw',
  grid3: '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw',
  salon: '(min-width: 1024px) 33vw, 50vw',
  detail: '(min-width: 1024px) 55vw, 100vw',
  stage: '(min-width: 1024px) 70vw, 100vw',
  hero: '(min-width: 1024px) 40vw, 90vw',
};
