import * as THREE from 'three';
import { AdminScene, canvasTexture } from './base';

const COLORS = { ok: 0x3fa77a, warn: 0xe0a43b, down: 0xf06a6e, off: 0x6b6457 };
const SERVICES = [
  { key: 'database', label: 'Database' },
  { key: 'sockets', label: 'Live connections' },
  { key: 'scheduler', label: 'Scheduler' },
  { key: 'email', label: 'Email' },
  { key: 'payments', label: 'Razorpay' },
];

/** ok | warn | down | off for each service, from the health report. */
export function serviceStates(h) {
  return {
    database: h.database.ok ? 'ok' : 'down',
    sockets: 'ok',
    scheduler: h.scheduler.healthy ? 'ok' : h.scheduler.running ? 'warn' : 'down',
    email: !h.email.configured ? 'off' : h.email.failuresLastWeek ? 'warn' : 'ok',
    payments: !h.payments.configured ? 'off' : h.payments.webhookConfigured ? 'ok' : 'warn',
  };
}

/** A gear: a disc with square teeth, extruded. */
function gearGeometry(radius, teeth, depth) {
  const shape = new THREE.Shape();
  const inner = radius * 0.82;
  for (let i = 0; i < teeth * 2; i += 1) {
    const a0 = (i / (teeth * 2)) * Math.PI * 2;
    const a1 = ((i + 1) / (teeth * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? radius : inner;
    if (i === 0) shape.moveTo(Math.cos(a0) * r, Math.sin(a0) * r);
    else shape.lineTo(Math.cos(a0) * r, Math.sin(a0) * r);
    shape.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
  }
  const hole = new THREE.Path();
  hole.absarc(0, 0, radius * 0.25, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
}

/**
 * The Health page's engine room: a central engine whose gears turn faster when the server is
 * busy, with a pipe out to each service's tank. Healthy pipes glow green with light flowing
 * through them; a failing one turns red, stops, and its warning lamp flashes. The connections
 * tank fills with the number of people connected.
 */
export class EngineRoomScene extends AdminScene {
  constructor(container, { health, ...options }) {
    super(container, { ...options, fov: 38 });
    this.#build();
    this.setHealth(health);
    this.begin();
  }

  #build() {
    const p = this.palette;
    const metal = this.track(new THREE.MeshStandardMaterial({ color: 0x3a3a42, metalness: 0.85, roughness: 0.35 }));
    const gold = this.track(new THREE.MeshStandardMaterial({ color: p.gold, metalness: 0.9, roughness: 0.3 }));
    this.goldMat = gold;

    const floor = new THREE.Mesh(
      this.track(new THREE.CircleGeometry(12, 64)),
      this.track(new THREE.MeshStandardMaterial({ color: p.floor, roughness: 0.8, envMapIntensity: 0.1 }))
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.4;
    this.scene.add(floor);
    this.floor = floor;

    // the engine: a drum with two gears on its face
    const drum = new THREE.Mesh(this.track(new THREE.CylinderGeometry(1.2, 1.3, 2.2, 48)), metal);
    drum.position.y = -0.3;
    this.scene.add(drum);
    this.gearA = new THREE.Mesh(this.track(gearGeometry(0.85, 14, 0.18)), gold);
    this.gearA.position.set(-0.42, 0.95, 0.4);
    this.gearA.rotation.x = -Math.PI / 2;
    this.gearB = new THREE.Mesh(this.track(gearGeometry(0.55, 9, 0.18)), gold);
    this.gearB.position.set(0.78, 0.95, 0.15);
    this.gearB.rotation.x = -Math.PI / 2;
    this.scene.add(this.gearA, this.gearB);

    // a striped texture that slides along the pipes to show flow
    const stripes = canvasTexture(64, 8, (ctx) => {
      ctx.fillStyle = 'rgba(255,255,255,0)';
      ctx.fillRect(0, 0, 64, 8);
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillRect(0, 0, 18, 8);
    }).texture;
    stripes.wrapS = THREE.RepeatWrapping;
    stripes.repeat.set(8, 1);
    this.stripes = this.track(stripes);

    this.services = SERVICES.map((svc, i) => {
      const a = -Math.PI * 0.75 + (i / (SERVICES.length - 1)) * Math.PI * 1.5;
      const tx = Math.sin(a) * 4.6;
      const tz = Math.cos(a) * 2.6 - 0.6;
      const start = new THREE.Vector3(Math.sin(a) * 1.25, -0.6, Math.cos(a) * 1.25);
      const end = new THREE.Vector3(tx * 0.9, -0.6, tz * 0.9);
      const curve = new THREE.CatmullRomCurve3([
        start,
        new THREE.Vector3((start.x + end.x) / 2, 0.2, (start.z + end.z) / 2),
        end,
      ]);
      const pipeMat = new THREE.MeshStandardMaterial({
        color: COLORS.ok,
        emissive: COLORS.ok,
        emissiveIntensity: 0.4,
        metalness: 0.4,
        roughness: 0.4,
      });
      const pipe = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.09, 12, false), pipeMat);
      const flowMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        map: this.stripes.clone(),
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      flowMat.map.repeat.set(8, 1);
      flowMat.map.wrapS = THREE.RepeatWrapping;
      flowMat.map.needsUpdate = true;
      const flow = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.1, 12, false), flowMat);
      const tank = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.55, 1.3, 32, 1, true),
        new THREE.MeshStandardMaterial({
          color: 0x9fb8ff,
          transparent: true,
          opacity: 0.18,
          metalness: 0.2,
          roughness: 0.1,
          side: THREE.DoubleSide,
        })
      );
      tank.position.set(tx, -0.75, tz);
      const liquid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.5, 0.5, 1.2, 32),
        new THREE.MeshStandardMaterial({
          color: COLORS.ok,
          emissive: COLORS.ok,
          emissiveIntensity: 0.35,
          transparent: true,
          opacity: 0.75,
        })
      );
      liquid.geometry.translate(0, 0.6, 0);
      liquid.position.set(tx, -1.35, tz);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.12, 32), gold);
      cap.position.set(tx, -0.04, tz);
      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 16, 12),
        new THREE.MeshBasicMaterial({ color: COLORS.ok, transparent: true })
      );
      lamp.position.set(tx, 0.12, tz);
      const lampLight = new THREE.PointLight(COLORS.ok, 2, 3, 1.6);
      lampLight.position.copy(lamp.position);
      const { texture } = canvasTexture(256, 64, (ctx, c) => {
        ctx.fillStyle = this.palette.text;
        ctx.font = '600 30px "Inter Variable", Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(svc.label, c.width / 2, c.height / 2);
      });
      const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
      label.scale.set(2.2, 0.55, 1);
      label.position.set(tx, 0.62, tz);
      this.scene.add(pipe, flow, tank, liquid, cap, lamp, lampLight, label);
      return { ...svc, pipeMat, flowMat, liquid, lamp, lampLight, level: 1, state: 'ok' };
    });

    this.key = new THREE.SpotLight(0xfff1d6, 140, 30, Math.PI / 4, 0.6, 1.5);
    this.key.position.set(2, 8, 6);
    this.scene.add(this.key);
  }

  applyTheme(p) {
    this.goldMat.color.set(p.gold);
    this.floor.material.color.set(p.floor);
  }

  setHealth(h) {
    const states = serviceStates(h);
    this.load = Math.min(1, (h.api.loadMs ?? 0) / 50);
    for (const svc of this.services) {
      svc.state = states[svc.key];
      const color = COLORS[svc.state];
      svc.pipeMat.color.set(color);
      svc.pipeMat.emissive.set(color);
      svc.liquid.material.color.set(color);
      svc.liquid.material.emissive.set(color);
      svc.lamp.material.color.set(color);
      svc.lampLight.color.set(color);
      svc.level =
        svc.key === 'sockets' ? Math.max(0.08, Math.min(1, h.sockets.connections / 40)) : svc.state === 'off' ? 0.1 : 0.85;
    }
    this.wake();
  }

  tick(dt, t) {
    const speed = this.reducedMotion ? 0 : 0.4 + this.load * 4;
    this.gearA.rotation.z += dt * speed;
    this.gearB.rotation.z -= dt * speed * (14 / 9);
    for (const [i, svc] of this.services.entries()) {
      const flowing = svc.state === 'ok' || svc.state === 'warn';
      if (flowing && !this.reducedMotion) svc.flowMat.map.offset.x -= dt * (svc.state === 'warn' ? 0.15 : 0.45);
      svc.flowMat.opacity = flowing ? 0.55 : 0;
      svc.liquid.scale.y += (svc.level - svc.liquid.scale.y) * Math.min(1, dt * 2);
      const blink =
        svc.state === 'down'
          ? Math.sin(t * 8 + i) > 0
            ? 1
            : 0.15
          : svc.state === 'warn'
            ? 0.6 + Math.sin(t * 3 + i) * 0.3
            : 0.9;
      svc.lampLight.intensity = blink * 3;
      svc.lamp.material.opacity = blink;
    }
    const sway = this.reducedMotion ? 0 : Math.sin(t * 0.12) * 0.25;
    const lean = this.pointer.inside ? this.pointer.x * 0.3 : 0;
    const { clientWidth: w, clientHeight: h } = this.container;
    const dist = 10.5 / Math.min(1.3, Math.max(0.75, w / h / 1.8));
    this.camera.position.set(Math.sin(sway + lean) * dist, 4.2, Math.cos(sway + lean) * dist);
    this.camera.lookAt(0, -0.3, 0);
    return this.reducedMotion ? this.pointer.inside : true;
  }
}
