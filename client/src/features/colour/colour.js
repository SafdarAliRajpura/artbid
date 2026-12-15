/**
 * Colour Match on the client: the swatches people pick from, names for colours, and the palette
 * of a photo, worked out on the device (the photo is never uploaded). The palette maths mirrors
 * server/src/services/palette.js so a wall photo and an artwork are read the same way.
 */

/** Painterly shades rather than screen colours, since they're matched against paintings. */
export const SWATCHES = [
  { name: 'Red', hex: '#b23a30' },
  { name: 'Orange', hex: '#cf7331' },
  { name: 'Ochre', hex: '#c99a3c' },
  { name: 'Olive', hex: '#7c7f3f' },
  { name: 'Green', hex: '#3f6b3a' },
  { name: 'Teal', hex: '#2e7774' },
  { name: 'Blue', hex: '#2f5d8a' },
  { name: 'Indigo', hex: '#2e3566' },
  { name: 'Violet', hex: '#6b4a8a' },
  { name: 'Pink', hex: '#c98a9a' },
  { name: 'Brown', hex: '#6e4a33' },
  { name: 'Cream', hex: '#efe6d2' },
  { name: 'Grey', hex: '#8a8a88' },
  { name: 'Black', hex: '#1c1c1c' },
];

/** Extra names, only for describing colours (a sage wall isn't "grey"). */
const NAMES = [
  ...SWATCHES,
  { name: 'Sage', hex: '#9aa88a' },
  { name: 'Terracotta', hex: '#b5563c' },
  { name: 'Rust', hex: '#8f3b22' },
  { name: 'Mustard', hex: '#c9a227' },
  { name: 'Sand', hex: '#d6c3a0' },
  { name: 'Navy', hex: '#22324f' },
  { name: 'Sky', hex: '#8fb3d1' },
  { name: 'Mint', hex: '#9cc9b1' },
  { name: 'Lavender', hex: '#a99cc4' },
  { name: 'Plum', hex: '#5e2f4a' },
  { name: 'Burgundy', hex: '#6e1f2e' },
  { name: 'Charcoal', hex: '#3a3a3a' },
  { name: 'White', hex: '#f7f6f2' },
];

export const MAX_COLOURS = 3;

export const isHex = (value) => /^#?[0-9a-f]{6}$/i.test(String(value ?? ''));
export const normalHex = (value) => `#${String(value).replace('#', '').toLowerCase()}`;

/** "b23a30,2f5d8a" in the URL ⇄ ['#b23a30', '#2f5d8a'] */
export const parseColours = (param) =>
  [...new Set(String(param ?? '').split(',').filter(isHex).map(normalHex))].slice(0, MAX_COLOURS);
export const formatColours = (list) => list.map((hex) => hex.replace('#', '')).join(',');

/* ---------- OKLab ---------- */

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

const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(normalHex(hex).slice(i, i + 2), 16));
export const oklab = (hex) => oklabOf(...hexToRgb(hex));

export function fromOklab([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return `#${lin
    .map((c) => {
      const v = Math.min(Math.max(c, 0), 1);
      const srgb = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
      return Math.round(srgb * 255)
        .toString(16)
        .padStart(2, '0');
    })
    .join('')}`;
}

/** Perceived difference, with lightness counting half (as the server's matching does). */
export function colourDistance(x, y) {
  const [la, aa, ba] = oklab(x);
  const [lb, ab, bb] = oklab(y);
  return Math.hypot((la - lb) * 0.5, aa - ab, ba - bb);
}

/** The nearest named colour, lower-case: "#a1292a" → "red", "#9aa98b" → "sage". */
export function colourName(hex) {
  let best = NAMES[0];
  let bestD = Infinity;
  for (const swatch of NAMES) {
    const d = colourDistance(hex, swatch.hex);
    if (d < bestD) [best, bestD] = [swatch, d];
  }
  return best.name.toLowerCase();
}

/** Black or white text, whichever reads on this colour. */
export const inkOn = (hex) => (oklab(hex)[0] > 0.62 ? '#111111' : '#ffffff');

/* ---------- palettes ---------- */

const CLUSTERS = 10;
const CHROMA_WEIGHT = 2.5;
const ITERATIONS = 10;
const MERGE_BELOW = 0.09;
const MIN_SHARE = 0.03;

const dist2 = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;

function mean(points) {
  const sum = [0, 0, 0];
  for (const p of points) for (let d = 0; d < 3; d += 1) sum[d] += p[d];
  return sum.map((v) => v / points.length);
}

function medianCut(points, k) {
  const boxes = [points];
  while (boxes.length < k) {
    let pick = -1;
    let axis = 0;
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
        if (score > best) [best, pick, axis] = [score, i, d];
      }
    });
    if (pick < 0) break;
    const sorted = [...boxes[pick]].sort((p, q) => p[axis] - q[axis]);
    const half = sorted.length >> 1;
    boxes.splice(pick, 1, sorted.slice(0, half), sorted.slice(half));
  }
  return boxes.filter((box) => box.length).map(mean);
}

/** Pixels as [r, g, b] → up to `size` colours, most covered first: [{ hex, weight }]. */
export function paletteFromPixels(pixels, size = 5) {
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

  const merged = [];
  for (const cluster of centres.map((centre, i) => ({ centre, count: members[i].length })).filter((c) => c.count).sort((a, b) => b.count - a.count)) {
    const home = merged.find((m) => Math.sqrt(dist2(m.centre, cluster.centre)) < MERGE_BELOW);
    if (home) {
      const total = home.count + cluster.count;
      home.centre = home.centre.map((v, d) => (v * home.count + cluster.centre[d] * cluster.count) / total);
      home.count = total;
    } else merged.push({ ...cluster });
  }

  const candidates = merged.filter((c) => c.count / points.length >= MIN_SHARE).sort((a, b) => b.count - a.count);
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

/** A photo (File) → its palette, read on this device. Rejects if the browser can't decode it. */
export async function paletteFromPhoto(file, size = 5) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 64 / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();
  const { data } = context.getImageData(0, 0, width, height);
  const pixels = [];
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 200) pixels.push([data[i], data[i + 1], data[i + 2]]);
  return paletteFromPixels(pixels, size);
}
