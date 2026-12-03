import * as THREE from 'three';
import { FrameClock } from '@/lib/frameClock';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/**
 * Shared plumbing for the dashboard's 3D pieces (the Vault, the Live floor, the seal):
 * a renderer with a capped pixel ratio, resize handling, and a render loop that only runs while
 * the canvas is on screen and the tab is visible. Animation never touches React state.
 */

export const PALETTES = {
  night: {
    background: 0x0c0b0e,
    floor: 0x141218,
    wall: 0x18161c,
    gold: 0xc9a24d,
    goldBright: 0xe9cf8f,
    goldDeep: 0x85672c,
    ambient: 0.35,
    hemiSky: 0xfff1d6,
    hemiGround: 0x1a1410,
    hemi: 0.55,
    text: '#f3eee3',
    subtle: '#a89f8e',
    cool: 0xbfd0ff,
    warm: 0xffa24a,
    exposure: 1.05,
    reflection: 0.22,
    environment: 0.55,
    plinth: 0x2c2931,
  },
  day: {
    background: 0xf1ebdf,
    floor: 0xe4dccb,
    wall: 0xece5d7,
    gold: 0xb08a3a,
    goldBright: 0xd9b46a,
    goldDeep: 0x7a5a1a,
    ambient: 0.75,
    hemiSky: 0xffffff,
    hemiGround: 0xcbbfa6,
    hemi: 0.8,
    text: '#1c1a16',
    subtle: '#5a5246',
    cool: 0xdfe8ff,
    warm: 0xff8a2a,
    exposure: 1.0,
    reflection: 0.12,
    environment: 0.9,
    plinth: 0xf4efe6,
  },
};

export const easeOutCubic = (t) => 1 - (1 - t) ** 3;
export const easeOutBack = (t) => {
  const c = 1.4;
  return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
};
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export function webglAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
  } catch {
    return false;
  }
}

/** A texture drawn on a 2D canvas (labels, the seal's face). Call redraw(draw) to change it. */
export function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const redraw = (fn) => {
    ctx.clearRect(0, 0, width, height);
    fn(ctx, canvas);
    texture.needsUpdate = true;
  };
  if (draw) redraw(draw);
  return { texture, canvas, ctx, redraw };
}

export class AdminScene {
  constructor(container, { theme = 'night', reducedMotion = false, fov = 40, maxPixelRatio = 1.5, transparent = false } = {}) {
    this.container = container;
    this.reducedMotion = reducedMotion;
    this.disposables = [];
    this.visible = true;
    this.pointer = { x: 0, y: 0, inside: false };
    this.theme = theme in PALETTES ? theme : 'night';
    this.palette = PALETTES[this.theme];

    const { clientWidth: w, clientHeight: h } = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: transparent, powerPreference: 'high-performance' });
    // sharp enough, without paying for 3× screens: the main cost of a full-width canvas
    const cap = w < 640 ? Math.min(maxPixelRatio, 1.25) : maxPixelRatio;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    this.renderer.setSize(w, h, false); // the canvas fills its box by CSS, so it can shrink with it
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.palette.exposure;
    const el = this.renderer.domElement;
    el.style.display = 'block';
    el.style.width = '100%';
    el.style.height = '100%';
    el.style.touchAction = 'pan-y'; // the page still scrolls on phones
    container.appendChild(el);

    this.scene = new THREE.Scene();
    this.scene.background = transparent ? null : new THREE.Color(this.palette.background);
    this.camera = new THREE.PerspectiveCamera(fov, w / h || 1, 0.1, 100);

    // a soft studio around everything, so metal reads as polished gold instead of black
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.scene.environment = this.envTexture;
    this.scene.environmentIntensity = this.palette.environment;

    this.ambient = new THREE.AmbientLight(0xffffff, this.palette.ambient);
    this.hemi = new THREE.HemisphereLight(this.palette.hemiSky, this.palette.hemiGround, this.palette.hemi);
    this.scene.add(this.ambient, this.hemi);

    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();

    this.onPointerMove = (event) => {
      const box = el.getBoundingClientRect();
      this.pointer.x = ((event.clientX - box.left) / box.width) * 2 - 1;
      this.pointer.y = -((event.clientY - box.top) / box.height) * 2 + 1;
      this.pointer.inside = true;
      this.pointer.clientX = event.clientX - box.left;
      this.pointer.clientY = event.clientY - box.top;
      this.pointerMoved?.(event);
    };
    this.onPointerLeave = () => {
      this.pointer.inside = false;
      this.pointerLeft?.();
    };
    el.addEventListener('pointermove', this.onPointerMove);
    el.addEventListener('pointerleave', this.onPointerLeave);

    this.resizeObserver = new ResizeObserver(() => this.#resize());
    this.resizeObserver.observe(container);
    this.intersection = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      if (this.visible) this.#start();
    });
    this.intersection.observe(container);
    this.onVisibility = () => !document.hidden && this.#start();
    document.addEventListener('visibilitychange', this.onVisibility);

    this.clock = new FrameClock();
    this.elapsed = 0;
  }

  /** Subclasses call this at the end of their constructor. */
  begin() {
    this.#start();
  }

  track(...items) {
    this.disposables.push(...items);
    return items[0];
  }

  /** Objects under the pointer among `targets` (meshes), nearest first. */
  pick(targets) {
    if (!this.pointer.inside) return [];
    this.ndc.set(this.pointer.x, this.pointer.y);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    return this.raycaster.intersectObjects(targets, false);
  }

  /** A 3D point → pixel position inside the container (for HTML tooltips). */
  toScreen(vector) {
    const v = vector.clone().project(this.camera);
    const { clientWidth: w, clientHeight: h } = this.container;
    return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h, behind: v.z > 1 };
  }

  setTheme(theme) {
    if (!(theme in PALETTES) || theme === this.theme) return;
    this.theme = theme;
    this.palette = PALETTES[theme];
    this.scene.background?.set(this.palette.background);
    if (this.scene.fog) this.scene.fog.color.set(this.palette.background);
    this.ambient.intensity = this.palette.ambient;
    this.hemi.color.set(this.palette.hemiSky);
    this.hemi.groundColor.set(this.palette.hemiGround);
    this.hemi.intensity = this.palette.hemi;
    this.renderer.toneMappingExposure = this.palette.exposure;
    this.scene.environmentIntensity = this.palette.environment;
    this.applyTheme?.(this.palette);
    this.#start();
  }

  #resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.resized?.(w, h);
    this.#start();
  }

  #start() {
    if (this.running || this.disposed) return;
    this.running = true;
    this.clock.getDelta();
    this.frame = requestAnimationFrame(this.#loop);
  }

  #loop = () => {
    if (this.disposed) return;
    if (!this.visible || document.hidden) {
      this.running = false; // paused until it's on screen again
      return;
    }
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;
    const keepGoing = this.tick(dt, this.elapsed);
    this.renderer.render(this.scene, this.camera);
    // a still scene (reduced motion, nothing animating) stops drawing until something changes
    if (keepGoing === false) {
      this.running = false;
      return;
    }
    this.frame = requestAnimationFrame(this.#loop);
  };

  /** Draw again (after a change) even if the loop had gone quiet. */
  wake() {
    this.#start();
  }

  // eslint-disable-next-line no-unused-vars
  tick(_dt, _t) {
    return true;
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    this.intersection.disconnect();
    document.removeEventListener('visibilitychange', this.onVisibility);
    const el = this.renderer.domElement;
    el.removeEventListener('pointermove', this.onPointerMove);
    el.removeEventListener('pointerleave', this.onPointerLeave);
    this.beforeDispose?.();
    this.scene.traverse((obj) => {
      obj.geometry?.dispose?.();
      const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
      mats.forEach((m) => {
        m.map?.dispose?.();
        m.dispose?.();
      });
    });
    this.disposables.forEach((d) => d.dispose?.());
    this.envTexture.dispose();
    this.renderer.dispose();
    el.remove();
  }
}
