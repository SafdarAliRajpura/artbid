import * as THREE from 'three';
import { AdminScene, canvasTexture, easeInOut } from './base';
import { compactRupees, dayLabel, strokeLayout } from '../adminMath';

// the stretched canvas, in scene units; the chart sits inside its margins
const CANVAS_W = 14;
const CANVAS_H = 6.4;
const CHART = { left: -5.9, right: 6.1, base: -2.0, rise: 3.85 };
const ACROSS = 11; // vertices across the stroke
const INTRO_S = 2.1;
const TEX_W = 2048;
const TEX_H = Math.round((TEX_W * CANVAS_H) / CANVAS_W);

const LINEN = {
  night: {
    ground: '#1b1916',
    weaveLight: 'rgba(255,240,215,0.025)',
    weaveDark: 'rgba(0,0,0,0.16)',
    graphite: 'rgba(225,210,182,0.6)',
    faint: 'rgba(225,210,182,0.16)',
    wall: 0x0d0c0f,
    edge: 0x24211c,
    key: 70,
    rake: 9,
    tint: 0xffffff,
  },
  day: {
    ground: '#e6dcc6',
    weaveLight: 'rgba(255,255,255,0.22)',
    weaveDark: 'rgba(90,70,40,0.07)',
    graphite: 'rgba(52,44,32,0.85)',
    faint: 'rgba(52,44,32,0.22)',
    wall: 0xcfc4ad,
    edge: 0xc2b598,
    key: 22,
    rake: 4,
    tint: 0xbdb5a6,
  },
};

/** Small deterministic random numbers, so the canvas weave and bristles look the same every visit. */
function random(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smoothstep = (a, b, x) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Bristle streaks along the stroke: a grey-scale map for colour and relief, and ragged dry-brush edges. */
function bristleTextures() {
  const rand = random(7);
  const W = 1024;
  const H = 256;
  const streaks = canvasTexture(W, H, (ctx) => {
    ctx.fillStyle = '#8a8a8a';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i += 1) {
      const y = rand() * H;
      const shade = Math.round(70 + rand() * 150);
      ctx.strokeStyle = `rgba(${shade},${shade},${shade},${0.35 + rand() * 0.5})`;
      ctx.lineWidth = 0.6 + rand() * 2.6;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= W; x += 64) ctx.lineTo(x, y + Math.sin(x * 0.01 + i) * 1.2);
      ctx.stroke();
    }
  });
  const edges = canvasTexture(W, H, (ctx) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, H * 0.2, W, H * 0.6);
    // near the edges the bristles run dry: broken streaks
    for (let i = 0; i < 180; i += 1) {
      const edge = rand() < 0.5 ? rand() * H * 0.22 : H - rand() * H * 0.22;
      const keep = 1 - Math.abs(edge - H / 2) / (H / 2); // fewer, shorter dashes at the very edge
      let x = rand() * 80;
      while (x < W) {
        const len = 20 + rand() * 260 * keep;
        ctx.fillRect(x, edge, len, 1 + rand() * 2.5);
        x += len + rand() * 120 * (1 - keep) + 4;
      }
    }
  });
  for (const t of [streaks.texture, edges.texture]) {
    t.wrapS = THREE.RepeatWrapping;
    t.colorSpace = THREE.NoColorSpace;
  }
  return { streaks: streaks.texture, edges: edges.texture };
}

/** A soft round glow (for the highlighted day). */
function glowTexture() {
  return canvasTexture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,240,200,1)');
    g.addColorStop(0.25, 'rgba(240,205,130,0.55)');
    g.addColorStop(1, 'rgba(240,205,130,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }).texture;
}

/**
 * "The Brushstroke": the period painted as one sweeping stroke of thick gold paint across a
 * linen canvas under a gallery picture light. The stroke rises and swells with each day's sales;
 * pencil marks under it give the dates and amounts. The cursor is a raking light that makes the
 * paint glint and picks out a day. The time-lapse hands the job to a brush, which paints the
 * period day by day.
 */
export class BrushstrokeScene extends AdminScene {
  constructor(container, { series, onHover, onTimelapse, ...options }) {
    super(container, { ...options, fov: 30 });
    this.onHover = onHover;
    this.onTimelapse = onTimelapse;
    this.timelapse = null;
    this.hovered = -1;
    this.drag = null;
    this.yawOffset = 0;
    this.targetYawOffset = 0;
    this.reveal = 1;
    this.flecks = [];

    this.#buildRoom();
    this.#buildBrush();
    this.#bindDrag();
    this.setSeries(series);
    this.#frameCamera();
    this.begin();
  }

  get linen() {
    return LINEN[this.theme] ?? LINEN.night;
  }

  /* ---------- the room: wall, canvas, picture light ---------- */

  #buildRoom() {
    const p = this.palette;
    this.wallMat = this.track(new THREE.MeshStandardMaterial({ color: this.linen.wall, roughness: 0.95 }));
    const wall = new THREE.Mesh(this.track(new THREE.PlaneGeometry(80, 40)), this.wallMat);
    wall.position.z = -0.25;
    this.scene.add(wall);

    // the canvas face is drawn on a 2D canvas: linen weave + the pencil under-drawing
    this.face = canvasTexture(TEX_W, TEX_H);
    this.face.texture.anisotropy = 8;
    // the day theme's bright studio light would wash the canvas out: tint it down
    this.faceMat = this.track(
      new THREE.MeshStandardMaterial({ map: this.face.texture, roughness: 0.92, color: this.linen.tint })
    );
    this.edgeMat = this.track(new THREE.MeshStandardMaterial({ color: this.linen.edge, roughness: 0.9 }));
    const box = new THREE.Mesh(this.track(new THREE.BoxGeometry(CANVAS_W, CANVAS_H, 0.2)), [
      this.edgeMat,
      this.edgeMat,
      this.edgeMat,
      this.edgeMat,
      this.faceMat,
      this.edgeMat,
    ]);
    box.position.z = -0.1;
    this.canvasFace = box;
    this.scene.add(box);

    // brass picture light over the canvas
    const brass = this.track(new THREE.MeshStandardMaterial({ color: p.goldBright, metalness: 1, roughness: 0.3 }));
    this.brassMat = brass;
    const bar = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.09, 0.09, 4.2, 24)), brass);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, CANVAS_H / 2 + 0.42, 0.62);
    const arm = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.025, 0.025, 0.75, 12)), brass);
    arm.rotation.x = Math.PI / 2.6;
    arm.position.set(0, CANVAS_H / 2 + 0.32, 0.28);
    this.scene.add(bar, arm);

    this.key = new THREE.SpotLight(0xffe7c2, this.linen.key, 16, Math.PI / 4.2, 0.85, 1.4);
    this.key.position.set(0, CANVAS_H / 2 + 0.3, 0.75);
    this.key.target.position.set(0, -0.6, 0);
    this.scene.add(this.key, this.key.target);

    // the raking light: follows the cursor, sweeps slowly by itself
    this.rake = new THREE.PointLight(0xfff0d0, this.linen.rake, 7, 1.6);
    this.rake.position.set(0, 0, 1.1);
    this.scene.add(this.rake);

    // the stroke
    const { streaks, edges } = bristleTextures();
    this.track(streaks, edges);
    this.paintMat = this.track(
      new THREE.MeshStandardMaterial({
        color: p.gold,
        metalness: 0.82,
        roughness: 0.34,
        map: streaks,
        bumpMap: streaks,
        bumpScale: 3,
        alphaMap: edges,
        alphaTest: 0.5,
        emissive: p.goldDeep,
        emissiveIntensity: 0.12,
        side: THREE.DoubleSide,
      })
    );
    this.streaks = streaks;
    this.edges = edges;

    // drops of paint on each day that sold, and the highlight for the hovered day
    this.dropGeometry = this.track(new THREE.SphereGeometry(1, 20, 14));
    this.dropMat = this.track(new THREE.MeshStandardMaterial({ color: p.goldBright, metalness: 0.9, roughness: 0.18 }));
    this.glow = new THREE.Sprite(
      this.track(
        new THREE.SpriteMaterial({
          map: this.track(glowTexture()),
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      )
    );
    this.glow.scale.setScalar(0.9);
    this.glow.visible = false;
    this.threadMat = this.track(new THREE.MeshBasicMaterial({ color: p.goldBright, transparent: true, opacity: 0.55 }));
    this.thread = new THREE.Mesh(this.track(new THREE.PlaneGeometry(0.012, 1)), this.threadMat);
    this.thread.visible = false;
    this.scene.add(this.glow, this.thread);
  }

  #buildBrush() {
    const brush = new THREE.Group();
    const wood = this.track(new THREE.MeshStandardMaterial({ color: 0x4a1612, roughness: 0.25, metalness: 0.1 }));
    const steel = this.track(new THREE.MeshStandardMaterial({ color: 0xd9d4cc, roughness: 0.25, metalness: 1 }));
    this.bristleMat = this.track(
      new THREE.MeshStandardMaterial({ color: this.palette.gold, roughness: 0.35, metalness: 0.7 })
    );
    const tipGeometry = this.track(new THREE.ConeGeometry(0.12, 0.5, 20));
    tipGeometry.rotateX(Math.PI); // point down
    tipGeometry.translate(0, 0.25, 0); // tip at the origin
    const tip = new THREE.Mesh(tipGeometry, this.bristleMat);
    const ferrule = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.105, 0.12, 0.36, 24)), steel);
    ferrule.position.y = 0.66;
    const handle = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.055, 0.1, 2.8, 24)), wood);
    handle.position.y = 0.84 + 1.4;
    brush.add(tip, ferrule, handle);
    brush.rotation.set(0.55, 0, -0.55); // leaning toward the viewer, handle up and to the right
    brush.visible = false;
    this.brush = brush;
    this.scene.add(brush);

    // flecks of paint flicked off the brush
    this.fleckGeometry = this.track(new THREE.BufferGeometry());
    this.fleckPositions = new Float32Array(90 * 3).fill(-100);
    this.fleckGeometry.setAttribute('position', new THREE.BufferAttribute(this.fleckPositions, 3));
    this.fleckMat = this.track(
      new THREE.PointsMaterial({ color: this.palette.goldBright, size: 0.06, sizeAttenuation: true })
    );
    this.scene.add(new THREE.Points(this.fleckGeometry, this.fleckMat));
    this.flecks = Array.from({ length: 90 }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3() }));
  }

  applyTheme(p) {
    this.wallMat.color.set(this.linen.wall);
    this.key.intensity = this.linen.key;
    this.faceMat.color.set(this.linen.tint);
    this.rake.intensity = this.linen.rake;
    this.edgeMat.color.set(this.linen.edge);
    this.paintMat.color.set(p.gold);
    this.paintMat.emissive.set(p.goldDeep);
    this.dropMat.color.set(p.goldBright);
    this.brassMat.color.set(p.goldBright);
    this.bristleMat.color.set(p.gold);
    this.threadMat.color.set(p.goldBright);
    this.fleckMat.color.set(p.goldBright);
    this.#drawFace();
  }

  /* ---------- the data ---------- */

  /** New data (another range): the canvas is redrawn and the stroke painted again. */
  setSeries(series = []) {
    if (this.timelapse) {
      this.timelapse = null;
      this.onTimelapse?.(null);
    }
    this.series = series;
    this.points = strokeLayout(series, CHART);
    this.reveal = this.reducedMotion ? 1 : 0;
    this.introStart = this.elapsed;
    this.#drawFace();
    this.#buildStroke();
    this.#setHovered(-1);
    this.wake();
  }

  /** Linen weave, then the pencil under-drawing: baseline, day ticks, dates and amount guides. */
  #drawFace() {
    if (!this.face || !this.points) return;
    const L = this.linen;
    const rand = random(11);
    const toX = (x) => ((x + CANVAS_W / 2) / CANVAS_W) * TEX_W;
    const toY = (y) => ((CANVAS_H / 2 - y) / CANVAS_H) * TEX_H;
    const top = Math.max(0, ...this.series.map((d) => d.sales));

    this.face.redraw((ctx) => {
      ctx.fillStyle = L.ground;
      ctx.fillRect(0, 0, TEX_W, TEX_H);
      // the weave
      for (let y = 0; y < TEX_H; y += 3) {
        ctx.fillStyle = rand() < 0.5 ? L.weaveLight : L.weaveDark;
        ctx.fillRect(0, y, TEX_W, 1);
      }
      for (let x = 0; x < TEX_W; x += 3) {
        ctx.fillStyle = rand() < 0.5 ? L.weaveLight : L.weaveDark;
        ctx.fillRect(x, 0, 1, TEX_H);
      }
      // a soft vignette, like the edges of a primed canvas
      const v = ctx.createRadialGradient(TEX_W / 2, TEX_H / 2, TEX_H * 0.3, TEX_W / 2, TEX_H / 2, TEX_W * 0.62);
      v.addColorStop(0, 'rgba(0,0,0,0)');
      v.addColorStop(1, this.theme === 'day' ? 'rgba(120,95,50,0.12)' : 'rgba(0,0,0,0.35)');
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, TEX_W, TEX_H);

      const pencil = (alpha) => {
        ctx.strokeStyle = alpha;
        ctx.lineCap = 'round';
      };
      // amount guides: faint dashed pencil lines with their value in the margin
      ctx.font = `italic 600 46px "Cormorant Garamond Variable", "Cormorant Garamond", Georgia, serif`;
      ctx.textBaseline = 'middle';
      if (top > 0) {
        for (const f of [0.5, 1]) {
          const y = toY(CHART.base + f * CHART.rise);
          pencil(L.faint);
          ctx.lineWidth = 1.5;
          ctx.setLineDash([3, 12]);
          ctx.beginPath();
          ctx.moveTo(toX(CHART.left) - 20, y);
          ctx.lineTo(toX(CHART.right) + 20, y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = L.graphite;
          ctx.textAlign = 'right';
          ctx.fillText(compactRupees(Math.round(top * f)), toX(CHART.left) - 30, y);
        }
      }
      // the baseline, slightly wavering like a hand-drawn line
      pencil(L.graphite);
      ctx.lineWidth = 2;
      ctx.beginPath();
      const y0 = toY(CHART.base);
      for (let x = toX(CHART.left) - 30; x <= toX(CHART.right) + 30; x += 24) {
        const wobble = Math.sin(x * 0.013) * 1.2 + (rand() - 0.5) * 0.8;
        if (x === toX(CHART.left) - 30) ctx.moveTo(x, y0 + wobble);
        else ctx.lineTo(x, y0 + wobble);
      }
      ctx.stroke();
      // a tick for every day, a date every week or so
      const every = Math.max(1, Math.round(this.points.length / 8));
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      this.points.forEach((d, i) => {
        const x = toX(d.x);
        const last = this.points.length - 1;
        // the last day gets a date too, unless the previous date is right next to it
        const labelled = i % every === 0 || (i === last && last % every >= every / 2);
        pencil(L.graphite);
        ctx.lineWidth = labelled ? 2 : 1.2;
        ctx.beginPath();
        ctx.moveTo(x, y0 + 4);
        ctx.lineTo(x, y0 + (labelled ? 26 : 13));
        ctx.stroke();
        if (labelled && d.date) {
          ctx.fillStyle = L.graphite;
          // the end dates hang inwards from their tick, so a narrow frame never cuts them off
          ctx.textAlign = i === 0 ? 'left' : i === last ? 'right' : 'center';
          ctx.fillText(dayLabel(d.date), x, y0 + 34);
        }
      });
      // the signature, bottom right
      const last = this.points.at(-1)?.date;
      ctx.font = `italic 600 52px "Cormorant Garamond Variable", "Cormorant Garamond", Georgia, serif`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = this.theme === 'day' ? 'rgba(140,105,40,0.75)' : 'rgba(217,180,106,0.6)';
      ctx.fillText(`ArtBid${last ? ` · ${new Date(`${last}T00:00:00`).getFullYear()}` : ''}`, TEX_W - 70, TEX_H - 48);
    });
  }

  /** The paint: a ribbon along a smooth curve through the days, domed like thick impasto. */
  #buildStroke() {
    if (this.stroke) {
      this.scene.remove(this.stroke);
      this.stroke.geometry.dispose();
    }
    for (const drop of this.drops ?? []) this.scene.remove(drop);

    const pts = this.points;
    const n = pts.length;
    const curvePoints =
      n > 1
        ? pts.map((d) => new THREE.Vector3(d.x, d.y, 0))
        : [new THREE.Vector3(CHART.left, CHART.base, 0), new THREE.Vector3(CHART.right, CHART.base, 0)];
    // a short lead-in and tail, so the stroke starts and ends with a flick of the brush
    const first = curvePoints[0];
    const last = curvePoints.at(-1);
    curvePoints.unshift(new THREE.Vector3(first.x - 0.45, first.y - 0.12, 0));
    curvePoints.push(new THREE.Vector3(last.x + 0.45, last.y + 0.2, 0));
    const curve = new THREE.CatmullRomCurve3(curvePoints, false, 'centripetal');

    const rings = THREE.MathUtils.clamp(n * 16, 240, 1000);
    // how much paint at a point: the share of the days either side of it (x only ever increases)
    const step = n > 1 ? (CHART.right - CHART.left) / (n - 1) : 1;
    const shareAtX = (x) => {
      const f = THREE.MathUtils.clamp((x - CHART.left) / step, 0, Math.max(0, n - 1));
      const i = Math.floor(f);
      const a = pts[i]?.share ?? 0;
      const b = pts[Math.min(i + 1, n - 1)]?.share ?? a;
      return a + (b - a) * (f - i);
    };

    const positions = new Float32Array(rings * ACROSS * 3);
    const uvs = new Float32Array(rings * ACROSS * 2);
    const length = curve.getLength();
    const P = new THREE.Vector3();
    const T = new THREE.Vector3();
    const N = new THREE.Vector3();
    this.ringPoints = [];
    for (let r = 0; r < rings; r += 1) {
      const u = r / (rings - 1);
      curve.getPointAt(u, P);
      curve.getTangentAt(u, T);
      N.set(-T.y, T.x, 0).normalize();
      const share = n > 1 ? shareAtX(P.x) : 0;
      const taper = smoothstep(0, 0.05, u) * smoothstep(1, 0.93, u);
      const hand = 1 + Math.sin(u * 41) * 0.06 + Math.sin(u * 13 + 1) * 0.08;
      const width = (0.06 + 0.17 * Math.sqrt(share)) * taper * hand;
      const depth = (0.025 + 0.075 * share) * taper;
      this.ringPoints.push(P.clone());
      for (let j = 0; j < ACROSS; j += 1) {
        const s = (j / (ACROSS - 1)) * 2 - 1;
        const dome = Math.pow(Math.max(0, 1 - s * s), 0.55);
        const k = (r * ACROSS + j) * 3;
        positions[k] = P.x + N.x * s * width;
        positions[k + 1] = P.y + N.y * s * width;
        positions[k + 2] = 0.02 + depth * dome;
        uvs[(r * ACROSS + j) * 2] = (u * length) / 3.2;
        uvs[(r * ACROSS + j) * 2 + 1] = j / (ACROSS - 1);
      }
    }
    const index = [];
    for (let r = 0; r < rings - 1; r += 1) {
      for (let j = 0; j < ACROSS - 1; j += 1) {
        const a = r * ACROSS + j;
        const b = a + ACROSS;
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    this.rings = rings;
    this.perRing = (ACROSS - 1) * 6;
    this.stroke = new THREE.Mesh(geometry, this.paintMat);
    this.scene.add(this.stroke);

    // a glossy drop where each selling day sits on the stroke
    this.drops = pts.map((d) => {
      const drop = new THREE.Mesh(this.dropGeometry, this.dropMat);
      const r = d.sales > 0 ? 0.04 + 0.035 * Math.sqrt(d.share) : 0;
      drop.scale.set(r, r, r * 0.55);
      drop.position.set(d.x, d.y, 0.05 + 0.075 * d.share);
      drop.visible = r > 0;
      this.scene.add(drop);
      return drop;
    });
    // where along the stroke each day is: the first ring at or past its x (for revealing drops in time)
    let r = 0;
    this.dayU = pts.map((d) => {
      while (r < rings - 1 && this.ringPoints[r].x < d.x) r += 1;
      return r / (rings - 1);
    });
    this.#applyReveal(this.reveal ?? 1);
  }

  /** Shows the stroke up to `k` (0–1) of its length, with the drops that are already painted. */
  #applyReveal(k) {
    const ringsShown = Math.max(0, Math.floor(k * (this.rings - 1)));
    this.stroke.geometry.setDrawRange(0, ringsShown * this.perRing);
    this.drops.forEach((drop, i) => {
      const painted = this.dayU[i] <= k + 0.001;
      drop.visible = painted && this.points[i].sales > 0;
    });
    return this.ringPoints[Math.min(this.ringPoints.length - 1, ringsShown)];
  }

  /* ---------- camera ---------- */

  #frameCamera() {
    const { clientWidth: w, clientHeight: h } = this.container;
    const aspect = w / h || 1.6;
    const tanV = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    // fit the canvas (with a little wall around it) in both directions
    const byWidth = (CANVAS_W / 2 + 0.25) / (tanV * aspect);
    const byHeight = (CANVAS_H / 2 + 0.7) / tanV;
    this.distance = Math.max(byWidth, byHeight);
    this.#placeCamera(0, 0);
  }

  #placeCamera(yaw, lift, focusX = 0, near = 1) {
    const d = this.distance * near;
    this.camera.position.set(focusX + Math.sin(yaw) * d, 0.35 + lift, Math.cos(yaw) * d);
    this.camera.lookAt(focusX, 0.1, 0);
  }

  resized() {
    this.#frameCamera();
  }

  #bindDrag() {
    const el = this.renderer.domElement;
    this.onDown = (event) => {
      if (event.pointerType === 'touch') return;
      this.drag = { x: event.clientX, start: this.targetYawOffset };
      el.setPointerCapture?.(event.pointerId);
      el.style.cursor = 'grabbing';
    };
    this.onUp = (event) => {
      this.drag = null;
      el.releasePointerCapture?.(event.pointerId);
      el.style.cursor = '';
    };
    el.addEventListener('pointerdown', this.onDown);
    el.addEventListener('pointerup', this.onUp);
    el.addEventListener('pointercancel', this.onUp);
  }

  pointerMoved(event) {
    if (this.drag) {
      const dx = (event.clientX - this.drag.x) / this.container.clientWidth;
      this.targetYawOffset = THREE.MathUtils.clamp(this.drag.start - dx * 1.2, -0.55, 0.55);
    }
    this.wake();
  }

  pointerLeft() {
    this.#setHovered(-1);
    this.onHover?.(null);
    this.wake();
  }

  #setHovered(index) {
    if (this.hovered === index) return;
    if (this.hovered !== -1 && this.drops?.[this.hovered]) {
      const d = this.points[this.hovered];
      const r = d.sales > 0 ? 0.04 + 0.035 * Math.sqrt(d.share) : 0;
      this.drops[this.hovered].scale.set(r, r, r * 0.55);
    }
    this.hovered = index;
    this.glow.visible = index !== -1;
    this.thread.visible = index !== -1;
    if (index === -1) return;
    const d = this.points[index];
    this.glow.position.set(d.x, d.y, 0.25);
    this.glow.scale.setScalar(0.55 + 0.6 * Math.sqrt(d.share));
    const height = d.y - CHART.base;
    this.thread.scale.y = Math.max(0.001, height);
    this.thread.position.set(d.x, CHART.base + height / 2, 0.01);
    if (this.drops[index].visible) this.drops[index].scale.multiplyScalar(1.6);
  }

  /* ---------- time-lapse: the brush paints the period ---------- */

  startTimelapse() {
    const days = this.points.length;
    this.timelapse = { t: 0, duration: Math.min(18, Math.max(5, days * 0.24)), playing: true };
    this.focusX = this.points[0]?.x ?? 0;
    this.#setHovered(-1);
    this.onHover?.(null);
    this.#reportTimelapse();
    this.wake();
  }

  pauseTimelapse() {
    if (this.timelapse) this.timelapse.playing = false;
    this.#reportTimelapse();
  }

  resumeTimelapse() {
    if (!this.timelapse) return this.startTimelapse();
    if (this.timelapse.t >= this.timelapse.duration) this.timelapse.t = 0;
    this.timelapse.playing = true;
    this.wake();
    return undefined;
  }

  seekTimelapse(progress) {
    if (!this.timelapse) this.startTimelapse();
    this.timelapse.t = THREE.MathUtils.clamp(progress, 0, 1) * this.timelapse.duration;
    this.timelapse.playing = false;
    this.#reportTimelapse();
    this.wake();
  }

  stopTimelapse() {
    this.timelapse = null;
    this.reveal = 1;
    this.#applyReveal(1);
    this.brush.visible = false;
    this.onTimelapse?.(null);
    this.wake();
  }

  /** Which day the brush has reached (the drops are at each day's point on the curve). */
  #dayAt(k) {
    let index = 0;
    for (let i = 0; i < this.dayU.length; i += 1) if (this.dayU[i] <= k + 0.001) index = i;
    return index;
  }

  #reportTimelapse() {
    const tl = this.timelapse;
    if (!tl) return;
    const k = tl.t / tl.duration;
    this.onTimelapse?.({ progress: k, index: this.#dayAt(k), playing: tl.playing, done: tl.t >= tl.duration });
  }

  /** The brush at the head of the stroke, pressing harder where the paint is thick. */
  #placeBrush(head, k, t, painting) {
    if (!head) return;
    this.brush.visible = true;
    const press = painting ? 0.02 + Math.sin(t * 18) * 0.01 : 0.35;
    this.brush.position.set(head.x, head.y, 0.12 + press);
    this.brush.rotation.z = -0.55 + Math.sin(t * 2.4) * 0.06;
    if (painting && Math.random() < 0.35) this.#flick(head);
  }

  #flick(head) {
    const fleck = this.flecks.find((f) => f.life <= 0);
    if (!fleck) return;
    fleck.life = 0.6 + Math.random() * 0.5;
    fleck.p.set(head.x + (Math.random() - 0.5) * 0.1, head.y + 0.05, 0.25);
    fleck.v.set(-0.4 - Math.random() * 1.2, 0.6 + Math.random() * 1.4, 0.4 + Math.random() * 0.8);
  }

  #tickFlecks(dt) {
    let alive = false;
    this.flecks.forEach((f, i) => {
      if (f.life > 0) {
        f.life -= dt;
        f.v.y -= 6 * dt;
        f.p.addScaledVector(f.v, dt);
        alive = true;
      }
      const k = i * 3;
      const on = f.life > 0;
      this.fleckPositions[k] = on ? f.p.x : 0;
      this.fleckPositions[k + 1] = on ? f.p.y : -100;
      this.fleckPositions[k + 2] = on ? f.p.z : 0;
    });
    this.fleckGeometry.attributes.position.needsUpdate = true;
    return alive;
  }

  #tickTimelapse(dt, t) {
    const tl = this.timelapse;
    if (tl.playing) {
      tl.t = Math.min(tl.duration, tl.t + dt);
      if (tl.t >= tl.duration) tl.playing = false;
    }
    const k = tl.t / tl.duration;
    const head = this.#applyReveal(k);
    this.#placeBrush(head, k, t, tl.playing && k < 1);
    // the camera follows the brush, closer in
    const target = head?.x ?? 0;
    this.focusX += (target - this.focusX) * Math.min(1, dt * 2.2);
    this.#placeCamera(0.12, 0.25, this.focusX * 0.75, 0.62);
    this.rake.position.set(target + 0.6, (head?.y ?? 0) + 0.8, 1.2);
    this.#reportTimelapse();
    return tl.playing || Math.abs(target - this.focusX) > 0.01;
  }

  tick(dt, t) {
    const flecks = this.#tickFlecks(dt);
    if (this.timelapse) return this.#tickTimelapse(dt, t) || flecks || this.pointer.inside || !this.reducedMotion;

    let animating = flecks;

    // the opening flourish: the brush paints the stroke, then lifts away
    if (this.reveal < 1) {
      const k = easeInOut(THREE.MathUtils.clamp((t - this.introStart) / INTRO_S, 0, 1));
      this.reveal = k;
      const head = this.#applyReveal(k);
      this.#placeBrush(head, k, t, k < 1);
      animating = true;
    } else if (this.brush.visible) {
      // lift off and away
      this.brush.position.y += dt * 4;
      this.brush.position.z += dt * 3;
      if (this.brush.position.y > CANVAS_H) this.brush.visible = false;
      animating = true;
    }

    // the camera: a slow drift, a drag to turn, a lift with the pointer
    this.yawOffset += (this.targetYawOffset - this.yawOffset) * Math.min(1, dt * 6);
    const drift = this.reducedMotion ? 0 : Math.sin(t * 0.1) * 0.07;
    const lift = this.pointer.inside && !this.reducedMotion ? this.pointer.y * 0.35 : 0;
    this.#placeCamera(drift + this.yawOffset, lift);
    if (Math.abs(this.targetYawOffset - this.yawOffset) > 0.001) animating = true;

    // the raking light: under the cursor, or sweeping across by itself
    let hit = null;
    if (this.pointer.inside && !this.drag) hit = this.pick([this.canvasFace])[0];
    if (hit) {
      this.rake.position.lerp(new THREE.Vector3(hit.point.x, hit.point.y + 0.3, 1.0), Math.min(1, dt * 10));
    } else if (!this.reducedMotion) {
      this.rake.position.set(Math.sin(t * 0.22) * (CANVAS_W / 2 - 0.5), 0.6 + Math.sin(t * 0.5) * 0.6, 1.25);
    }

    // hover: the nearest day to the cursor
    if (hit && this.points.length && this.reveal >= 1) {
      const x = hit.point.x;
      let best = 0;
      this.points.forEach((d, i) => {
        if (Math.abs(d.x - x) < Math.abs(this.points[best].x - x)) best = i;
      });
      const inside = x > CHART.left - 0.6 && x < CHART.right + 0.6;
      this.#setHovered(inside ? best : -1);
      if (inside) {
        const d = this.points[best];
        this.onHover?.({ index: best, day: d, ...this.toScreen(new THREE.Vector3(d.x, d.y + 0.25, 0.1)) });
      } else this.onHover?.(null);
    } else if (this.hovered !== -1 && !hit) {
      this.#setHovered(-1);
      this.onHover?.(null);
    }
    if (this.glow.visible) this.glow.material.opacity = 0.75 + Math.sin(t * 4) * 0.2;

    return this.reducedMotion ? animating || this.pointer.inside : true;
  }

  beforeDispose() {
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.onDown);
    el.removeEventListener('pointerup', this.onUp);
    el.removeEventListener('pointercancel', this.onUp);
    this.face.texture.dispose();
  }
}
