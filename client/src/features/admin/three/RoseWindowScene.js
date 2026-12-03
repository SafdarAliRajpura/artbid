import * as THREE from 'three';
import { AdminScene, canvasTexture, easeOutCubic } from './base';
import { hourRange, roseCell, roseLayout } from '../adminMath';

const ROSE = roseLayout({ inner: 0.95, outer: 3.05, gap: 0.26 });
const CENTRE_Y = 0.55; // the window's centre, above the floor
const FRAME_OUT = 3.5; // the carved stone ring round the glass
const LABEL_R = 4.12;
const FLOOR_Y = -3.75;
const ANG = 8; // segments along each pane's arc
const RAD = 2; // and across it
const PER_PANE = (ANG + 1) * (RAD + 1);
const PANES = 7 * 24;
const LEAD = 0.022; // half the width of the lead came between panes
const INTRO_S = 2.2;
const MOTES = 200;
const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const HOUR_LABELS = { 0: 'Midnight', 3: '3 am', 6: '6 am', 9: '9 am', 12: 'Noon', 15: '3 pm', 18: '6 pm', 21: '9 pm' };
const SERIF = '"Cormorant Garamond Variable", "Cormorant Garamond", Georgia, serif';
const SANS = '"Inter Variable", Inter, system-ui, sans-serif';

/** Stained glass from quiet to busy: cobalt, violet, ruby, amber, then pale gold. */
const GLASS = [
  [0, '#2446b8'],
  [0.3, '#6a2fa8'],
  [0.55, '#c8203c'],
  [0.8, '#f28a22'],
  [1, '#ffe9b0'],
].map(([at, hex]) => [at, new THREE.Color(hex)]);

function glassColor(v, out) {
  for (let i = 1; i < GLASS.length; i += 1) {
    if (v <= GLASS[i][0]) {
      const [a, ca] = GLASS[i - 1];
      const [b, cb] = GLASS[i];
      return out.lerpColors(ca, cb, (v - a) / (b - a));
    }
  }
  return out.copy(GLASS[GLASS.length - 1][1]);
}

/** Stone and light for each theme: a dim chapel at night, pale limestone by day. */
const STONE = {
  night: {
    wall: 0x3b352e,
    floor: 0x24201b,
    frame: 0x4e4538,
    hour: '#cdb98a',
    letter: '#e9cf8f',
    key: 30,
    glow: 26,
    pool: 0.75,
    halo: 0.85,
    motes: 0.7,
    additive: true,
  },
  day: {
    wall: 0xcfc2a8,
    floor: 0xc4b596,
    frame: 0xa8966f,
    hour: '#5e4c2c',
    letter: '#6b4f17',
    key: 34,
    glow: 9,
    pool: 0.42,
    halo: 0.32,
    motes: 0.4,
    additive: false,
  },
};

const smooth = (x) => x * x * (3 - 2 * x);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const pointOn = (angle, r) => [Math.sin(angle) * r, Math.cos(angle) * r];

/**
 * "When people bid" as a stained-glass rose window: 24 hours round the circle like a clock
 * (midnight at the top, on the stone mullion), 7 rings of glass from Monday at the centre to
 * Sunday at the edge. Quiet hours are dim cobalt glass, busy ones burn ruby, amber and gold.
 * The cursor is the sun behind the glass: the panes near it blaze, and the window's coloured
 * light falls across the chapel floor. Hover a pane for its day and hour; a live bid makes its
 * pane flare. Drag to look round.
 */
export class RoseWindowScene extends AdminScene {
  constructor(container, { heatmap, onHover, ...options }) {
    super(container, { ...options, fov: 34 });
    this.onHover = onHover;
    this.stone = STONE[this.theme];
    this.yaw = 0;
    this.pitch = 0;
    this.target = { yaw: 0, pitch: 0 };
    this.sun = new THREE.Vector2(-1.2, 1.4);
    this.sunTarget = this.sun.clone();
    this.hovered = -1;
    this.lift = new Float32Array(PANES);
    this.flares = new Map();
    this.#build();
    this.setData(heatmap);
    this.#bindDrag();
    this.#frame();
    document.fonts?.ready.then(() => {
      if (this.disposed) return;
      this.#drawLabels();
      this.#drawMedallion();
      this.wake();
    });
    this.begin();
  }

  /* ---------- building the chapel ---------- */

  #build() {
    const s = this.stone;
    this.window = new THREE.Group();
    this.window.position.y = CENTRE_Y;
    this.scene.add(this.window);

    // ashlar wall and flagstone floor
    const ashlar = this.#stoneTexture(1024, 2, 4, 0.5);
    ashlar.wrapS = ashlar.wrapT = THREE.RepeatWrapping;
    ashlar.repeat.set(40 / 7, 22 / 7);
    this.wallMat = this.track(
      new THREE.MeshStandardMaterial({ color: s.wall, map: ashlar, bumpMap: ashlar, bumpScale: 0.5, roughness: 0.92 })
    );
    const wall = new THREE.Mesh(this.track(new THREE.PlaneGeometry(40, 22)), this.wallMat);
    wall.position.set(0, FLOOR_Y + 11, 0);
    const flags = this.#stoneTexture(1024, 2, 2, 0.3);
    flags.wrapS = flags.wrapT = THREE.RepeatWrapping;
    flags.repeat.set(40 / 5, 16 / 5);
    this.floorMat = this.track(
      new THREE.MeshStandardMaterial({ color: s.floor, map: flags, bumpMap: flags, bumpScale: 0.5, roughness: 0.55 })
    );
    const floorGeo = this.track(new THREE.PlaneGeometry(40, 16));
    floorGeo.rotateX(-Math.PI / 2);
    const floor = new THREE.Mesh(floorGeo, this.floorMat);
    floor.position.set(0, FLOOR_Y, 8);
    this.scene.add(wall, floor);

    this.#buildGlass();
    this.#buildLeading();
    this.#buildStonework();
    this.#buildLight();

    // an invisible sheet over the window, for the pointer
    this.hitPlane = new THREE.Mesh(
      this.track(new THREE.PlaneGeometry(16, 12)),
      this.track(new THREE.MeshBasicMaterial({ visible: false }))
    );
    this.hitPlane.position.z = 0.1;
    this.window.add(this.hitPlane);

    this.key = new THREE.SpotLight(0xfff0d8, s.key, 40, 0.42, 1, 1.2);
    this.key.position.set(-3, 8, 13);
    this.key.target.position.set(0, CENTRE_Y - 0.5, 0);
    this.scene.add(this.key.target);
    this.glow = new THREE.PointLight(0xffb060, s.glow, 16, 1.5);
    this.glow.position.set(0, CENTRE_Y, 1.8);
    this.scene.add(this.key, this.glow);
  }

  /** Greyscale stone blocks with mortar joints (wall: running bond; floor: flags). */
  #stoneTexture(size, cols, rows, offset) {
    const { texture } = canvasTexture(size, size, (ctx) => {
      ctx.fillStyle = '#9a9a9a';
      ctx.fillRect(0, 0, size, size);
      const bw = size / cols;
      const bh = size / rows;
      let seed = 7;
      const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
      for (let r = 0; r < rows; r += 1) {
        const shift = r % 2 ? bw * offset : 0;
        for (let c = -1; c < cols; c += 1) {
          const x = c * bw + shift;
          const y = r * bh;
          const g = 214 + Math.round(rand() * 22);
          ctx.fillStyle = `rgb(${g},${g},${g})`;
          ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
          for (let i = 0; i < 160; i += 1) {
            const k = 190 + Math.round(rand() * 60);
            ctx.fillStyle = `rgba(${k},${k},${k},0.25)`;
            ctx.beginPath();
            ctx.arc(x + 4 + rand() * (bw - 8), y + 4 + rand() * (bh - 8), 1 + rand() * 7, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    });
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  /** One mesh for all 168 panes: their colour lives in the vertices, the texture is the glass. */
  #buildGlass() {
    const positions = new Float32Array(PANES * PER_PANE * 3);
    const uvs = new Float32Array(PANES * PER_PANE * 2);
    this.cushion = new Float32Array(PANES * PER_PANE);
    this.centres = [];
    const index = [];
    for (let day = 0; day < 7; day += 1) {
      const [r1, r2] = ROSE.radiiOf(day);
      for (let hour = 0; hour < 24; hour += 1) {
        const k = day * 24 + hour;
        const a1 = ROSE.angleOf(hour);
        const a2 = ROSE.angleOf(hour + 1);
        for (let j = 0; j <= RAD; j += 1) {
          const r = r1 + LEAD + ((r2 - r1 - 2 * LEAD) * j) / RAD;
          const inset = LEAD / r;
          for (let i = 0; i <= ANG; i += 1) {
            const a = a1 + inset + ((a2 - a1 - 2 * inset) * i) / ANG;
            const [x, y] = pointOn(a, r);
            const n = k * PER_PANE + j * (ANG + 1) + i;
            positions.set([x, y, 0.03], n * 3);
            uvs.set([x / (2 * ROSE.outer) + 0.5, y / (2 * ROSE.outer) + 0.5], n * 2);
            // each pane is a little brighter in the middle, like hand-blown glass
            this.cushion[n] = 0.7 + 0.42 * Math.sin((Math.PI * i) / ANG) * Math.sin((Math.PI * j) / RAD);
          }
        }
        for (let j = 0; j < RAD; j += 1) {
          for (let i = 0; i < ANG; i += 1) {
            const a = k * PER_PANE + j * (ANG + 1) + i;
            const b = a + ANG + 1;
            index.push(a, a + 1, b, a + 1, b + 1, b);
          }
        }
        const [cx, cy] = pointOn((a1 + a2) / 2, (r1 + r2) / 2);
        this.centres.push(new THREE.Vector2(cx, cy));
      }
    }
    this.glassGeo = this.track(new THREE.BufferGeometry());
    this.glassGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.glassGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    this.colors = new Float32Array(PANES * PER_PANE * 3);
    this.glassGeo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    this.glassGeo.setIndex(index);
    this.glassMat = this.track(new THREE.MeshBasicMaterial({ map: this.#glassTexture(), vertexColors: true }));
    this.glass = new THREE.Mesh(this.glassGeo, this.glassMat);
    this.window.add(this.glass);
  }

  /** Mottled, streaky glass with the odd seed bubble. */
  #glassTexture() {
    const { texture } = canvasTexture(1024, 1024, (ctx, c) => {
      ctx.fillStyle = '#dcdcdc';
      ctx.fillRect(0, 0, c.width, c.height);
      let seed = 11;
      const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
      for (let i = 0; i < 900; i += 1) {
        const x = rand() * c.width;
        const y = rand() * c.height;
        const r = 10 + rand() * 60;
        const light = rand() > 0.5;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, light ? 'rgba(255,255,255,0.22)' : 'rgba(120,120,120,0.2)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      ctx.lineCap = 'round';
      for (let i = 0; i < 140; i += 1) {
        ctx.strokeStyle = `rgba(255,255,255,${0.05 + rand() * 0.1})`;
        ctx.lineWidth = 1 + rand() * 4;
        const x = rand() * c.width;
        const y = rand() * c.height;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + rand() * 80 - 40, y + 40, x + rand() * 60 - 30, y + 60 + rand() * 80);
        ctx.stroke();
      }
      for (let i = 0; i < 260; i += 1) {
        ctx.fillStyle = `rgba(255,255,255,${0.25 + rand() * 0.3})`;
        ctx.beginPath();
        ctx.arc(rand() * c.width, rand() * c.height, 0.8 + rand() * 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    return texture;
  }

  /** Gold came: a ring between each day, a spoke between each hour. */
  #buildLeading() {
    const p = this.palette;
    this.leadMat = this.track(new THREE.MeshStandardMaterial({ color: p.goldDeep, metalness: 0.85, roughness: 0.42 }));
    this.leadLit = this.track(
      new THREE.MeshStandardMaterial({
        color: p.goldBright,
        emissive: p.goldBright,
        emissiveIntensity: 0.9,
        metalness: 0.6,
        roughness: 0.3,
      })
    );
    this.rings = [];
    for (let i = 0; i <= 7; i += 1) {
      const r = ROSE.inner + i * ROSE.ring;
      const ring = new THREE.Mesh(this.track(new THREE.TorusGeometry(r, LEAD * 1.1, 8, 180)), this.leadMat);
      ring.position.z = 0.05;
      this.rings.push(ring);
      this.window.add(ring);
    }
    this.spokes = [];
    const length = ROSE.outer - ROSE.inner;
    const spokeGeo = this.track(new THREE.BoxGeometry(LEAD * 2, length, LEAD * 2.2));
    for (let h = 0; h <= 24; h += 1) {
      const a = ROSE.angleOf(h);
      const spoke = new THREE.Mesh(spokeGeo, this.leadMat);
      const [x, y] = pointOn(a, (ROSE.inner + ROSE.outer) / 2);
      spoke.position.set(x, y, 0.05);
      spoke.rotation.z = -a;
      this.spokes.push(spoke);
      this.window.add(spoke);
    }
  }

  /** The carved frame, the mullion at midnight with the day letters, hour marks and labels. */
  #buildStonework() {
    const s = this.stone;
    this.stoneMat = this.track(new THREE.MeshStandardMaterial({ color: s.frame, roughness: 0.82, metalness: 0.02 }));

    const ringShape = new THREE.Shape().absarc(0, 0, FRAME_OUT, 0, Math.PI * 2, false);
    ringShape.holes.push(new THREE.Path().absarc(0, 0, ROSE.outer + 0.03, 0, Math.PI * 2, true));
    const frameGeo = this.track(
      new THREE.ExtrudeGeometry(ringShape, {
        depth: 0.24,
        bevelEnabled: true,
        bevelThickness: 0.07,
        bevelSize: 0.06,
        bevelSegments: 4,
        curveSegments: 160,
      })
    );
    const frame = new THREE.Mesh(frameGeo, this.stoneMat);
    const moulding = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(FRAME_OUT + 0.04, 0.09, 12, 180)),
      this.stoneMat
    );
    moulding.position.z = 0.1;
    this.window.add(frame, moulding);

    // a gilded inlay and the hour marks on the frame's face
    const inlay = new THREE.Mesh(this.track(new THREE.TorusGeometry(FRAME_OUT - 0.1, 0.014, 6, 200)), this.leadMat);
    inlay.position.z = 0.32;
    this.window.add(inlay);
    for (let h = 0; h < 24; h += 1) {
      const major = h % 3 === 0;
      const len = major ? 0.26 : 0.13;
      const tick = new THREE.Mesh(this.track(new THREE.BoxGeometry(major ? 0.04 : 0.022, len, 0.02)), this.leadMat);
      const a = h === 0 ? 0 : ROSE.angleOf(h);
      const [x, y] = pointOn(a, ROSE.outer + 0.13 + len / 2);
      tick.position.set(x, y, 0.32);
      tick.rotation.z = -a;
      this.window.add(tick);
    }

    // the mullion: a stone wedge at midnight
    const half = ROSE.gap / 2;
    const wedge = new THREE.Shape();
    const steps = 10;
    for (let i = 0; i <= steps; i += 1) {
      const [x, y] = pointOn(-half + (i / steps) * ROSE.gap, ROSE.inner - 0.02);
      if (i === 0) wedge.moveTo(x, y);
      else wedge.lineTo(x, y);
    }
    for (let i = steps; i >= 0; i -= 1) {
      const [x, y] = pointOn(-half + (i / steps) * ROSE.gap, ROSE.outer + 0.05);
      wedge.lineTo(x, y);
    }
    const mullion = new THREE.Mesh(
      this.track(
        new THREE.ExtrudeGeometry(wedge, {
          depth: 0.1,
          bevelEnabled: true,
          bevelThickness: 0.02,
          bevelSize: 0.012,
          bevelSegments: 2,
        })
      ),
      this.stoneMat
    );
    mullion.position.z = 0.02;
    this.window.add(mullion);

    // the centre: a medallion of amber glass with the count
    this.medallion = canvasTexture(512, 512);
    const disc = new THREE.Mesh(
      this.track(new THREE.CircleGeometry(ROSE.inner - LEAD, 96)),
      this.track(new THREE.MeshBasicMaterial({ map: this.medallion.texture }))
    );
    disc.position.z = 0.03;
    this.window.add(disc);

    // day letters up the mullion, hour names round the outside
    this.letters = DAY_LETTERS.map((_, day) => {
      const tex = canvasTexture(96, 96);
      const mat = this.track(new THREE.MeshBasicMaterial({ map: tex.texture, transparent: true, depthWrite: false }));
      const mesh = new THREE.Mesh(this.track(new THREE.PlaneGeometry(0.27, 0.27)), mat);
      mesh.position.set(0, ROSE.inner + (day + 0.5) * ROSE.ring, 0.155);
      this.window.add(mesh);
      return { tex, mat, mesh };
    });
    this.hourLabels = Object.entries(HOUR_LABELS).map(([hour, text]) => {
      const tex = canvasTexture(400, 100);
      const mat = this.track(new THREE.MeshBasicMaterial({ map: tex.texture, transparent: true, depthWrite: false }));
      const mesh = new THREE.Mesh(this.track(new THREE.PlaneGeometry(1.9, 0.475)), mat);
      const a = Number(hour) === 0 ? 0 : ROSE.angleOf(Number(hour));
      const [x, y] = pointOn(a, LABEL_R + Math.abs(Math.sin(a)) * 0.38);
      mesh.position.set(x, y, 0.02);
      this.window.add(mesh);
      return { tex, text };
    });
    this.#drawLabels();
  }

  #drawLabels() {
    const s = this.stone;
    this.letters.forEach(({ tex }, day) =>
      tex.redraw((ctx, c) => {
        ctx.fillStyle = s.letter;
        ctx.font = `700 64px ${SANS}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(DAY_LETTERS[day], c.width / 2, c.height / 2 + 3);
      })
    );
    this.hourLabels.forEach(({ tex, text }) =>
      tex.redraw((ctx, c) => {
        ctx.fillStyle = s.hour;
        ctx.font = `italic 600 72px ${SERIF}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, c.width / 2, c.height / 2);
      })
    );
  }

  /** Coloured light: a halo on the wall, a pool on the floor, dust in the air. */
  #buildLight() {
    this.halo = canvasTexture(512, 512);
    this.poolTex = canvasTexture(512, 512);
    this.poolTex.texture.repeat.set(1, -1); // the top of the window lands furthest out
    this.poolTex.texture.offset.set(0, 1);
    this.haloMat = this.track(
      new THREE.MeshBasicMaterial({ map: this.halo.texture, transparent: true, depthWrite: false, toneMapped: false })
    );
    const halo = new THREE.Mesh(this.track(new THREE.PlaneGeometry(FRAME_OUT * 3.4, FRAME_OUT * 3.4)), this.haloMat);
    halo.position.z = 0.01;
    this.window.add(halo);

    const poolGeo = this.track(new THREE.PlaneGeometry(1, 1));
    poolGeo.rotateX(-Math.PI / 2);
    this.poolMat = this.track(
      new THREE.MeshBasicMaterial({
        map: this.poolTex.texture,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      })
    );
    this.pool = new THREE.Mesh(poolGeo, this.poolMat);
    this.pool.scale.set(8.2, 1, 4.6);
    this.pool.position.y = FLOOR_Y + 0.01;
    this.scene.add(this.pool);

    // dust in the light
    const motes = new Float32Array(MOTES * 3);
    this.moteSeed = new Float32Array(MOTES * 2);
    for (let i = 0; i < MOTES; i += 1) {
      motes.set([(Math.random() - 0.5) * 7, FLOOR_Y + Math.random() * 7.5, 0.4 + Math.random() * 3.4], i * 3);
      this.moteSeed.set([Math.random() * Math.PI * 2, 0.04 + Math.random() * 0.09], i * 2);
    }
    const moteGeo = this.track(new THREE.BufferGeometry());
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motes, 3));
    const { texture: dot } = canvasTexture(64, 64, (ctx) => {
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,240,210,1)');
      g.addColorStop(1, 'rgba(255,240,210,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
    });
    this.track(dot);
    this.moteMat = this.track(
      new THREE.PointsMaterial({
        map: dot,
        size: 0.07,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        color: 0xffe2b0,
      })
    );
    this.motes = new THREE.Points(moteGeo, this.moteMat);
    this.scene.add(this.motes);
    this.#applyLightTheme();
  }

  #applyLightTheme() {
    const s = this.stone;
    const blend = s.additive ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.haloMat.blending = blend;
    this.poolMat.blending = blend;
    this.haloMat.opacity = s.halo;
    this.poolMat.opacity = s.pool;
    this.moteMat.opacity = s.motes;
    [this.haloMat, this.poolMat].forEach((m) => (m.needsUpdate = true));
  }

  /* ---------- data ---------- */

  /** New numbers: the window lights up again, sweeping round from midnight. */
  setData(heatmap) {
    this.grid = heatmap.grid.map((row) => [...row]);
    this.total = heatmap.total ?? this.grid.flat().reduce((a, b) => a + b, 0);
    this.#rescale();
    this.introStart = this.elapsed;
    this.#drawMedallion();
    this.wake();
  }

  /** A live bid: its pane flares and the light on the floor shifts. */
  bump(day, hour) {
    if (!this.grid) return;
    this.grid[day][hour] += 1;
    this.total += 1;
    this.#rescale();
    this.flares.set(day * 24 + hour, this.elapsed);
    this.#drawMedallion();
    this.wake();
  }

  #rescale() {
    this.max = Math.max(1, ...this.grid.flat());
    this.base = [];
    const c = new THREE.Color();
    let r = 0;
    let g = 0;
    let b = 0;
    let weight = 0;
    for (let k = 0; k < PANES; k += 1) {
      // square root, so the many quiet-but-not-empty hours still show colour
      const v = Math.sqrt(this.grid[Math.floor(k / 24)][k % 24] / this.max);
      glassColor(v, c);
      this.base.push({ color: c.clone(), v });
      const w = 0.2 + v * v * 3;
      r += c.r * w;
      g += c.g * w;
      b += c.b * w;
      weight += w;
    }
    this.glow.color.setRGB(r / weight, g / weight, b / weight);
    this.#drawLight();
    this.paint = true;
  }

  /** Paints the window flat onto the halo and pool canvases, blurred like light through glass. */
  #drawLight() {
    const paint = (ctx, size, blur) => {
      const scale = size / 2 / (FRAME_OUT * (blur > 20 ? 1.7 : 1.05));
      ctx.save();
      ctx.translate(size / 2, size / 2);
      ctx.filter = `blur(${blur}px)`;
      for (let k = 0; k < PANES; k += 1) {
        const day = Math.floor(k / 24);
        const hour = k % 24;
        const [r1, r2] = ROSE.radiiOf(day);
        const a1 = ROSE.angleOf(hour) - Math.PI / 2;
        const a2 = ROSE.angleOf(hour + 1) - Math.PI / 2;
        const { color, v } = this.base[k];
        ctx.fillStyle = color.getStyle();
        ctx.globalAlpha = 0.3 + 0.7 * v;
        ctx.beginPath();
        ctx.arc(0, 0, r2 * scale, a1, a2);
        ctx.arc(0, 0, r1 * scale, a2, a1, true);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#c98a3a';
      ctx.beginPath();
      ctx.arc(0, 0, ROSE.inner * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    this.halo.redraw((ctx, c) => paint(ctx, c.width, 34));
    this.poolTex.redraw((ctx, c) => {
      paint(ctx, c.width, 5);
      // soften the rim so the pool fades into the floor
      ctx.globalCompositeOperation = 'destination-in';
      const g = ctx.createRadialGradient(
        c.width / 2,
        c.height / 2,
        c.width * 0.3,
        c.width / 2,
        c.height / 2,
        c.width / 2
      );
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.globalCompositeOperation = 'source-over';
    });
  }

  /** The centre: the period's bids, or the hovered hour's. */
  #drawMedallion() {
    if (!this.medallion) return;
    const cell = this.hovered >= 0 ? { day: Math.floor(this.hovered / 24), hour: this.hovered % 24 } : null;
    const count = cell ? this.grid[cell.day][cell.hour] : this.total;
    const caption = cell ? hourRange(cell.hour).toUpperCase() : count === 1 ? 'BID' : 'BIDS';
    this.medallion.redraw((ctx, c) => {
      const m = c.width / 2;
      const g = ctx.createRadialGradient(m, m * 0.85, 10, m, m, m);
      g.addColorStop(0, cell ? '#8a5a1c' : '#6e4716');
      g.addColorStop(0.7, '#3a240c');
      g.addColorStop(1, '#1c1208');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, c.width, c.height);
      // an eight-petal rosette traced in gold
      ctx.strokeStyle = 'rgba(233,207,143,0.28)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(m + Math.cos(a) * m * 0.42, m + Math.sin(a) * m * 0.42, m * 0.46, m * 0.2, a, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffe7ad';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 18;
      ctx.font = `600 ${count > 999 ? 150 : 190}px ${SERIF}`;
      ctx.fillText(String(count), m, m + 46);
      ctx.font = `600 34px ${SANS}`;
      ctx.letterSpacing = '6px';
      ctx.fillStyle = 'rgba(255,231,173,0.85)';
      ctx.fillText(caption, m + 3, m + 112);
      ctx.letterSpacing = '0px';
    });
  }

  /* ---------- theme, size, input ---------- */

  applyTheme() {
    this.stone = STONE[this.theme];
    const s = this.stone;
    this.wallMat.color.set(s.wall);
    this.floorMat.color.set(s.floor);
    this.stoneMat.color.set(s.frame);
    this.leadMat.color.set(this.palette.goldDeep);
    this.leadLit.color.set(this.palette.goldBright);
    this.leadLit.emissive.set(this.palette.goldBright);
    this.key.intensity = s.key;
    this.glow.intensity = s.glow;
    this.#applyLightTheme();
    this.#drawLabels();
    this.paint = true;
  }

  resized() {
    this.#frame();
  }

  /** Back far enough to see the whole window, its labels and a strip of floor. */
  #frame() {
    const { clientWidth: w, clientHeight: h } = this.container;
    const aspect = w / h || 1;
    const tanV = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const byHeight = 4.95 / tanV;
    const byWidth = 5.0 / (tanV * aspect);
    this.dist = Math.max(byHeight, byWidth);
  }

  #bindDrag() {
    const el = this.renderer.domElement;
    this.onDown = (event) => {
      if (event.pointerType === 'touch') return;
      this.drag = { x: event.clientX, y: event.clientY, yaw: this.target.yaw, pitch: this.target.pitch };
      el.setPointerCapture?.(event.pointerId);
    };
    this.onUp = () => {
      this.drag = null;
    };
    el.addEventListener('pointerdown', this.onDown);
    el.addEventListener('pointerup', this.onUp);
    el.addEventListener('pointercancel', this.onUp);
  }

  pointerMoved(event) {
    if (this.drag) {
      const { clientWidth: w, clientHeight: h } = this.container;
      this.target.yaw = THREE.MathUtils.clamp(this.drag.yaw - ((event.clientX - this.drag.x) / w) * 1.6, -0.55, 0.55);
      this.target.pitch = THREE.MathUtils.clamp(
        this.drag.pitch + ((event.clientY - this.drag.y) / h) * 0.6,
        -0.12,
        0.3
      );
    }
    this.wake();
  }

  pointerLeft() {
    this.#setHover(-1);
    this.onHover?.(null);
    this.lastReport = null;
  }

  #setHover(k) {
    if (k === this.hovered) return;
    const old = this.hovered;
    this.hovered = k;
    const light = (index, on) => {
      if (index < 0) return;
      const day = Math.floor(index / 24);
      const hour = index % 24;
      const mat = on ? this.leadLit : this.leadMat;
      this.rings[day].material = mat;
      this.rings[day + 1].material = mat;
      this.spokes[hour].material = mat;
      this.spokes[hour + 1].material = mat;
      this.letters[day].mat.color.setScalar(on ? 1.6 : 1);
    };
    light(old, false);
    light(k, true);
    this.#drawMedallion();
  }

  /* ---------- every frame ---------- */

  tick(dt, t) {
    let animating = false;
    const intro = this.reducedMotion ? 2 : (t - this.introStart) / INTRO_S;
    if (intro < 1.4) animating = true;

    // the camera: a slow sway, and a drag to look round
    this.yaw += (this.target.yaw - this.yaw) * Math.min(1, dt * 5);
    this.pitch += (this.target.pitch - this.pitch) * Math.min(1, dt * 5);
    const sway = this.reducedMotion ? 0 : Math.sin(t * 0.11) * 0.06;
    const yaw = this.yaw + sway;
    const pitch = 0.07 + this.pitch;
    const look = new THREE.Vector3(0, 0.1, 0);
    this.camera.position.set(
      look.x + Math.sin(yaw) * Math.cos(pitch) * this.dist,
      look.y + Math.sin(pitch) * this.dist,
      look.z + Math.cos(yaw) * Math.cos(pitch) * this.dist
    );
    this.camera.lookAt(look);
    this.camera.updateMatrixWorld();

    // the sun follows the pointer; left alone, it drifts across behind the glass
    let cell = null;
    if (this.pointer.inside && !this.drag) {
      const hit = this.pick([this.hitPlane])[0];
      if (hit) {
        const local = this.window.worldToLocal(hit.point.clone());
        this.sunTarget.set(local.x, local.y);
        const found = roseCell(ROSE, local.x, local.y);
        if (found) cell = found;
      }
    } else if (!this.reducedMotion) {
      this.sunTarget.set(Math.sin(t * 0.17) * 2.4, 0.6 + Math.cos(t * 0.11) * 1.6);
    }
    const before = this.sun.clone();
    this.sun.lerp(this.sunTarget, Math.min(1, dt * 3.5));
    const sunMoved = before.distanceToSquared(this.sun) > 1e-6;

    if (!this.drag) this.#setHover(cell ? cell.day * 24 + cell.hour : -1);

    // panes lift toward you as they are hovered
    let lifting = false;
    for (let k = 0; k < PANES; k += 1) {
      const goal = k === this.hovered ? 1 : 0;
      const now = this.lift[k];
      if (Math.abs(goal - now) > 0.001) {
        this.lift[k] = this.reducedMotion ? goal : now + (goal - now) * Math.min(1, dt * 12);
        this.#placePane(k);
        lifting = true;
      }
    }
    if (lifting) this.glassGeo.attributes.position.needsUpdate = true;

    let flaring = false;
    for (const [k, start] of this.flares) {
      if (t - start > 1.8) this.flares.delete(k);
      else flaring = true;
    }

    if (animating || lifting || flaring || sunMoved || this.paint) {
      this.#paintGlass(intro, t);
      this.#placeLight();
      this.paint = false;
    }

    // dust turns slowly in the light
    if (!this.reducedMotion) {
      const pos = this.motes.geometry.attributes.position.array;
      for (let i = 0; i < MOTES; i += 1) {
        const [phase, speed] = [this.moteSeed[i * 2], this.moteSeed[i * 2 + 1]];
        pos[i * 3] += Math.sin(t * 0.3 + phase) * 0.002;
        pos[i * 3 + 1] += speed * dt;
        pos[i * 3 + 2] += Math.cos(t * 0.25 + phase) * 0.0015;
        if (pos[i * 3 + 1] > CENTRE_Y + 3.4) pos[i * 3 + 1] = FLOOR_Y;
      }
      this.motes.geometry.attributes.position.needsUpdate = true;
    }

    this.#report(cell);
    return this.reducedMotion ? animating || lifting || flaring || this.pointer.inside : true;
  }

  #placePane(k) {
    const pos = this.glassGeo.attributes.position.array;
    const z = 0.03 + easeOutCubic(this.lift[k]) * 0.1;
    for (let n = k * PER_PANE; n < (k + 1) * PER_PANE; n += 1) pos[n * 3 + 2] = z;
  }

  /** Each pane's colour: its glass, how far the intro sweep has reached, the sun, hover, flares. */
  #paintGlass(intro, t) {
    const c = new THREE.Color();
    const white = new THREE.Color(1, 0.95, 0.85);
    for (let k = 0; k < PANES; k += 1) {
      const day = Math.floor(k / 24);
      const hour = k % 24;
      const { color, v } = this.base[k];
      const reach = (hour + 0.5) / 24 + day * 0.025;
      const lit = 0.08 + 0.92 * smooth(clamp01((intro - reach * 0.85) / 0.22));
      const d2 = this.centres[k].distanceToSquared(this.sun);
      const sun = 0.75 + 0.7 * Math.exp(-d2 / 2.6);
      const flare = this.flares.has(k) ? 2.2 * (1 - (t - this.flares.get(k)) / 1.8) ** 2 : 0;
      const lift = this.lift[k];
      const bright = lit * (0.8 + 1.25 * v) * sun * (1 + lift * 0.5) + flare;
      c.copy(color).lerp(white, Math.min(0.6, lift * 0.25 + flare * 0.2));
      for (let n = k * PER_PANE; n < (k + 1) * PER_PANE; n += 1) {
        const m = bright * this.cushion[n];
        this.colors[n * 3] = c.r * m;
        this.colors[n * 3 + 1] = c.g * m;
        this.colors[n * 3 + 2] = c.b * m;
      }
    }
    this.glassGeo.attributes.color.needsUpdate = true;
    const fade = this.reducedMotion ? 1 : smooth(clamp01(intro / 1.2));
    this.haloMat.opacity = this.stone.halo * fade;
    this.poolMat.opacity = this.stone.pool * fade;
  }

  /** The pool on the floor leans away from the sun. */
  #placeLight() {
    const px = -this.sun.x * 0.45;
    const pz = 2.5 + THREE.MathUtils.clamp(this.sun.y, -2, 3) * 0.18;
    this.pool.position.x = px;
    this.pool.position.z = pz;
    this.glow.position.x = this.sun.x * 0.35;
  }

  /** Tells the page which pane is under the pointer, and where its tooltip goes. */
  #report(cell) {
    if (!cell) {
      if (this.lastReport) this.onHover?.(null);
      this.lastReport = null;
      return;
    }
    const k = cell.day * 24 + cell.hour;
    // anchored just outside the frame, in line with the pane, so it never hides the glass
    const angle = ROSE.angleOf(cell.hour + 0.5);
    const [x, y] = pointOn(angle, FRAME_OUT + 0.15);
    const world = this.window.localToWorld(new THREE.Vector3(x, y, 0.3));
    const screen = { ...this.toScreen(world), below: Math.cos(angle) < -0.2 };
    const last = this.lastReport;
    if (last && last.k === k && Math.abs(last.x - screen.x) < 0.5 && Math.abs(last.y - screen.y) < 0.5) return;
    this.lastReport = { k, ...screen };
    this.onHover?.({ ...cell, count: this.grid[cell.day][cell.hour], ...screen });
  }

  beforeDispose() {
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.onDown);
    el.removeEventListener('pointerup', this.onUp);
    el.removeEventListener('pointercancel', this.onUp);
    this.halo.texture.dispose();
    this.poolTex.texture.dispose();
    this.medallion.texture.dispose();
    this.letters.forEach(({ tex }) => tex.texture.dispose());
    this.hourLabels.forEach(({ tex }) => tex.texture.dispose());
  }
}
