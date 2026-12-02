import * as THREE from 'three';
import { AdminScene, easeOutBack, easeOutCubic } from './base';
import { vaultBars } from '../adminMath';

const RISE_S = 0.9;
const STAGGER_S = 0.035;
const WIDTH_UNITS = 17; // how wide the row of bars may get
const CAMERA_Y = 3.2;
const LOOK_Y = 1.45;

/**
 * "The Vault": every day's sales as a gold bar rising from a dark, polished floor. The bars rise
 * one after another when the data arrives, the camera drifts slowly (drag to turn it), and the
 * bar under the pointer lights up while React shows its numbers in a tooltip.
 */
export class VaultScene extends AdminScene {
  constructor(container, { series, onHover, onTimelapse, ...options }) {
    super(container, { ...options, fov: 34 });
    this.onHover = onHover;
    this.onTimelapse = onTimelapse;
    this.timelapse = null; // { t, duration, playing } while replaying
    this.bars = [];
    this.hovered = -1;
    this.drag = null;
    this.yawOffset = 0;
    this.targetYawOffset = 0;

    this.scene.fog = new THREE.Fog(this.palette.background, 12, 26);
    this.#buildRoom();
    this.#bindDrag();
    this.setSeries(series);
    this.#frameCamera();
    this.begin();
  }

  #buildRoom() {
    const p = this.palette;
    // the floor: dark and glossy; a mirrored copy of the bars fakes the reflection cheaply
    this.floorMat = this.track(
      new THREE.MeshStandardMaterial({ color: p.floor, roughness: 0.85, metalness: 0, envMapIntensity: 0.08 })
    );
    const floor = new THREE.Mesh(this.track(new THREE.PlaneGeometry(60, 30)), this.floorMat);
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);

    // a fine gold line along the front edge of the bars: the "counter" they stand on
    this.edgeMat = this.track(new THREE.MeshBasicMaterial({ color: p.goldDeep, transparent: true, opacity: 0.6 }));
    this.edge = new THREE.Mesh(this.track(new THREE.BoxGeometry(1, 0.01, 0.02)), this.edgeMat);
    this.edge.position.set(0, 0.006, 0.42);
    this.scene.add(this.edge);

    this.key = new THREE.SpotLight(0xfff1d6, 150, 40, Math.PI / 6, 0.7, 1.6);
    this.key.position.set(-4, 11, 8);
    this.key.target.position.set(0, 1.2, 0);
    this.rim = new THREE.PointLight(p.goldBright, 40, 22, 1.8);
    this.rim.position.set(6, 4, -5);
    this.scene.add(this.key, this.key.target, this.rim);

    this.barGeometry = this.track(new THREE.BoxGeometry(1, 1, 1));
    this.barGeometry.translate(0, 0.5, 0); // grows up from the floor
    this.barMat = this.track(
      new THREE.MeshStandardMaterial({
        color: p.gold,
        metalness: 0.85,
        roughness: 0.28,
        emissive: p.goldDeep,
        emissiveIntensity: 0.2,
      })
    );
    this.hotMat = this.track(
      new THREE.MeshStandardMaterial({
        color: p.goldBright,
        metalness: 0.75,
        roughness: 0.22,
        emissive: p.gold,
        emissiveIntensity: 0.55,
      })
    );
    this.reflectMat = this.track(
      new THREE.MeshBasicMaterial({ color: p.gold, transparent: true, opacity: p.reflection, depthWrite: false })
    );
  }

  applyTheme(p) {
    this.floorMat.color.set(p.floor);
    this.edgeMat.color.set(p.goldDeep);
    this.rim.color.set(p.goldBright);
    this.barMat.color.set(p.gold);
    this.barMat.emissive.set(p.goldDeep);
    this.hotMat.color.set(p.goldBright);
    this.hotMat.emissive.set(p.gold);
    this.reflectMat.color.set(p.gold);
    this.reflectMat.opacity = p.reflection;
  }

  /** New data (another range): old bars sink away, the new ones rise. */
  setSeries(series = []) {
    if (this.timelapse) {
      this.timelapse = null;
      this.onTimelapse?.(null);
    }
    for (const bar of this.bars) {
      this.scene.remove(bar.mesh, bar.mirror);
    }
    const spacing = Math.min(0.62, WIDTH_UNITS / Math.max(series.length, 1));
    this.spacing = spacing;
    const width = spacing * 0.72;
    this.layout = vaultBars(series, { spacing, maxHeight: 3.4 });
    this.bars = this.layout.map((day, i) => {
      const mesh = new THREE.Mesh(this.barGeometry, this.barMat);
      mesh.position.set(day.x, 0, 0);
      mesh.scale.set(width, 0.0001, width);
      mesh.userData.index = i;
      const mirror = new THREE.Mesh(this.barGeometry, this.reflectMat);
      mirror.position.set(day.x, 0, 0);
      mirror.scale.set(width, -0.0001, width);
      this.scene.add(mesh, mirror);
      return { mesh, mirror, day, delay: this.reducedMotion ? 0 : i * STAGGER_S * Math.min(1, 30 / series.length), width };
    });
    this.edge.scale.x = Math.max(1, series.length * spacing + 0.4);
    this.riseStart = this.elapsed;
    this.hovered = -1;
    if (this.distance) this.#frameCamera();
    this.wake();
  }

  #frameCamera() {
    const { clientWidth: w, clientHeight: h } = this.container;
    const aspect = w / h || 1.6;
    const row = (this.layout?.length ?? 30) * (this.spacing ?? 0.6);
    // just far enough that the whole row (plus a margin) fits the width
    const tanH = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * aspect;
    this.distance = THREE.MathUtils.clamp((row / 2 + 0.8) / tanH, 6, 24);
    this.camera.position.set(0, CAMERA_Y, this.distance);
    this.camera.lookAt(0, LOOK_Y, 0);
  }

  resized() {
    this.#frameCamera();
  }

  #bindDrag() {
    const el = this.renderer.domElement;
    this.onDown = (event) => {
      if (event.pointerType === 'touch') return; // phones scroll; the drift is enough there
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
      this.targetYawOffset = THREE.MathUtils.clamp(this.drag.start - dx * 1.6, -0.75, 0.75);
    }
    this.wake();
  }

  pointerLeft() {
    if (this.hovered !== -1) {
      this.#setHovered(-1);
      this.onHover?.(null);
    }
    this.wake();
  }

  #setHovered(index) {
    if (this.hovered === index) return;
    if (this.hovered !== -1) this.bars[this.hovered].mesh.material = this.barMat;
    this.hovered = index;
    if (index !== -1) this.bars[index].mesh.material = this.hotMat;
  }

  /* ---------- time-lapse: the period replayed day by day ---------- */

  /** Starts (or restarts) the replay: bars rise in calendar order while the camera glides along. */
  startTimelapse() {
    const days = this.bars.length;
    this.timelapse = { t: 0, duration: Math.min(18, Math.max(4, days * 0.22)), playing: true };
    this.focusX = this.bars[0]?.day.x ?? 0;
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

  /** Scrub to a point of the replay (0–1); pauses it. */
  seekTimelapse(progress) {
    if (!this.timelapse) this.startTimelapse();
    this.timelapse.t = THREE.MathUtils.clamp(progress, 0, 1) * this.timelapse.duration;
    this.timelapse.playing = false;
    this.#reportTimelapse();
    this.wake();
  }

  /** Back to the normal view: every bar up, the camera drifting again. */
  stopTimelapse() {
    this.timelapse = null;
    this.riseStart = this.elapsed - 10; // all bars already risen
    this.onTimelapse?.(null);
    this.wake();
  }

  #reportTimelapse() {
    const tl = this.timelapse;
    if (!tl) return;
    const shown = (tl.t / tl.duration) * this.bars.length;
    const index = Math.min(this.bars.length - 1, Math.max(0, Math.ceil(shown) - 1));
    this.onTimelapse?.({ progress: tl.t / tl.duration, index, playing: tl.playing, done: tl.t >= tl.duration });
  }

  #tickTimelapse(dt) {
    const tl = this.timelapse;
    if (tl.playing) {
      tl.t = Math.min(tl.duration, tl.t + dt);
      if (tl.t >= tl.duration) tl.playing = false;
    }
    const shown = (tl.t / tl.duration) * this.bars.length; // how many days are up (fractional)
    for (const [i, bar] of this.bars.entries()) {
      const k = THREE.MathUtils.clamp((shown - i) * 1.6, 0, 1);
      const h = Math.max(0.0001, bar.day.height * (k < 1 ? easeOutBack(k) : 1));
      bar.mesh.scale.y = h;
      bar.mirror.scale.y = -h * 0.55;
      bar.mesh.material = k > 0 && k < 1 && bar.day.sales > 0 ? this.hotMat : this.barMat;
    }
    // the camera glides along the row, close in, following the newest day
    const current = this.bars[Math.min(this.bars.length - 1, Math.floor(shown))];
    const target = current?.day.x ?? 0;
    this.focusX += (target - this.focusX) * Math.min(1, dt * 2.5);
    const near = Math.max(6, this.distance * 0.55);
    this.camera.position.set(this.focusX + near * 0.35, CAMERA_Y * 0.85, near);
    this.camera.lookAt(this.focusX, LOOK_Y * 0.9, 0);
    this.#reportTimelapse();
    return tl.playing || Math.abs(target - this.focusX) > 0.01;
  }

  tick(dt, t) {
    if (this.timelapse) return this.#tickTimelapse(dt) || this.pointer.inside || !this.reducedMotion;

    let animating = false;

    // bars rise, one after another
    for (const bar of this.bars) {
      const progress = THREE.MathUtils.clamp((t - this.riseStart - bar.delay) / RISE_S, 0, 1);
      const eased = this.reducedMotion ? 1 : bar.day.height > 0.1 ? easeOutBack(progress) : easeOutCubic(progress);
      const h = Math.max(0.0001, bar.day.height * eased);
      bar.mesh.scale.y = h;
      bar.mirror.scale.y = -h * 0.55;
      if (progress < 1) animating = true;
    }

    // the camera drifts gently, and follows a drag
    this.yawOffset += (this.targetYawOffset - this.yawOffset) * Math.min(1, dt * 6);
    const drift = this.reducedMotion ? 0 : Math.sin(t * 0.12) * 0.16;
    const yaw = drift + this.yawOffset;
    const lift = this.pointer.inside && !this.reducedMotion ? this.pointer.y * 0.5 : 0;
    this.camera.position.set(Math.sin(yaw) * this.distance, CAMERA_Y + lift, Math.cos(yaw) * this.distance);
    this.camera.lookAt(0, LOOK_Y, 0);
    if (Math.abs(this.targetYawOffset - this.yawOffset) > 0.001) animating = true;

    // hover → highlight + tooltip position
    if (this.pointer.inside && !this.drag) {
      const hit = this.pick(this.bars.map((b) => b.mesh))[0];
      const index = hit ? hit.object.userData.index : -1;
      this.#setHovered(index);
      if (index !== -1) {
        const bar = this.bars[index];
        const top = new THREE.Vector3(bar.day.x, bar.mesh.scale.y, 0);
        this.onHover?.({ index, day: bar.day, ...this.toScreen(top) });
      } else {
        this.onHover?.(null);
      }
    }

    // with reduced motion, stop drawing once everything has settled
    return this.reducedMotion ? animating || this.pointer.inside : true;
  }

  beforeDispose() {
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.onDown);
    el.removeEventListener('pointerup', this.onUp);
    el.removeEventListener('pointercancel', this.onUp);
  }
}
