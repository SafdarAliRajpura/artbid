/**
 * "The Viewer": a collector stands in a quiet gallery, looking at a painting under a spotlight.
 * They breathe, shift their weight, tilt their head; dust drifts through the light.
 */

import { H, W } from './stage';
import { drawCover, drawMotes, glowSprite, grainPattern, layer, makeMotes, vignette } from './common';

const FLOOR = 845;
const ART = { x: 248, y: 168, w: 304, h: 380 }; // the painting (4:5)
const PAD = 24; // frame width
const PERSON = { x: 560, y: 1006, scale: 0.98 };
const TAU = Math.PI * 2;

function frameGradient(ctx, x, y, w, h) {
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#7d5f27');
  g.addColorStop(0.22, '#e6c97f');
  g.addColorStop(0.45, '#a07a2e');
  g.addColorStop(0.68, '#f1da98');
  g.addColorStop(1, '#6e5020');
  return g;
}

function drawRoom(ctx, grain) {
  // wall
  const wall = ctx.createLinearGradient(0, 0, 0, FLOOR);
  wall.addColorStop(0, '#1b1814');
  wall.addColorStop(1, '#16130f');
  ctx.fillStyle = wall;
  ctx.fillRect(-50, -50, 900, FLOOR + 50);
  ctx.save();
  ctx.globalAlpha = 0.05;
  ctx.fillStyle = grain;
  ctx.fillRect(-50, -50, 900, FLOOR + 50);
  ctx.restore();

  // the spotlight: a pool on the wall and a soft cone from the ceiling
  const flicker = 1;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const pool = ctx.createRadialGradient(400, 350, 10, 400, 370, 470);
  pool.addColorStop(0, `rgba(255,222,170,${0.3 * flicker})`);
  pool.addColorStop(0.45, `rgba(255,205,140,${0.12 * flicker})`);
  pool.addColorStop(1, 'rgba(255,200,140,0)');
  ctx.fillStyle = pool;
  ctx.fillRect(-50, -50, 900, FLOOR + 50);
  for (const [spread, a] of [
    [250, 0.035],
    [190, 0.035],
    [130, 0.03],
  ]) {
    const cone = ctx.createLinearGradient(0, 0, 0, FLOOR);
    cone.addColorStop(0, `rgba(255,228,185,${a * 2 * flicker})`);
    cone.addColorStop(1, 'rgba(255,228,185,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(400 - 22, 0);
    ctx.lineTo(400 + 22, 0);
    ctx.lineTo(400 + spread, FLOOR);
    ctx.lineTo(400 - spread, FLOOR);
    ctx.fill();
  }
  ctx.restore();
  // the track light itself
  ctx.fillStyle = '#0c0b0a';
  ctx.fillRect(360, -10, 80, 16);
  ctx.fillRect(388, 0, 24, 22);

  // floor, skirting and a warm reflection
  const floor = ctx.createLinearGradient(0, FLOOR, 0, 1000);
  floor.addColorStop(0, '#14110e');
  floor.addColorStop(1, '#0a0908');
  ctx.fillStyle = floor;
  ctx.fillRect(-50, FLOOR, 900, 210);
  ctx.fillStyle = '#0e0c0a';
  ctx.fillRect(-50, FLOOR - 7, 900, 9);
  const glow = ctx.createRadialGradient(400, FLOOR + 30, 5, 400, FLOOR + 30, 330);
  glow.addColorStop(0, 'rgba(255,210,150,0.13)');
  glow.addColorStop(1, 'rgba(255,210,150,0)');
  ctx.save();
  ctx.scale(1, 0.18);
  ctx.fillStyle = glow;
  ctx.fillRect(0, (FLOOR - 100) / 0.18, 800, 600 / 0.18);
  ctx.restore();
}

function drawPainting(ctx, img, s) {
  const fx = ART.x - PAD;
  const fy = ART.y - PAD;
  const fw = ART.w + PAD * 2;
  const fh = ART.h + PAD * 2;
  // frame with a deep shadow on the wall
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 40 * s;
  ctx.shadowOffsetY = 22 * s;
  ctx.fillStyle = frameGradient(ctx, fx, fy, fw, fh);
  ctx.fillRect(fx, fy, fw, fh);
  ctx.restore();
  // bevels
  ctx.strokeStyle = 'rgba(255,240,200,0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(fx + 1, fy + 1, fw - 2, fh - 2);
  ctx.strokeStyle = 'rgba(60,40,10,0.7)';
  ctx.lineWidth = 3;
  ctx.strokeRect(fx + 9, fy + 9, fw - 18, fh - 18);
  ctx.fillStyle = '#1a1510';
  ctx.fillRect(ART.x - 5, ART.y - 5, ART.w + 10, ART.h + 10);
  if (img) drawCover(ctx, img, ART.x, ART.y, ART.w, ART.h);
  // light falls off down the canvas
  const fall = ctx.createLinearGradient(0, ART.y, 0, ART.y + ART.h);
  fall.addColorStop(0, 'rgba(255,235,200,0.08)');
  fall.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = fall;
  ctx.fillRect(ART.x, ART.y, ART.w, ART.h);
  // a wall label beside it
  ctx.fillStyle = 'rgba(225,216,198,0.75)';
  ctx.fillRect(ART.x + ART.w + PAD + 22, ART.y + ART.h - 30, 46, 30);
  ctx.fillStyle = 'rgba(40,34,26,0.6)';
  ctx.fillRect(ART.x + ART.w + PAD + 27, ART.y + ART.h - 24, 30, 2.5);
  ctx.fillRect(ART.x + ART.w + PAD + 27, ART.y + ART.h - 18, 22, 2);
  ctx.fillRect(ART.x + ART.w + PAD + 27, ART.y + ART.h - 13, 26, 2);

  // another work, just in view at the far left
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = frameGradient(ctx, -120, 230, 180, 240);
  ctx.fillRect(-120, 230, 180, 240);
  ctx.globalAlpha = 0.35;
  if (img) drawCover(ctx, img, -106, 244, 152, 212);
  ctx.restore();
}

/** A slow glint across the varnish. */
function drawGlint(ctx, t) {
  // a slow glint across the varnish
  const sweep = ((t % 11) / 11) * 2 - 0.5;
  ctx.save();
  ctx.beginPath();
  ctx.rect(ART.x, ART.y, ART.w, ART.h);
  ctx.clip();
  const gx = ART.x + sweep * ART.w;
  const glint = ctx.createLinearGradient(gx - 90, ART.y, gx + 90, ART.y + 160);
  glint.addColorStop(0, 'rgba(255,245,220,0)');
  glint.addColorStop(0.5, 'rgba(255,245,220,0.07)');
  glint.addColorStop(1, 'rgba(255,245,220,0)');
  ctx.fillStyle = glint;
  ctx.fillRect(ART.x, ART.y, ART.w, ART.h);
  ctx.restore();
}

/** The visitor, seen from behind: long coat, hands clasped at the back. */
function viewerPath(t) {
  const breathe = Math.sin((t * TAU) / 4.6) * 2;
  const sh = -428 - breathe;
  const p = new Path2D();
  // coat
  p.moveTo(-15, -470);
  p.bezierCurveTo(-30, -462, -58, -457, -72, sh + 4);
  p.bezierCurveTo(-88, sh + 10, -92, sh + 30, -92, sh + 60);
  p.bezierCurveTo(-94, -320, -95, -262, -93, -212);
  p.bezierCurveTo(-97, -170, -101, -140, -106, -112);
  p.quadraticCurveTo(0, -101, 106, -112);
  p.bezierCurveTo(101, -140, 97, -170, 93, -212);
  p.bezierCurveTo(95, -262, 94, -320, 92, sh + 60);
  p.bezierCurveTo(92, sh + 30, 88, sh + 10, 72, sh + 4);
  p.bezierCurveTo(58, -457, 30, -462, 15, -470);
  p.closePath();
  const legs = new Path2D();
  legs.moveTo(-46, -112);
  legs.lineTo(-13, -112);
  legs.lineTo(-17, -14);
  legs.lineTo(-39, -14);
  legs.closePath();
  legs.moveTo(46, -112);
  legs.lineTo(13, -112);
  legs.lineTo(17, -14);
  legs.lineTo(39, -14);
  legs.closePath();
  const shoes = new Path2D();
  shoes.ellipse(-29, -8, 21, 8, 0, 0, TAU);
  shoes.ellipse(29, -8, 21, 8, 0, 0, TAU);
  const neck = new Path2D();
  neck.roundRect(-13, -490, 26, 30, 6);
  return { body: p, parts: [legs, shoes, neck], sh };
}

function headPath(t) {
  const look = Math.sin((t * TAU) / 8.3 + 1);
  const x = look * 2.5;
  const head = [
    [x, -32, 30, 36], // head
    [x, -40, 32, 30], // hair
    [x - 29, -28, 6, 9], // ears
    [x + 29, -28, 6, 9],
  ].map(([cx, cy, rx, ry]) => {
    const p = new Path2D();
    p.ellipse(cx, cy, rx, ry, 0, 0, TAU);
    return p;
  });
  return { head, tilt: look * 0.06 };
}

function drawViewer(ctx, t, glow) {
  const sway = Math.sin((t * TAU) / 11);
  ctx.save();
  ctx.translate(PERSON.x + sway * 3, PERSON.y);
  ctx.rotate(sway * 0.006);
  ctx.scale(PERSON.scale, PERSON.scale);

  // shadow on the floor
  const sg = ctx.createRadialGradient(0, -4, 4, 0, -4, 130);
  sg.addColorStop(0, 'rgba(0,0,0,0.7)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.scale(1, 0.16);
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(0, -4 / 0.16, 130, 0, TAU);
  ctx.fill();
  ctx.restore();

  const { body, parts, sh } = viewerPath(t);
  const { head, tilt } = headPath(t);
  const headAt = (c) => {
    c.translate(0, -478);
    c.rotate(tilt);
  };

  const coat = ctx.createLinearGradient(0, -520, 0, -100);
  coat.addColorStop(0, '#1d1915');
  coat.addColorStop(1, '#0c0b09');

  // back-lit glow around the silhouette
  if (glow) ctx.drawImage(glow.canvas, glow.x, glow.y, glow.w, glow.h);
  ctx.save();
  ctx.fillStyle = '#0c0b09';
  for (const part of parts) ctx.fill(part);
  ctx.fillStyle = coat;
  ctx.fill(body);
  ctx.save();
  headAt(ctx);
  ctx.fillStyle = '#120f0c';
  for (const part of head) ctx.fill(part);
  ctx.restore();
  ctx.restore();

  // coat details: collar, sleeves, centre seam and vent, clasped hands
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-34, -458);
  ctx.quadraticCurveTo(0, -446, 34, -458);
  ctx.moveTo(0, -446);
  ctx.lineTo(0, -112);
  ctx.moveTo(-70, sh + 18);
  ctx.quadraticCurveTo(-74, -360, -76, -300);
  ctx.moveTo(70, sh + 18);
  ctx.quadraticCurveTo(74, -360, 76, -300);
  ctx.stroke();
  ctx.strokeStyle = '#17140f';
  ctx.lineCap = 'round';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(-78, -306);
  ctx.quadraticCurveTo(-50, -262, -14, -254);
  ctx.moveTo(78, -306);
  ctx.quadraticCurveTo(50, -262, 14, -254);
  ctx.stroke();
  ctx.fillStyle = '#2a211b';
  ctx.beginPath();
  ctx.ellipse(-7, -252, 13, 10, -0.3, 0, TAU);
  ctx.ellipse(8, -255, 13, 10, 0.3, 0, TAU);
  ctx.fill();

  // a thin rim of light on the top edges
  const rim = ctx.createLinearGradient(0, -560, 0, -250);
  rim.addColorStop(0, 'rgba(255,218,165,0.45)');
  rim.addColorStop(1, 'rgba(255,218,165,0)');
  ctx.strokeStyle = rim;
  ctx.lineWidth = 1.4;
  ctx.stroke(body);
  ctx.restore();
}

function viewerGlow(k) {
  const { body, parts } = viewerPath(0);
  const head = new Path2D();
  head.ellipse(0, -478 - 36, 32, 38, 0, 0, TAU);
  return glowSprite(k, [body, ...parts, head], 'rgba(255,205,150,0.55)', 26, [-110, -560, 110, 0]);
}

export function createViewer(painting) {
  let cache = null;
  const motes = makeMotes(48, 21);
  // the room, the light and the framed painting don't move: draw them once per size
  const layers = (s) => {
    const k = Math.max(0.25, Math.round(s * 10) / 10);
    if (cache?.k !== k) {
      const grain = grainPattern(document.createElement('canvas').getContext('2d'), 5);
      cache = {
        k,
        room: layer(k, W, H, (g) => {
          drawRoom(g, grain);
          drawPainting(g, painting, k);
        }),
        shade: layer(k, W, H, (g) => vignette(g, 420, 440, 260, 720, 0.6)),
        glow: viewerGlow(k * PERSON.scale),
      };
    }
    return cache;
  };
  return {
    focus: [440, 490],
    still: 2,
    zoom: (t) => 1.02 + 0.035 * (0.5 - 0.5 * Math.cos((t * TAU) / 34)),
    draw(ctx, t, s) {
      const { room, shade, glow } = layers(s);
      ctx.drawImage(room, 0, 0, W, H);
      drawGlint(ctx, t);
      drawMotes(ctx, motes, t, { x: 400, top: 10, floor: FLOOR, spread: 230, alpha: 0.45 });
      drawViewer(ctx, t, glow);
      ctx.drawImage(shade, 0, 0, W, H);
    },
  };
}
