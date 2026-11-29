/**
 * "The Evening Sale": the sign-in picture (an auction room at night, a collector waiting with
 * paddle 27) brought to life in code. The camera drifts in towards the lot, the spotlight breathes
 * like a warm tungsten lamp, dust floats through the beam and light moves across the gold.
 * Coordinates are stage units; the picture is 4:5, so it fills the 800 x 1000 stage exactly.
 */

import { H, W } from './stage';
import { drawMotes, layer, makeMotes } from './common';

const TAU = Math.PI * 2;
const LAMP = { x: 431, y: 0 };
const BEAM_FLOOR = 470; // where the beam meets the painting
const ART = { x: 367, y: 222, w: 264, h: 234 }; // the painting inside its frame
const FRAME = { x: 348, y: 203, w: 301, h: 271 };

/** The soft cone of light from the lamp, drawn once and faded up and down. */
function drawBeam(g) {
  g.globalCompositeOperation = 'lighter';
  for (const [spread, a] of [
    [190, 0.05],
    [140, 0.05],
    [95, 0.05],
  ]) {
    const cone = g.createLinearGradient(0, LAMP.y, 0, BEAM_FLOOR + 120);
    cone.addColorStop(0, `rgba(255,222,170,${a * 2})`);
    cone.addColorStop(0.7, `rgba(255,214,160,${a})`);
    cone.addColorStop(1, 'rgba(255,214,160,0)');
    g.fillStyle = cone;
    g.beginPath();
    g.moveTo(LAMP.x - 16, LAMP.y);
    g.lineTo(LAMP.x + 16, LAMP.y);
    g.lineTo(LAMP.x + spread, BEAM_FLOOR + 120);
    g.lineTo(LAMP.x - spread, BEAM_FLOOR + 120);
    g.fill();
  }
  // warm pool on the painting and the rostrum
  const pool = g.createRadialGradient(ART.x + ART.w / 2, ART.y + ART.h / 2, 10, ART.x + ART.w / 2, ART.y + ART.h / 2, 260);
  pool.addColorStop(0, 'rgba(255,214,150,0.16)');
  pool.addColorStop(1, 'rgba(255,214,150,0)');
  g.fillStyle = pool;
  g.fillRect(0, 0, W, H);
}

/** Tungsten flicker: mostly steady, with the odd soft dip. */
function flicker(t) {
  const slow = 0.5 + 0.5 * Math.sin(t * 0.9) * Math.sin(t * 0.37 + 1);
  const dip = Math.max(0, Math.sin(t * 2.3) * Math.sin(t * 5.1 + 2)) ** 6;
  return 0.75 + 0.25 * slow - 0.25 * dip;
}

export function createRoom(picture) {
  let cache = null;
  const motes = makeMotes(56, 31);
  const layers = (s) => {
    const k = Math.max(0.25, Math.round(s * 10) / 10);
    if (cache?.k !== k) cache = { k, beam: layer(k, W, H, drawBeam) };
    return cache;
  };

  return {
    focus: [470, 400],
    still: 3,
    // a slow push in towards the lot, then back out
    zoom: (t) => 1.01 + 0.06 * (0.5 - 0.5 * Math.cos((t * TAU) / 40)),
    draw(ctx, t, s) {
      const { beam } = layers(s);
      if (picture) ctx.drawImage(picture, 0, 0, W, H);
      else {
        ctx.fillStyle = '#0b0b0d';
        ctx.fillRect(0, 0, W, H);
      }

      // the lamp breathes
      ctx.save();
      ctx.globalAlpha = flicker(t);
      ctx.drawImage(beam, 0, 0, W, H);
      ctx.restore();

      // light moving over the wet-looking gold, and a glint along the frame
      ctx.save();
      ctx.beginPath();
      ctx.rect(FRAME.x, FRAME.y, FRAME.w, FRAME.h);
      ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      const cx = ART.x + ART.w * (0.5 + 0.28 * Math.sin(t * 0.21));
      const cy = ART.y + ART.h * (0.45 + 0.2 * Math.sin(t * 0.17 + 1));
      const sheen = ctx.createRadialGradient(cx, cy, 4, cx, cy, 120);
      sheen.addColorStop(0, `rgba(255,226,170,${0.1 * flicker(t)})`);
      sheen.addColorStop(1, 'rgba(255,226,170,0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(FRAME.x, FRAME.y, FRAME.w, FRAME.h);
      const sweep = ((t % 13) / 13) * 2.4 - 0.7;
      const gx = FRAME.x + sweep * FRAME.w;
      const glint = ctx.createLinearGradient(gx - 70, FRAME.y, gx + 70, FRAME.y + 120);
      glint.addColorStop(0, 'rgba(255,240,205,0)');
      glint.addColorStop(0.5, 'rgba(255,240,205,0.08)');
      glint.addColorStop(1, 'rgba(255,240,205,0)');
      ctx.fillStyle = glint;
      ctx.fillRect(FRAME.x, FRAME.y, FRAME.w, FRAME.h);
      ctx.restore();

      drawMotes(ctx, motes, t, { x: LAMP.x, top: 6, floor: BEAM_FLOOR + 60, spread: 170, alpha: 0.5 * flicker(t) });
    },
  };
}
