/**
 * "The Painter": an artist at the easel, seen from behind, palette in hand. The arm follows the
 * brush and the painting appears stroke by stroke; when it's done they step back, then start again.
 */

import { H, W, clamp, planStrokes, rng, smooth, solveArm, tipAt } from './stage';
import { drawCover, glowSprite, grainPattern, layer, limb, vignette } from './common';

const TAU = Math.PI * 2;
const FLOOR = 862;
const CANVAS = { x: 292, y: 186, w: 328, h: 410 };
const MASK_SCALE = 2; // mask resolution per canvas unit
const BODY = { x: 304, y: 1072, scale: 1.08 };
const ARM = { upper: 180, lower: 170, brush: 96 };
const REST = { x: 470 - CANVAS.x, y: 790 - CANVAS.y }; // brush tip at rest (canvas units)

const PLAN = planStrokes(11, CANVAS.w, CANVAS.h);
const FILL = PLAN.end + 0.4; // the last touches blend into the finished painting
const HOLD = FILL + 1.8;
const FADE = HOLD + 2.2;
const LOOP = FADE + 1.1;

const PAINT = ['#c8432b', '#d9a441', '#efe6d2', '#5a3a24', '#e07a3a'];

/** A soft, streaky brush dab (white on transparent) used to reveal the painting. */
function makeBrush() {
  const size = 96;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const r = rng(9);
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.beginPath();
  g.ellipse(size / 2, size / 2, size * 0.42, size * 0.36, 0, 0, TAU);
  g.fill();
  for (let i = 0; i < 18; i++) {
    const y = size / 2 + (r() - 0.5) * size * 0.72;
    g.strokeStyle = `rgba(255,255,255,${0.25 + r() * 0.75})`;
    g.lineWidth = 1.5 + r() * 3;
    g.beginPath();
    g.moveTo(size * 0.08, y);
    g.lineTo(size * 0.92, y + (r() - 0.5) * 6);
    g.stroke();
  }
  // soften the edges
  g.globalCompositeOperation = 'destination-in';
  const fade = g.createRadialGradient(size / 2, size / 2, size * 0.2, size / 2, size / 2, size / 2);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, size, size);
  return c;
}

function drawStudio(ctx, grain) {
  const wall = ctx.createLinearGradient(0, 0, 0, FLOOR);
  wall.addColorStop(0, '#1c1915');
  wall.addColorStop(1, '#15120f');
  ctx.fillStyle = wall;
  ctx.fillRect(-50, -50, 900, FLOOR + 50);
  ctx.save();
  ctx.globalAlpha = 0.05;
  ctx.fillStyle = grain;
  ctx.fillRect(-50, -50, 900, FLOOR + 50);
  ctx.restore();

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // daylight from a window on the left
  const day = ctx.createLinearGradient(0, 0, 640, 0);
  day.addColorStop(0, 'rgba(210,220,235,0.10)');
  day.addColorStop(1, 'rgba(210,220,235,0)');
  ctx.fillStyle = day;
  ctx.fillRect(-50, -50, 900, FLOOR + 50);
  // the window's light thrown on the wall, with its cross bars
  ctx.fillStyle = 'rgba(214,224,240,0.07)';
  ctx.beginPath();
  ctx.moveTo(-10, 70);
  ctx.lineTo(196, 44);
  ctx.lineTo(224, 520);
  ctx.lineTo(20, 556);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(21,18,15,0.9)';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(93, 57);
  ctx.lineTo(120, 540);
  ctx.moveTo(4, 310);
  ctx.lineTo(210, 284);
  ctx.stroke();

  // a warm lamp behind the easel
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const lamp = ctx.createRadialGradient(470, 360, 10, 470, 380, 420);
  lamp.addColorStop(0, 'rgba(255,214,160,0.16)');
  lamp.addColorStop(1, 'rgba(255,214,160,0)');
  ctx.fillStyle = lamp;
  ctx.fillRect(-50, -50, 900, FLOOR + 50);
  ctx.restore();

  // wooden floor with a few drips of paint
  const floor = ctx.createLinearGradient(0, FLOOR, 0, 1000);
  floor.addColorStop(0, '#1a140f');
  floor.addColorStop(1, '#0c0907');
  ctx.fillStyle = floor;
  ctx.fillRect(-50, FLOOR, 900, 210);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.2;
  for (const y of [884, 914, 952]) {
    ctx.beginPath();
    ctx.moveTo(-50, y);
    ctx.lineTo(850, y);
    ctx.stroke();
  }
  const r = rng(4);
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = PAINT[i % PAINT.length];
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.ellipse(380 + (r() - 0.5) * 500, FLOOR + 14 + r() * 110, 2 + r() * 5, 1 + r() * 2, 0, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function wood(ctx, x1, y1, x2, y2, w, tone = '#5b4129') {
  ctx.strokeStyle = tone;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawEaselBack(ctx) {
  wood(ctx, 456, 116, 456, 930, 12, '#2e2218');
  wood(ctx, 442, 104, 306, 990, 17);
  wood(ctx, 470, 104, 606, 990, 17);
  wood(ctx, 330, 770, 580, 770, 10, '#4a3522');
  // lit edges on the legs
  ctx.globalAlpha = 0.35;
  wood(ctx, 438, 106, 302, 990, 3, '#b58c58');
  ctx.globalAlpha = 1;
}

function drawEaselFront(ctx) {
  // ledge with a few tubes of paint
  ctx.fillStyle = '#5b4129';
  ctx.fillRect(CANVAS.x - 30, CANVAS.y + CANVAS.h, CANVAS.w + 60, 16);
  ctx.fillStyle = 'rgba(200,160,110,0.4)';
  ctx.fillRect(CANVAS.x - 30, CANVAS.y + CANVAS.h, CANVAS.w + 60, 2.5);
  const tubes = [
    [CANVAS.x + CANVAS.w - 70, '#c8432b'],
    [CANVAS.x + CANVAS.w - 44, '#d9a441'],
    [CANVAS.x + CANVAS.w - 20, '#efe6d2'],
  ];
  for (const [x, color] of tubes) {
    ctx.fillStyle = '#cfc7b8';
    ctx.beginPath();
    ctx.roundRect(x, CANVAS.y + CANVAS.h - 9, 20, 9, 3);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.fillRect(x + 13, CANVAS.y + CANVAS.h - 9, 6, 9);
  }
  // top clamp
  ctx.fillStyle = '#5b4129';
  ctx.fillRect(430, CANVAS.y - 22, 52, 30);
  ctx.fillStyle = 'rgba(200,160,110,0.35)';
  ctx.fillRect(430, CANVAS.y - 22, 52, 3);
}

function drawCanvasBase(ctx, s, img, grain) {
  const { x, y, w, h } = CANVAS;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 30 * s;
  ctx.shadowOffsetX = 24 * s;
  ctx.shadowOffsetY = 14 * s;
  ctx.fillStyle = '#e8e0cf';
  ctx.fillRect(x, y, w, h);
  ctx.restore();
  ctx.fillStyle = '#bdb3a0';
  ctx.fillRect(x + w, y, 6, h); // the canvas edge
  ctx.save();
  ctx.globalAlpha = 0.09;
  ctx.fillStyle = grain;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
  if (img) {
    // a faint underdrawing
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.filter = 'grayscale(1) contrast(1.6)';
    drawCover(ctx, img, x, y, w, h);
    ctx.restore();
  }
}

/** The paint laid so far, then the finished piece blending in. */
function drawCanvasPaint(ctx, img, painted, paintAlpha, fill) {
  const { x, y, w, h } = CANVAS;
  if (img) {
    ctx.save();
    ctx.globalAlpha = paintAlpha;
    ctx.drawImage(painted, x, y, w, h);
    if (fill > 0) {
      ctx.globalAlpha = paintAlpha * fill;
      drawCover(ctx, img, x, y, w, h);
    }
    ctx.restore();
  }
  // warm light across the canvas
  const light = ctx.createLinearGradient(x, y, x + w, y + h);
  light.addColorStop(0, 'rgba(255,240,215,0.07)');
  light.addColorStop(1, 'rgba(0,0,0,0.16)');
  ctx.fillStyle = light;
  ctx.fillRect(x, y, w, h);
}

function drawPalette(ctx) {
  // held in the left hand, sticking out past the body
  ctx.save();
  ctx.translate(-150, -282);
  ctx.rotate(-0.16);
  ctx.fillStyle = '#7d5f3e';
  ctx.beginPath();
  ctx.ellipse(0, 0, 56, 21, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(230,200,150,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, -3, 54, 17, 0, Math.PI, TAU);
  ctx.fill();
  const dabs = [
    [-38, -2],
    [-22, -9],
    [-4, -11],
    [14, -10],
    [32, -5],
  ];
  dabs.forEach(([dx, dy], i) => {
    ctx.fillStyle = PAINT[i];
    ctx.beginPath();
    ctx.ellipse(dx, dy, 6, 3.6, 0, 0, TAU);
    ctx.fill();
  });
  ctx.fillStyle = '#1a140f';
  ctx.beginPath();
  ctx.ellipse(34, 8, 7, 4, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** The painter's back: shoulders (the right one lifts with the arm), shirt and trousers. */
function painterBodyPath(shL, shR) {
  const p = new Path2D();
  p.moveTo(-15, -472);
  p.bezierCurveTo(-32, -464, -58, -458, -74, shL + 4);
  p.bezierCurveTo(-90, shL + 12, -92, shL + 34, -90, shL + 64);
  p.bezierCurveTo(-88, -330, -84, -290, -80, -258);
  p.bezierCurveTo(-84, -200, -86, -120, -78, -20);
  p.lineTo(78, -20);
  p.bezierCurveTo(86, -120, 84, -200, 80, -258);
  p.bezierCurveTo(84, -290, 88, -330, 90, shR + 64);
  p.bezierCurveTo(92, shR + 34, 90, shR + 12, 74, shR + 4);
  p.bezierCurveTo(58, -458, 32, -464, 15, -472);
  p.closePath();
  return p;
}

/** The painter's body in local coords (feet at 0,0): shirt, apron ties, trousers, head and bun. */
function drawPainterBody(ctx, t, shrug, tilt, glow) {
  const breathe = Math.sin((t * TAU) / 4.2) * 2;
  const shL = -430 - breathe;
  const shR = -430 - breathe - shrug;
  if (glow) ctx.drawImage(glow.canvas, glow.x, glow.y, glow.w, glow.h);

  // left arm (hanging, then forward to hold the palette) and the palette, behind the body
  ctx.fillStyle = '#18140f';
  limb(ctx, { x: -76, y: shL + 14 }, { x: -96, y: -306 }, 36, 30);
  ctx.fill();
  limb(ctx, { x: -96, y: -306 }, { x: -118, y: -284 }, 28, 22);
  ctx.fill();
  drawPalette(ctx);
  ctx.fillStyle = '#3b2a20';
  ctx.beginPath();
  ctx.ellipse(-120, -282, 11, 9, 0, 0, TAU);
  ctx.fill();

  const p = painterBodyPath(shL, shR);
  const neck = new Path2D();
  neck.roundRect(-13, -492, 26, 32, 6);

  const shirt = ctx.createLinearGradient(0, -500, 0, -60);
  shirt.addColorStop(0, '#221d18');
  shirt.addColorStop(0.5, '#15120f');
  shirt.addColorStop(1, '#0d0b09');
  ctx.save();
  ctx.fillStyle = '#15120f';
  ctx.fill(neck);
  ctx.fillStyle = shirt;
  ctx.fill(p);
  ctx.restore();

  // trousers start at the waist; apron ties cross the back and knot in a bow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(-82, -258, 164, 238);
  ctx.strokeStyle = 'rgba(150,120,85,0.55)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-48, -436);
  ctx.lineTo(38, -270);
  ctx.moveTo(48, -436);
  ctx.lineTo(-38, -270);
  ctx.moveTo(-80, -262);
  ctx.lineTo(80, -262);
  ctx.stroke();
  ctx.fillStyle = 'rgba(150,120,85,0.7)';
  ctx.beginPath();
  ctx.ellipse(-12, -262, 12, 7, 0.3, 0, TAU);
  ctx.ellipse(12, -262, 12, 7, -0.3, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,120,85,0.6)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-3, -260);
  ctx.quadraticCurveTo(-10, -232, -6, -214);
  ctx.moveTo(3, -260);
  ctx.quadraticCurveTo(12, -236, 9, -220);
  ctx.stroke();
  // a smear of paint on the shirt
  ctx.fillStyle = 'rgba(200,67,43,0.5)';
  ctx.beginPath();
  ctx.ellipse(56, -340, 7, 3, 0.6, 0, TAU);
  ctx.fill();

  // head (tilting to follow the brush), hair in a bun
  ctx.save();
  ctx.translate(0, -480);
  ctx.rotate(tilt);
  ctx.save();
  ctx.fillStyle = '#100d0b';
  for (const [cx, cy, rx, ry] of [
    [0, -32, 30, 36],
    [0, -40, 32, 30],
    [-29, -28, 6, 9],
    [29, -28, 6, 9],
    [5, -78, 17, 15],
  ]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(200,67,43,0.8)'; // hair tie
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(5, -70, 9, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
  ctx.restore();

  // rim of light along the shoulders
  const rim = ctx.createLinearGradient(0, -480, 0, -300);
  rim.addColorStop(0, 'rgba(255,220,175,0.4)');
  rim.addColorStop(1, 'rgba(255,220,175,0)');
  ctx.strokeStyle = rim;
  ctx.lineWidth = 1.4;
  ctx.stroke(p);
}

/** The whole pose at time lt: body lean, shoulder, arm joints and where the brush tip really is. */
function poseAt(lt) {
  const plan = tipAt(PLAN, lt, REST);
  const target = { x: CANVAS.x + plan.x, y: CANVAS.y + plan.y };
  // the painter steps back to look once it's done
  const admire = smooth(PLAN.end, PLAN.end + 1.4, lt) * (1 - smooth(FADE - 0.4, LOOP, lt));
  const lean = clamp((target.x - 430) * 0.22, -22, 40) * (1 - admire) - admire * 14;
  const bodyX = BODY.x + lean;
  const shrug = clamp((560 - target.y) / 40, 0, 10) * (1 - admire);
  const shoulder = { x: bodyX + 74 * BODY.scale, y: BODY.y + (-430 - shrug + 14) * BODY.scale };
  const dx = target.x - shoulder.x;
  const dy = target.y - shoulder.y;
  const d = Math.hypot(dx, dy) || 1;
  const dir = { x: dx / d, y: dy / d };
  const { elbow, hand } = solveArm(
    shoulder,
    { x: target.x - dir.x * ARM.brush, y: target.y - dir.y * ARM.brush },
    ARM.upper,
    ARM.lower
  );
  const tip = { x: hand.x + dir.x * ARM.brush, y: hand.y + dir.y * ARM.brush };
  const tilt = clamp((target.x - shoulder.x) / 900, -0.12, 0.1) * (1 - admire) + admire * 0.08 * Math.sin(lt * 1.3);
  return { plan, admire, bodyX, shrug, shoulder, elbow, hand, dir, tip, tilt };
}

function drawArm(ctx, { shoulder, elbow, hand, dir, plan }) {
  const painting = plan.down;
  ctx.fillStyle = '#1b1712';
  limb(ctx, shoulder, elbow, 34, 28);
  ctx.fill();
  // rolled sleeve, then the forearm
  ctx.fillStyle = '#2a241d';
  const cuff = { x: elbow.x + (hand.x - elbow.x) * 0.18, y: elbow.y + (hand.y - elbow.y) * 0.18 };
  limb(ctx, elbow, cuff, 30, 28);
  ctx.fill();
  ctx.fillStyle = '#3d2c21';
  limb(ctx, cuff, hand, 22, 17);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,175,0.3)';
  ctx.lineWidth = 1.2;
  limb(ctx, shoulder, hand, 32, 18);
  ctx.stroke();

  // the brush: handle, ferrule, loaded bristles
  const at = (k) => ({ x: hand.x + dir.x * k, y: hand.y + dir.y * k });
  const back = at(-16);
  const ferrule = at(ARM.brush - 20);
  const bristle = at(ARM.brush - 9);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#6b4a2a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(back.x, back.y);
  ctx.lineTo(ferrule.x, ferrule.y);
  ctx.stroke();
  ctx.strokeStyle = '#b9b1a1';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(ferrule.x, ferrule.y);
  ctx.lineTo(bristle.x, bristle.y);
  ctx.stroke();
  ctx.strokeStyle = painting ? '#d9542f' : '#a8402a';
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.moveTo(bristle.x, bristle.y);
  ctx.lineTo(hand.x + dir.x * ARM.brush, hand.y + dir.y * ARM.brush);
  ctx.stroke();

  ctx.fillStyle = '#3d2c21';
  ctx.beginPath();
  ctx.ellipse(hand.x, hand.y, 12, 10, Math.atan2(dir.y, dir.x), 0, TAU);
  ctx.fill();
}

function painterGlow(k) {
  const head = new Path2D();
  head.ellipse(0, -480 - 40, 33, 40, 0, 0, TAU);
  head.ellipse(5, -480 - 78, 17, 15, 0, 0, TAU);
  return glowSprite(k, [painterBodyPath(-430, -430), head], 'rgba(255,214,165,0.45)', 22, [-100, -600, 100, 0]);
}

export function createPainter(painting) {
  let cache = null;
  let brush = null;
  let dirty = true;
  // the studio, the easel and the blank canvas don't move: draw them once per size
  const layers = (s) => {
    const k = Math.max(0.25, Math.round(s * 10) / 10);
    if (cache?.k !== k) {
      const grain = grainPattern(document.createElement('canvas').getContext('2d'), 8);
      cache = {
        k,
        studio: layer(k, W, H, (g) => {
          drawStudio(g, grain);
          drawEaselBack(g);
          drawCanvasBase(g, k, painting, grain);
        }),
        shade: layer(k, W, H, (g) => vignette(g, 430, 430, 260, 720, 0.6)),
        glow: painterGlow(k * BODY.scale),
      };
    }
    return cache;
  };
  const mask = document.createElement('canvas');
  mask.width = CANVAS.w * MASK_SCALE;
  mask.height = CANVAS.h * MASK_SCALE;
  const mctx = mask.getContext('2d');
  const painted = document.createElement('canvas');
  painted.width = mask.width;
  painted.height = mask.height;
  const pctx = painted.getContext('2d');
  let stampedTo = 0;

  const stampUntil = (lt) => {
    if (lt < stampedTo) {
      mctx.clearRect(0, 0, mask.width, mask.height);
      stampedTo = 0;
      dirty = true;
    }
    const step = 1 / 90;
    let prev = null;
    for (let t = stampedTo + step; t <= lt; t += step) {
      const pose = poseAt(t);
      const x = pose.tip.x - CANVAS.x;
      const y = pose.tip.y - CANVAS.y;
      const { down, pressure, radius } = pose.plan;
      if (down && pressure > 0.05 && x > -20 && y > -20 && x < CANVAS.w + 20 && y < CANVAS.h + 20) {
        const ang = prev ? Math.atan2(y - prev.y, x - prev.x) : -0.5;
        const r = radius * (0.55 + 0.45 * pressure);
        mctx.save();
        mctx.translate(x * MASK_SCALE, y * MASK_SCALE);
        mctx.rotate(ang);
        mctx.globalAlpha = 0.5;
        mctx.drawImage(brush, -r * MASK_SCALE, -r * 0.8 * MASK_SCALE, r * 2 * MASK_SCALE, r * 1.6 * MASK_SCALE);
        mctx.restore();
        dirty = true;
      }
      prev = { x, y };
    }
    stampedTo = Math.max(stampedTo, lt);
  };

  return {
    focus: [440, 460],
    still: PLAN.end * 0.6,
    zoom: (t) => 1.03 + 0.03 * (0.5 - 0.5 * Math.cos((t * TAU) / 30)),
    draw(ctx, t, s) {
      brush ??= makeBrush();
      const { studio, shade, glow } = layers(s);
      const lt = t % LOOP;
      stampUntil(Math.min(lt, PLAN.end + 0.5));

      // what's on the canvas: the paint so far, the finished piece blending in, then a fresh canvas
      const fill = smooth(PLAN.end - 0.6, FILL + 0.8, lt);
      const paintAlpha = 1 - smooth(FADE, FADE + 0.9, lt);
      if (painting && dirty) {
        pctx.globalCompositeOperation = 'source-over';
        pctx.clearRect(0, 0, painted.width, painted.height);
        pctx.drawImage(mask, 0, 0);
        pctx.globalCompositeOperation = 'source-in';
        drawCover(pctx, painting, 0, 0, painted.width, painted.height);
        dirty = false;
      }
      const pose = poseAt(lt);

      ctx.drawImage(studio, 0, 0, W, H);
      drawCanvasPaint(ctx, painting, painted, paintAlpha, fill);
      drawEaselFront(ctx);
      drawArm(ctx, pose);
      ctx.save();
      ctx.translate(pose.bodyX, BODY.y);
      ctx.scale(BODY.scale, BODY.scale);
      drawPainterBody(ctx, lt, pose.shrug, pose.tilt, glow);
      ctx.restore();
      ctx.drawImage(shade, 0, 0, W, H);
    },
  };
}
