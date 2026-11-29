/** Drawing helpers shared by the scenes (browser only: they create canvases). */

import { rng } from './stage';

/** A tileable grain pattern (plaster / linen texture). */
export function grainPattern(ctx, seed = 3, size = 192) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  const r = rng(seed);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 110 + r() * 145;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return ctx.createPattern(c, 'repeat');
}

/** A tapered limb from a to b (widths wa, wb), with round ends. */
export function limb(ctx, a, b, wa, wb) {
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const nx = -Math.sin(ang);
  const ny = Math.cos(ang);
  ctx.beginPath();
  ctx.moveTo(a.x + (nx * wa) / 2, a.y + (ny * wa) / 2);
  ctx.lineTo(b.x + (nx * wb) / 2, b.y + (ny * wb) / 2);
  ctx.arc(b.x, b.y, wb / 2, ang + Math.PI / 2, ang - Math.PI / 2, true);
  ctx.lineTo(a.x - (nx * wa) / 2, a.y - (ny * wa) / 2);
  ctx.arc(a.x, a.y, wa / 2, ang - Math.PI / 2, ang + Math.PI / 2, true);
  ctx.closePath();
}

/** Darken the edges of the stage, like a lens. */
export function vignette(ctx, cx, cy, inner, outer, alpha) {
  const g = ctx.createRadialGradient(cx, cy, inner, cx, cy, outer);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${alpha})`);
  ctx.fillStyle = g;
  ctx.fillRect(-50, -50, 900, 1100);
}

/** Dust drifting through a cone of light from (x, 0) widening to `spread` at `floor`. */
export function makeMotes(count, seed) {
  const r = rng(seed);
  return Array.from({ length: count }, () => ({
    x: r() * 2 - 1,
    y: r(),
    size: 0.7 + r() * 1.6,
    speed: 4 + r() * 10,
    phase: r() * 6.28,
  }));
}

export function drawMotes(ctx, motes, t, { x, top, floor, spread, alpha = 0.5 }) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const m of motes) {
    const y = top + ((((m.y * (floor - top) + t * m.speed) % (floor - top)) + (floor - top)) % (floor - top));
    const half = 30 + ((y - top) / (floor - top)) * spread;
    const px = x + m.x * half * 0.85 + Math.sin(t * 0.35 + m.phase) * 10;
    const edge = 1 - Math.abs(m.x) ** 2;
    const twinkle = 0.55 + 0.45 * Math.sin(t * (0.8 + m.speed * 0.05) + m.phase);
    ctx.fillStyle = `rgba(255,228,190,${(alpha * edge * twinkle).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(px, y, m.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Draw an image to fill a rect (crop to cover). */
export function drawCover(ctx, img, x, y, w, h) {
  const ir = img.width / img.height;
  const r = w / h;
  let sw = img.width;
  let sh = img.height;
  if (ir > r) sw = sh * r;
  else sh = sw / r;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}

/** A full-stage bitmap drawn once at scale s (device px per stage unit), for the parts that don't move. */
export function layer(s, w, h, draw) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * s);
  c.height = Math.ceil(h * s);
  const g = c.getContext('2d');
  g.scale(c.width / w, c.height / h);
  draw(g);
  return c;
}

/**
 * A soft back-light glow around a silhouette, rendered once (shadowBlur is costly) into a sprite.
 * `box` is the shapes' bounds in their own units; `k` is device px per unit. Draw it with
 * ctx.drawImage(g.canvas, g.x, g.y, g.w, g.h) in the same units, behind the figure.
 */
export function glowSprite(k, paths, color, blur, box) {
  const pad = blur * 1.5;
  const x = box[0] - pad;
  const y = box[1] - pad;
  const w = box[2] - box[0] + pad * 2;
  const h = box[3] - box[1] + pad * 2;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * k);
  canvas.height = Math.ceil(h * k);
  const g = canvas.getContext('2d');
  g.scale(k, k);
  g.translate(-x, -y);
  g.shadowColor = color;
  g.shadowBlur = blur * k;
  g.fillStyle = '#000';
  for (const p of paths) g.fill(p);
  g.shadowColor = 'transparent';
  g.globalCompositeOperation = 'destination-out';
  for (const p of paths) g.fill(p);
  return { canvas, x, y, w, h };
}
