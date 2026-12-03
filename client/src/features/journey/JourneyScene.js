import * as THREE from 'three';
import { FrameClock } from '@/lib/frameClock';
import { imageUrl } from '@/lib/images';
import {
  STATIONS,
  demoClock,
  demoPrice,
  formatINR,
  formatMinSec,
  sampleKeyframes,
  smoothstep,
  stationProgress,
} from './stations';

const GOLD = 0xc9a24d;
const WARM = 0xfff1d6;
const HALL = { width: 6, height: 4.6, near: 6, far: -19 };
const HERO = { x: -HALL.width / 2 + 0.02, y: 1.75, z: -8.1 };

// Where the camera stands and looks at each point of the scroll
const CAMERA = [
  { at: 0, px: 0, py: 1.6, pz: 5.2, lx: 0, ly: 1.62, lz: -12 },
  { at: STATIONS[0].start, px: 0, py: 1.6, pz: 4.2, lx: -0.2, ly: 1.62, lz: -12 },
  { at: STATIONS[0].end, px: 0.7, py: 1.62, pz: -5.0, lx: HERO.x, ly: 1.72, lz: -8.6 },
  { at: STATIONS[1].end - 0.04, px: 0.45, py: 1.66, pz: -8.75, lx: HERO.x, ly: 1.7, lz: -8.75 },
  { at: STATIONS[2].start + 0.04, px: 1.75, py: 1.62, pz: -8.5, lx: HERO.x, ly: 1.45, lz: -8.5 },
  { at: STATIONS[2].end, px: 1.75, py: 1.62, pz: -8.5, lx: HERO.x, ly: 1.45, lz: -8.5 },
  { at: STATIONS[3].start + 0.12, px: 1.3, py: 1.7, pz: -8.35, lx: HERO.x, ly: 1.72, lz: -8.35 },
  { at: 1, px: 1.3, py: 1.7, pz: -8.35, lx: HERO.x, ly: 1.72, lz: -8.35 },
];

// The rest of the hang along both walls: [side, z]
const HANG = [
  [-1, -2.4],
  [1, -4.6],
  [1, -10.6],
  [-1, -13.6],
  [1, -15.8],
  [-1, -18.2],
];

function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  draw?.(ctx, canvas);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { texture, canvas, ctx };
}

const aspectOf = (artwork) => {
  const c = artwork?.coverImage ?? artwork?.images?.[0];
  return c?.width && c?.height ? c.width / c.height : 0.8;
};

/**
 * The scroll journey for "How it works": a gallery corridor the camera walks through as you scroll.
 * Four stations: a piece catches the light, its live price and clock appear, paddles rise as the
 * price climbs, and the frame lifts off the wall, stamped SOLD. Progress (0–1) comes from React.
 */
export class JourneyScene {
  constructor(container, { artworks = [], onReady }) {
    this.container = container;
    this.artworks = artworks;
    this.onReady = onReady;
    this.disposables = [];
    this.target = 0;
    this.p = 0;
    this.active = true;
    this.tagKey = '';

    this.#setup();
    this.#buildHall();
    this.#hang();
    this.#buildHero();
    this.#buildPaddles();
    this.#buildConfetti();
    this.clock = new FrameClock();
    this.frame = requestAnimationFrame(this.#loop);
  }

  #track(...items) {
    this.disposables.push(...items);
    return items[0];
  }

  #setup() {
    const { clientWidth: w, clientHeight: h } = this.container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setSize(w, h, false); // sized by CSS (below), so it can shrink with its box
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0d0c10);
    this.scene.fog = new THREE.Fog(0x0d0c10, 8, 26);
    this.camera = new THREE.PerspectiveCamera(w / h < 0.8 ? 70 : 55, w / h, 0.1, 60);
    this.scene.add(new THREE.AmbientLight(0xfff4e6, 0.32), new THREE.HemisphereLight(0xffeedd, 0x22180f, 0.55));

    this.loader = new THREE.TextureLoader();
    this.loader.setCrossOrigin('anonymous');
    this.resizeObserver = new ResizeObserver(() => this.#resize());
    this.resizeObserver.observe(this.container);
  }

  #resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.8 ? 70 : 55;
    this.camera.updateProjectionMatrix();
  }

  #buildHall() {
    const { width, height, near, far } = HALL;
    const length = near - far;
    const midZ = (near + far) / 2;
    const floor = new THREE.Mesh(
      this.#track(new THREE.PlaneGeometry(width, length)),
      this.#track(new THREE.MeshStandardMaterial({ color: 0x2b2119, roughness: 0.4, metalness: 0.12 }))
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = midZ;
    const ceiling = new THREE.Mesh(
      this.#track(new THREE.PlaneGeometry(width, length)),
      this.#track(new THREE.MeshStandardMaterial({ color: 0x0b0a0d }))
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, height, midZ);
    this.scene.add(floor, ceiling);

    const wallMat = this.#track(new THREE.MeshStandardMaterial({ color: 0x2c2830, roughness: 0.92 }));
    const wallGeo = this.#track(new THREE.PlaneGeometry(length, height));
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(wallGeo, wallMat);
      wall.rotation.y = (side * -Math.PI) / 2;
      wall.position.set((side * width) / 2, height / 2, midZ);
      this.scene.add(wall);
      // gold skirting
      const skirt = new THREE.Mesh(
        this.#track(new THREE.BoxGeometry(0.02, 0.06, length)),
        this.#track(new THREE.MeshStandardMaterial({ color: GOLD, metalness: 0.7, roughness: 0.35 }))
      );
      skirt.position.set(side * (width / 2 - 0.01), 0.12, midZ);
      this.scene.add(skirt);
    }
    const end = new THREE.Mesh(this.#track(new THREE.PlaneGeometry(width, height)), wallMat);
    end.position.set(0, height / 2, far);
    this.scene.add(end);
    // two lines of track light down the ceiling
    for (const x of [-1.2, 1.2]) {
      const strip = new THREE.Mesh(
        this.#track(new THREE.BoxGeometry(0.04, 0.02, length)),
        this.#track(new THREE.MeshBasicMaterial({ color: 0xf6e7c8 }))
      );
      strip.position.set(x, height - 0.02, midZ);
      this.scene.add(strip);
    }
  }

  /** A framed artwork on a wall; returns the group (art faces into the hall). */
  #framed(artwork, w, h, { gold = GOLD } = {}) {
    const group = new THREE.Group();
    const border = 0.07;
    const frame = new THREE.Mesh(
      this.#track(new THREE.BoxGeometry(w + border * 2 + 0.14, h + border * 2 + 0.14, 0.07)),
      this.#track(new THREE.MeshStandardMaterial({ color: gold, metalness: 0.75, roughness: 0.32 }))
    );
    const mat = new THREE.Mesh(
      this.#track(new THREE.PlaneGeometry(w + border * 2, h + border * 2)),
      this.#track(new THREE.MeshStandardMaterial({ color: 0xece5d6, roughness: 0.9 }))
    );
    mat.position.z = 0.036;
    const artMat = this.#track(new THREE.MeshStandardMaterial({ color: 0x22202a, roughness: 0.6 }));
    const art = new THREE.Mesh(this.#track(new THREE.PlaneGeometry(w, h)), artMat);
    art.position.z = 0.038;
    group.add(frame, mat, art);
    const url = imageUrl(artwork?.coverImage ?? artwork?.images?.[0], 900);
    if (url) {
      this.loader.load(url, (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        artMat.map = this.#track(t);
        artMat.color.set(0xffffff);
        artMat.needsUpdate = true;
      });
    }
    return group;
  }

  #hang() {
    HANG.forEach(([side, z], i) => {
      const artwork = this.artworks[(i + 1) % Math.max(1, this.artworks.length)];
      const aspect = aspectOf(artwork);
      const h = Math.min(1.3, 1.9 / aspect);
      const g = this.#framed(artwork, h * aspect, h);
      g.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
      g.position.set(side * (HALL.width / 2 - 0.05), 1.75, z);
      this.scene.add(g);
      const spot = new THREE.SpotLight(WARM, 22, 7, 0.5, 0.65, 1.4);
      spot.position.set(side * 1.1, HALL.height - 0.1, z);
      spot.target = g;
      this.scene.add(spot);
    });
  }

  #buildHero() {
    const artwork = this.artworks[0];
    const aspect = aspectOf(artwork);
    let h = 1.55;
    let w = h * aspect;
    if (w > 2) {
      w = 2;
      h = w / aspect;
    }
    this.hero = this.#framed(artwork, w, h);
    this.hero.rotation.y = Math.PI / 2;
    this.hero.position.set(HERO.x + 0.05, HERO.y, HERO.z);
    this.heroSize = { w, h };
    this.scene.add(this.hero);

    this.heroLight = new THREE.SpotLight(WARM, 8, 8, 0.42, 0.55, 1.3);
    this.heroLight.position.set(-0.9, HALL.height - 0.1, HERO.z);
    this.heroLight.target = this.hero;
    this.scene.add(this.heroLight);

    // the live tag beside the piece: LIVE · current bid · clock, later SOLD
    this.tag = canvasTexture(900, 420);
    const tagMat = this.#track(
      new THREE.MeshBasicMaterial({ map: this.#track(this.tag.texture), transparent: true, opacity: 0, toneMapped: false })
    );
    this.tagMesh = new THREE.Mesh(this.#track(new THREE.PlaneGeometry(1.12, 0.52)), tagMat);
    this.tagMesh.rotation.y = Math.PI / 2;
    this.tagMesh.position.set(HERO.x + 0.04, 1.55, HERO.z - w / 2 - 1.05);
    this.scene.add(this.tagMesh);

    // the SOLD stamp
    const stamp = canvasTexture(512, 220, (ctx) => {
      ctx.strokeStyle = '#d9473a';
      ctx.lineWidth = 14;
      ctx.strokeRect(14, 14, 484, 192);
      ctx.fillStyle = '#d9473a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '800 132px "Inter Variable", Inter, system-ui, sans-serif';
      ctx.fillText('SOLD', 256, 118);
    });
    this.stampMat = this.#track(
      new THREE.MeshBasicMaterial({
        map: this.#track(stamp.texture),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
      })
    );
    this.stamp = new THREE.Mesh(this.#track(new THREE.PlaneGeometry(0.9, 0.39)), this.stampMat);
    this.stamp.position.set(0, -h * 0.18, 0.09);
    this.stamp.rotation.z = 0.18;
    this.hero.add(this.stamp);
  }

  #drawTag(price, clockMs, sold) {
    const key = `${price}|${formatMinSec(clockMs)}|${sold}`;
    if (key === this.tagKey) return;
    this.tagKey = key;
    const { ctx, canvas } = this.tag;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(12,11,14,0.92)';
    ctx.beginPath();
    ctx.roundRect(6, 6, W - 12, H - 12, 36);
    ctx.fill();
    ctx.strokeStyle = 'rgba(201,162,77,0.7)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    if (sold) {
      ctx.fillStyle = '#c9a24d';
      ctx.font = '600 40px "Inter Variable", Inter, system-ui, sans-serif';
      ctx.fillText('HAMMER PRICE', 56, 110);
      ctx.fillStyle = '#f3eee3';
      ctx.font = '700 150px "Inter Variable", Inter, system-ui, sans-serif';
      ctx.fillText(formatINR(price), 52, 270);
      ctx.fillStyle = '#c9a24d';
      ctx.font = 'italic 600 64px "Cormorant Garamond Variable", "Cormorant Garamond", Georgia, serif';
      ctx.fillText('Sold — to you', 56, 360);
      this.tag.texture.needsUpdate = true;
      return;
    }
    ctx.fillStyle = '#f06a6e';
    ctx.beginPath();
    ctx.arc(70, 96, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '700 40px "Inter Variable", Inter, system-ui, sans-serif';
    ctx.fillText('LIVE', 98, 110);
    ctx.fillStyle = 'rgba(243,238,227,0.6)';
    ctx.textAlign = 'right';
    ctx.font = '600 40px "Inter Variable", Inter, system-ui, sans-serif';
    ctx.fillText(`ENDS IN ${formatMinSec(clockMs)}`, W - 56, 110);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(243,238,227,0.6)';
    ctx.fillText('CURRENT BID', 56, 190);
    ctx.fillStyle = '#e3c27a';
    ctx.font = '700 150px "Inter Variable", Inter, system-ui, sans-serif';
    ctx.fillText(formatINR(price), 52, 340);
    this.tag.texture.needsUpdate = true;
  }

  #buildPaddles() {
    const handleGeo = this.#track(new THREE.CylinderGeometry(0.018, 0.018, 0.55, 10));
    const discGeo = this.#track(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 32));
    const faceGeo = this.#track(new THREE.CircleGeometry(0.195, 40));
    const handleMat = this.#track(new THREE.MeshStandardMaterial({ color: 0x2b2017, roughness: 0.6 }));
    const edgeMat = this.#track(new THREE.MeshStandardMaterial({ color: 0x1a1a1e, roughness: 0.5 }));
    // [label, mine, x, z, rises at (0–1 through the bidding station)]
    const specs = [
      ['RS', false, -1.15, -9.45, 0.12],
      ['AK', false, -0.95, -7.35, 0.42],
      ['YOU', true, -0.7, -8.25, 0.72],
    ];
    this.paddles = specs.map(([label, mine, x, z, at]) => {
      const face = canvasTexture(256, 256, (ctx) => {
        ctx.fillStyle = mine ? '#c9a24d' : '#f3eee3';
        ctx.beginPath();
        ctx.arc(128, 128, 126, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#121115';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `800 ${label.length > 2 ? 80 : 104}px "Inter Variable", Inter, system-ui, sans-serif`;
        ctx.fillText(label, 128, 136);
      });
      const group = new THREE.Group();
      const handle = new THREE.Mesh(handleGeo, handleMat);
      handle.position.y = -0.27;
      const disc = new THREE.Mesh(discGeo, edgeMat);
      disc.rotation.x = Math.PI / 2;
      disc.position.y = 0.12;
      const printed = new THREE.Mesh(
        faceGeo,
        this.#track(new THREE.MeshStandardMaterial({ map: this.#track(face.texture), roughness: 0.6 }))
      );
      printed.position.set(0, 0.12, 0.012);
      group.add(handle, disc, printed);
      group.position.set(x, -0.6, z);
      group.lookAt(1.75, -0.6, z); // face the camera's side of the hall
      this.scene.add(group);
      return { group, at, mine };
    });
  }

  /** A soft round dot so confetti isn't drawn as squares. */
  #dot() {
    const { texture } = canvasTexture(32, 32, (ctx) => {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(16, 16, 14, 0, Math.PI * 2);
      ctx.fill();
    });
    return this.#track(texture);
  }

  #buildConfetti() {
    const count = 170;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    this.confettiSeeds = [];
    const palette = [new THREE.Color(0xe9cf8f), new THREE.Color(0xc9a24d), new THREE.Color(0xf3eee3), new THREE.Color(0xd9473a)];
    for (let i = 0; i < count; i++) {
      const seed = {
        x: HERO.x + 0.3 + Math.random() * 1.6,
        z: HERO.z + (Math.random() - 0.5) * 2.6,
        y0: 2.2 + Math.random() * 1.2,
        speed: 0.35 + Math.random() * 0.6,
        sway: Math.random() * 6.28,
      };
      this.confettiSeeds.push(seed);
      const c = palette[i % palette.length];
      col.set([c.r, c.g, c.b], i * 3);
    }
    const geo = this.#track(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.confettiMat = this.#track(
      new THREE.PointsMaterial({
        size: 0.055,
        vertexColors: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        map: this.#dot(),
        alphaTest: 0.4,
      })
    );
    this.confetti = new THREE.Points(geo, this.confettiMat);
    this.confetti.frustumCulled = false; // positions move every frame; the initial bounds would hide it
    this.scene.add(this.confetti);
  }

  /* ---------- public API ---------- */

  setProgress(p) {
    this.target = p;
  }

  /** Pause rendering while the section is off screen. */
  setActive(active) {
    this.active = active;
    if (active && !this.frame) {
      this.clock.getDelta();
      this.frame = requestAnimationFrame(this.#loop);
    }
  }

  /* ---------- loop ---------- */

  #loop = () => {
    if (!this.active) {
      this.frame = 0;
      return;
    }
    this.frame = requestAnimationFrame(this.#loop);
    const dt = Math.min(this.clock.getDelta(), 0.1);
    // ease toward the scroll position so wheel steps glide instead of jumping
    this.p += (this.target - this.p) * (1 - Math.exp(-dt / 0.14));
    const p = this.p;

    const cam = sampleKeyframes(CAMERA, p);
    if (this.camera.aspect < 0.8) {
      const facing = smoothstep((p - STATIONS[0].end + 0.06) / 0.08); // once we turn to the piece
      cam.px = HERO.x + (cam.px - HERO.x) * (1 + 0.85 * facing);
      cam.lz -= 0.55 * facing;
    }
    this.camera.position.set(cam.px, cam.py, cam.pz);
    this.camera.lookAt(cam.lx, cam.ly, cam.lz);

    // 1 · the piece catches the light
    const find = stationProgress(p, 0);
    this.heroLight.intensity = 8 + 46 * smoothstep(find * 1.4);

    // 2 · its live tag appears; the clock runs down as you scroll
    const follow = stationProgress(p, 1);
    const win = stationProgress(p, 3);
    const sold = win > 0.35;
    this.tagMesh.material.opacity = smoothstep(follow * 2.5);
    this.#drawTag(demoPrice(p), demoClock(p), sold);

    // 3 · paddles rise in turn as the price climbs
    const bid = stationProgress(p, 2);
    const t = performance.now() / 1000;
    for (const paddle of this.paddles) {
      const up = smoothstep((bid - paddle.at) / 0.12);
      // earlier paddles go back down once outbid; yours stays up until the hammer
      const next = this.paddles.find((q) => q.at > paddle.at);
      const down = next ? smoothstep((bid - next.at - 0.08) / 0.1) : smoothstep((win - 0.25) / 0.2);
      const h = up * (1 - down);
      paddle.group.position.y = -0.6 + 1.55 * h + Math.sin(t * 4 + paddle.at * 9) * 0.01 * h;
    }

    // 4 · the frame lifts off the wall and turns to you; stamp and confetti
    const lift = smoothstep(win / 0.55);
    this.hero.position.x = HERO.x + 0.05 + lift * 0.9;
    this.hero.position.y = HERO.y + lift * 0.08;
    this.hero.rotation.y = Math.PI / 2 - lift * 0.22;
    this.hero.rotation.z = Math.sin(t * 1.4) * 0.012 * lift;
    this.stampMat.opacity = smoothstep((win - 0.38) / 0.12);
    this.stamp.scale.setScalar(1 + (1 - smoothstep((win - 0.38) / 0.12)) * 0.6);
    const confettiOn = smoothstep((win - 0.4) / 0.15);
    this.confettiMat.opacity = confettiOn;
    if (confettiOn > 0) {
      const arr = this.confetti.geometry.attributes.position.array;
      this.confettiSeeds.forEach((s, i) => {
        const fall = (t * s.speed + s.sway) % 2.4;
        arr[i * 3] = s.x + Math.sin(t * 2 + s.sway) * 0.08;
        arr[i * 3 + 1] = s.y0 - fall;
        arr[i * 3 + 2] = s.z + Math.cos(t * 1.6 + s.sway) * 0.08;
      });
      this.confetti.geometry.attributes.position.needsUpdate = true;
    }

    this.renderer.render(this.scene, this.camera);
    if (this.onReady) {
      this.onReady();
      this.onReady = null;
    }
  };

  dispose() {
    cancelAnimationFrame(this.frame);
    this.active = false;
    this.resizeObserver.disconnect();
    this.disposables.forEach((d) => d.dispose?.());
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

export function webglAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
  } catch {
    return false;
  }
}
