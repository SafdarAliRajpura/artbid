import * as THREE from 'three';
import { AdminScene, easeInOut, easeOutCubic } from './base';

const R = 2.25; // door radius
const BOLTS = 8;
const T = { spin: [0, 0.8], bolts: [0.55, 1.05], swing: [1.05, 2.05], fade: 1.75, done: 2.3 };

const phase = (t, [a, b]) => THREE.MathUtils.clamp((t - a) / (b - a), 0, 1);

/**
 * The dashboard's entrance: a round gold vault door. The wheel spins, the bolts draw back and
 * the door swings open toward you on its hinge, with light spilling through. Calls onFade when
 * the page behind should start showing, and onDone at the end.
 */
export class VaultDoorScene extends AdminScene {
  constructor(container, { onFade, onDone, ...options }) {
    super(container, { ...options, fov: 38, maxPixelRatio: 1.5 });
    this.onFade = onFade;
    this.onDone = onDone;
    this.camera.position.set(0, 0, 8.6);
    this.camera.lookAt(0, 0, 0);
    this.#build();
    this.begin();
  }

  #build() {
    const p = this.palette;
    const gold = this.track(new THREE.MeshStandardMaterial({ color: p.gold, metalness: 0.92, roughness: 0.28 }));
    const goldDark = this.track(new THREE.MeshStandardMaterial({ color: p.goldDeep, metalness: 0.9, roughness: 0.4 }));
    const steel = this.track(new THREE.MeshStandardMaterial({ color: 0x2a2a30, metalness: 0.8, roughness: 0.45 }));

    // the wall and the frame around the opening
    const wall = new THREE.Mesh(
      this.track(new THREE.RingGeometry(R * 1.18, 30, 96)),
      this.track(new THREE.MeshStandardMaterial({ color: p.wall, roughness: 0.9 }))
    );
    wall.position.z = -0.3;
    const frame = new THREE.Mesh(this.track(new THREE.TorusGeometry(R * 1.08, 0.16, 24, 120)), steel);
    frame.position.z = -0.1;
    const trim = new THREE.Mesh(this.track(new THREE.TorusGeometry(R * 1.16, 0.035, 12, 120)), gold);
    trim.position.z = 0;
    this.scene.add(wall, frame, trim);

    // the light waiting behind the door
    this.glowMat = this.track(new THREE.MeshBasicMaterial({ color: 0xfff1d6, transparent: true, opacity: 0 }));
    const glow = new THREE.Mesh(this.track(new THREE.CircleGeometry(R * 1.06, 96)), this.glowMat);
    glow.position.z = -0.55;
    this.behind = new THREE.PointLight(0xffe2b0, 0, 14, 1.4);
    this.behind.position.set(0, 0, -0.4);
    this.scene.add(glow, this.behind);

    // the door, hinged on its left edge
    this.hinge = new THREE.Group();
    this.hinge.position.set(-R, 0, 0);
    const door = new THREE.Group();
    door.position.set(R, 0, 0.05);
    const slab = new THREE.Mesh(this.track(new THREE.CylinderGeometry(R, R, 0.42, 96)), gold);
    slab.rotation.x = Math.PI / 2;
    door.add(slab);
    for (const [r, t] of [
      [R * 0.86, 0.05],
      [R * 0.62, 0.035],
      [R * 0.3, 0.05],
    ]) {
      const ring = new THREE.Mesh(this.track(new THREE.TorusGeometry(r, t, 12, 96)), goldDark);
      ring.position.z = 0.22;
      door.add(ring);
    }
    // rivets round the edge
    const rivetGeo = this.track(new THREE.SphereGeometry(0.06, 12, 8));
    for (let i = 0; i < 24; i += 1) {
      const a = (i / 24) * Math.PI * 2;
      const rivet = new THREE.Mesh(rivetGeo, goldDark);
      rivet.position.set(Math.cos(a) * R * 0.93, Math.sin(a) * R * 0.93, 0.21);
      door.add(rivet);
    }
    // the wheel: a ring and three spokes round a hub
    this.wheel = new THREE.Group();
    this.wheel.position.z = 0.42;
    this.wheel.add(new THREE.Mesh(this.track(new THREE.TorusGeometry(0.72, 0.06, 16, 64)), gold));
    const spokeGeo = this.track(new THREE.CylinderGeometry(0.04, 0.04, 1.44, 12));
    for (let i = 0; i < 3; i += 1) {
      const spoke = new THREE.Mesh(spokeGeo, gold);
      spoke.rotation.z = (i / 3) * Math.PI;
      this.wheel.add(spoke);
    }
    const hub = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.16, 0.16, 0.18, 32)), goldDark);
    hub.rotation.x = Math.PI / 2;
    this.wheel.add(hub);
    door.add(this.wheel);
    // bolts sticking out of the rim into the frame
    this.bolts = [];
    const boltGeo = this.track(new THREE.CylinderGeometry(0.09, 0.09, 0.5, 16));
    for (let i = 0; i < BOLTS; i += 1) {
      const a = (i / BOLTS) * Math.PI * 2 + Math.PI / BOLTS;
      const bolt = new THREE.Mesh(boltGeo, steel);
      bolt.rotation.z = a - Math.PI / 2;
      bolt.userData = { a };
      door.add(bolt);
      this.bolts.push(bolt);
    }
    this.hinge.add(door);
    this.scene.add(this.hinge);

    this.key = new THREE.SpotLight(0xfff1d6, 120, 30, Math.PI / 5, 0.6, 1.5);
    this.key.position.set(3, 4, 8);
    this.scene.add(this.key);
  }

  tick(dt, t) {
    const spin = easeInOut(phase(t, T.spin));
    this.wheel.rotation.z = -spin * Math.PI * 2;

    const pull = easeOutCubic(phase(t, T.bolts));
    for (const bolt of this.bolts) {
      const r = R + 0.18 - pull * 0.42;
      bolt.position.set(Math.cos(bolt.userData.a) * r, Math.sin(bolt.userData.a) * r, 0);
    }

    const swing = easeInOut(phase(t, T.swing));
    this.hinge.rotation.y = -swing * 1.75;
    this.glowMat.opacity = 0.15 + swing * 0.85;
    this.behind.intensity = 10 + swing * 140;
    // lean in through the opening as it widens
    this.camera.position.z = 8.6 - swing * 3;
    this.camera.lookAt(0, 0, -1);

    if (t >= T.fade && !this.faded) {
      this.faded = true;
      this.onFade?.();
    }
    if (t >= T.done && !this.finished) {
      this.finished = true;
      this.onDone?.();
      return false;
    }
    return true;
  }
}
