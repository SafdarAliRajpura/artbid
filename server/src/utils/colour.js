/** Colour maths shared by "Ask the gallery" and Colour Match. Colours are #rrggbb strings. */

export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** Colour → OKLab, where straight-line distance is close to how different two colours look. */
export function oklab(hex) {
  const lin = rgb(hex).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const [r, g, b] = lin;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787995 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** Colour → [lightness, chroma, hue in degrees] (OKLCh). */
export function oklch(hex) {
  const [l, a, b] = oklab(hex);
  return [l, Math.hypot(a, b), ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360];
}

const NEUTRAL = 0.04; // below this chroma a colour reads as grey, black or white
const HUE_SPAN = 32; // degrees either side that still read as the same colour name

/**
 * How closely a work's tone matches a wanted colour, 0 (not at all) to 1. Colour names are
 * hues: "blue" is any clearly blue tone, muted or bright, dark or light. Black, white and grey
 * match on lightness among the near-greys.
 */
export function colourCloseness(tone, wanted) {
  const [lt, ct, ht] = oklch(tone);
  const [lw, cw, hw] = oklch(wanted);
  if (cw < NEUTRAL) return ct < NEUTRAL * 1.75 ? Math.max(0, 1 - Math.abs(lt - lw) / 0.4) : 0;
  if (ct < NEUTRAL * 0.75) return 0;
  const apart = Math.min(Math.abs(ht - hw), 360 - Math.abs(ht - hw));
  return Math.max(0, 1 - apart / HUE_SPAN);
}

export function colourDistance(a, b) {
  const [la, aa, ba] = oklab(a);
  const [lb, ab, bb] = oklab(b);
  // lightness matters less than hue here: "blue" means any blue, dark or light
  return Math.hypot((la - lb) * 0.5, aa - ab, ba - bb);
}

const hex2 = (n) => Math.round(Math.min(Math.max(n, 0), 255)).toString(16).padStart(2, '0');

/** OKLab → #rrggbb (clamped into sRGB). */
export function fromOklab([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  const srgb = lin.map((c) => {
    const v = Math.min(Math.max(c, 0), 1);
    return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
  });
  return `#${srgb.map((c) => hex2(c * 255)).join('')}`;
}
