import sharp from 'sharp';
import { fromOklab } from '../utils/colour.js';

/**
 * An artwork's palette: its main colours and how much of the picture each one covers, for
 * Colour Match. Worked out in OKLab, where distance follows how different colours look:
 * median cut finds starting clusters (deterministic, so the same image always gives the same
 * palette), k-means settles them, and clusters that read as one colour are merged.
 */

export const PALETTE_SIZE = 5;
const SAMPLE = 64; // px on the long side: plenty for colour, and quick
const CLUSTERS = 10; // found before merging, so near-duplicates can fold together
// Hue and chroma count for more than lightness when clustering: a few red apples on a brown
// table should be a colour of their own, not another shade of brown
const CHROMA_WEIGHT = 2.5;
const ITERATIONS = 10;
const MERGE_BELOW = 0.09; // distance (in the weighted space) under which two clusters read as one colour
const MIN_SHARE = 0.03; // specks smaller than this aren't part of the palette

const toLinear = (c) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

function oklabOf(r, g, b) {
  const [lr, lg, lb] = [toLinear(r), toLinear(g), toLinear(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787995 * lb);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

const dist2 = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;

function mean(points) {
  const sum = [0, 0, 0];
  for (const p of points) for (let d = 0; d < 3; d += 1) sum[d] += p[d];
  return sum.map((v) => v / points.length);
}

/** Splits the widest, fullest box at its median until there are `k` boxes; returns their centres. */
function medianCut(points, k) {
  const boxes = [points];
  while (boxes.length < k) {
    let pick = -1;
    let pickAxis = 0;
    let best = 0;
    boxes.forEach((box, i) => {
      if (box.length < 2) return;
      for (let d = 0; d < 3; d += 1) {
        let min = Infinity;
        let max = -Infinity;
        for (const p of box) {
          if (p[d] < min) min = p[d];
          if (p[d] > max) max = p[d];
        }
        const score = (max - min) * box.length;
        if (score > best) [best, pick, pickAxis] = [score, i, d];
      }
    });
    if (pick < 0) break;
    const sorted = [...boxes[pick]].sort((p, q) => p[pickAxis] - q[pickAxis]);
    const half = sorted.length >> 1;
    boxes.splice(pick, 1, sorted.slice(0, half), sorted.slice(half));
  }
  return boxes.filter((box) => box.length).map(mean);
}

/**
 * Pixels as [r, g, b] (0–255) → up to `size` colours, most covered first:
 * [{ hex: '#b5473a', weight: 0.34 }] where weight is the share of the picture.
 */
export function paletteFromPixels(pixels, size = PALETTE_SIZE) {
  if (!pixels.length) return [];
  const points = pixels.map(([r, g, b]) => {
    const [L, a, bb] = oklabOf(r, g, b);
    return [L, a * CHROMA_WEIGHT, bb * CHROMA_WEIGHT];
  });
  let centres = medianCut(points, CLUSTERS);
  let members = [];

  for (let round = 0; round < ITERATIONS; round += 1) {
    members = centres.map(() => []);
    for (const p of points) {
      let nearest = 0;
      let nearestD = Infinity;
      centres.forEach((c, i) => {
        const d = dist2(p, c);
        if (d < nearestD) [nearest, nearestD] = [i, d];
      });
      members[nearest].push(p);
    }
    centres = members.map((group, i) => (group.length ? mean(group) : centres[i]));
  }

  // merge clusters that read as one colour (biggest first, so small ones fold into big ones)
  let clusters = centres.map((centre, i) => ({ centre, count: members[i].length })).filter((c) => c.count);
  clusters.sort((a, b) => b.count - a.count);
  const merged = [];
  for (const cluster of clusters) {
    const home = merged.find((m) => Math.sqrt(dist2(m.centre, cluster.centre)) < MERGE_BELOW);
    if (home) {
      const total = home.count + cluster.count;
      home.centre = home.centre.map((v, d) => (v * home.count + cluster.centre[d] * cluster.count) / total);
      home.count = total;
    } else merged.push({ ...cluster });
  }
  const candidates = merged.filter((c) => c.count / points.length >= MIN_SHARE).sort((a, b) => b.count - a.count);

  // Choose colours that are both present and different: the biggest first, then each time the
  // one with the best mix of coverage and distance from those already chosen. Picking by size
  // alone gives five browns for a still life whose apples are what you notice.
  const chosen = candidates.splice(0, 1);
  while (chosen.length < size && candidates.length) {
    let bestIndex = 0;
    let bestScore = -1;
    candidates.forEach((c, i) => {
      const apart = Math.min(...chosen.map((p) => Math.sqrt(dist2(p.centre, c.centre))));
      const score = Math.sqrt(c.count) * apart;
      if (score > bestScore) [bestIndex, bestScore] = [i, score];
    });
    chosen.push(...candidates.splice(bestIndex, 1));
  }

  return chosen
    .sort((a, b) => b.count - a.count)
    .map((c) => ({
      hex: fromOklab([c.centre[0], c.centre[1] / CHROMA_WEIGHT, c.centre[2] / CHROMA_WEIGHT]),
      weight: Math.round((c.count / points.length) * 100) / 100,
    }));
}

/** An image (any format sharp reads) → its palette, or null if it can't be read. */
export async function extractPalette(buffer, size = PALETTE_SIZE) {
  try {
    const { data } = await sharp(buffer, { limitInputPixels: 50_000_000, animated: false })
      .resize(SAMPLE, SAMPLE, { fit: 'inside' })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const pixels = [];
    for (let i = 0; i < data.length; i += 3) pixels.push([data[i], data[i + 1], data[i + 2]]);
    const palette = paletteFromPixels(pixels, size);
    return palette.length ? palette : null;
  } catch {
    return null;
  }
}
