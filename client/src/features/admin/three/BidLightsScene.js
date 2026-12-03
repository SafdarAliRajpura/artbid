import * as THREE from 'three';
import { AdminScene, canvasTexture, easeOutCubic } from './base';
import { DAY_SHORT, lightGrid, lightRadius, nearestLight } from '../adminMath';

const GRID = lightGrid({ dx: 0.6, dz: 0.72 });
const COUNT = GRID.cols * GRID.rows;
const LIFT = 0.32; // how far a hovered light rises
const INTRO_S = 1.6;
/** The area the camera keeps in view: the grid, the day names on the left, the hours in front. */
const BOX = {
  left: GRID.x0 - 1.2,
  right: GRID.x0 + (GRID.cols - 1) * GRID.dx + 0.35,
  back: GRID.z0 - 0.35,
  front: GRID.z0 + (GRID.rows - 1) * GRID.dz + 0.85,
};
const SANS = '"Inter Variable", Inter, system-ui, sans-serif';
const HOURS = { 0: '12 am', 3: '3 am', 6: '6 am', 9: '9 am', 12: '12 pm', 15: '3 pm', 18: '6 pm', 21: '9 pm' };
const hourName = (h) => (h === 0 ? '12 am' : h === 12 ? '12 pm' : h < 12 ? `${h} am` : `${h - 12} pm`);

/** Per theme: warm glowing lights on black glass at night, gold beads on cream paper by day. */
const LOOK = {
  night: {
    floor: 0x0e0d10,
    empty: '#3a3328',
    low: '#7a5418',
    high: '#fff1c8',
    glow: 2.6, // brightness of the busiest light
    halo: 0.9,
    pool: 0.55,
    additive: true,
    label: '#a89f8e',
    labelLit: '#f3e2b4',
    guide: 0xe9cf8f,
  },
  day: {
    floor: 0xf1ebdf,
    empty: '#d6ccb8',
    low: '#c9a25a',
    high: '#7a5410',
    glow: 1,
    halo: 0.32,
    pool: 0.22,
    additive: false,
    label: '#7a7062',
    labelLit: '#3a2c12',
    guide: 0xb08a3a,
  },
};

/** Soft round glows drawn as points, one draw call for all 168; `squash` flattens them onto the floor. */
function glowMaterial(squash) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { scale: { value: 500 }, squash: { value: squash } },
    vertexShader: /* glsl */ `
      attribute float size;
      attribute vec3 tint;
      attribute float alpha;
      uniform float scale;
      varying vec3 vTint;
      varying float vAlpha;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size * scale / -mv.z;
        gl_Position = projectionMatrix * mv;
        vTint = tint;
        vAlpha = alpha;
      }`,
    fragmentShader: /* glsl */ `
      uniform float squash;
      varying vec3 vTint;
      varying float vAlpha;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        p.y *= squash;
        float d = length(p) * 2.0;
        float a = 1.0 - smoothstep(0.0, 1.0, d);
        gl_FragColor = vec4(vTint, a * a * vAlpha);
      }`,
  });
}

/**
 * "When people bid" as a week of lights: days down the side, hours along the front, one light per
 * hour of the week. The more bids, the bigger and brighter it glows; empty hours are faint dots.
 * Hover a light and it rises, its row and column light up, and the page shows its numbers. The
 * busiest hour breathes, a live bid sparks its light, and a drag turns the table a little.
 */
export class BidLightsScene extends AdminScene {
  constructor(container, { heatmap, onHover, ...options }) {
    super(container, { ...options, fov: 24 });
    this.onHover = onHover;
    this.look = LOOK[this.theme];
    this.yaw = 0;
    this.targetYaw = 0;
    this.hovered = -1;
    this.lift = new Float32Array(COUNT);
    this.flares = new Map();
    this.#build();
    this.setData(heatmap);
    this.#bindDrag();
    this.#frame();
    document.fonts?.ready.then(() => {
      if (this.disposed) return;
      this.#drawLabels();
      this.wake();
    });
    this.begin();
  }

  /* ---------- building ---------- */

  #build() {
    // the table: black glass at night, paper by day
    this.floorMat = this.track(
      new THREE.MeshStandardMaterial({ color: this.look.floor, roughness: 0.55, metalness: 0.1 })
    );
    const floorGeo = this.track(new THREE.PlaneGeometry(60, 30));
    floorGeo.rotateX(-Math.PI / 2);
    this.floor = new THREE.Mesh(floorGeo, this.floorMat);
    this.scene.add(this.floor);
    this.scene.fog = new THREE.Fog(this.palette.background, 16, 30);

    // the lights
    this.beadGeo = this.track(new THREE.SphereGeometry(1, 24, 16));
    this.nightMat = this.track(new THREE.MeshBasicMaterial());
    this.dayMat = this.track(new THREE.MeshStandardMaterial({ metalness: 0.75, roughness: 0.3 }));
    this.beads = new THREE.InstancedMesh(this.beadGeo, this.theme === 'day' ? this.dayMat : this.nightMat, COUNT);
    this.beads.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 3), 3);
    this.scene.add(this.beads);

    // their glow in the air, and on the table beneath
    const glow = (squash) => {
      const geo = this.track(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
      geo.setAttribute('size', new THREE.BufferAttribute(new Float32Array(COUNT), 1));
      geo.setAttribute('tint', new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
      geo.setAttribute('alpha', new THREE.BufferAttribute(new Float32Array(COUNT), 1));
      const points = new THREE.Points(geo, this.track(glowMaterial(squash)));
      points.frustumCulled = false;
      this.scene.add(points);
      return points;
    };
    this.halos = glow(1);
    this.pools = glow(2.4);
    this.pools.renderOrder = -1;

    // the hovered light's thread, and its row and column picked out on the table
    this.threadMat = this.track(new THREE.LineBasicMaterial({ color: this.look.guide, transparent: true, opacity: 0 }));
    this.thread = new THREE.Line(
      this.track(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)])),
      this.threadMat
    );
    this.scene.add(this.thread);
    const strip = (w, d) => {
      const geo = this.track(new THREE.PlaneGeometry(w, d));
      geo.rotateX(-Math.PI / 2);
      const mat = this.track(
        new THREE.MeshBasicMaterial({ color: this.look.guide, transparent: true, opacity: 0, depthWrite: false })
      );
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.y = 0.004;
      this.scene.add(mesh);
      return mesh;
    };
    const width = (GRID.cols - 1) * GRID.dx + 0.6;
    const depth = (GRID.rows - 1) * GRID.dz + 0.6;
    this.rowStrip = strip(width, 0.015);
    this.colStrip = strip(0.015, depth);

    // labels: days down the left, hours along the front
    this.dayLabels = DAY_SHORT.map((day, i) => {
      const label = this.#makeLabel(day, 'right');
      const { z } = GRID.at(i, 0);
      label.sprite.position.set(GRID.x0 - 0.55, 0.06, z);
      return label;
    });
    this.hourLabels = Object.entries(HOURS).map(([hour, text]) => {
      const label = this.#makeLabel(text, 'center');
      const { x } = GRID.at(GRID.rows - 1, Number(hour));
      label.sprite.position.set(x, 0.06, GRID.z0 + (GRID.rows - 1) * GRID.dz + 0.62);
      return { ...label, hour: Number(hour) };
    });
    // the hovered hour's own label, when it falls between the marked ones
    this.hourTag = this.#makeLabel('', 'center');
    this.hourTag.sprite.visible = false;
    this.#drawLabels();

    this.key = new THREE.DirectionalLight(0xfff1d6, 1.2);
    this.key.position.set(-4, 8, 6);
    this.scene.add(this.key);
  }

  #makeLabel(text, align) {
    const tex = canvasTexture(256, 64);
    const mat = this.track(new THREE.SpriteMaterial({ map: tex.texture, transparent: true, depthWrite: false }));
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(2, 0.5, 1);
    sprite.center.set(align === 'right' ? 1 : 0.5, 0.5);
    this.scene.add(sprite);
    return { tex, mat, sprite, text, align, lit: false };
  }

  #drawLabel(label) {
    label.tex.redraw((ctx, c) => {
      ctx.fillStyle = label.lit ? this.look.labelLit : this.look.label;
      ctx.font = `${label.lit ? 700 : 600} 30px ${SANS}`;
      ctx.textAlign = label.align === 'right' ? 'right' : 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label.text, label.align === 'right' ? c.width - 6 : c.width / 2, c.height / 2);
    });
  }

  #drawLabels() {
    [...this.dayLabels, ...this.hourLabels, this.hourTag].forEach((l) => this.#drawLabel(l));
  }

  /* ---------- data ---------- */

  /** New numbers: the lights come on again, sweeping left to right through the day. */
  setData(heatmap) {
    this.grid = heatmap.grid.map((row) => [...row]);
    this.introStart = this.elapsed;
    this.#rescale();
    this.wake();
  }

  /** A live bid: its light sparks and grows. */
  bump(day, hour) {
    if (!this.grid) return;
    this.grid[day][hour] += 1;
    this.flares.set(day * 24 + hour, this.elapsed);
    this.#rescale();
    this.wake();
  }

  #rescale() {
    this.max = Math.max(0, ...this.grid.flat());
    const empty = new THREE.Color(this.look.empty);
    const low = new THREE.Color(this.look.low);
    const high = new THREE.Color(this.look.high);
    this.cells = [];
    let busiest = -1;
    for (let k = 0; k < COUNT; k += 1) {
      const day = Math.floor(k / 24);
      const hour = k % 24;
      const count = this.grid[day][hour];
      const v = this.max ? Math.sqrt(count / this.max) : 0;
      const color = count ? low.clone().lerp(high, v) : empty.clone();
      this.cells.push({ day, hour, count, v, radius: lightRadius(count, this.max), color, ...GRID.at(day, hour) });
      if (count && (busiest < 0 || count > this.cells[busiest].count)) busiest = k;
    }
    this.busiest = busiest;
    this.dirty = true;
  }

  /* ---------- theme, size, input ---------- */

  applyTheme() {
    this.look = LOOK[this.theme];
    this.floorMat.color.set(this.look.floor);
    this.scene.fog.color.set(this.palette.background);
    this.beads.material = this.theme === 'day' ? this.dayMat : this.nightMat;
    this.threadMat.color.set(this.look.guide);
    this.rowStrip.material.color.set(this.look.guide);
    this.colStrip.material.color.set(this.look.guide);
    const blending = this.look.additive ? THREE.AdditiveBlending : THREE.NormalBlending;
    [this.halos, this.pools].forEach((p) => {
      p.material.blending = blending;
      p.material.needsUpdate = true;
    });
    this.#rescale();
    this.#drawLabels();
  }

  resized() {
    this.#frame();
  }

  /** Just far enough back that the grid and its labels fit the panel, whatever its shape. */
  #frame() {
    const corners = [];
    for (const x of [BOX.left, BOX.right])
      for (const z of [BOX.back, BOX.front]) for (const y of [0, 0.5]) corners.push(new THREE.Vector3(x, y, z));
    let near = 3;
    let far = 90;
    for (let i = 0; i < 24; i += 1) {
      const dist = (near + far) / 2;
      this.#placeCamera(0, dist);
      const fits = corners.every((p) => {
        const v = p.clone().project(this.camera);
        return Math.abs(v.x) <= 0.95 && Math.abs(v.y) <= 0.9;
      });
      if (fits) far = dist;
      else near = dist;
    }
    this.dist = far;
    const tanV = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const scale = this.renderer.getDrawingBufferSize(new THREE.Vector2()).y / (2 * tanV);
    this.halos.material.uniforms.scale.value = scale;
    this.pools.material.uniforms.scale.value = scale;
  }

  #placeCamera(yaw, dist) {
    const pitch = 0.88;
    const cx = (BOX.left + BOX.right) / 2;
    const cz = (BOX.back + BOX.front) / 2;
    this.camera.position.set(
      cx + Math.sin(yaw) * Math.cos(pitch) * dist,
      Math.sin(pitch) * dist,
      cz + Math.cos(yaw) * Math.cos(pitch) * dist
    );
    this.camera.lookAt(cx, 0, cz);
    this.camera.updateMatrixWorld();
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
        this.drag.start - ((event.clientX - this.drag.x) / this.container.clientWidth) * 1.4,
        -0.4,
        0.4
      );
    this.wake();
  }

  pointerLeft() {
    this.#setHover(-1);
    this.onHover?.(null);
    this.lastReport = null;
  }

  #setHover(k) {
    if (k === this.hovered) return;
    const was = this.hovered;
    this.hovered = k;
    const mark = (index, on) => {
      if (index < 0) return;
      const { day, hour } = this.cells[index];
      const dayLabel = this.dayLabels[day];
      dayLabel.lit = on;
      this.#drawLabel(dayLabel);
      const marked = this.hourLabels.find((l) => l.hour === hour);
      if (marked) {
        marked.lit = on;
        this.#drawLabel(marked);
      }
    };
    mark(was, false);
    mark(k, true);
    // an hour without its own label gets a temporary one
    const cell = k >= 0 ? this.cells[k] : null;
    const tagged = cell && !(cell.hour in HOURS);
    this.hourTag.sprite.visible = Boolean(tagged);
    if (tagged) {
      this.hourTag.text = hourName(cell.hour);
      this.hourTag.lit = true;
      this.#drawLabel(this.hourTag);
      this.hourTag.sprite.position.set(cell.x, 0.06, GRID.z0 + (GRID.rows - 1) * GRID.dz + 0.62);
      this.hourLabels.forEach((l) => (l.sprite.visible = Math.abs(l.hour - cell.hour) > 1));
    } else this.hourLabels.forEach((l) => (l.sprite.visible = true));
    if (cell) {
      this.rowStrip.position.set(0, 0.004, cell.z);
      this.colStrip.position.set(cell.x, 0.004, 0);
    }
  }

  /* ---------- every frame ---------- */

  tick(dt, t) {
    let animating = false;
    const intro = this.reducedMotion ? 9 : (t - this.introStart) / INTRO_S;
    if (intro < 1.6) animating = true;

    // camera: a gentle sway, the pointer leans it, a drag turns it
    this.yaw += (this.targetYaw - this.yaw) * Math.min(1, dt * 5);
    const sway = this.reducedMotion ? 0 : Math.sin(t * 0.1) * 0.05;
    const lean = this.pointer.inside && !this.reducedMotion && !this.drag ? this.pointer.x * 0.04 : 0;
    const yaw = this.yaw + sway + lean;
    this.#placeCamera(yaw, this.dist);

    // which light is under the pointer
    let cell = null;
    if (this.pointer.inside && !this.drag) {
      const hit = this.pick([this.floor])[0];
      if (hit) cell = nearestLight(GRID, hit.point.x, hit.point.z);
    }
    if (!this.drag) this.#setHover(cell ? cell.day * 24 + cell.hour : -1);

    let lifting = false;
    for (let k = 0; k < COUNT; k += 1) {
      const goal = k === this.hovered ? 1 : 0;
      if (Math.abs(goal - this.lift[k]) > 0.001) {
        this.lift[k] = this.reducedMotion ? goal : this.lift[k] + (goal - this.lift[k]) * Math.min(1, dt * 10);
        lifting = true;
      }
    }
    let flaring = false;
    for (const [k, start] of this.flares) {
      if (t - start > 1.6) this.flares.delete(k);
      else flaring = true;
    }
    const breathing = this.busiest >= 0 && !this.reducedMotion;

    if (animating || lifting || flaring || breathing || this.dirty) {
      this.#place(intro, t);
      this.dirty = false;
    }

    // the hovered light's thread and guides fade in
    const k = this.hovered;
    const show = k >= 0 ? 1 : 0;
    const guide = this.rowStrip.material;
    guide.opacity += ((show ? 0.35 : 0) - guide.opacity) * Math.min(1, dt * 10);
    this.colStrip.material.opacity = guide.opacity;
    this.threadMat.opacity = guide.opacity * 2;
    if (k >= 0) {
      const c = this.cells[k];
      const top = c.radius + 0.02 + easeOutCubic(this.lift[k]) * LIFT;
      const pos = this.thread.geometry.attributes.position;
      pos.setXYZ(0, c.x, 0, c.z);
      pos.setXYZ(1, c.x, top - c.radius, c.z);
      pos.needsUpdate = true;
    }

    this.#report(cell);
    return this.reducedMotion ? animating || lifting || flaring || this.pointer.inside : true;
  }

  /** Sizes, heights, colours and glows of every light for this frame. */
  #place(intro, t) {
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    const white = new THREE.Color(1, 0.97, 0.9);
    const halo = this.halos.geometry.attributes;
    const pool = this.pools.geometry.attributes;
    const night = this.look.additive;
    for (let k = 0; k < COUNT; k += 1) {
      const cell = this.cells[k];
      // the lights come on left to right, a little later for each day
      const on = THREE.MathUtils.clamp((intro - (cell.hour / 24) * 0.75 - cell.day * 0.02) / 0.25, 0, 1);
      const grow = easeOutCubic(on);
      const lift = easeOutCubic(this.lift[k]);
      const flare = this.flares.has(k) ? (1 - (t - this.flares.get(k)) / 1.6) ** 2 : 0;
      const breathe = k === this.busiest && !this.reducedMotion ? 0.5 + 0.5 * Math.sin(t * 2.2) : 0;
      const r = cell.radius * (0.3 + 0.7 * grow) * (1 + lift * 0.25 + flare * 0.6);
      const y = r + 0.02 + lift * LIFT;
      m.makeScale(r, r, r).setPosition(cell.x, y, cell.z);
      this.beads.setMatrixAt(k, m);

      const bright = night ? (cell.count ? 0.55 + (this.look.glow - 0.55) * cell.v * cell.v : 0.6) : 1;
      c.copy(cell.color).multiplyScalar(bright * (0.25 + 0.75 * on));
      if (lift || flare) c.lerp(white, Math.min(0.7, lift * 0.35 + flare * 0.6));
      this.beads.setColorAt(k, c);

      // glows only for hours that had bids
      const glow = cell.count
        ? on * (0.12 + 0.88 * cell.v * cell.v) * (1 + lift * 0.6 + flare * 1.5 + breathe * 0.35)
        : 0;
      const tint = cell.color.clone().convertLinearToSRGB(); // the glow shader writes display colour
      halo.position.setXYZ(k, cell.x, y, cell.z);
      halo.size.setX(k, r * (night ? 7 : 4.5));
      halo.tint.setXYZ(k, tint.r, tint.g, tint.b);
      halo.alpha.setX(k, glow * this.look.halo);
      pool.position.setXYZ(k, cell.x, 0.01, cell.z);
      pool.size.setX(k, r * 9 * (1 + lift * 0.3));
      pool.tint.setXYZ(k, tint.r, tint.g, tint.b);
      pool.alpha.setX(k, glow * this.look.pool * (1 - lift * 0.4));
    }
    this.beads.instanceMatrix.needsUpdate = true;
    this.beads.instanceColor.needsUpdate = true;
    for (const attrs of [halo, pool]) {
      attrs.position.needsUpdate = true;
      attrs.size.needsUpdate = true;
      attrs.tint.needsUpdate = true;
      attrs.alpha.needsUpdate = true;
    }
  }

  /** Tells the page which light is hovered, and where its tooltip goes (just above it). */
  #report(cell) {
    if (!cell) {
      if (this.lastReport) this.onHover?.(null);
      this.lastReport = null;
      return;
    }
    const k = cell.day * 24 + cell.hour;
    const c = this.cells[k];
    const top = c.radius * 2 + 0.06 + easeOutCubic(this.lift[k]) * LIFT;
    const screen = this.toScreen(new THREE.Vector3(c.x, top, c.z));
    const last = this.lastReport;
    if (last && last.k === k && Math.abs(last.x - screen.x) < 0.5 && Math.abs(last.y - screen.y) < 0.5) return;
    this.lastReport = { k, ...screen };
    this.onHover?.({ day: c.day, hour: c.hour, count: c.count, ...screen });
  }

  beforeDispose() {
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.onDown);
    el.removeEventListener('pointerup', this.onUp);
    el.removeEventListener('pointercancel', this.onUp);
    [...this.dayLabels, ...this.hourLabels, this.hourTag].forEach((l) => l.tex.texture.dispose());
  }
}
