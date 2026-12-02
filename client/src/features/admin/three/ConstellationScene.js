import * as THREE from 'three';
import { imageUrl } from '@/lib/images';
import { AdminScene, canvasTexture, easeOutCubic } from './base';
import { forceLayout } from '../adminMath';

const SHOT_S = 0.9;

function glowTexture() {
  return canvasTexture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.18, 'rgba(255,240,200,0.95)');
    g.addColorStop(0.45, 'rgba(233,207,143,0.35)');
    g.addColorStop(1, 'rgba(233,207,143,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }).texture;
}

function ringTexture() {
  return canvasTexture(128, 128, (ctx) => {
    ctx.strokeStyle = 'rgba(240,106,110,0.95)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(64, 64, 54, 0, Math.PI * 2);
    ctx.stroke();
  }).texture;
}

/**
 * The bid constellation: every collector who bid recently is a star (bigger for more bids),
 * every lot they bid on a small framed artwork, and lines join them (brighter for more bids).
 * Collectors who compete for the same lots drift together. A red ring marks patterns worth a
 * look. Live bids shoot a streak of light from the star to the lot.
 */
export class ConstellationScene extends AdminScene {
  constructor(container, { data, onHover, onSelect, ...options }) {
    super(container, { ...options, fov: 45 });
    this.onHover = onHover;
    this.onSelect = onSelect;
    this.loader = new THREE.TextureLoader();
    this.loader.setCrossOrigin('anonymous');
    this.glow = this.track(glowTexture());
    this.ring = this.track(ringTexture());
    this.world = new THREE.Group();
    this.scene.add(this.world);
    this.shots = [];
    this.yaw = 0.4;
    this.pitch = 0.18;
    this.zoom = 1;
    this.#backdrop();
    this.#bind();
    this.setData(data);
    this.begin();
  }

  #backdrop() {
    const count = 500;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const r = 30 + (i % 13) * 2;
      const t = i * 2.399963;
      const y = 1 - ((i + 0.5) / count) * 2;
      const s = Math.sqrt(1 - y * y);
      pos.set([Math.cos(t) * s * r, y * r, Math.sin(t) * s * r], i * 3);
    }
    const geo = this.track(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dustMat = this.track(
      new THREE.PointsMaterial({ color: this.palette.subtle, size: 0.08, transparent: true, opacity: 0.5 })
    );
    this.scene.add(new THREE.Points(geo, this.dustMat));
  }

  applyTheme(p) {
    this.dustMat.color.set(p.subtle);
    if (this.lineMat) this.lineMat.color.set(p.gold);
  }

  setData({ collectors, lots, links }) {
    this.world.clear();
    this.stars = new Map();
    this.frames = new Map();
    const nodes = [...collectors.map((c) => ({ id: `c:${c.id}` })), ...lots.map((l) => ({ id: `l:${l.id}` }))];
    const layout = forceLayout(
      nodes,
      links.map((l) => ({ source: `c:${l.collector}`, target: `l:${l.lot}`, weight: l.bids })),
      { size: Math.max(2.5, Math.sqrt(nodes.length) * 1.1) }
    );
    // centre the layout on the middle of the screen
    const all = [...layout.values()];
    const centre = all.reduce((c, p) => ({ x: c.x + p.x / all.length, y: c.y + p.y / all.length, z: c.z + p.z / all.length }), {
      x: 0,
      y: 0,
      z: 0,
    });
    for (const p of all) {
      p.x -= centre.x;
      p.y -= centre.y;
      p.z -= centre.z;
    }
    const top = Math.max(1, ...collectors.map((c) => c.bids));

    for (const c of collectors) {
      const p = layout.get(`c:${c.id}`);
      const size = 0.7 + (c.bids / top) * 1.3;
      const star = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glow,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          color: c.flags.length ? 0xffb3b3 : 0xffffff,
        })
      );
      star.position.set(p.x, p.y, p.z);
      star.scale.setScalar(size);
      star.userData = { kind: 'user', id: c.id, data: c, size };
      this.world.add(star);
      let ring = null;
      if (c.flags.length) {
        ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.ring, transparent: true, depthWrite: false }));
        ring.position.copy(star.position);
        ring.scale.setScalar(size * 1.5);
        this.world.add(ring);
      }
      this.stars.set(c.id, { sprite: star, ring, pulse: 0 });
    }

    for (const l of lots) {
      const p = layout.get(`l:${l.id}`);
      const tex = canvasTexture(96, 96, (ctx) => {
        ctx.fillStyle = '#c9a24d';
        ctx.fillRect(0, 0, 96, 96);
        ctx.fillStyle = '#2a2620';
        ctx.fillRect(8, 8, 80, 80);
      });
      this.track(tex.texture);
      if (l.image?.url) {
        this.loader.load(imageUrl(l.image, 96), (img) => {
          if (this.disposed) return;
          tex.redraw((ctx) => {
            ctx.fillStyle = '#c9a24d';
            ctx.fillRect(0, 0, 96, 96);
            const s = Math.min(img.image.width, img.image.height);
            ctx.drawImage(img.image, (img.image.width - s) / 2, (img.image.height - s) / 2, s, s, 8, 8, 80, 80);
          });
          img.dispose();
          this.wake();
        });
      }
      const frame = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.texture, transparent: true }));
      frame.position.set(p.x, p.y, p.z);
      const size = l.status === 'live' ? 1 : 0.78;
      frame.scale.setScalar(size);
      frame.userData = { kind: 'auction', id: l.id, data: l, size };
      this.world.add(frame);
      this.frames.set(l.id, { sprite: frame, pulse: 0 });
    }

    // the threads between them
    const pts = [];
    const alphas = [];
    const topLink = Math.max(1, ...links.map((l) => l.bids));
    for (const l of links) {
      const a = this.stars.get(l.collector)?.sprite.position;
      const b = this.frames.get(l.lot)?.sprite.position;
      if (!a || !b) continue;
      pts.push(a.x, a.y, a.z, b.x, b.y, b.z);
      const k = 0.15 + (l.bids / topLink) * 0.6;
      alphas.push(k, k);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    geo.setAttribute('alpha', new THREE.Float32BufferAttribute(alphas, 1));
    this.lineMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { color: { value: new THREE.Color(this.palette.gold) } },
      vertexShader:
        'attribute float alpha; varying float vAlpha; void main() { vAlpha = alpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 color; varying float vAlpha; void main() { gl_FragColor = vec4(color, vAlpha); }',
    });
    this.world.add(new THREE.LineSegments(geo, this.lineMat));

    this.targets = [...[...this.stars.values()].map((s) => s.sprite), ...[...this.frames.values()].map((f) => f.sprite)];
    // frame everything: as far out as the furthest node, plus a margin
    const far = Math.max(2, ...[...layout.values()].map((p) => Math.hypot(p.x, p.y, p.z)));
    this.radius = Math.max(5, far * 1.7);
    this.bornAt = this.elapsed;
    this.wake();
  }

  /** A live bid: light streaks from the collector's star to the lot. */
  shoot(collectorId, auctionId) {
    const star = this.stars.get(collectorId);
    const frame = this.frames.get(auctionId);
    if (!star || !frame) return false;
    star.pulse = 1;
    frame.pulse = 1;
    if (!this.reducedMotion) {
      const head = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glow,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          color: 0xfff1d6,
        })
      );
      head.scale.setScalar(0.55);
      this.world.add(head);
      this.shots.push({ head, from: star.sprite.position.clone(), to: frame.sprite.position.clone(), born: this.elapsed });
    }
    this.wake();
    return true;
  }

  #bind() {
    const el = this.renderer.domElement;
    this.onDown = (event) => {
      this.drag = { x: event.clientX, y: event.clientY, yaw: this.yaw, pitch: this.pitch, moved: false };
      el.setPointerCapture?.(event.pointerId);
    };
    this.onUp = (event) => {
      const wasClick = this.drag && !this.drag.moved;
      this.drag = null;
      el.releasePointerCapture?.(event.pointerId);
      if (wasClick && this.hovered) this.onSelect?.(this.hovered.kind, this.hovered.id);
    };
    this.onWheel = (event) => {
      event.preventDefault();
      this.zoom = THREE.MathUtils.clamp(this.zoom * (1 + event.deltaY * 0.001), 0.45, 1.8);
      this.wake();
    };
    el.addEventListener('pointerdown', this.onDown);
    el.addEventListener('pointerup', this.onUp);
    el.addEventListener('pointercancel', this.onUp);
    el.addEventListener('wheel', this.onWheel, { passive: false });
    el.style.touchAction = 'none';
  }

  pointerMoved(event) {
    if (this.drag) {
      const dx = event.clientX - this.drag.x;
      const dy = event.clientY - this.drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) this.drag.moved = true;
      this.yaw = this.drag.yaw - dx * 0.006;
      this.pitch = THREE.MathUtils.clamp(this.drag.pitch + dy * 0.004, -0.9, 0.9);
    }
    this.wake();
  }

  pointerLeft() {
    this.hovered = null;
    this.onHover?.(null);
    this.renderer.domElement.style.cursor = '';
  }

  tick(dt, t) {
    let animating = false;
    if (!this.drag && !this.reducedMotion) this.yaw += dt * 0.05;
    const r = this.radius * this.zoom;
    this.camera.position.set(
      Math.sin(this.yaw) * Math.cos(this.pitch) * r,
      Math.sin(this.pitch) * r,
      Math.cos(this.yaw) * Math.cos(this.pitch) * r
    );
    this.camera.lookAt(0, 0, 0);

    // grow in, twinkle, pulse
    const born = this.reducedMotion ? 1 : easeOutCubic(THREE.MathUtils.clamp((t - this.bornAt) / 1.2, 0, 1));
    if (born < 1) animating = true;
    for (const [i, s] of [...this.stars.values()].entries()) {
      const twinkle = this.reducedMotion ? 1 : 1 + Math.sin(t * 2 + i * 1.7) * 0.06;
      s.sprite.scale.setScalar(s.sprite.userData.size * born * twinkle * (1 + s.pulse * 0.8));
      if (s.ring) {
        s.ring.scale.setScalar(s.sprite.userData.size * 1.5 * born * (1 + Math.sin(t * 3) * 0.08));
        s.ring.material.opacity = 0.6 + Math.sin(t * 3) * 0.3;
      }
      if (s.pulse > 0) {
        s.pulse = Math.max(0, s.pulse - dt * 1.2);
        animating = true;
      }
    }
    for (const f of this.frames.values()) {
      f.sprite.scale.setScalar(f.sprite.userData.size * born * (1 + f.pulse * 0.5));
      if (f.pulse > 0) {
        f.pulse = Math.max(0, f.pulse - dt * 1.2);
        animating = true;
      }
    }
    for (const shot of [...this.shots]) {
      const k = (t - shot.born) / SHOT_S;
      if (k >= 1) {
        this.world.remove(shot.head);
        shot.head.material.dispose();
        this.shots.splice(this.shots.indexOf(shot), 1);
        continue;
      }
      shot.head.position.lerpVectors(shot.from, shot.to, easeOutCubic(k));
      shot.head.material.opacity = 1 - k * 0.6;
      animating = true;
    }

    // hover
    if (this.pointer.inside && !this.drag && this.targets?.length) {
      const hit = this.pick(this.targets)[0];
      const data = hit?.object.userData ?? null;
      this.hovered = data;
      this.renderer.domElement.style.cursor = data ? 'pointer' : 'grab';
      this.onHover?.(
        data ? { kind: data.kind, data: data.data, ...this.toScreen(hit.object.getWorldPosition(new THREE.Vector3())) } : null
      );
    }
    return this.reducedMotion ? animating || this.pointer.inside || Boolean(this.drag) : true;
  }

  beforeDispose() {
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.onDown);
    el.removeEventListener('pointerup', this.onUp);
    el.removeEventListener('pointercancel', this.onUp);
    el.removeEventListener('wheel', this.onWheel);
    this.lineMat?.dispose();
  }
}
