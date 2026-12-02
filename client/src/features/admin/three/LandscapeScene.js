import * as THREE from 'three';
import { AdminScene, canvasTexture, easeOutCubic } from './base';
import { DAY_SHORT, terrainHeight } from '../adminMath';

const W = 16; // 24 hours across
const D = 6; // 7 days deep
const SEG_U = 96;
const SEG_V = 30;
const PEAK = 2.6;

/**
 * "When people bid": a 3D landscape of 7 days × 24 hours (Indian time). Busy hours rise into
 * gold peaks, quiet ones lie flat and dark. The camera glides over it (drag to turn it), hover
 * a spot for its numbers, and a live bid lifts its hour with a glint.
 */
export class LandscapeScene extends AdminScene {
  constructor(container, { heatmap, onHover, ...options }) {
    super(container, { ...options, fov: 40 });
    this.onHover = onHover;
    this.scene.fog = new THREE.Fog(this.palette.background, 18, 34);
    this.yaw = 0;
    this.targetYaw = 0;
    this.#build();
    this.setData(heatmap);
    this.#bindDrag();
    this.begin();
  }

  #build() {
    const p = this.palette;
    this.geometry = this.track(new THREE.PlaneGeometry(W, D, SEG_U, SEG_V));
    this.geometry.rotateX(-Math.PI / 2);
    this.base = Float32Array.from(this.geometry.attributes.position.array);
    this.colors = new Float32Array(this.geometry.attributes.position.count * 3);
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    this.material = this.track(
      new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.42, flatShading: false })
    );
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.scene.add(this.mesh);
    // a fine gold grid floating just above, like contour lines
    this.wireMat = this.track(
      new THREE.MeshBasicMaterial({ color: p.goldBright, wireframe: true, transparent: true, opacity: 0.08 })
    );
    this.wire = new THREE.Mesh(this.geometry, this.wireMat);
    this.wire.position.y = 0.005;
    this.scene.add(this.wire);

    this.key = new THREE.DirectionalLight(0xfff1d6, 1.6);
    this.key.position.set(-6, 9, 6);
    this.rim = new THREE.PointLight(p.goldBright, 30, 30, 1.6);
    this.rim.position.set(6, 4, -6);
    this.glint = new THREE.PointLight(0xffe7b0, 0, 6, 1.6);
    this.scene.add(this.key, this.rim, this.glint);

    // day names along the side, hours along the front
    this.labels = new THREE.Group();
    this.scene.add(this.labels);
    this.#labels();
  }

  #label(text, size = 0.5, color = this.palette.subtle) {
    const { texture } = canvasTexture(256, 64, (ctx, c) => {
      ctx.fillStyle = color;
      ctx.font = '600 34px "Inter Variable", Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, c.width / 2, c.height / 2);
    });
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
    sprite.scale.set(size * 4, size, 1);
    return sprite;
  }

  #labels() {
    this.labels.clear();
    DAY_SHORT.forEach((day, i) => {
      const s = this.#label(day, 0.42);
      s.position.set(-W / 2 - 0.9, 0.1, -D / 2 + (i / 6) * D);
      this.labels.add(s);
    });
    for (const h of [0, 6, 12, 18]) {
      const s = this.#label(h === 0 ? '12 am' : h === 12 ? '12 pm' : h < 12 ? `${h} am` : `${h - 12} pm`, 0.4);
      s.position.set(-W / 2 + (h / 24) * W, 0.1, D / 2 + 0.7);
      this.labels.add(s);
    }
  }

  applyTheme() {
    this.wireMat.color.set(this.palette.goldBright);
    this.rim.color.set(this.palette.goldBright);
    this.#labels();
    this.#paint(1);
  }

  /** New numbers: the land rises from flat into its new shape. */
  setData(heatmap) {
    this.grid = heatmap.grid.map((row) => [...row]);
    this.max = Math.max(1, heatmap.max);
    this.riseStart = this.elapsed;
    this.wake();
  }

  /** A live bid: its hour rises a little, with a glint of light. */
  bump(day, hour) {
    if (!this.grid) return;
    this.grid[day][hour] += 1;
    this.max = Math.max(this.max, this.grid[day][hour]);
    const x = -W / 2 + ((hour + 0.5) / 24) * W;
    const z = -D / 2 + (day / 6) * D;
    this.glint.position.set(x, PEAK * (this.grid[day][hour] / this.max) + 0.8, z);
    this.glintAt = this.elapsed;
    this.riseStart = this.elapsed - 10; // no re-rise, just repaint
    this.#paint(1);
    this.wake();
  }

  /** Writes the heights (scaled by k, 0–1) and colours into the mesh. */
  #paint(k) {
    const pos = this.geometry.attributes.position.array;
    const low = new THREE.Color(this.theme === 'day' ? 0xd9cfbd : 0x1a1714);
    const mid = new THREE.Color(this.palette.goldDeep);
    const high = new THREE.Color(this.palette.goldBright);
    const c = new THREE.Color();
    for (let i = 0; i < pos.length / 3; i += 1) {
      const bx = this.base[i * 3];
      const bz = this.base[i * 3 + 2];
      const u = ((bx + W / 2) / W) * 24;
      const v = ((bz + D / 2) / D) * 6;
      const h = terrainHeight(this.grid, this.max, u, v);
      pos[i * 3 + 1] = h * PEAK * k;
      if (h < 0.5) c.copy(low).lerp(mid, h * 2);
      else c.copy(mid).lerp(high, (h - 0.5) * 2);
      this.colors[i * 3] = c.r;
      this.colors[i * 3 + 1] = c.g;
      this.colors[i * 3 + 2] = c.b;
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
    this.geometry.computeVertexNormals();
  }

  #bindDrag() {
    const el = this.renderer.domElement;
    this.onDown = (event) => {
      if (event.pointerType === 'touch') return;
      this.drag = { x: event.clientX, start: this.targetYaw };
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
    if (this.drag)
      this.targetYaw = THREE.MathUtils.clamp(
        this.drag.start - ((event.clientX - this.drag.x) / this.container.clientWidth) * 2,
        -0.9,
        0.9
      );
    this.wake();
  }

  pointerLeft() {
    this.onHover?.(null);
  }

  tick(dt, t) {
    let animating = false;
    const rise = this.reducedMotion ? 1 : easeOutCubic(THREE.MathUtils.clamp((t - this.riseStart) / 1.4, 0, 1));
    if (rise < 1 || this.lastRise !== rise) {
      this.#paint(rise);
      this.lastRise = rise;
      if (rise < 1) animating = true;
    }
    const glint = this.glintAt != null ? Math.max(0, 1 - (t - this.glintAt) / 1.5) : 0;
    this.glint.intensity = glint * 25;
    if (glint > 0) animating = true;

    // the camera glides round slowly, and follows a drag
    this.yaw += (this.targetYaw - this.yaw) * Math.min(1, dt * 5);
    const drift = this.reducedMotion ? 0 : Math.sin(t * 0.09) * 0.35;
    const a = drift + this.yaw;
    const { clientWidth: w, clientHeight: h } = this.container;
    const dist = 13.5 / Math.min(1.4, Math.max(0.8, w / h / 1.6));
    this.camera.position.set(Math.sin(a) * dist, 7.2, Math.cos(a) * dist);
    this.camera.lookAt(0, 0.4, 0);

    // hover: which hour of which day is under the pointer
    if (this.pointer.inside && !this.drag) {
      const hit = this.pick([this.mesh])[0];
      if (hit) {
        const hour = THREE.MathUtils.clamp(Math.floor(((hit.point.x + W / 2) / W) * 24), 0, 23);
        const day = THREE.MathUtils.clamp(Math.round(((hit.point.z + D / 2) / D) * 6), 0, 6);
        this.onHover?.({ day, hour, count: this.grid[day][hour], ...this.toScreen(hit.point) });
      } else this.onHover?.(null);
    }
    return this.reducedMotion ? animating || this.pointer.inside : true;
  }

  beforeDispose() {
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.onDown);
    el.removeEventListener('pointerup', this.onUp);
    el.removeEventListener('pointercancel', this.onUp);
  }
}
