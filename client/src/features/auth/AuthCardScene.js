import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { STROKES, SWASH } from '@/components/brand/Logo';
import { imageUrl } from '@/lib/images';
import { fitText, memberNumber } from './card';

const W = 1280; // card face canvas (1.6 : 1, like a real card)
const H = 800;
const GOLD = '#c9a24d';
const GOLD_LIGHT = '#e9cf8f';
const IVORY = '#f3eee3';
const MUTED = 'rgba(243,238,227,0.55)';
const DISPLAY = '"Cormorant Garamond Variable", "Cormorant Garamond", Georgia, serif';
const SANS = '"Inter Variable", Inter, system-ui, sans-serif';

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** The brush "A" mark, drawn from the same paths as the site logo. */
function drawMark(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  const k = size / 56; // the mark's paths live in a ~56-unit box starting at (4.4, 8.6)
  ctx.scale(k, k);
  ctx.translate(-4.4, -8.6);
  ctx.fillStyle = IVORY;
  STROKES.forEach((d) => ctx.fill(new Path2D(d)));
  ctx.fillStyle = GOLD;
  ctx.fill(new Path2D(SWASH));
  ctx.restore();
}

function drawBase(ctx) {
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#1b181f');
  bg.addColorStop(0.55, '#121116');
  bg.addColorStop(1, '#0c0b0f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // a faint guilloché of fine diagonal lines, like a printed card
  ctx.strokeStyle = 'rgba(201,162,77,0.05)';
  ctx.lineWidth = 2;
  for (let i = -H; i < W; i += 26) {
    ctx.beginPath();
    ctx.moveTo(i, H);
    ctx.lineTo(i + H, 0);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(201,162,77,0.55)';
  ctx.lineWidth = 4;
  roundRect(ctx, 30, 30, W - 60, H - 60, 34);
  ctx.stroke();
}

function eyebrow(ctx, text, x, y, align = 'left', color = GOLD) {
  ctx.fillStyle = color;
  ctx.font = `600 30px ${SANS}`;
  ctx.textAlign = align;
  ctx.letterSpacing = '8px';
  ctx.fillText(text, x, y);
  ctx.letterSpacing = '0px';
}

function wordmark(ctx, x, y, size) {
  ctx.textAlign = 'left';
  ctx.font = `600 ${size}px ${DISPLAY}`;
  ctx.fillStyle = IVORY;
  ctx.fillText('Art', x, y);
  const w = ctx.measureText('Art').width;
  ctx.font = `italic 600 ${size}px ${DISPLAY}`;
  ctx.fillStyle = GOLD;
  ctx.fillText('Bid', x + w, y);
}

function chip(ctx, x, y) {
  const g = ctx.createLinearGradient(x, y, x + 130, y + 100);
  g.addColorStop(0, GOLD_LIGHT);
  g.addColorStop(0.5, GOLD);
  g.addColorStop(1, '#85672c');
  ctx.fillStyle = g;
  roundRect(ctx, x, y, 130, 100, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,30,10,0.45)';
  ctx.lineWidth = 3;
  for (const yy of [y + 34, y + 66]) {
    ctx.beginPath();
    ctx.moveTo(x, yy);
    ctx.lineTo(x + 130, yy);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(x + 65, y);
  ctx.lineTo(x + 65, y + 100);
  ctx.stroke();
}

/** Front: the sign-in side. */
function drawFront(ctx, card) {
  drawBase(ctx);
  drawMark(ctx, 92, 92, 92);
  wordmark(ctx, 210, 165, 82);
  eyebrow(ctx, 'MEMBER', W - 92, 150, 'right');
  chip(ctx, 92, 290);
  eyebrow(ctx, card.email ? 'SIGNING IN AS' : 'YOUR EMAIL', 92, 520, 'left', MUTED);
  ctx.textAlign = 'left';
  ctx.font = `500 52px ${SANS}`;
  ctx.fillStyle = card.email ? IVORY : 'rgba(243,238,227,0.3)';
  ctx.fillText(fitText(card.email || 'name@example.com', 34), 92, 590);
  ctx.textAlign = 'right';
  ctx.font = `italic 600 64px ${DISPLAY}`;
  ctx.fillStyle = GOLD;
  ctx.fillText(card.done ? 'Welcome in' : 'Welcome back', W - 92, H - 92);
}

/** Back: the sign-up side, your new membership being "printed" as you type. */
function drawBack(ctx, card) {
  drawBase(ctx);
  eyebrow(ctx, 'NEW MEMBERSHIP', 92, 150);
  drawMark(ctx, W - 92 - 80, 88, 80);
  // the name, embossed in display type
  ctx.textAlign = 'left';
  const name = fitText(card.name || 'Your name', 22);
  let size = 120;
  ctx.font = `600 ${size}px ${DISPLAY}`;
  while (ctx.measureText(name).width > W - 184 && size > 60) {
    size -= 6;
    ctx.font = `600 ${size}px ${DISPLAY}`;
  }
  ctx.fillStyle = card.name ? IVORY : 'rgba(243,238,227,0.3)';
  ctx.fillText(name, 92, 360);
  ctx.font = `400 40px ${SANS}`;
  ctx.fillStyle = card.email ? MUTED : 'rgba(243,238,227,0.25)';
  ctx.fillText(fitText(card.email || 'name@example.com', 40), 94, 430);
  // role pill
  const role = card.role === 'artist' ? 'ARTIST' : 'COLLECTOR';
  ctx.font = `700 30px ${SANS}`;
  ctx.letterSpacing = '6px';
  const pw = ctx.measureText(role).width + 70;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  roundRect(ctx, 92, 480, pw, 64, 32);
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.fillText(role, 92 + 36, 523);
  ctx.letterSpacing = '0px';
  // footer: member number and year
  eyebrow(ctx, 'MEMBER NO.', 92, H - 150, 'left', MUTED);
  ctx.textAlign = 'left';
  ctx.font = `600 46px ${SANS}`;
  ctx.fillStyle = IVORY;
  ctx.fillText(memberNumber(card.email || card.name), 92, H - 92);
  eyebrow(ctx, 'SINCE', W - 92, H - 150, 'right', MUTED);
  ctx.textAlign = 'right';
  ctx.font = `600 46px ${SANS}`;
  ctx.fillStyle = IVORY;
  ctx.fillText(String(new Date().getFullYear()), W - 92, H - 92);
  if (card.done) {
    // "membership active" seal
    ctx.save();
    ctx.translate(W - 250, 480);
    ctx.rotate(-0.12);
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 5;
    roundRect(ctx, -150, -46, 300, 92, 18);
    ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.font = `800 40px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText('ACTIVE ✓', 0, 15);
    ctx.restore();
  }
}

/**
 * The 3D membership card for sign in / sign up. The front is the sign-in side, the back the
 * sign-up side; the card flips between them, follows the pointer, reflects what's typed, glows
 * with password strength, and plays a short moment on success. Form state is pushed in by React.
 */
export class AuthCardScene {
  constructor(container, { side = 'front', artworks = [], reducedMotion = false, onReady }) {
    this.container = container;
    this.reducedMotion = reducedMotion;
    this.disposables = [];
    this.card = { email: '', name: '', role: 'bidder', strength: 0, done: false };
    this.side = side;
    this.rotY = side === 'back' ? Math.PI : 0;
    this.targetRotY = this.rotY;
    this.pointer = { x: 0, y: 0 };
    this.tween = null;
    this.lift = 0;
    this.glow = 0;

    this.#setup();
    this.#buildRoom(artworks);
    this.#buildCard();
    this.#bind();
    this.clock = new THREE.Clock();
    this.frame = requestAnimationFrame(this.#loop);
    this.onReady = onReady;
  }

  #track(...items) {
    this.disposables.push(...items);
    return items[0];
  }

  #setup() {
    const { clientWidth: w, clientHeight: h } = this.container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.domElement.style.display = 'block';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c0b0e);
    this.scene.fog = new THREE.Fog(0x0c0b0e, 7, 16);
    this.camera = new THREE.PerspectiveCamera(32, w / h, 0.1, 50);
    this.#frameCamera(w, h);

    this.scene.add(new THREE.AmbientLight(0xfff4e6, 0.7));
    // a soft fill from the viewer's side, so whichever face is turned toward you reads clearly
    const fill = new THREE.DirectionalLight(0xfff6ea, 1.1);
    fill.position.set(0, 0.6, 8);
    this.scene.add(fill);
    const key = new THREE.SpotLight(0xfff1d6, 60, 20, 0.55, 0.6, 1.2);
    key.position.set(1.5, 4, 6);
    this.scene.add(key);
    const rim = new THREE.PointLight(0xc9a24d, 6, 10, 1.6);
    rim.position.set(-3, -1, 2);
    this.scene.add(rim);
    this.loader = new THREE.TextureLoader();
    this.loader.setCrossOrigin('anonymous');
  }

  /** Keep the card filling the stage on wide desktop asides and short phone banners alike. */
  #frameCamera(w, h) {
    const aspect = w / h;
    this.camera.aspect = aspect;
    // distance so a ~3.6-unit-wide card fits with margin, whichever dimension is tighter
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const fitH = 2.6 / (2 * Math.tan(vFov / 2));
    const fitW = 4.2 / (2 * Math.tan(vFov / 2) * aspect);
    this.camera.position.set(0, 0, Math.max(fitH, fitW));
    this.camera.lookAt(0, 0, 0);
    this.camera.updateProjectionMatrix();
  }

  /** A dark gallery wall far behind, with a few framed works softly out of focus in the fog. */
  #buildRoom(artworks) {
    const wall = new THREE.Mesh(
      this.#track(new THREE.PlaneGeometry(40, 24)),
      this.#track(new THREE.MeshStandardMaterial({ color: 0x1f1c22, roughness: 0.95 }))
    );
    wall.position.z = -7;
    this.scene.add(wall);
    const spots = [
      [-4.6, 1.2, 1.5],
      [4.4, 0.6, 1.8],
      [-1.2, -2.2, 1.1],
      [2.2, 2.6, 1.0],
    ];
    spots.forEach(([x, y, s], i) => {
      const artwork = artworks[i];
      const frame = new THREE.Mesh(
        this.#track(new THREE.PlaneGeometry(s * 1.1, s * 1.4)),
        this.#track(new THREE.MeshStandardMaterial({ color: 0xc9a24d, metalness: 0.6, roughness: 0.4 }))
      );
      frame.position.set(x, y, -6.9);
      const artMat = this.#track(new THREE.MeshStandardMaterial({ color: 0x2a2730, roughness: 0.7 }));
      const art = new THREE.Mesh(this.#track(new THREE.PlaneGeometry(s * 0.92, s * 1.22)), artMat);
      art.position.set(x, y, -6.88);
      this.scene.add(frame, art);
      const url = imageUrl(artwork?.coverImage ?? artwork?.images?.[0], 240);
      if (url) {
        this.loader.load(url, (t) => {
          t.colorSpace = THREE.SRGBColorSpace;
          artMat.map = this.#track(t);
          artMat.color.set(0xffffff);
          artMat.needsUpdate = true;
        });
      }
    });
  }

  #buildCard() {
    this.front = this.#face();
    this.back = this.#face();
    const edge = this.#track(
      new THREE.MeshStandardMaterial({
        color: 0xc9a24d,
        metalness: 0.85,
        roughness: 0.28,
        emissive: 0xc9a24d,
        emissiveIntensity: 0,
      })
    );
    this.edge = edge;
    const faceMat = (tex) => this.#track(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.15 }));
    // RoundedBoxGeometry keeps BoxGeometry's groups: +x, -x, +y, -y, +z (front), -z (back)
    const geo = this.#track(new RoundedBoxGeometry(3.6, 2.25, 0.05, 4, 0.12));
    this.mesh = new THREE.Mesh(geo, [edge, edge, edge, edge, faceMat(this.front.texture), faceMat(this.back.texture)]);
    this.group = new THREE.Group();
    this.group.add(this.mesh);
    this.scene.add(this.group);

    // soft shadow below the card
    const shadowTex = this.#track(this.#shadowTexture());
    this.shadow = new THREE.Mesh(
      this.#track(new THREE.PlaneGeometry(4.2, 1)),
      this.#track(new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.7 }))
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.set(0, -1.75, 0);
    this.scene.add(this.shadow);
    this.#redraw();
  }

  #face() {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const texture = this.#track(new THREE.CanvasTexture(canvas));
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return { canvas, ctx: canvas.getContext('2d'), texture };
  }

  #shadowTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 32, 4, 128, 32, 120);
    g.addColorStop(0, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 64);
    return new THREE.CanvasTexture(c);
  }

  #redraw() {
    drawFront(this.front.ctx, this.card);
    this.front.texture.needsUpdate = true;
    drawBack(this.back.ctx, this.card);
    this.back.texture.needsUpdate = true;
  }

  #bind() {
    this.onPointer = (e) => {
      const r = this.container.getBoundingClientRect();
      this.pointer.x = THREE.MathUtils.clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1.5, 1.5);
      this.pointer.y = THREE.MathUtils.clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1.5, 1.5);
    };
    window.addEventListener('pointermove', this.onPointer, { passive: true });
    this.resizeObserver = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = this.container;
      if (!w || !h) return;
      this.renderer.setSize(w, h);
      this.#frameCamera(w, h);
    });
    this.resizeObserver.observe(this.container);
  }

  /* ---------- public API ---------- */

  /** Push what the visitor has typed: { email, name, role, strength }. */
  update(fields) {
    const next = { ...this.card, ...fields };
    const changed = ['email', 'name', 'role', 'done'].some((k) => next[k] !== this.card[k]);
    this.card = next;
    if (changed) this.#redraw();
  }

  /** Turn to the sign-in (front) or sign-up (back) side. */
  flipTo(side) {
    if (side === this.side) return;
    this.side = side;
    this.targetRotY = side === 'back' ? Math.PI : 0;
    if (this.reducedMotion) this.rotY = this.targetRotY;
  }

  /** The success moment: sign in "taps" the card, sign up spins it to reveal an active membership. */
  celebrate(kind) {
    this.update({ done: true });
    if (this.reducedMotion) return Promise.resolve();
    return new Promise((resolve) => {
      const start = performance.now();
      const from = this.rotY;
      const spin = kind === 'signup';
      const duration = spin ? 1500 : 1000;
      this.tween = (now) => {
        const t = Math.min(1, (now - start) / duration);
        if (spin) {
          this.rotY = from + Math.PI * 2 * easeInOut(Math.min(1, t / 0.75));
          this.targetRotY = this.rotY;
        }
        // come forward toward the visitor, glowing, then settle
        this.lift = Math.sin(Math.min(1, t) * Math.PI) * (spin ? 0.9 : 1.2);
        this.glow = Math.sin(Math.min(1, t) * Math.PI);
        if (t >= 1) {
          this.tween = null;
          resolve();
        }
      };
    });
  }

  /* ---------- loop ---------- */

  #loop = () => {
    this.frame = requestAnimationFrame(this.#loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const now = performance.now();
    this.tween?.(now);

    if (!this.tween) this.rotY += (this.targetRotY - this.rotY) * (1 - Math.exp(-dt / 0.12));
    const t = now / 1000;
    const tilt = this.reducedMotion ? 0 : 1;
    this.group.rotation.y = this.rotY + this.pointer.x * 0.32 * tilt + Math.sin(t * 0.6) * 0.04 * tilt;
    this.group.rotation.x = this.pointer.y * 0.22 * tilt + Math.sin(t * 0.8) * 0.03 * tilt;
    this.group.position.y = Math.sin(t * 1.1) * 0.06 * tilt;
    this.group.position.z = this.lift;
    this.shadow.material.opacity = 0.7 - this.lift * 0.3;

    // the gold edge glows with password strength, and flares on success
    const strengthGlow = (this.card.strength ?? 0) / 4;
    this.edge.emissiveIntensity = strengthGlow * 0.35 + this.glow * 0.9;

    this.renderer.render(this.scene, this.camera);
    if (this.onReady) {
      this.onReady();
      this.onReady = null;
    }
  };

  dispose() {
    cancelAnimationFrame(this.frame);
    window.removeEventListener('pointermove', this.onPointer);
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
