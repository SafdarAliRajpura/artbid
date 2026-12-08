import * as THREE from 'three';
import { imageUrl } from '@/lib/images';
import { AdminScene, canvasTexture, easeOutBack, easeOutCubic } from './base';
import { CLOCK_RINGS, clockLayout, heat } from '../adminMath';

const FACE_R = 4.1; // the enamel, where the lots stand
const BEZEL_R = 4.9; // the brass chapter ring with the hours
const TEX = 1536;
const PX = TEX / 2 / BEZEL_R; // canvas pixels per scene unit
const PIN = { next: 0.55, later: 0.42, past: 0.26 };
const SWEEP_EVERY = 7; // seconds between sweeps of light round the next 24 hours
const SWEEP_FOR = 3.2;
const TAU = Math.PI * 2;
const HOURS = ['Midnight', '3', '6', '9', 'Noon', '3', '6', '9']; // every third hour; am before noon
const SANS = '"Inter Variable", Inter, system-ui, sans-serif';
const SERIF = '"Cormorant Garamond Variable", "Cormorant Garamond", Georgia, serif';

const IST_TIME = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

/** Point on the dial (lying flat, midnight away from the camera, clockwise from above). */
const onDial = (angle, radius, y = 0) => new THREE.Vector3(Math.sin(angle) * radius, y, -Math.cos(angle) * radius);
/** How far `a` is ahead of `from`, clockwise, in [0, 2π). */
const ahead = (from, a) => (((a - from) % TAU) + TAU) % TAU;

/** A soft round spot of light (for pools under the lots and the glow at the hand's tip). */
function spotTexture() {
  return canvasTexture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }).texture;
}

/**
 * A wedge of light whose bright edge points at midnight (up the canvas) and fades away
 * anticlockwise over `trail` of a turn: the afterglow behind the hand, or the passing sweep.
 */
function wedgeTexture(trail, inner, outer) {
  return canvasTexture(512, 512, (ctx) => {
    if (!ctx.createConicGradient) return;
    const c = 256;
    const conic = ctx.createConicGradient(-Math.PI / 2, c, c);
    conic.addColorStop(0, 'rgba(255,255,255,0)');
    conic.addColorStop(1 - trail, 'rgba(255,255,255,0)');
    conic.addColorStop(0.985, 'rgba(255,255,255,0.75)');
    conic.addColorStop(1, 'rgba(255,255,255,1)');
    ctx.fillStyle = conic;
    ctx.fillRect(0, 0, 512, 512);
    // keep it to a band of the face
    ctx.globalCompositeOperation = 'destination-in';
    const radial = ctx.createRadialGradient(c, c, 0, c, c, c);
    radial.addColorStop(0, 'rgba(0,0,0,0)');
    radial.addColorStop(inner, 'rgba(0,0,0,1)');
    radial.addColorStop(outer, 'rgba(0,0,0,1)');
    radial.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, 512, 512);
  }).texture;
}

/**
 * "The auction clock": a brass 24-hour dial lying in 3D, in Indian time with midnight at the top.
 * Every live or upcoming lot stands round it on a gold pin at the hour it closes (or opens): the
 * next 24 hours on the middle ring, later this week outside, the last day's closed lots inside.
 * A glowing hand points at now, a sweep of light runs ahead of it, and the lots closing soonest
 * glow warmest. Hover a lot for its details, click to open it, drag to turn the dial.
 * State is pushed in from React: setItems().
 */
export class AuctionClockScene extends AdminScene {
  constructor(container, { items = [], now = () => Date.now(), onSelect, onHover, ...options }) {
    super(container, { ...options, fov: 32, transparent: true, maxPixelRatio: 1.75 });
    this.now = now;
    this.onSelect = onSelect;
    this.onHover = onHover;
    this.lots = new Map(); // id → { group, stand, art, frame, ... }
    this.loader = new THREE.TextureLoader();
    this.loader.setCrossOrigin('anonymous');
    this.hovered = null;
    this.spin = { angle: 0, velocity: 0, released: 0 };
    this.drag = null;

    this.dial = new THREE.Group();
    this.scene.add(this.dial);
    this.#buildClock();
    this.#bindInput();
    this.#frameCamera();
    this.setItems(items);
    this.begin();
  }

  /* ---------- the clock ---------- */

  #buildClock() {
    const p = this.palette;
    this.face = canvasTexture(TEX, TEX);
    this.face.texture.anisotropy = 8;
    this.faceMat = this.track(
      new THREE.MeshStandardMaterial({ map: this.face.texture, roughness: 0.55, metalness: 0.15, envMapIntensity: 0.5 })
    );
    const face = new THREE.Mesh(this.track(new THREE.CircleGeometry(BEZEL_R, 128)), this.faceMat);
    face.rotation.x = -Math.PI / 2;
    this.dial.add(face);
    this.#drawFace();

    // the case: a brass drum under the face, and two polished rims
    this.goldMat = this.track(new THREE.MeshStandardMaterial({ color: p.gold, metalness: 0.9, roughness: 0.28 }));
    this.deepMat = this.track(new THREE.MeshStandardMaterial({ color: p.goldDeep, metalness: 0.8, roughness: 0.4 }));
    const drum = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(BEZEL_R + 0.06, BEZEL_R + 0.18, 0.32, 128, 1, true)),
      this.deepMat
    );
    drum.position.y = -0.16;
    this.dial.add(drum);
    for (const [radius, tube] of [
      [FACE_R + 0.03, 0.05],
      [BEZEL_R + 0.02, 0.085],
    ]) {
      const rim = new THREE.Mesh(this.track(new THREE.TorusGeometry(radius, tube, 16, 160)), this.goldMat);
      rim.rotation.x = Math.PI / 2;
      this.dial.add(rim);
    }

    // the hand: a long gilt blade with a counterweight, glowing at the tip
    this.hand = new THREE.Group();
    const blade = new THREE.Shape();
    blade.moveTo(0, -0.62);
    blade.lineTo(0.16, -0.5);
    blade.lineTo(0.1, 0);
    blade.lineTo(0, FACE_R - 0.12);
    blade.lineTo(-0.1, 0);
    blade.lineTo(-0.16, -0.5);
    blade.closePath();
    const bladeGeo = this.track(
      new THREE.ExtrudeGeometry(blade, {
        depth: 0.035,
        bevelEnabled: true,
        bevelSize: 0.012,
        bevelThickness: 0.012,
        bevelSegments: 2,
      })
    );
    bladeGeo.rotateX(-Math.PI / 2);
    this.handMat = this.track(
      new THREE.MeshStandardMaterial({
        color: p.goldBright,
        emissive: p.goldBright,
        emissiveIntensity: 0.35,
        metalness: 0.85,
        roughness: 0.22,
      })
    );
    const bladeMesh = new THREE.Mesh(bladeGeo, this.handMat);
    bladeMesh.position.y = 0.09;
    const boss = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.2, 0.24, 0.16, 48)), this.goldMat);
    boss.position.y = 0.08;
    const cap = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.11, 24, 16)), this.handMat);
    cap.position.y = 0.17;
    this.hand.add(bladeMesh, boss, cap);

    this.spot = this.track(spotTexture());
    this.tipGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.spot,
        color: p.warm,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.tipGlow.position.copy(onDial(0, FACE_R - 0.2, 0.15));
    this.tipGlow.scale.setScalar(0.9);
    this.hand.add(this.tipGlow);

    // the afterglow on the face behind the hand
    const plane = this.track(new THREE.PlaneGeometry(FACE_R * 2, FACE_R * 2));
    plane.rotateX(-Math.PI / 2);
    this.trailMat = this.track(
      new THREE.MeshBasicMaterial({
        map: this.track(wedgeTexture(0.16, 0.08, 0.94)),
        color: p.goldBright,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const trail = new THREE.Mesh(plane, this.trailMat);
    trail.position.y = 0.012;
    this.hand.add(trail);
    this.dial.add(this.hand);

    // the sweep: a beam of light that runs ahead of the hand through the next 24 hours
    this.sweep = new THREE.Group();
    this.sweepMat = this.track(
      new THREE.MeshBasicMaterial({
        map: this.track(wedgeTexture(0.05, 0.1, 0.96)),
        color: p.warm,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const beam = new THREE.Mesh(plane, this.sweepMat);
    beam.position.y = 0.016;
    this.sweepLight = new THREE.PointLight(0xffd59a, 0, 4.5, 1.6);
    this.sweepLight.position.copy(onDial(0, FACE_R - 0.3, 0.9));
    this.sweep.add(beam, this.sweepLight);
    this.dial.add(this.sweep);

    // "Now · 3:15 pm", just outside the bezel where the hand points
    this.nowLabel = canvasTexture(512, 112);
    this.nowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.nowLabel.texture, transparent: true, depthWrite: false, depthTest: false })
    );
    this.nowSprite.scale.set(1.75, 0.38, 1);
    this.nowSprite.renderOrder = 3;
    this.dial.add(this.nowSprite);

    // the ray from the centre to a hovered lot's exact hour
    const rayGeo = this.track(new THREE.BoxGeometry(0.035, 0.006, 1));
    rayGeo.translate(0, 0, -0.5);
    this.rayMat = this.track(
      new THREE.MeshBasicMaterial({
        color: p.goldBright,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.ray = new THREE.Mesh(rayGeo, this.rayMat);
    this.ray.position.y = 0.02;
    this.ray.scale.z = FACE_R + 0.1;
    this.dial.add(this.ray);

    // shared pieces for the lots
    this.pinGeo = this.track(new THREE.CylinderGeometry(0.013, 0.013, 1, 8));
    this.pinGeo.translate(0, 0.5, 0);
    this.studGeo = this.track(new THREE.CylinderGeometry(0.07, 0.085, 0.035, 24));
    this.poolGeo = this.track(new THREE.PlaneGeometry(1, 1));
    this.poolGeo.rotateX(-Math.PI / 2);
    this.dotGeo = this.track(new THREE.CircleGeometry(0.045, 20));
    this.dotMat = this.track(new THREE.MeshBasicMaterial({ color: 0xc0262d }));
    // an unseen box round each lot that doesn't move when it lifts, so hovering never flickers
    this.hitGeo = this.track(new THREE.BoxGeometry(1, 1, 1));
    this.hitGeo.translate(0, 0.5, 0);
    this.hitMat = this.track(new THREE.MeshBasicMaterial({ visible: false }));

    this.key = new THREE.DirectionalLight(0xfff1d6, 1.1);
    this.key.position.set(-3, 9, 5);
    this.rimLight = new THREE.DirectionalLight(0xffd9a0, 0.5);
    this.rimLight.position.set(5, 3, -6);
    this.scene.add(this.key, this.rimLight);
  }

  /** The enamel face and brass chapter ring, drawn once per theme. */
  #drawFace() {
    const night = this.theme === 'night';
    const gold = night ? '#c9a24d' : '#86641f';
    // daylight and the studio reflections would bleach a cream face white: take it down a shade
    this.faceMat.color.set(night ? 0xffffff : 0xcbc1ae);
    this.face.redraw((ctx) => {
      const c = TEX / 2;
      const r = (units) => units * PX;
      const at = (angle, radius) => [c + Math.sin(angle) * r(radius), c - Math.cos(angle) * r(radius)];

      // brass chapter ring
      const brass = ctx.createRadialGradient(c, c, r(FACE_R), c, c, r(BEZEL_R));
      if (night) {
        brass.addColorStop(0, '#3a2f1c');
        brass.addColorStop(0.5, '#5a4626');
        brass.addColorStop(1, '#2e2516');
      } else {
        brass.addColorStop(0, '#d8c08a');
        brass.addColorStop(0.5, '#ead6a2');
        brass.addColorStop(1, '#cdb277');
      }
      ctx.fillStyle = brass;
      ctx.beginPath();
      ctx.arc(c, c, r(BEZEL_R), 0, TAU);
      ctx.fill();

      // enamel, a little lighter at the centre
      const enamel = ctx.createRadialGradient(c, c, 0, c, c, r(FACE_R));
      enamel.addColorStop(0, night ? '#25212a' : '#fffbf2');
      enamel.addColorStop(1, night ? '#131117' : '#f1e8d6');
      ctx.fillStyle = enamel;
      ctx.beginPath();
      ctx.arc(c, c, r(FACE_R), 0, TAU);
      ctx.fill();

      // guilloché: fine engraved circles and a sunburst
      ctx.save();
      ctx.beginPath();
      ctx.arc(c, c, r(FACE_R), 0, TAU);
      ctx.clip();
      ctx.strokeStyle = night ? 'rgba(233,207,143,0.05)' : 'rgba(122,90,26,0.06)';
      ctx.lineWidth = 1;
      for (let k = 14; k < r(FACE_R); k += 7) {
        ctx.beginPath();
        ctx.arc(c, c, k, 0, TAU);
        ctx.stroke();
      }
      ctx.strokeStyle = night ? 'rgba(233,207,143,0.035)' : 'rgba(122,90,26,0.045)';
      for (let i = 0; i < 288; i += 1) {
        const a = (i / 288) * TAU;
        ctx.beginPath();
        ctx.moveTo(...at(a, 0.5));
        ctx.lineTo(...at(a, FACE_R));
        ctx.stroke();
      }
      ctx.restore();

      // the three rings the lots stand on
      const guides = [
        [CLOCK_RINGS.past.radius, [2, 9], 0.4],
        [CLOCK_RINGS.next.radius, [], 0.55],
        [CLOCK_RINGS.later.radius, [10, 8], 0.42],
      ];
      for (const [radius, dash, alpha] of guides) {
        ctx.setLineDash(dash);
        ctx.strokeStyle = night ? `rgba(201,162,77,${alpha})` : `rgba(154,118,49,${alpha + 0.1})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(c, c, r(radius), 0, TAU);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // minute marks round the edge of the enamel: quarter hours, hours, and every third hour
      for (let i = 0; i < 96; i += 1) {
        const a = (i / 96) * TAU;
        const major = i % 12 === 0;
        const hour = i % 4 === 0;
        ctx.strokeStyle = gold;
        ctx.globalAlpha = major ? 1 : hour ? 0.75 : 0.4;
        ctx.lineWidth = major ? 5 : hour ? 3 : 1.5;
        ctx.beginPath();
        ctx.moveTo(...at(a, FACE_R - (major ? 0.34 : hour ? 0.22 : 0.12)));
        ctx.lineTo(...at(a, FACE_R - 0.03));
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // hours on the chapter ring
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if ('letterSpacing' in ctx) ctx.letterSpacing = '6px';
      const ink = night ? '#ecd08c' : '#5d4413';
      const shade = night ? 'rgba(0,0,0,0.45)' : 'rgba(255,255,255,0.6)';
      const engrave = (text, x, y) => {
        ctx.fillStyle = shade;
        ctx.fillText(text, x + 1.5, y + 2);
        ctx.fillStyle = ink;
        ctx.fillText(text, x, y);
      };
      HOURS.forEach((label, i) => {
        const [x, y] = at((i / 8) * TAU, (FACE_R + BEZEL_R) / 2);
        if (i % 4 === 0) {
          // midnight and noon, spelled out where the ring runs across
          ctx.font = `600 44px ${SANS}`;
          engrave(label.toUpperCase(), x, y);
          return;
        }
        // a numeral with am / pm under it: narrow enough for the sides of the ring
        ctx.font = `600 64px ${SERIF}`;
        engrave(label, x, y - 12);
        ctx.font = `700 24px ${SANS}`;
        engrave(i < 4 ? 'AM' : 'PM', x + 3, y + 30);
      });
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      // a jewel between the hour names
      for (let i = 0; i < 24; i += 1) {
        if (i % 3 === 0) continue;
        const [x, y] = at((i / 24) * TAU, (FACE_R + BEZEL_R) / 2);
        ctx.fillStyle = night ? 'rgba(236,208,140,0.55)' : 'rgba(93,68,19,0.45)';
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, TAU);
        ctx.fill();
      }

      // the maker's mark under the centre
      ctx.font = `italic 600 52px ${SERIF}`;
      ctx.fillStyle = night ? 'rgba(236,208,140,0.5)' : 'rgba(93,68,19,0.45)';
      ctx.fillText('ArtBid', c, c + r(0.78));
      ctx.font = `500 22px ${SANS}`;
      if ('letterSpacing' in ctx) ctx.letterSpacing = '8px';
      ctx.fillText('INDIAN STANDARD TIME', c, c + r(1.08));
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    });
  }

  #drawNow(text) {
    this.nowText = text;
    const night = this.theme === 'night';
    this.nowLabel.redraw((ctx, canvas) => {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 46px ${SANS}`;
      if ('letterSpacing' in ctx) ctx.letterSpacing = '5px';
      ctx.shadowColor = night ? 'rgba(0,0,0,0.8)' : 'rgba(255,255,255,0.9)';
      ctx.shadowBlur = 12;
      ctx.fillStyle = night ? '#f3d898' : '#7a5a1a';
      ctx.fillText(text, canvas.width / 2, canvas.height / 2);
    });
  }

  applyTheme(p) {
    this.goldMat.color.set(p.gold);
    this.deepMat.color.set(p.goldDeep);
    this.handMat.color.set(p.goldBright);
    this.handMat.emissive.set(p.goldBright);
    this.trailMat.color.set(p.goldBright);
    this.trailMat.opacity = this.theme === 'day' ? 0.32 : 0.45;
    this.sweepMat.color.set(p.warm);
    this.tipGlow.material.color.set(p.warm);
    this.rayMat.color.set(this.theme === 'day' ? p.goldDeep : p.goldBright);
    this.rayMat.blending = this.theme === 'day' ? THREE.NormalBlending : THREE.AdditiveBlending;
    this.#drawFace();
    if (this.nowText) this.#drawNow(this.nowText);
    for (const lot of this.lots.values()) this.#styleLot(lot);
  }

  /* ---------- lots ---------- */

  setItems(items = []) {
    const { lots: laidOut } = clockLayout(items, this.now());
    const ids = new Set(laidOut.map((l) => l.id));
    for (const id of [...this.lots.keys()]) if (!ids.has(id)) this.#remove(id);
    let order = 0;
    const nowAngle = this.#nowAngle();
    // lots rise in round the dial, starting at the hand
    const sorted = [...laidOut].sort((a, b) => ahead(nowAngle, a.angle) - ahead(nowAngle, b.angle));
    for (const data of sorted) {
      const lot = this.lots.get(data.id) ?? this.#create(data, order++);
      const ringChanged = lot.data.ring !== data.ring;
      lot.data = data;
      lot.target = { angle: data.angle, radius: data.radius };
      if (ringChanged) this.#shape(lot);
      this.#styleLot(lot);
    }
    this.wake();
  }

  #create(data, order) {
    const group = new THREE.Group();
    group.position.copy(onDial(data.angle, data.radius));
    const stud = new THREE.Mesh(this.studGeo, this.goldMat);
    stud.position.y = 0.017;
    const pin = new THREE.Mesh(this.pinGeo, this.goldMat);

    // the artwork in a gold frame, always turned to face you
    const stand = new THREE.Group();
    const artMat = new THREE.MeshBasicMaterial({ color: 0x2a2620 });
    const art = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), artMat);
    art.position.z = 0.022;
    const frameMat = new THREE.MeshStandardMaterial({
      color: this.palette.gold,
      metalness: 0.85,
      roughness: 0.3,
      emissive: 0x000000,
    });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.04), frameMat);
    art.userData.lotId = data.id;
    frame.userData.lotId = data.id;
    stand.add(frame, art);

    // a pool of light on the enamel under it
    const poolMat = new THREE.MeshBasicMaterial({
      map: this.spot,
      transparent: true,
      depthWrite: false,
      opacity: 0,
      blending: THREE.AdditiveBlending,
    });
    const pool = new THREE.Mesh(this.poolGeo, poolMat);
    pool.position.y = 0.008;

    const hit = new THREE.Mesh(this.hitGeo, this.hitMat);
    hit.userData.lotId = data.id;
    group.add(stud, pin, stand, pool, hit);
    this.dial.add(group);

    const lot = {
      group,
      stud,
      pin,
      stand,
      art,
      frame,
      pool,
      hit,
      data,
      born: this.elapsed + 0.35 + order * 0.045,
      lift: 0,
      grow: 1,
      glint: 0,
      angle: data.angle,
      radius: data.radius,
    };
    this.#shape(lot);
    if (data.image?.url) {
      this.loader.load(imageUrl(data.image, 240), (texture) => {
        if (this.disposed || !this.lots.has(data.id)) return texture.dispose();
        texture.colorSpace = THREE.SRGBColorSpace;
        artMat.map = texture;
        artMat.needsUpdate = true;
        this.#styleLot(lot);
        this.wake();
      });
    }
    this.lots.set(data.id, lot);
    return lot;
  }

  /** Size the frame and pin for the lot's ring and picture. */
  #shape(lot) {
    const { size } = CLOCK_RINGS[lot.data.ring];
    const img = lot.data.image;
    const aspect = img?.width && img?.height ? img.width / img.height : 0.8;
    const w = aspect >= 1 ? size : size * aspect;
    const h = aspect >= 1 ? size / aspect : size;
    const pinH = PIN[lot.data.ring];
    lot.art.scale.set(w, h, 1);
    lot.frame.scale.set(w + 0.07, h + 0.07, 1);
    lot.pin.scale.y = pinH;
    lot.stand.position.y = pinH + h / 2;
    lot.height = pinH + h;
    lot.pool.scale.setScalar(size * 2.4);
    // room for the frame grown and lifted under the pointer
    lot.hit.scale.set(w * 1.3 + 0.08, pinH + h * 1.3 + 0.28, Math.min(w, h) * 0.8);
    if (lot.data.ring === 'past' && lot.data.sold && !lot.dot) {
      // the gallery's red dot: sold
      lot.dot = new THREE.Mesh(this.dotGeo, this.dotMat);
      lot.stand.add(lot.dot);
    }
    if (lot.dot) lot.dot.position.set(w / 2 + 0.07, -h / 2 - 0.07, 0.03);
  }

  /** Tint by what the lot is: live in full colour, upcoming veiled and cool, closed ones dimmed. */
  #styleLot(lot) {
    const night = this.theme === 'night';
    const { status, ring } = lot.data;
    const art = lot.art.material;
    const tint =
      status === 'scheduled'
        ? night
          ? 0x9fb0d0
          : 0xc6d2ea
        : ring === 'past'
          ? night
            ? 0x6b6660
            : 0xa39d94
          : 0xffffff;
    art.color.set(art.map ? tint : 0x2a2620);
    lot.frame.material.color.set(ring === 'past' ? this.palette.goldDeep : this.palette.gold);
    lot.pool.material.blending = night ? THREE.AdditiveBlending : THREE.NormalBlending;
  }

  #remove(id) {
    const lot = this.lots.get(id);
    if (!lot) return;
    if (this.hovered === lot) this.#setHovered(null);
    this.dial.remove(lot.group);
    lot.art.geometry.dispose();
    lot.art.material.map?.dispose();
    lot.art.material.dispose();
    lot.frame.geometry.dispose();
    lot.frame.material.dispose();
    lot.pool.material.dispose();
    this.lots.delete(id);
  }

  /* ---------- camera ---------- */

  /**
   * Fit the dial to the canvas: try a camera, see where the bezel, the drum and the tallest frames
   * land on screen, then move closer or further and re-aim until they fill it, centred.
   */
  #frameCamera() {
    const { clientWidth: w, clientHeight: h } = this.container;
    this.camera.aspect = w / h || 2;
    this.camera.updateProjectionMatrix();
    this.elevation = 0.86; // radians above the dial: steep enough to read it, low enough to feel 3D
    const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const points = [];
    for (let i = 0; i < 48; i += 1) {
      const a = (i / 48) * TAU;
      points.push(onDial(a, BEZEL_R + 0.2, 0), onDial(a, BEZEL_R + 0.2, -0.32));
      points.push(onDial(a, CLOCK_RINGS.later.radius, PIN.later + CLOCK_RINGS.later.size + 0.1));
    }
    this.target = new THREE.Vector3(0, 0, 0.6);
    this.distance = 14;
    const v = new THREE.Vector3();
    for (let pass = 0; pass < 8; pass += 1) {
      this.#placeCamera(0, this.elevation);
      let [minX, maxX, minY, maxY] = [Infinity, -Infinity, Infinity, -Infinity];
      for (const p of points) {
        v.copy(p).project(this.camera);
        minX = Math.min(minX, v.x);
        maxX = Math.max(maxX, v.x);
        minY = Math.min(minY, v.y);
        maxY = Math.max(maxY, v.y);
      }
      const fill = Math.max((maxY - minY) / 2 / 0.93, (maxX - minX) / 2 / 0.9);
      this.target.z -= (((minY + maxY) / 2) * this.distance * tan) / Math.sin(this.elevation);
      this.distance *= fill;
    }
  }

  #placeCamera(yaw, elevation) {
    const d = this.distance;
    this.camera.position.set(
      this.target.x + Math.sin(yaw) * Math.cos(elevation) * d,
      this.target.y + Math.sin(elevation) * d,
      this.target.z + Math.cos(yaw) * Math.cos(elevation) * d
    );
    this.camera.lookAt(this.target);
    this.camera.updateMatrixWorld();
  }

  resized() {
    this.#frameCamera();
  }

  #nowAngle() {
    const t = new Date(this.now());
    const ms = t.getTime() + 5.5 * 3_600_000;
    return ((((ms % 86_400_000) + 86_400_000) % 86_400_000) / 86_400_000) * TAU;
  }

  /* ---------- input ---------- */

  #bindInput() {
    const el = this.renderer.domElement;
    this.onDown = (event) => {
      if (event.button !== 0) return;
      this.drag = { x: event.clientX, last: event.clientX, at: performance.now(), moved: 0 };
      this.spin.velocity = 0;
      el.setPointerCapture?.(event.pointerId);
      this.wake();
    };
    this.onUp = (event) => {
      if (!this.drag) return;
      const { moved } = this.drag;
      this.drag = null;
      this.spin.released = this.elapsed;
      el.releasePointerCapture?.(event.pointerId);
      if (moved < 5) {
        const hit = this.pick(this.#targets())[0];
        const id = hit?.object.userData.lotId;
        if (id) this.onSelect?.(id);
      }
      this.wake();
    };
    el.addEventListener('pointerdown', this.onDown);
    el.addEventListener('pointerup', this.onUp);
    el.addEventListener('pointercancel', this.onUp);
  }

  pointerMoved(event) {
    if (this.drag) {
      const dx = event.clientX - this.drag.last;
      const now = performance.now();
      this.drag.moved = Math.max(this.drag.moved, Math.abs(event.clientX - this.drag.x));
      this.drag.last = event.clientX;
      const turn = dx * 0.0065;
      this.spin.angle += turn;
      this.spin.velocity = turn / Math.max(0.008, (now - this.drag.at) / 1000);
      this.drag.at = now;
    }
    this.wake();
  }

  pointerLeft() {
    if (!this.drag) this.#setHovered(null);
    this.renderer.domElement.style.cursor = '';
  }

  #targets() {
    return [...this.lots.values()].map((lot) => lot.hit);
  }

  #setHovered(lot) {
    if (this.hovered === lot) return;
    this.hovered = lot;
    if (!lot) this.onHover?.(null);
  }

  /* ---------- frame ---------- */

  tick(dt, t) {
    const now = this.now();
    const nowAngle = this.#nowAngle();
    const night = this.theme === 'night';
    const k = (rate) => Math.min(1, dt * rate);

    // the hand swings round from midnight to now when the clock first appears
    const intro = easeOutBack(THREE.MathUtils.clamp((t - 0.15) / 1.6, 0, 1));
    const handAngle = nowAngle * intro;
    this.hand.rotation.y = -handAngle;
    const label = `NOW · ${IST_TIME.format(now).toUpperCase()}`;
    if (label !== this.nowText) this.#drawNow(label);
    this.nowSprite.position.copy(onDial(handAngle, BEZEL_R + 0.55, 0.25));
    this.nowSprite.material.opacity = THREE.MathUtils.clamp((t - 1.2) / 0.6, 0, 1);
    this.tipGlow.scale.setScalar(0.85 + Math.sin(t * 2.2) * 0.12);
    this.handMat.emissiveIntensity = (night ? 0.32 : 0.12) + Math.sin(t * 2.2) * 0.06;

    // a sweep of light runs ahead of the hand every few seconds, fading toward tomorrow
    const phase = intro < 1 ? 2 : ((t - 2) % SWEEP_EVERY) / SWEEP_FOR;
    const sweeping = t > 2 && phase < 1;
    const sweepAngle = nowAngle + easeOutCubic(Math.min(phase, 1)) * TAU * 0.98;
    const envelope = sweeping ? Math.min(1, phase * 10) * (1 - phase) ** 0.8 : 0;
    this.sweep.rotation.y = -sweepAngle;
    this.sweepMat.opacity = envelope * (night ? 0.55 : 0.35);
    this.sweepLight.intensity = envelope * (night ? 9 : 5);

    // drag to turn the dial; let go and it glides, then settles back to midnight-at-the-top
    if (!this.drag) {
      this.spin.angle += this.spin.velocity * dt;
      this.spin.velocity *= Math.exp(-dt * 3.2);
      if (Math.abs(this.spin.velocity) < 0.02 && t - this.spin.released > 2.5) {
        const home = Math.round(this.spin.angle / TAU) * TAU;
        this.spin.angle += (home - this.spin.angle) * k(1.8);
      }
    }
    this.dial.rotation.y = this.spin.angle;

    // hover
    let hit = null;
    if (this.pointer.inside && !this.drag) {
      const id = this.pick(this.#targets())[0]?.object.userData.lotId;
      hit = id ? this.lots.get(id) : null;
      this.#setHovered(hit);
    }
    this.renderer.domElement.style.cursor = this.drag
      ? 'grabbing'
      : this.hovered
        ? 'pointer'
        : this.pointer.inside
          ? 'grab'
          : '';
    const hovered = this.hovered;
    if (hovered) {
      this.ray.rotation.y = -hovered.data.trueAngle;
      this.ray.scale.z = FACE_R + 0.05;
    }
    this.rayMat.opacity += ((hovered ? (night ? 0.75 : 0.6) : 0) - this.rayMat.opacity) * k(10);

    for (const lot of this.lots.values()) {
      const { status, ring } = lot.data;
      // glide to its place if the layout changed
      lot.angle += (lot.target.angle - lot.angle) * k(4);
      lot.radius += (lot.target.radius - lot.radius) * k(4);
      lot.group.position.copy(onDial(lot.angle, lot.radius));

      // rise in, then lift and grow a little under the pointer
      const rise = easeOutBack(THREE.MathUtils.clamp((t - lot.born) / 0.7, 0, 1));
      const isHover = lot === hovered;
      lot.lift += ((isHover ? 0.22 : 0) - lot.lift) * k(9);
      lot.grow += ((isHover ? 1.28 : 1) - lot.grow) * k(9);
      lot.group.scale.setScalar(Math.max(0.001, rise));
      lot.group.position.y = (1 - rise) * -0.4;
      lot.stand.position.y = PIN[ring] + lot.art.scale.y / 2 + lot.lift;
      lot.pin.scale.y = PIN[ring] + lot.lift;
      lot.stand.scale.setScalar(lot.grow);
      lot.stand.lookAt(this.camera.position);
      lot.hit.rotation.y = -this.spin.angle; // square to the camera however the dial is turned

      // warmth: the sooner a live lot closes, the warmer and brighter its glow
      const warmth = status === 'live' ? heat(lot.data.endTime, now) : 0;
      const behind = ahead(lot.angle, sweepAngle);
      const glint = sweeping && ring !== 'past' && behind < 0.45 ? (1 - behind / 0.45) ** 2 * envelope : 0;
      const breathe = 0.85 + Math.sin(t * (1.4 + warmth * 3.5) + lot.angle * 3) * 0.15;
      const glow = status === 'live' ? (0.12 + warmth * 0.75) * breathe : 0;
      const color = new THREE.Color(this.palette.cool).lerp(
        new THREE.Color(this.palette.warm),
        status === 'live' ? 0.35 + warmth * 0.65 : 0
      );
      lot.frame.material.emissive.copy(color).multiplyScalar(glow * 0.45 + glint * 0.8 + (isHover ? 0.25 : 0));
      lot.pool.material.color.copy(color);
      const poolBase = ring === 'past' ? 0 : status === 'scheduled' ? 0.14 : 0.2 + glow * 0.75;
      lot.pool.material.opacity = (poolBase + glint * 0.5 + (isHover ? 0.25 : 0)) * (night ? 1 : 0.55) * rise;
    }

    if (hovered && this.onHover) {
      const top = new THREE.Vector3(0, hovered.art.scale.y / 2 + 0.06, 0).applyMatrix4(hovered.stand.matrixWorld);
      this.onHover({ lot: hovered.data, ...this.toScreen(top) });
    }

    // camera: a three-quarter view from the front, leaning toward the pointer
    const lean = this.pointer.inside && !this.drag ? this.pointer.x * 0.08 : 0;
    const tilt = this.pointer.inside && !this.drag ? this.pointer.y * 0.04 : 0;
    const drift = Math.sin(t * 0.12) * 0.05;
    this.#placeCamera(lean + drift, this.elevation + tilt);
    return true;
  }

  beforeDispose() {
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.onDown);
    el.removeEventListener('pointerup', this.onUp);
    el.removeEventListener('pointercancel', this.onUp);
    for (const id of [...this.lots.keys()]) this.#remove(id);
    this.face.texture.dispose();
    this.nowLabel.texture.dispose();
  }
}
