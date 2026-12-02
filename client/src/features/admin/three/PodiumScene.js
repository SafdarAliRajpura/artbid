import * as THREE from 'three';
import { AdminScene, canvasTexture, easeOutBack } from './base';
import { compactRupees } from '../adminMath';

const STEPS = [
  // place → x, height, metal
  { place: 1, x: 0, h: 1.55, color: 0xd4af37, rough: 0.25 },
  { place: 2, x: -2.15, h: 1.1, color: 0xc0c4cc, rough: 0.22 },
  { place: 3, x: 2.15, h: 0.78, color: 0xb87333, rough: 0.3 },
];
const STEP_W = 1.95;
const STEP_D = 1.4;

const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

/**
 * The period's top three artists on a gold, silver and bronze podium. Their portraits stand on
 * the steps, the amounts are engraved on the fronts, and the steps rise again when the range
 * changes. Gold sparks drift round the winner.
 */
export class PodiumScene extends AdminScene {
  constructor(container, { artists, ...options }) {
    super(container, { ...options, fov: 34 });
    this.places = [];
    this.loader = new THREE.TextureLoader();
    this.loader.setCrossOrigin('anonymous');
    this.#buildStage();
    this.setArtists(artists);
    this.begin();
  }

  #buildStage() {
    const p = this.palette;
    this.floorMat = this.track(new THREE.MeshStandardMaterial({ color: p.floor, roughness: 0.7, envMapIntensity: 0.15 }));
    const floor = new THREE.Mesh(this.track(new THREE.CircleGeometry(9, 64)), this.floorMat);
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);
    this.key = new THREE.SpotLight(0xfff1d6, 160, 25, Math.PI / 5, 0.5, 1.5);
    this.key.position.set(0, 8, 5);
    this.key.target.position.set(0, 1, 0);
    this.scene.add(this.key, this.key.target);

    // sparks round the winner
    const count = 60;
    const positions = new Float32Array(count * 3);
    this.sparkSeeds = Array.from({ length: count }, (_, i) => ({
      a: (i / count) * Math.PI * 2,
      r: 0.9 + (i % 5) * 0.12,
      y: (i % 7) * 0.25,
      s: 0.4 + (i % 3) * 0.2,
    }));
    this.sparkGeo = this.track(new THREE.BufferGeometry());
    this.sparkGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.sparkMat = this.track(
      new THREE.PointsMaterial({
        color: p.goldBright,
        size: 0.06,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.sparks = new THREE.Points(this.sparkGeo, this.sparkMat);
    this.scene.add(this.sparks);
  }

  applyTheme(p) {
    this.floorMat.color.set(p.floor);
    this.sparkMat.color.set(p.goldBright);
    for (const place of this.places) this.#drawName(place);
  }

  #engrave(step, artist) {
    return canvasTexture(256, 128, (ctx, c) => {
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(30,20,8,0.75)';
      ctx.font = '600 64px "Cormorant Garamond Variable", Georgia, serif';
      ctx.fillText(String(step.place), c.width / 2, 62);
      ctx.font = '600 30px "Inter Variable", Inter, system-ui, sans-serif';
      ctx.fillText(artist ? compactRupees(artist.total) : '—', c.width / 2, 108);
    }).texture;
  }

  #portrait(artist, color) {
    const tex = canvasTexture(256, 256, (ctx) => {
      ctx.fillStyle = '#2a2620';
      ctx.beginPath();
      ctx.arc(128, 128, 120, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 12;
      ctx.strokeStyle = `#${new THREE.Color(color).getHexString()}`;
      ctx.stroke();
      ctx.fillStyle = '#e9cf8f';
      ctx.font = '600 96px "Cormorant Garamond Variable", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(initials(artist.name), 128, 136);
    });
    if (artist.avatarUrl) {
      this.loader.load(artist.avatarUrl, (img) => {
        if (this.disposed) return;
        tex.redraw((ctx) => {
          ctx.save();
          ctx.beginPath();
          ctx.arc(128, 128, 120, 0, Math.PI * 2);
          ctx.clip();
          ctx.drawImage(img.image, 8, 8, 240, 240);
          ctx.restore();
          ctx.lineWidth = 12;
          ctx.strokeStyle = `#${new THREE.Color(color).getHexString()}`;
          ctx.beginPath();
          ctx.arc(128, 128, 120, 0, Math.PI * 2);
          ctx.stroke();
        });
        img.dispose();
        this.wake();
      });
    }
    return tex.texture;
  }

  #drawName(place) {
    place.nameTex?.dispose();
    place.nameTex = canvasTexture(512, 96, (ctx, c) => {
      ctx.fillStyle = this.palette.text;
      ctx.font = '600 44px "Inter Variable", Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(place.artist?.name ?? '', c.width / 2, c.height / 2);
    }).texture;
    place.name.material.map = place.nameTex;
    place.name.material.needsUpdate = true;
  }

  /** The top three (or fewer): steps sink and rise again with the new names. */
  setArtists(artists = []) {
    for (const place of this.places) {
      this.scene.remove(place.group);
      place.group.traverse((o) => {
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
      });
    }
    this.places = STEPS.map((step, i) => {
      const artist = artists[i] ?? null;
      const group = new THREE.Group();
      group.position.x = step.x;
      const metal = new THREE.MeshStandardMaterial({ color: step.color, metalness: 0.9, roughness: step.rough });
      const block = new THREE.Mesh(new THREE.BoxGeometry(STEP_W, step.h, STEP_D), metal);
      block.geometry.translate(0, step.h / 2, 0);
      const front = new THREE.Mesh(
        new THREE.PlaneGeometry(1.6, 0.8),
        new THREE.MeshStandardMaterial({ map: this.#engrave(step, artist), transparent: true, metalness: 0.4, roughness: 0.6 })
      );
      front.position.set(0, step.h * 0.55, STEP_D / 2 + 0.005);
      const stepGroup = new THREE.Group();
      stepGroup.add(block, front);
      group.add(stepGroup);
      const place = { step, artist, group, stepGroup };
      if (artist) {
        const portrait = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: this.#portrait(artist, step.color), transparent: true })
        );
        portrait.scale.set(1.1, 1.1, 1);
        const name = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
        name.scale.set(2.1, 0.39, 1);
        group.add(portrait, name);
        Object.assign(place, { portrait, name });
        this.#drawName(place);
      }
      this.scene.add(group);
      return place;
    });
    this.riseStart = this.elapsed;
    this.wake();
  }

  tick(dt, t) {
    let animating = false;
    for (const [i, place] of this.places.entries()) {
      const k = this.reducedMotion ? 1 : THREE.MathUtils.clamp((t - this.riseStart - i * 0.15) / 0.9, 0, 1);
      const grow = Math.max(0.001, k < 1 ? easeOutBack(k) : 1);
      place.stepGroup.scale.y = grow;
      const top = place.step.h * grow;
      if (place.portrait) {
        const bob = this.reducedMotion ? 0 : Math.sin(t * 1.3 + i) * 0.04;
        place.portrait.position.y = top + 0.66 + bob;
        place.name.position.y = top + 1.42 + bob;
        place.portrait.material.opacity = k;
        place.name.material.opacity = k;
      }
      if (k < 1) animating = true;
    }

    // sparks spiral up round the winner
    const pos = this.sparkGeo.attributes.position.array;
    const first = this.places[0];
    this.sparks.visible = Boolean(first?.artist) && !this.reducedMotion;
    if (this.sparks.visible) {
      const base = first.step.h * first.stepGroup.scale.y;
      this.sparkSeeds.forEach((s, i) => {
        const a = s.a + t * s.s;
        pos[i * 3] = Math.cos(a) * s.r;
        pos[i * 3 + 1] = base + ((s.y + t * 0.35 * s.s) % 1.8);
        pos[i * 3 + 2] = Math.sin(a) * s.r * 0.6;
      });
      this.sparkGeo.attributes.position.needsUpdate = true;
    }

    // a gentle sway, leaning toward the pointer
    const sway = this.reducedMotion ? 0 : Math.sin(t * 0.25) * 0.12;
    const lean = this.pointer.inside ? this.pointer.x * 0.25 : 0;
    const { clientWidth: w, clientHeight: h } = this.container;
    const dist = 7 / Math.min(1.3, Math.max(0.7, w / h / 1.6));
    this.camera.position.set(
      Math.sin(sway + lean) * dist,
      2.7 + (this.pointer.inside ? this.pointer.y * 0.4 : 0),
      Math.cos(sway + lean) * dist
    );
    this.camera.lookAt(0, 1.35, 0);
    return this.reducedMotion ? animating || this.pointer.inside : true;
  }
}
