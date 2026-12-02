import * as THREE from 'three';
import { imageUrl } from '@/lib/images';
import { AdminScene, canvasTexture, easeOutCubic } from './base';
import { helixPoint } from '../adminMath';

const RADIUS = 6;
const RISE = 2.4; // height per week
const DAY = 86_400_000;
const opts = { radius: RADIUS, risePerTurn: RISE };

const dateLabel = (date) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(date);

/**
 * Every auction on a slowly turning spiral of days, one turn per week: ended lots below today,
 * live ones glowing at the gold "now" ring, upcoming ones above. Scroll or drag to travel through
 * time; filters dim everything else; click a lot to open it.
 */
export class TimelineScene extends AdminScene {
  constructor(container, { data, filter = 'all', onHover, onSelect, ...options }) {
    super(container, { ...options, fov: 42 });
    this.onHover = onHover;
    this.onSelect = onSelect;
    this.loader = new THREE.TextureLoader();
    this.loader.setCrossOrigin('anonymous');
    this.focusY = 0;
    this.targetY = 0;
    this.yaw = 0;
    this.targetYaw = 0;
    this.scene.fog = new THREE.Fog(this.palette.background, 16, 32);
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.filter = filter;
    this.#bind();
    this.setData(data);
    this.begin();
  }

  #label(text, color) {
    const { texture } = canvasTexture(256, 64, (ctx, c) => {
      ctx.fillStyle = color;
      ctx.font = '600 30px "Inter Variable", Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, c.width / 2, c.height / 2);
    });
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
    sprite.scale.set(1.8, 0.45, 1);
    return sprite;
  }

  setData({ items, from, to, now }) {
    this.group.clear();
    const p = this.palette;
    this.now = new Date(now).getTime();
    const start = new Date(from).getTime();
    const end = new Date(to).getTime();

    // the spiral itself
    const points = [];
    for (let t = start; t <= end; t += DAY / 8) {
      const h = helixPoint(t, this.now, opts);
      points.push(new THREE.Vector3(h.x, h.y, h.z));
    }
    const curve = new THREE.CatmullRomCurve3(points);
    this.pathMat = new THREE.MeshStandardMaterial({
      color: p.goldDeep,
      metalness: 0.8,
      roughness: 0.35,
      emissive: p.goldDeep,
      emissiveIntensity: 0.2,
    });
    this.group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, points.length * 2, 0.035, 6, false), this.pathMat));

    // the gold "now" ring and the week marks
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(RADIUS + 0.9, 0.04, 8, 96),
      new THREE.MeshBasicMaterial({ color: p.goldBright })
    );
    ring.rotation.x = Math.PI / 2;
    this.group.add(ring);
    const nowLabel = this.#label('Now', this.theme === 'day' ? '#7a5a1a' : '#e9cf8f');
    nowLabel.position.set(0, 0.35, RADIUS + 1.6);
    this.group.add(nowLabel);
    for (let t = start - (start % (7 * DAY)); t <= end; t += 7 * DAY) {
      const h = helixPoint(t, this.now, opts);
      const mark = this.#label(dateLabel(t), p.subtle);
      mark.position.set(h.x * 1.25, h.y, h.z * 1.25);
      mark.scale.set(1.3, 0.32, 1);
      this.group.add(mark);
    }

    // the lots
    this.cards = items.map((item, i) => {
      const at =
        item.status === 'scheduled'
          ? item.startTime
          : item.status === 'live'
            ? this.now + ((i % 5) - 2) * DAY * 0.45
            : item.endTime;
      const h = helixPoint(at, this.now, opts);
      const tex = canvasTexture(128, 128, (ctx) => {
        ctx.fillStyle = '#c9a24d';
        ctx.fillRect(0, 0, 128, 128);
        ctx.fillStyle = '#2a2620';
        ctx.fillRect(10, 10, 108, 108);
      });
      if (item.image?.url) {
        this.loader.load(imageUrl(item.image, 128), (img) => {
          if (this.disposed) return;
          tex.redraw((ctx) => {
            ctx.fillStyle = item.overdue ? '#d64545' : '#c9a24d';
            ctx.fillRect(0, 0, 128, 128);
            const s = Math.min(img.image.width, img.image.height);
            ctx.drawImage(img.image, (img.image.width - s) / 2, (img.image.height - s) / 2, s, s, 10, 10, 108, 108);
          });
          img.dispose();
          this.wake();
        });
      }
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.texture, transparent: true }));
      const out = 1.05 + (i % 3) * 0.08; // a little in front of the path, staggered
      sprite.position.set(h.x * out, h.y + 0.45, h.z * out);
      const size = item.status === 'live' ? 0.9 : 0.62;
      sprite.userData = { item, size, base: sprite.position.y };
      this.group.add(sprite);
      let halo = null;
      if (item.status === 'live') {
        halo = new THREE.PointLight(0xffd28a, 6, 3, 1.5);
        halo.position.copy(sprite.position);
        this.group.add(halo);
      }
      return { sprite, halo, item };
    });
    this.minY = helixPoint(start, this.now, opts).y + 1;
    this.maxY = helixPoint(end, this.now, opts).y - 1;
    this.bornAt = this.elapsed;
    this.setFilter(this.filter);
  }

  /** Dims every lot that doesn't match: all | live | scheduled | ended | cancelled | overdue. */
  setFilter(filter) {
    this.filter = filter;
    for (const c of this.cards ?? []) {
      const it = c.item;
      const match = filter === 'all' || (filter === 'overdue' ? it.overdue : it.status === filter);
      c.match = match;
      c.sprite.material.opacity = match ? (it.status === 'ended' || it.status === 'cancelled' ? 0.8 : 1) : 0.12;
    }
    this.wake();
  }

  #bind() {
    const el = this.renderer.domElement;
    this.onWheel = (event) => {
      event.preventDefault();
      this.targetY = THREE.MathUtils.clamp(this.targetY - event.deltaY * 0.01, this.minY ?? -20, this.maxY ?? 20);
      this.wake();
    };
    this.onDown = (event) => {
      this.drag = { x: event.clientX, y: event.clientY, yaw: this.targetYaw, ty: this.targetY, moved: false };
      el.setPointerCapture?.(event.pointerId);
    };
    this.onUp = (event) => {
      const click = this.drag && !this.drag.moved;
      this.drag = null;
      el.releasePointerCapture?.(event.pointerId);
      if (click && this.hovered) this.onSelect?.('auction', this.hovered.id);
    };
    el.addEventListener('wheel', this.onWheel, { passive: false });
    el.addEventListener('pointerdown', this.onDown);
    el.addEventListener('pointerup', this.onUp);
    el.addEventListener('pointercancel', this.onUp);
    el.style.touchAction = 'none';
  }

  /** Travel to a moment: 'now', or a lot's position. */
  goToNow() {
    this.targetY = 0;
    this.wake();
  }

  pointerMoved(event) {
    if (this.drag) {
      const dx = event.clientX - this.drag.x;
      const dy = event.clientY - this.drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) this.drag.moved = true;
      this.targetYaw = this.drag.yaw - dx * 0.006;
      this.targetY = THREE.MathUtils.clamp(this.drag.ty + dy * 0.02, this.minY ?? -20, this.maxY ?? 20);
    }
    this.wake();
  }

  pointerLeft() {
    this.hovered = null;
    this.onHover?.(null);
  }

  tick(dt, t) {
    let animating = false;
    if (!this.drag && !this.reducedMotion) this.targetYaw += dt * 0.04;
    this.yaw += (this.targetYaw - this.yaw) * Math.min(1, dt * 4);
    this.focusY += (this.targetY - this.focusY) * Math.min(1, dt * 4);
    if (Math.abs(this.targetY - this.focusY) > 0.01) animating = true;
    const { clientWidth: w, clientHeight: h } = this.container;
    const dist = 15 / Math.min(1.2, Math.max(0.8, w / h / 1.6));
    this.camera.position.set(Math.sin(this.yaw) * dist, this.focusY + 2.4, Math.cos(this.yaw) * dist);
    this.camera.lookAt(0, this.focusY, 0);

    const born = this.reducedMotion ? 1 : easeOutCubic(THREE.MathUtils.clamp((t - this.bornAt) / 1, 0, 1));
    if (born < 1) animating = true;
    for (const [i, c] of (this.cards ?? []).entries()) {
      const live = c.item.status === 'live';
      const pulse = live && !this.reducedMotion ? 1 + Math.sin(t * 2.4 + i) * 0.08 : 1;
      c.sprite.scale.setScalar(c.sprite.userData.size * born * pulse * (this.hovered === c.item ? 1.35 : 1));
      if (c.halo) c.halo.intensity = 5 + Math.sin(t * 2.4 + i) * 2;
    }

    if (this.pointer.inside && !this.drag && this.cards?.length) {
      const hit = this.pick(this.cards.filter((c) => c.match).map((c) => c.sprite))[0];
      const item = hit?.object.userData.item ?? null;
      this.hovered = item;
      this.renderer.domElement.style.cursor = item ? 'pointer' : 'grab';
      this.onHover?.(item ? { item, ...this.toScreen(hit.object.position.clone().applyMatrix4(this.group.matrixWorld)) } : null);
    }
    return this.reducedMotion ? animating || this.pointer.inside || Boolean(this.drag) : true;
  }

  beforeDispose() {
    const el = this.renderer.domElement;
    el.removeEventListener('wheel', this.onWheel);
    el.removeEventListener('pointerdown', this.onDown);
    el.removeEventListener('pointerup', this.onUp);
    el.removeEventListener('pointercancel', this.onUp);
  }
}
