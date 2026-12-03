import * as THREE from 'three';
import { FrameClock } from '@/lib/frameClock';
import { imageUrl } from '@/lib/images';
import { HALL, artSize, clampToHall, easeInOut, hallLength, placements, viewpoint } from './layout';

const WALL_COLOR = 0x26252b;
const FLOOR_COLOR = 0x2b2119;
const GOLD = 0xc9a24d;
const LIGHT_COLOR = 0xfff1d6;
const DRAG_THRESHOLD = 5;

const aspectOf = (artwork) => {
  const cover = artwork.coverImage ?? artwork.images?.[0];
  return cover?.width && cover?.height ? cover.width / cover.height : 0.8;
};

/** A small brass-and-black wall label with the title and artist, drawn on a canvas. */
function plaqueTexture(title, artist) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#121114';
  ctx.fillRect(0, 0, 512, 144);
  ctx.strokeStyle = 'rgba(201,162,77,0.6)';
  ctx.lineWidth = 3;
  ctx.strokeRect(6, 6, 500, 132);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f3eee3';
  ctx.font = '600 44px "Cormorant Garamond Variable", "Cormorant Garamond", Georgia, serif';
  const shortTitle = title.length > 26 ? `${title.slice(0, 25)}…` : title;
  ctx.fillText(shortTitle, 256, 66);
  ctx.fillStyle = '#c9a24d';
  ctx.font = '500 26px "Inter Variable", Inter, system-ui, sans-serif';
  ctx.fillText(artist ?? '', 256, 108);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * The WebGL gallery hall: a dark, spot-lit room with the collection hung on both walls.
 * Drag to look around, scroll / WASD / arrows to walk, click a frame to step up to it.
 */
export class GalleryScene {
  constructor(container, { artworks, onSelect, onHover, onProgress, reducedMotion = false }) {
    this.container = container;
    this.artworks = artworks;
    this.onSelect = onSelect;
    this.onHover = onHover;
    this.onProgress = onProgress;
    this.reducedMotion = reducedMotion;
    this.length = hallLength(artworks.length);
    this.places = placements(artworks.length);
    this.yaw = 0;
    this.pitch = 0;
    this.keys = new Set();
    this.pickables = [];
    this.frames = [];
    this.disposables = [];
    this.flight = null;
    this.hovered = -1;

    this.#setup();
    this.#buildHall();
    this.#hangArtworks();
    this.#bind();
    this.camera.position.set(0, HALL.eye, 1.2);
    this.#applyLook();
    this.clock = new FrameClock();
    this.frame = requestAnimationFrame(this.#loop);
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
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0e0e11);
    this.scene.fog = new THREE.Fog(0x0e0e11, 9, this.length + 6);

    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.1, 100);
    this.camera.rotation.order = 'YXZ';

    this.scene.add(new THREE.AmbientLight(0xffffff, 0.25));
    this.scene.add(new THREE.HemisphereLight(0xfff3e0, 0x1a1410, 0.4));

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.textureLoader = new THREE.TextureLoader();
    this.textureLoader.setCrossOrigin('anonymous');
  }

  #track(...items) {
    this.disposables.push(...items);
    return items[0];
  }

  #buildHall() {
    const { width, height } = HALL;
    const length = this.length;
    const wallMat = this.#track(new THREE.MeshStandardMaterial({ color: WALL_COLOR, roughness: 0.92 }));

    // Polished dark wood floor that catches a little of the spotlights
    const floor = new THREE.Mesh(
      this.#track(new THREE.PlaneGeometry(width, length + 4)),
      this.#track(new THREE.MeshStandardMaterial({ color: FLOOR_COLOR, roughness: 0.38, metalness: 0.15 }))
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -length / 2 + 1);
    this.scene.add(floor);

    const ceiling = new THREE.Mesh(this.#track(new THREE.PlaneGeometry(width, length + 4)), this.#track(new THREE.MeshStandardMaterial({ color: 0x0c0c0f })));
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, height, -length / 2 + 1);
    this.scene.add(ceiling);

    const wallGeo = this.#track(new THREE.PlaneGeometry(length + 4, height));
    const left = new THREE.Mesh(wallGeo, wallMat);
    left.rotation.y = Math.PI / 2;
    left.position.set(-width / 2, height / 2, -length / 2 + 1);
    const right = new THREE.Mesh(wallGeo, wallMat);
    right.rotation.y = -Math.PI / 2;
    right.position.set(width / 2, height / 2, -length / 2 + 1);
    const endGeo = this.#track(new THREE.PlaneGeometry(width, height));
    const back = new THREE.Mesh(endGeo, wallMat);
    back.position.set(0, height / 2, -length - 1);
    const front = new THREE.Mesh(endGeo, wallMat);
    front.rotation.y = Math.PI;
    front.position.set(0, height / 2, 3);
    this.scene.add(left, right, back, front);

    // Gold skirting lines and glowing ceiling light tracks
    const trim = this.#track(new THREE.MeshStandardMaterial({ color: GOLD, metalness: 0.7, roughness: 0.35 }));
    const trimGeo = this.#track(new THREE.BoxGeometry(0.04, 0.08, length + 4));
    for (const x of [-width / 2 + 0.02, width / 2 - 0.02]) {
      const skirting = new THREE.Mesh(trimGeo, trim);
      skirting.position.set(x, 0.04, -length / 2 + 1);
      this.scene.add(skirting);
    }
    const trackMat = this.#track(new THREE.MeshBasicMaterial({ color: 0xffe9c2 }));
    const trackGeo = this.#track(new THREE.BoxGeometry(0.06, 0.03, length + 2));
    for (const x of [-width / 2 + 1.6, width / 2 - 1.6]) {
      const track = new THREE.Mesh(trackGeo, trackMat);
      track.position.set(x, height - 0.02, -length / 2 + 1);
      this.scene.add(track);
    }

    // A wall title at the end of the hall
    const title = plaqueTexture('ArtBid · The Collection', 'Click a work to step closer');
    this.#track(title);
    const sign = new THREE.Mesh(this.#track(new THREE.PlaneGeometry(3.2, 0.9)), this.#track(new THREE.MeshBasicMaterial({ map: title })));
    sign.position.set(0, 2.1, -length - 0.98);
    this.scene.add(sign);
  }

  #hangArtworks() {
    const frameMat = this.#track(new THREE.MeshStandardMaterial({ color: GOLD, metalness: 0.75, roughness: 0.3 }));
    const matMat = this.#track(new THREE.MeshStandardMaterial({ color: 0xf3eee3, roughness: 0.9 }));
    let loaded = 0;
    const total = this.artworks.length;
    this.onProgress?.(0, total);

    this.artworks.forEach((artwork, index) => {
      const place = this.places[index];
      const { width, height } = artSize(aspectOf(artwork));
      const group = new THREE.Group();
      group.position.set(place.position.x, place.position.y, place.position.z);
      group.rotation.y = place.rotationY;

      const border = 0.09;
      const mat = 0.1;
      const frame = new THREE.Mesh(this.#track(new THREE.BoxGeometry(width + 2 * (border + mat), height + 2 * (border + mat), 0.07)), frameMat.clone());
      this.#track(frame.material);
      const matBoard = new THREE.Mesh(this.#track(new THREE.PlaneGeometry(width + 2 * mat, height + 2 * mat)), matMat);
      matBoard.position.z = 0.036;

      const artMat = this.#track(new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.6 }));
      const art = new THREE.Mesh(this.#track(new THREE.PlaneGeometry(width, height)), artMat);
      art.position.z = 0.037;

      const cover = artwork.coverImage ?? artwork.images?.[0];
      if (cover?.url) {
        this.textureLoader.load(
          imageUrl(cover, 1024),
          (texture) => {
            texture.colorSpace = THREE.SRGBColorSpace;
            texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
            this.#track(texture);
            artMat.map = texture;
            artMat.color.set(0xffffff);
            artMat.needsUpdate = true;
            this.onProgress?.(++loaded, total);
          },
          undefined,
          () => this.onProgress?.(++loaded, total) // a missing image just stays a dark canvas
        );
      } else {
        this.onProgress?.(++loaded, total);
      }

      const plaque = new THREE.Mesh(
        this.#track(new THREE.PlaneGeometry(0.62, 0.175)),
        this.#track(new THREE.MeshBasicMaterial({ map: this.#track(plaqueTexture(artwork.title, artwork.profile?.displayName)) }))
      );
      plaque.position.set(width / 2 + border + mat + 0.45, -height / 2 + 0.1, 0.01);

      group.add(frame, matBoard, art, plaque);
      this.scene.add(group);

      // A ceiling spot aimed at each piece
      const spot = new THREE.SpotLight(LIGHT_COLOR, 38, 9, 0.52, 0.65, 1.4);
      const inward = place.side === 'left' ? 1 : -1;
      spot.position.set(place.position.x + inward * 1.6, HALL.height - 0.1, place.position.z);
      spot.target.position.set(place.position.x, place.position.y, place.position.z);
      this.scene.add(spot, spot.target);

      art.userData.index = index;
      frame.userData.index = index;
      this.pickables.push(art, frame);
      this.frames.push(frame);
    });
  }

  #bind() {
    const el = this.renderer.domElement;
    this.handlers = {
      down: (e) => {
        this.drag = { x: e.clientX, y: e.clientY, moved: false, yaw: this.yaw, pitch: this.pitch };
        try {
          el.setPointerCapture(e.pointerId);
        } catch {
          /* capture is a nicety; looking around works without it */
        }
      },
      move: (e) => {
        this.#updatePointer(e);
        if (!this.drag) return;
        const dx = e.clientX - this.drag.x;
        const dy = e.clientY - this.drag.y;
        if (!this.drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
        this.drag.moved = true;
        this.flight = null;
        this.yaw = this.drag.yaw - dx * 0.0042;
        this.pitch = THREE.MathUtils.clamp(this.drag.pitch - dy * 0.0032, -0.45, 0.45);
        this.#applyLook();
      },
      up: (e) => {
        const wasDrag = this.drag?.moved;
        this.drag = null;
        if (!wasDrag) {
          this.#updatePointer(e);
          const hit = this.#pick();
          if (hit >= 0) {
            this.flyTo(hit);
            this.onSelect?.(hit);
          }
        }
      },
      wheel: (e) => {
        e.preventDefault();
        this.flight = null;
        this.#walk(-e.deltaY * 0.004);
      },
      keydown: (e) => {
        const key = e.key.toLowerCase();
        if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
          e.preventDefault();
          this.keys.add(key);
          this.flight = null;
        }
      },
      keyup: (e) => this.keys.delete(e.key.toLowerCase()),
      blur: () => this.keys.clear(),
    };
    el.addEventListener('pointerdown', this.handlers.down);
    el.addEventListener('pointermove', this.handlers.move);
    el.addEventListener('pointerup', this.handlers.up);
    el.addEventListener('wheel', this.handlers.wheel, { passive: false });
    this.container.addEventListener('keydown', this.handlers.keydown);
    this.container.addEventListener('keyup', this.handlers.keyup);
    window.addEventListener('blur', this.handlers.blur);

    this.resizeObserver = new ResizeObserver(() => this.#resize());
    this.resizeObserver.observe(this.container);
  }

  #updatePointer(e) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.pointerDirty = true;
  }

  #pick() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hit = this.raycaster.intersectObjects(this.pickables, false)[0];
    return hit && hit.distance < 14 ? hit.object.userData.index : -1;
  }

  #applyLook() {
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }

  #walk(amount, strafe = 0) {
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const next = this.camera.position.clone().addScaledVector(forward, amount).addScaledVector(right, strafe);
    const clamped = clampToHall(next, this.length);
    this.camera.position.set(clamped.x, HALL.eye, clamped.z);
  }

  /** Glide to stand in front of artwork `index`. */
  flyTo(index) {
    const place = this.places[index];
    if (!place) return;
    const view = viewpoint(place);
    const to = new THREE.Vector3(view.position.x, view.position.y, view.position.z);
    const target = new THREE.Vector3(view.target.x, view.target.y, view.target.z);
    const dir = target.clone().sub(to);
    const endYaw = Math.atan2(-dir.x, -dir.z);
    const endPitch = Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
    // Turn the short way round
    let startYaw = this.yaw;
    while (endYaw - startYaw > Math.PI) startYaw += Math.PI * 2;
    while (endYaw - startYaw < -Math.PI) startYaw -= Math.PI * 2;

    if (this.reducedMotion) {
      this.camera.position.copy(to);
      this.yaw = endYaw;
      this.pitch = endPitch;
      this.#applyLook();
      return;
    }
    this.flight = { from: this.camera.position.clone(), to, startYaw, endYaw, startPitch: this.pitch, endPitch, t: 0, duration: 1.3 };
  }

  #resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  #loop = () => {
    this.frame = requestAnimationFrame(this.#loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);

    if (this.flight) {
      const f = this.flight;
      f.t = Math.min(1, f.t + dt / f.duration);
      const k = easeInOut(f.t);
      this.camera.position.lerpVectors(f.from, f.to, k);
      this.yaw = THREE.MathUtils.lerp(f.startYaw, f.endYaw, k);
      this.pitch = THREE.MathUtils.lerp(f.startPitch, f.endPitch, k);
      this.#applyLook();
      if (f.t >= 1) this.flight = null;
    } else if (this.keys.size) {
      const speed = 3.2 * dt;
      const k = this.keys;
      const forward = (k.has('w') || k.has('arrowup') ? 1 : 0) - (k.has('s') || k.has('arrowdown') ? 1 : 0);
      const turn = (k.has('arrowleft') ? 1 : 0) - (k.has('arrowright') ? 1 : 0);
      const strafe = (k.has('d') ? 1 : 0) - (k.has('a') ? 1 : 0);
      this.yaw += turn * 1.6 * dt;
      this.#applyLook();
      this.#walk(forward * speed, strafe * speed);
    }

    // Hover highlight: the frame under the cursor glows softly
    if (this.pointerDirty && !this.drag) {
      this.pointerDirty = false;
      const hit = this.#pick();
      if (hit !== this.hovered) {
        if (this.hovered >= 0) this.frames[this.hovered].material.emissive.set(0x000000);
        if (hit >= 0) this.frames[hit].material.emissive.set(0x3a2a08);
        this.hovered = hit;
        this.renderer.domElement.style.cursor = hit >= 0 ? 'pointer' : 'grab';
        this.onHover?.(hit);
      }
    }

    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    cancelAnimationFrame(this.frame);
    this.resizeObserver?.disconnect();
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.handlers.down);
    el.removeEventListener('pointermove', this.handlers.move);
    el.removeEventListener('pointerup', this.handlers.up);
    el.removeEventListener('wheel', this.handlers.wheel);
    this.container.removeEventListener('keydown', this.handlers.keydown);
    this.container.removeEventListener('keyup', this.handlers.keyup);
    window.removeEventListener('blur', this.handlers.blur);
    this.disposables.forEach((item) => item.dispose?.());
    this.renderer.dispose();
    el.remove();
  }
}

/** true if this browser can create a WebGL context. */
export function webglAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}
