import * as THREE from 'three';
import { imageUrl } from '@/lib/images';
import { AdminScene, canvasTexture, easeOutBack, easeOutCubic } from './base';
import { floorLayout, heat } from '../adminMath';

const PLINTH_H = 1.05;
const PLINTH_W = 0.9;
const ART_MAX = 1.15; // longest side of an artwork, in scene units
const PULSE_S = 1.6;
const RISE = 1.25; // each row further back stands one step higher, like gallery seating
const MAX_PULSES = 24;

/** The steps: between the floor and the plinths, so they read as a stand without stealing the eye. */
const stepColor = (p) =>
  p.plinth > p.floor // day: plinths are paler than the floor, so the step goes a shade darker instead
    ? new THREE.Color(p.floor).lerp(new THREE.Color(p.goldDeep), 0.5)
    : new THREE.Color(p.floor).lerp(new THREE.Color(p.plinth), 0.45);
const formatINR = (n) => `₹${Number(n ?? 0).toLocaleString('en-IN')}`;

/**
 * "Live floor": every live auction is an artwork on a lit plinth. A bid sends a ring of gold
 * light up the plinth and rolls the price above it; the lot closest to its finish glows warmest;
 * when an auction ends its light dims and a SOLD tag drops onto it. Click a lot to open it.
 * State is pushed in from React: setLots(), bid(), end().
 */
export class LiveFloorScene extends AdminScene {
  constructor(container, { lots, now = () => Date.now(), onSelect, onHover, ...options }) {
    super(container, { ...options, fov: 42 });
    this.now = now;
    this.onSelect = onSelect;
    this.onHover = onHover;
    this.lots = new Map(); // auctionId → { group, plinth, art, light, label, ... }
    this.pulses = [];
    this.tags = [];
    this.loader = new THREE.TextureLoader();
    this.loader.setCrossOrigin('anonymous');
    this.hoveredId = null;

    this.scene.fog = new THREE.Fog(this.palette.background, 10, 26);
    this.#buildRoom();
    this.#bindClick();
    this.setLots(lots);
    this.begin();
  }

  #buildRoom() {
    const p = this.palette;
    this.floorMat = this.track(
      new THREE.MeshStandardMaterial({ color: p.floor, roughness: 0.6, metalness: 0.1, envMapIntensity: 0.1 })
    );
    const floor = new THREE.Mesh(this.track(new THREE.CircleGeometry(22, 64)), this.floorMat);
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);

    this.wallMat = this.track(new THREE.MeshStandardMaterial({ color: p.wall, roughness: 0.95 }));
    const wall = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(15, 15, 9, 64, 1, true, Math.PI * 0.62, Math.PI * 0.76)),
      this.wallMat
    );
    wall.material.side = THREE.BackSide;
    wall.position.set(0, 4.5, 3);
    this.scene.add(wall);

    this.plinthMat = this.track(
      new THREE.MeshStandardMaterial({ color: p.plinth, roughness: 0.75, metalness: 0, envMapIntensity: 0.4 })
    );
    this.stepMat = this.track(
      new THREE.MeshStandardMaterial({ color: stepColor(p), roughness: 0.7, metalness: 0.05, envMapIntensity: 0.2 })
    );
    this.plinthGeo = this.track(new THREE.BoxGeometry(PLINTH_W, PLINTH_H, PLINTH_W));
    this.plinthGeo.translate(0, PLINTH_H / 2, 0);
    this.frameMat = this.track(new THREE.MeshStandardMaterial({ color: p.gold, metalness: 0.85, roughness: 0.3 }));
    this.ringGeo = this.track(new THREE.TorusGeometry(PLINTH_W * 0.78, 0.022, 8, 48));
    this.ringGeo.rotateX(Math.PI / 2);
    this.poolGeo = this.track(new THREE.PlaneGeometry(2.6, 2.6));
    this.poolTexture = this.track(
      canvasTexture(128, 128, (ctx) => {
        const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.45, 'rgba(255,255,255,0.35)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 128, 128);
      }).texture
    );
    this.key = new THREE.DirectionalLight(0xfff1d6, 0.6);
    this.key.position.set(2, 8, 6);
    this.scene.add(this.key);
  }

  applyTheme(p) {
    this.stepMat.color.copy(stepColor(p));
    this.floorMat.color.set(p.floor);
    this.wallMat.color.set(p.wall);
    this.frameMat.color.set(p.gold);
    this.plinthMat.color.set(p.plinth);
    for (const lot of this.lots.values()) this.#drawLabel(lot);
  }

  /* ---------- lots ---------- */

  setLots(list = []) {
    const ids = new Set(list.map((l) => l.auctionId));
    for (const [id, lot] of this.lots) {
      if (!ids.has(id) && !lot.leaving) this.#remove(id);
    }
    this.compact = this.container.clientWidth < 640;
    const positions = floorLayout(list.length, this.#grid());
    list.forEach((data, i) => {
      const lot = this.lots.get(data.auctionId) ?? this.#create(data);
      lot.data = { ...lot.data, ...data };
      lot.target = { ...positions[i], y: positions[i].row * this.#rise() };
      this.#drawLabel(lot);
    });
    this.#buildSteps(positions);
    // with more than one row, smaller labels leave room between the rows
    const labelScale = list.length > this.#grid().perRow ? 0.8 : 1;
    for (const lot of this.lots.values()) {
      const [w, h] = this.compact ? [1.45, 0.46] : [1.9, 0.6];
      lot.sprite.scale.set(w * labelScale, h * labelScale, 1);
    }
    this.#frameCamera(list.length);
    this.wake();
  }

  #create(data) {
    const group = new THREE.Group();
    const plinth = new THREE.Mesh(this.plinthGeo, this.plinthMat);
    plinth.userData.auctionId = data.auctionId;
    group.add(plinth);

    // the artwork in a thin gold frame, standing on the plinth
    const aspect = data.image?.width && data.image?.height ? data.image.width / data.image.height : 0.8;
    const w = aspect >= 1 ? ART_MAX : ART_MAX * aspect;
    const h = aspect >= 1 ? ART_MAX / aspect : ART_MAX;
    const artMat = new THREE.MeshStandardMaterial({ color: 0x2a2620, roughness: 0.8 });
    const art = new THREE.Mesh(new THREE.PlaneGeometry(w, h), artMat);
    art.position.set(0, PLINTH_H + 0.08 + h / 2, 0.02);
    art.userData.auctionId = data.auctionId;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.05), this.frameMat);
    frame.position.set(0, art.position.y, -0.015);
    group.add(frame, art);
    if (data.image) {
      this.loader.load(imageUrl(data.image, 480), (texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        if (this.disposed) return texture.dispose();
        artMat.map = texture;
        artMat.color.set(0xffffff);
        artMat.needsUpdate = true;
        this.wake();
      });
    }

    // its own spotlight: cool when there's time, amber as the clock runs down
    const light = new THREE.SpotLight(0xffffff, 0, 9, Math.PI / 7, 0.55, 1.4);
    light.position.set(0, PLINTH_H + 4.2, 1.6);
    light.target = art;
    group.add(light);

    // price + clock above the frame
    const label = canvasTexture(512, 160);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: label.texture, transparent: true, depthWrite: false }));
    if (this.compact) sprite.scale.set(1.45, 0.46, 1);
    else sprite.scale.set(1.9, 0.6, 1);
    sprite.position.set(0, art.position.y + h / 2 + 0.42, 0);
    group.add(sprite);

    // a pool of light on the floor around the plinth
    const pool = new THREE.Mesh(
      this.poolGeo,
      new THREE.MeshBasicMaterial({ map: this.poolTexture, transparent: true, depthWrite: false, opacity: 0.55, color: 0xffe2b0 })
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.005;
    group.add(pool);

    group.scale.setScalar(0.001);
    this.scene.add(group);
    const lot = {
      group,
      plinth,
      art,
      light,
      label,
      sprite,
      pool,
      artHeight: h,
      data,
      born: this.elapsed,
      priceShown: data.currentPrice,
      flash: 0,
    };
    this.lots.set(data.auctionId, lot);
    return lot;
  }

  #drawLabel(lot) {
    const { text, subtle } = this.palette;
    const { currentPrice, bidCount, status } = lot.data;
    lot.label.redraw((ctx, canvas) => {
      ctx.textAlign = 'center';
      ctx.fillStyle = lot.flash > 0 ? '#e9cf8f' : text;
      ctx.font = '600 64px "Inter Variable", Inter, system-ui, sans-serif';
      ctx.fillText(formatINR(Math.round(lot.priceShown ?? currentPrice)), canvas.width / 2, 70);
      ctx.fillStyle = subtle;
      ctx.font = '500 34px "Inter Variable", Inter, system-ui, sans-serif';
      const sub =
        status === 'ended'
          ? bidCount > 0
            ? 'Sold'
            : 'No sale'
          : status === 'cancelled'
            ? 'Cancelled'
            : `${bidCount} bid${bidCount === 1 ? '' : 's'}`;
      ctx.fillText(sub, canvas.width / 2, 128);
    });
  }

  #remove(id) {
    const lot = this.lots.get(id);
    if (!lot) return;
    this.scene.remove(lot.group);
    lot.group.traverse((obj) => {
      if (obj.geometry && obj.geometry !== this.plinthGeo) obj.geometry.dispose();
      if (obj.material && obj.material !== this.plinthMat && obj.material !== this.frameMat) {
        obj.material.map?.dispose();
        obj.material.dispose();
      }
    });
    lot.label.texture.dispose();
    this.lots.delete(id);
  }

  /** Phones: up to 3 lots a row, closer together; wider screens: up to 5. */
  #grid() {
    // rows stand well apart, so the back row's price labels clear the front row's
    return this.compact ? { perRow: 3, spacing: 1.6, rowDepth: 3.2 } : { perRow: 5, spacing: 2.3, rowDepth: 3.6 };
  }

  #rise() {
    return this.compact ? RISE * 0.8 : RISE;
  }

  /** A step under each row behind the first, so the rows rise away from you like a stand. */
  #buildSteps(positions) {
    const rows = positions.reduce((n, p) => Math.max(n, p.row + 1), 0);
    this.steps ??= [];
    while (this.steps.length > Math.max(0, rows - 1)) {
      const step = this.steps.pop();
      this.scene.remove(step);
      step.geometry.dispose();
    }
    for (let row = 1; row < rows; row += 1) {
      const inRow = positions.filter((p) => p.row === row);
      const xs = inRow.map((p) => p.x);
      const zs = inRow.map((p) => p.z);
      const width = Math.max(...xs) - Math.min(...xs) + PLINTH_W * 3;
      const front = Math.max(...zs) + PLINTH_W * 1.1;
      const back = Math.min(...zs) - PLINTH_W * 1.6;
      const height = row * this.#rise();
      let step = this.steps[row - 1];
      if (!step) {
        step = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), this.stepMat);
        this.steps.push(step);
        this.scene.add(step);
      }
      step.scale.set(width, height, front - back);
      step.position.set((Math.max(...xs) + Math.min(...xs)) / 2, height / 2, (front + back) / 2);
    }
  }

  #frameCamera(count) {
    const { clientWidth: w, clientHeight: h } = this.container;
    const { perRow, spacing } = this.#grid();
    const across = Math.min(Math.max(count, 1), perRow);
    const rows = Math.max(1, Math.ceil(count / perRow));
    const spanX = across * spacing + 1 + (rows > 1 ? spacing / 2 : 0); // the back row sits half a step aside
    const fit = spanX / 2 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) / (w / h || 1.5);
    this.distance = THREE.MathUtils.clamp(fit * 0.92 + (rows - 1) * 1.6, 4.2, 18);
    // with several rows the camera rises, so the back rows show above the front ones
    this.cameraY = 2.55 + (rows - 1) * (1.6 + this.#rise());
    this.lookY = 1.55 + (rows - 1) * this.#rise() * 0.5;
    this.lookZ = -(rows - 1) * 1.8;
  }

  resized() {
    this.#frameCamera(this.lots.size);
  }

  /* ---------- live events ---------- */

  /** A new bid: a ring of light runs up the plinth and the price rolls to the new amount. */
  bid({ auctionId, currentPrice, bidCount }) {
    const lot = this.lots.get(auctionId);
    if (!lot) return;
    lot.data = { ...lot.data, currentPrice, bidCount: bidCount ?? lot.data.bidCount };
    lot.priceFrom = lot.priceShown;
    lot.priceAt = this.elapsed;
    lot.flash = 1.2;
    if (!this.reducedMotion) {
      if (this.pulses.length >= MAX_PULSES) this.#dropPulse(this.pulses[0]);
      const mat = new THREE.MeshBasicMaterial({
        color: this.palette.goldBright,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const ring = new THREE.Mesh(this.ringGeo, mat);
      lot.group.add(ring);
      this.pulses.push({ ring, mat, lot, born: this.elapsed });
    }
    this.#drawLabel(lot);
    this.wake();
  }

  /** The auction closed: the light dims and, if it sold, a SOLD tag drops onto the frame. */
  end({ auctionId, status, bidCount }) {
    const lot = this.lots.get(auctionId);
    if (!lot || lot.leaving) return;
    lot.data = { ...lot.data, status, bidCount: bidCount ?? lot.data.bidCount };
    lot.endedAt = this.elapsed;
    this.#drawLabel(lot);
    if (status === 'ended' && lot.data.bidCount > 0) {
      const tag = canvasTexture(256, 96, (ctx) => {
        ctx.fillStyle = '#b8282e';
        ctx.beginPath();
        ctx.roundRect(6, 6, 244, 84, 14);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 54px "Inter Variable", Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SOLD', 128, 68);
      });
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tag.texture, transparent: true, depthWrite: false }));
      sprite.scale.set(0.72, 0.27, 1);
      sprite.position.set(0.25, PLINTH_H + 0.08 + lot.artHeight + 1.4, 0.12);
      lot.group.add(sprite);
      this.tags.push({ sprite, tag, lot, born: this.elapsed, rest: PLINTH_H + 0.08 + lot.artHeight * 0.82 });
    }
    lot.leaving = true; // React removes it from the list after a few seconds
    this.wake();
  }

  #dropPulse(pulse) {
    pulse.lot.group.remove(pulse.ring);
    pulse.mat.dispose();
    this.pulses.splice(this.pulses.indexOf(pulse), 1);
  }

  /* ---------- input ---------- */

  #bindClick() {
    const el = this.renderer.domElement;
    this.onClick = () => {
      const hit = this.pick(this.#targets())[0];
      const id = hit?.object.userData.auctionId;
      if (id) this.onSelect?.(id);
    };
    el.addEventListener('click', this.onClick);
  }

  #targets() {
    return [...this.lots.values()].flatMap((lot) => [lot.plinth, lot.art]);
  }

  pointerMoved() {
    this.wake();
  }

  pointerLeft() {
    this.hoveredId = null;
    this.onHover?.(null);
    this.renderer.domElement.style.cursor = '';
  }

  /* ---------- frame ---------- */

  tick(dt, t) {
    const now = this.now();
    let animating = false;

    for (const lot of this.lots.values()) {
      // ease into place (lots slide aside when one leaves) and grow in when new
      const target = lot.target ?? { x: 0, z: 0, rotationY: 0 };
      const g = lot.group;
      g.position.x += (target.x - g.position.x) * Math.min(1, dt * 4);
      g.position.z += (target.z - g.position.z) * Math.min(1, dt * 4);
      g.position.y += ((target.y ?? 0) - g.position.y) * Math.min(1, dt * 4);
      g.rotation.y += (target.rotationY - g.rotation.y) * Math.min(1, dt * 4);
      const grow = this.reducedMotion ? 1 : easeOutBack(THREE.MathUtils.clamp((t - lot.born) / 0.8, 0, 1));
      const sink =
        lot.endedAt != null && !this.reducedMotion
          ? 1 - easeOutCubic(THREE.MathUtils.clamp((t - lot.endedAt - 3.2) / 0.8, 0, 1)) * 0.15
          : 1;
      g.scale.setScalar(Math.max(0.001, grow * sink));
      if (grow < 1 || Math.abs(target.x - g.position.x) > 0.002) animating = true;

      // light: warmer as the end gets closer; dim once ended
      const warmth = lot.data.status === 'live' ? heat(lot.data.endTime, now) : 0;
      const color = new THREE.Color(this.palette.cool).lerp(new THREE.Color(this.palette.warm), warmth);
      lot.light.color.copy(color);
      const base =
        lot.endedAt != null
          ? THREE.MathUtils.lerp(18, 4, THREE.MathUtils.clamp((t - lot.endedAt) / 1.2, 0, 1))
          : 18 + warmth * 22;
      const breathe = this.reducedMotion ? 0 : Math.sin(t * (1.2 + warmth * 3) + g.position.x) * warmth * 6;
      lot.light.intensity = (base + breathe + lot.flash * 30) * (this.theme === 'day' ? 0.45 : 1);
      lot.pool.material.color.copy(color);
      lot.pool.material.opacity = THREE.MathUtils.clamp(lot.light.intensity / 60, 0.12, 0.85) * (this.theme === 'day' ? 0.5 : 1);

      // rolling price after a bid
      if (lot.priceFrom != null) {
        const k = THREE.MathUtils.clamp((t - lot.priceAt) / 0.7, 0, 1);
        lot.priceShown = lot.priceFrom + (lot.data.currentPrice - lot.priceFrom) * easeOutCubic(k);
        this.#drawLabel(lot);
        if (k >= 1) lot.priceFrom = null;
        animating = true;
      }
      if (lot.flash > 0) {
        lot.flash = Math.max(0, lot.flash - dt * 1.5);
        if (lot.flash === 0) this.#drawLabel(lot);
        animating = true;
      }
      // the label always faces the camera (sprites do), and floats a little
      lot.sprite.position.y =
        PLINTH_H + 0.08 + lot.artHeight + 0.42 + (this.reducedMotion ? 0 : Math.sin(t * 1.4 + g.position.x) * 0.03);
    }

    for (const pulse of [...this.pulses]) {
      const k = (t - pulse.born) / PULSE_S;
      if (k >= 1) {
        this.#dropPulse(pulse);
        continue;
      }
      pulse.ring.position.y = easeOutCubic(k) * (PLINTH_H + pulse.lot.artHeight + 0.3);
      pulse.ring.scale.setScalar(1 + k * 0.5);
      pulse.mat.opacity = 0.95 * (1 - k);
      animating = true;
    }

    for (const tag of this.tags) {
      const k = THREE.MathUtils.clamp((t - tag.born) / 0.6, 0, 1);
      tag.sprite.position.y = tag.rest + (1 - easeOutBack(k)) * 1.2;
      tag.sprite.material.rotation = (1 - k) * 0.4 - 0.12;
      if (k < 1) animating = true;
    }

    // camera: a slow walk around the floor, leaning toward the pointer
    const sway = this.reducedMotion ? 0 : Math.sin(t * 0.1) * 0.22;
    const lean = this.pointer.inside && !this.reducedMotion ? this.pointer.x * 0.18 : 0;
    const yaw = sway + lean;
    this.camera.position.set(
      Math.sin(yaw) * this.distance,
      (this.cameraY ?? 2.55) + (this.pointer.inside ? this.pointer.y * 0.3 : 0),
      Math.cos(yaw) * this.distance + this.lookZ
    );
    this.camera.lookAt(0, this.lookY, this.lookZ);

    // hover: pointer cursor and the lot's details in a tooltip
    if (this.pointer.inside) {
      const hit = this.pick(this.#targets())[0];
      const id = hit?.object.userData.auctionId ?? null;
      this.renderer.domElement.style.cursor = id ? 'pointer' : '';
      if (id) {
        const lot = this.lots.get(id);
        const top = new THREE.Vector3(0, PLINTH_H + lot.artHeight + 0.9, 0).applyMatrix4(lot.group.matrixWorld);
        this.onHover?.({ lot: lot.data, ...this.toScreen(top) });
      } else if (this.hoveredId) {
        this.onHover?.(null);
      }
      this.hoveredId = id;
    }

    return this.reducedMotion ? animating || this.pointer.inside : true;
  }

  beforeDispose() {
    this.renderer.domElement.removeEventListener('click', this.onClick);
    for (const id of [...this.lots.keys()]) this.#remove(id);
    this.tags.forEach((tag) => tag.tag.texture.dispose());
  }
}
