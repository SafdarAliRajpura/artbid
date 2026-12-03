import * as THREE from 'three';
import { FrameClock } from '@/lib/frameClock';
import { imageUrl } from '@/lib/images';
import { ROOM, SEATING, easeInOut, easeOutBack, paddleNumber, screenState, seatFor, seatPositions } from './layout';

const GOLD = 0xc9a24d;
const WARM = 0xfff1d6;
const PADDLE_RISE_S = 0.55;
const PADDLE_HOLD_S = 2.4;
const PADDLE_LOWER_S = 0.6;
const MAX_PADDLES = 6;

const formatINR = (n) => `₹${Number(n ?? 0).toLocaleString('en-IN')}`;

/** Set a font, shrinking it until the text fits in maxWidth. */
function fitFont(ctx, text, maxWidth, px, template) {
  let size = px;
  ctx.font = template(size);
  while (size > 24 && ctx.measureText(text).width > maxWidth) {
    size -= 4;
    ctx.font = template(size);
  }
}

function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  draw(ctx, canvas);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { texture, canvas, ctx };
}

/**
 * The 3D saleroom: a stage with the lot on an easel under a spotlight, the auctioneer's podium and
 * gavel, a big screen with the price and clock, and rows of seats. Live bids raise numbered paddles
 * from the audience; the hammer falls when the auction closes. Drag to look around, wheel/pinch to
 * lean in. All auction state is pushed in from React: update(), bid(), hammer().
 */
export class SaleroomScene {
  constructor(container, { auction, now = () => Date.now(), reducedMotion = false, onProgress }) {
    this.container = container;
    this.now = now;
    this.reducedMotion = reducedMotion;
    this.onProgress = onProgress;
    this.disposables = [];
    this.paddles = [];
    this.tweens = [];
    this.state = {};
    this.yaw = 0;
    this.pitch = 0;
    this.fov = 52;
    this.targetFov = 52;
    this.screenKey = '';

    this.#setup();
    this.#buildRoom();
    this.#buildStage(auction);
    this.#buildSeats();
    this.#buildScreen();
    this.#bind();
    this.update(auction);
    this.clock = new FrameClock();
    this.frame = requestAnimationFrame(this.#loop);
  }

  /* ---------- setup ---------- */

  #track(...items) {
    this.disposables.push(...items);
    return items[0];
  }

  #setup() {
    const { clientWidth: w, clientHeight: h } = this.container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setSize(w, h, false); // sized by CSS (below), so it can shrink with its box
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c0b0e);
    this.scene.fog = new THREE.Fog(0x0c0b0e, 12, 30);

    // phones in portrait sit further back (wider lens) so the whole stage still fits
    this.baseFov = w / h < 0.8 ? 68 : 52;
    this.fov = this.targetFov = this.baseFov;
    this.camera = new THREE.PerspectiveCamera(this.fov, w / h, 0.1, 80);
    this.camera.rotation.order = 'YXZ';
    // a seat near the back of the house, on the aisle
    const backRow = SEATING.firstRowZ + (SEATING.rows - 1) * SEATING.spacingZ;
    this.eye = new THREE.Vector3(0.2, 2.75, backRow + 1.4);
    this.camera.position.copy(this.eye);
    this.lookTarget = new THREE.Vector3(-0.2, 1.75, ROOM.stageZ + 0.6);
    const d = new THREE.Vector3().subVectors(this.lookTarget, this.eye);
    this.baseYaw = Math.atan2(-d.x, -d.z);
    this.basePitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
    this.insetPx = 0;

    // house lights: warm and low, enough to read the room
    this.ambient = new THREE.AmbientLight(0xfff4e6, 0.55);
    this.hemi = new THREE.HemisphereLight(0xffeedd, 0x2a1d16, 0.85);
    this.scene.add(this.ambient, this.hemi);
    this.houseLights = [];
    for (const [x, z] of [
      [-3.5, -1],
      [3.5, -1],
      [-3.5, 3.5],
      [3.5, 3.5],
      [0, 1.2],
    ]) {
      const light = new THREE.PointLight(0xffd9a8, 9, 9, 1.6);
      light.position.set(x, ROOM.height - 0.6, z);
      this.scene.add(light);
      this.houseLights.push(light);
    }

    this.textureLoader = new THREE.TextureLoader();
    this.textureLoader.setCrossOrigin('anonymous');
  }

  #buildRoom() {
    const { width, depth, height } = ROOM;
    const wallMat = this.#track(new THREE.MeshStandardMaterial({ color: 0x3a3238, roughness: 0.92 }));
    const floor = new THREE.Mesh(
      this.#track(new THREE.PlaneGeometry(width, depth)),
      this.#track(new THREE.MeshStandardMaterial({ color: 0x2b2119, roughness: 0.42, metalness: 0.12 }))
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = ROOM.stageZ + depth / 2 - 2;
    this.scene.add(floor);

    const ceiling = new THREE.Mesh(
      this.#track(new THREE.PlaneGeometry(width, depth)),
      this.#track(new THREE.MeshStandardMaterial({ color: 0x0b0a0d }))
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, height, floor.position.z);
    this.scene.add(ceiling);

    const wallGeo = this.#track(new THREE.PlaneGeometry(depth, height));
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(wallGeo, wallMat);
      wall.rotation.y = (side * -Math.PI) / 2;
      wall.position.set((side * width) / 2, height / 2, floor.position.z);
      this.scene.add(wall);
      // tall gold-framed panels down the side walls
      for (let i = 0; i < 4; i++) {
        const panel = new THREE.Mesh(
          this.#track(new THREE.PlaneGeometry(1.7, 3.2)),
          this.#track(new THREE.MeshStandardMaterial({ color: 0x463b42, roughness: 0.8 }))
        );
        panel.rotation.y = (side * -Math.PI) / 2;
        panel.position.set(side * (width / 2 - 0.01), 2.6, ROOM.stageZ + 2.4 + i * 3.3);
        this.scene.add(panel);
        const edge = new THREE.LineSegments(
          this.#track(new THREE.EdgesGeometry(panel.geometry)),
          this.#track(new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: 0.35 }))
        );
        edge.rotation.copy(panel.rotation);
        edge.position.copy(panel.position);
        this.scene.add(edge);
      }
    }
    // brass sconces with a soft upward glow
    this.sconces = [];
    const sconceMat = this.#track(new THREE.MeshBasicMaterial({ color: 0xffe2b0 }));
    const sconceGeo = this.#track(new THREE.SphereGeometry(0.09, 16, 12));
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const z = ROOM.stageZ + 4.05 + i * 3.3;
        const bulb = new THREE.Mesh(sconceGeo, sconceMat);
        bulb.position.set(side * (width / 2 - 0.18), 3.1, z);
        const glow = new THREE.PointLight(0xffc98a, 2.2, 3.5, 1.8);
        glow.position.copy(bulb.position);
        this.scene.add(bulb, glow);
        this.sconces.push(glow);
      }
    }

    const back = new THREE.Mesh(this.#track(new THREE.PlaneGeometry(width, height)), wallMat);
    back.position.set(0, height / 2, ROOM.stageZ - ROOM.stageDepth / 2 - 0.4);
    this.scene.add(back);
    this.backZ = back.position.z;

    // heavy curtains framing the stage
    const curtainMat = this.#track(new THREE.MeshStandardMaterial({ color: 0x3a1519, roughness: 0.85 }));
    for (const side of [-1, 1]) {
      const curtain = new THREE.Mesh(
        this.#track(new THREE.CylinderGeometry(0.5, 0.65, height, 18, 1, true, 0, Math.PI)),
        curtainMat
      );
      curtain.material.side = THREE.DoubleSide;
      curtain.position.set(side * (width / 2 - 0.9), height / 2, ROOM.stageZ + ROOM.stageDepth / 2 - 0.2);
      curtain.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      curtain.scale.set(1.6, 1, 1);
      this.scene.add(curtain);
    }
  }

  #buildStage(auction) {
    const { stageZ, stageDepth, stageHeight, width } = ROOM;
    const stage = new THREE.Mesh(
      this.#track(new THREE.BoxGeometry(width - 2.6, stageHeight, stageDepth)),
      this.#track(new THREE.MeshStandardMaterial({ color: 0x1d1714, roughness: 0.55, metalness: 0.1 }))
    );
    stage.position.set(0, stageHeight / 2, stageZ);
    this.scene.add(stage);
    // a thin gold strip of light along the stage edge
    const strip = new THREE.Mesh(
      this.#track(new THREE.BoxGeometry(width - 2.6, 0.03, 0.03)),
      this.#track(new THREE.MeshBasicMaterial({ color: GOLD }))
    );
    strip.position.set(0, stageHeight - 0.02, stageZ + stageDepth / 2 + 0.01);
    this.scene.add(strip);

    this.#buildEasel(auction, stageHeight);
    this.#buildPodium(stageHeight);

    // the lot's spotlight, and a softer one on the podium
    this.artLight = new THREE.SpotLight(WARM, 90, 14, Math.PI / 9, 0.5, 1.5);
    this.artLight.position.set(-1.2, ROOM.height - 0.3, stageZ + 3.2);
    this.artLight.target.position.set(this.easelX, 2.1, stageZ);
    this.podiumLight = new THREE.SpotLight(WARM, 18, 12, Math.PI / 10, 0.6, 1.6);
    this.podiumLight.position.set(3, ROOM.height - 0.3, stageZ + 3);
    this.podiumLight.target.position.set(this.podiumX, 1.2, stageZ);
    this.stageWash = new THREE.SpotLight(0xffe6c4, 26, 18, Math.PI / 4.2, 0.8, 1.4);
    this.stageWash.position.set(0, ROOM.height - 0.2, stageZ + 6);
    this.stageWash.target.position.set(0, 0.6, stageZ);
    this.scene.add(
      this.artLight,
      this.artLight.target,
      this.podiumLight,
      this.podiumLight.target,
      this.stageWash,
      this.stageWash.target
    );
  }

  #buildEasel(auction, base) {
    const wood = this.#track(new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.7 }));
    this.easelX = -1.4;
    const easel = new THREE.Group();
    easel.position.set(this.easelX, base, ROOM.stageZ + 0.55);
    const legGeo = this.#track(new THREE.BoxGeometry(0.07, 3.1, 0.07));
    for (const [x, z, rx, rz] of [
      [-0.62, 0.12, -0.08, 0.12],
      [0.62, 0.12, -0.08, -0.12],
      [0, -0.55, 0.28, 0],
    ]) {
      const leg = new THREE.Mesh(legGeo, wood);
      leg.position.set(x, 1.5, z);
      leg.rotation.set(rx, 0, rz);
      easel.add(leg);
    }
    const ledge = new THREE.Mesh(this.#track(new THREE.BoxGeometry(1.6, 0.06, 0.2)), wood);
    ledge.position.set(0, 0.92, 0.22);
    easel.add(ledge);

    // the lot: gold frame, mat, artwork
    const cover = auction.artwork?.coverImage ?? auction.artwork?.images?.[0];
    const aspect = cover?.width && cover?.height ? cover.width / cover.height : 0.8;
    const maxH = 1.9;
    const maxW = 2.3;
    let h = maxH;
    let w = h * aspect;
    if (w > maxW) {
      w = maxW;
      h = w / aspect;
    }
    const art = new THREE.Group();
    art.position.set(0, 0.95 + h / 2 + 0.12, 0.26);
    art.rotation.x = -0.07;
    const border = 0.11;
    const frame = new THREE.Mesh(
      this.#track(new THREE.BoxGeometry(w + border * 2 + 0.16, h + border * 2 + 0.16, 0.09)),
      this.#track(new THREE.MeshStandardMaterial({ color: GOLD, metalness: 0.75, roughness: 0.32 }))
    );
    art.add(frame);
    const mat = new THREE.Mesh(
      this.#track(new THREE.PlaneGeometry(w + border * 2, h + border * 2)),
      this.#track(new THREE.MeshStandardMaterial({ color: 0xece5d6, roughness: 0.9 }))
    );
    mat.position.z = 0.047;
    art.add(mat);
    const artMat = this.#track(new THREE.MeshStandardMaterial({ color: 0x1b1a20, roughness: 0.6 }));
    const canvas = new THREE.Mesh(this.#track(new THREE.PlaneGeometry(w, h)), artMat);
    canvas.position.z = 0.049;
    art.add(canvas);
    easel.add(art);
    this.scene.add(easel);
    this.artGroup = art;

    const url = imageUrl(cover, 1440);
    if (url) {
      this.textureLoader.load(
        url,
        (texture) => {
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
          artMat.map = this.#track(texture);
          artMat.color.set(0xffffff);
          artMat.needsUpdate = true;
          this.onProgress?.(1);
        },
        undefined,
        () => this.onProgress?.(1)
      );
    } else {
      this.onProgress?.(1);
    }
  }

  #buildPodium(base) {
    this.podiumX = 2.7;
    const podium = new THREE.Group();
    podium.position.set(this.podiumX, base, ROOM.stageZ + 0.6);
    podium.rotation.y = -0.35;
    const body = new THREE.Mesh(
      this.#track(new THREE.BoxGeometry(0.95, 1.15, 0.6)),
      this.#track(new THREE.MeshStandardMaterial({ color: 0x2a1f19, roughness: 0.5, metalness: 0.1 }))
    );
    body.position.y = 0.575;
    podium.add(body);
    const top = new THREE.Mesh(
      this.#track(new THREE.BoxGeometry(1.05, 0.05, 0.7)),
      this.#track(new THREE.MeshStandardMaterial({ color: 0x3b2b20, roughness: 0.4 }))
    );
    top.position.y = 1.18;
    top.rotation.x = 0.12;
    podium.add(top);
    // brass name plate on the front
    const plate = canvasTexture(512, 160, (ctx) => {
      const g = ctx.createLinearGradient(0, 0, 512, 160);
      g.addColorStop(0, '#e9cf8f');
      g.addColorStop(0.5, '#c9a24d');
      g.addColorStop(1, '#85672c');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 160);
      ctx.fillStyle = '#1a140c';
      ctx.textAlign = 'center';
      ctx.font = '600 76px "Cormorant Garamond Variable", "Cormorant Garamond", Georgia, serif';
      ctx.fillText('ArtBid', 256, 104);
    });
    const plaque = new THREE.Mesh(
      this.#track(new THREE.PlaneGeometry(0.62, 0.19)),
      this.#track(new THREE.MeshStandardMaterial({ map: this.#track(plate.texture), metalness: 0.6, roughness: 0.35 }))
    );
    plaque.position.set(0, 0.82, 0.301);
    podium.add(plaque);

    // the gavel and its sound block
    const wood = this.#track(new THREE.MeshStandardMaterial({ color: 0x5a3b22, roughness: 0.45 }));
    const block = new THREE.Mesh(this.#track(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 24)), wood);
    block.position.set(0.22, 1.23, 0.05);
    podium.add(block);
    const gavel = new THREE.Group();
    gavel.position.set(0.22, 1.27, 0.05);
    const head = new THREE.Mesh(this.#track(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 20)), wood);
    head.rotation.z = Math.PI / 2;
    head.position.set(0, 0.04, 0);
    const handle = new THREE.Mesh(this.#track(new THREE.CylinderGeometry(0.014, 0.018, 0.34, 12)), wood);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0, 0.04, 0.18);
    gavel.add(head, handle);
    // pivot from the handle end, so a strike swings the head down onto the block
    this.gavelPivot = new THREE.Group();
    this.gavelPivot.position.set(0.22, 1.27, 0.38);
    gavel.position.set(0, 0, -0.33);
    this.gavelPivot.add(gavel);
    this.gavelPivot.rotation.x = -0.08;
    this.gavelPivot.scale.setScalar(1.7);
    podium.add(this.gavelPivot);
    this.scene.add(podium);
  }

  #buildSeats() {
    this.seats = seatPositions();
    const seatMat = this.#track(new THREE.MeshStandardMaterial({ color: 0x7a2a2f, roughness: 0.78 }));
    const frameMat = this.#track(new THREE.MeshStandardMaterial({ color: 0x17120f, roughness: 0.6, metalness: 0.3 }));
    const cushion = this.#track(new THREE.BoxGeometry(0.62, 0.12, 0.55));
    const back = this.#track(new THREE.BoxGeometry(0.62, 0.62, 0.1));
    const legs = this.#track(new THREE.BoxGeometry(0.6, 0.42, 0.04));
    const n = this.seats.length;
    const cushions = new THREE.InstancedMesh(cushion, seatMat, n);
    const backs = new THREE.InstancedMesh(back, seatMat, n);
    const stands = new THREE.InstancedMesh(legs, frameMat, n);
    const m = new THREE.Matrix4();
    this.seats.forEach((s, i) => {
      m.makeTranslation(s.x, 0.48, s.z);
      cushions.setMatrixAt(i, m);
      m.makeRotationX(-0.12).setPosition(s.x, 0.86, s.z + 0.26);
      backs.setMatrixAt(i, m);
      m.makeTranslation(s.x, 0.21, s.z + 0.05);
      stands.setMatrixAt(i, m);
    });
    this.scene.add(cushions, backs, stands);

    // shared paddle parts
    this.paddleHandleGeo = this.#track(new THREE.CylinderGeometry(0.018, 0.018, 0.55, 10));
    this.paddleDiscGeo = this.#track(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 32));
    this.paddleHandleMat = this.#track(new THREE.MeshStandardMaterial({ color: 0x2b2017, roughness: 0.6 }));
    this.paddleEdgeMat = this.#track(new THREE.MeshStandardMaterial({ color: 0x1a1a1e, roughness: 0.5 }));
    this.paddleFaceGeo = this.#track(new THREE.CircleGeometry(0.195, 40));
  }

  #buildScreen() {
    const W = 2048;
    const H = 560;
    this.screen = canvasTexture(W, H, () => {});
    const geo = this.#track(new THREE.PlaneGeometry(5.8, 5.8 * (H / W)));
    const mat = this.#track(new THREE.MeshBasicMaterial({ map: this.#track(this.screen.texture), toneMapped: false }));
    const screen = new THREE.Mesh(geo, mat);
    screen.position.set(0, 5.05, this.backZ + 0.02);
    this.scene.add(screen);
    const bezel = new THREE.Mesh(
      this.#track(new THREE.PlaneGeometry(6.0, 5.8 * (H / W) + 0.2)),
      this.#track(new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 0.3, metalness: 0.4 }))
    );
    bezel.position.set(0, 5.05, this.backZ + 0.01);
    this.scene.add(bezel);
  }

  #drawScreen(force = false) {
    const s = this.state;
    const view = screenState({ ...s, now: this.now() });
    const price = s.bidCount > 0 ? s.currentPrice : s.startingPrice;
    const key = [view.label, view.clock, price, s.bidCount, s.leaderName, s.title, this.flashUntil > performance.now()].join('|');
    if (!force && key === this.screenKey) return;
    this.screenKey = key;
    const { ctx, canvas } = this.screen;
    const W = canvas.width;
    const H = canvas.height;
    const flashing = this.flashUntil > performance.now();
    ctx.fillStyle = '#0a0a0c';
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W / 1.6);
    glow.addColorStop(0, flashing ? 'rgba(201,162,77,0.22)' : 'rgba(201,162,77,0.08)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(201,162,77,0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, W - 36, H - 36);

    const gold = '#e3c27a';
    const ivory = '#f3eee3';
    const muted = 'rgba(243,238,227,0.55)';
    ctx.textBaseline = 'alphabetic';

    // left: the lot
    ctx.textAlign = 'left';
    ctx.fillStyle = gold;
    ctx.font = '600 40px "Inter Variable", Inter, system-ui, sans-serif';
    ctx.fillText('NOW ON THE BLOCK', 90, 150);
    ctx.fillStyle = ivory;
    const title = (s.title ?? '').length > 24 ? `${s.title.slice(0, 23)}…` : (s.title ?? '');
    fitFont(ctx, title, W * 0.34, 96, (px) => `600 ${px}px "Cormorant Garamond Variable", "Cormorant Garamond", Georgia, serif`);
    ctx.fillText(title, 86, 262);
    ctx.fillStyle = muted;
    ctx.font = '400 44px "Inter Variable", Inter, system-ui, sans-serif';
    ctx.fillText(s.artist ? `by ${s.artist}` : '', 90, 334);
    ctx.fillText(
      `${s.bidCount ?? 0} ${s.bidCount === 1 ? 'bid' : 'bids'}${s.leaderName && s.status !== 'ended' ? ` · ${s.leaderName} leads` : ''}`,
      90,
      440
    );

    // centre: the price
    ctx.textAlign = 'center';
    ctx.fillStyle = muted;
    ctx.font = '600 40px "Inter Variable", Inter, system-ui, sans-serif';
    const priceLabel =
      s.status === 'ended'
        ? s.bidCount > 0
          ? 'HAMMER PRICE'
          : 'STARTING PRICE'
        : s.bidCount > 0
          ? 'CURRENT BID'
          : 'STARTING AT';
    ctx.fillText(priceLabel, W * 0.575, 170);
    ctx.fillStyle = flashing ? '#fff3d6' : gold;
    fitFont(ctx, formatINR(price), W * 0.3, 170, (px) => `600 ${px}px "Inter Variable", Inter, system-ui, sans-serif`);
    ctx.fillText(formatINR(price), W * 0.575, 340);

    // right: the clock / result
    ctx.textAlign = 'right';
    ctx.fillStyle = view.urgent ? '#f06a6e' : muted;
    ctx.font = '600 40px "Inter Variable", Inter, system-ui, sans-serif';
    ctx.fillText(view.label, W - 90, 170);
    if (view.clock) {
      ctx.fillStyle = view.urgent ? '#f06a6e' : ivory;
      fitFont(ctx, view.clock, W * 0.2, 120, (px) => `600 ${px}px "Inter Variable", Inter, system-ui, sans-serif`);
      ctx.fillText(view.clock, W - 90, 320);
    } else if (s.status === 'ended' && s.bidCount > 0) {
      ctx.fillStyle = gold;
      ctx.font = 'italic 600 110px "Cormorant Garamond Variable", "Cormorant Garamond", Georgia, serif';
      ctx.fillText('Sold', W - 90, 320);
      ctx.fillStyle = muted;
      ctx.font = '400 40px "Inter Variable", Inter, system-ui, sans-serif';
      ctx.fillText(s.winnerName ? `to ${s.winnerName}` : '', W - 90, 390);
    }
    this.screen.texture.needsUpdate = true;
  }

  /* ---------- input ---------- */

  #bind() {
    const el = this.renderer.domElement;
    this.drag = null;
    this.onPointerDown = (e) => {
      this.drag = { x: e.clientX, y: e.clientY, yaw: this.yaw, pitch: this.pitch, id: e.pointerId };
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // synthetic or already-released pointers can't be captured; dragging still works
      }
      el.style.cursor = 'grabbing';
    };
    this.onPointerMove = (e) => {
      if (!this.drag || e.pointerId !== this.drag.id) return;
      const k = 0.0025;
      this.yaw = THREE.MathUtils.clamp(this.drag.yaw - (e.clientX - this.drag.x) * k, -0.75, 0.75);
      this.pitch = THREE.MathUtils.clamp(this.drag.pitch - (e.clientY - this.drag.y) * k, -0.25, 0.3);
    };
    this.onPointerUp = () => {
      this.drag = null;
      el.style.cursor = 'grab';
    };
    this.onWheel = (e) => {
      e.preventDefault();
      this.targetFov = THREE.MathUtils.clamp(this.targetFov + e.deltaY * 0.02, 26, this.baseFov);
    };
    this.pinch = null;
    this.onTouch = (e) => {
      if (e.touches.length !== 2) {
        this.pinch = null;
        return;
      }
      const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      if (this.pinch) this.targetFov = THREE.MathUtils.clamp(this.pinch.fov * (this.pinch.d / d), 26, this.baseFov);
      else this.pinch = { d, fov: this.targetFov };
    };
    el.style.cursor = 'grab';
    el.addEventListener('pointerdown', this.onPointerDown);
    el.addEventListener('pointermove', this.onPointerMove);
    el.addEventListener('pointerup', this.onPointerUp);
    el.addEventListener('pointercancel', this.onPointerUp);
    el.addEventListener('wheel', this.onWheel, { passive: false });
    el.addEventListener('touchmove', this.onTouch, { passive: true });
    el.addEventListener('touchend', this.onTouch, { passive: true });
    this.resizeObserver = new ResizeObserver(() => this.#resize());
    this.resizeObserver.observe(this.container);
  }

  #resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    const base = w / h < 0.8 ? 68 : 52;
    if (base !== this.baseFov) this.targetFov = this.baseFov = base;
    this.#applyViewOffset();
  }

  /* ---------- public API ---------- */

  /** Keep the stage centred in the part of the canvas not covered by a side panel (px on the right). */
  setInsetRight(px) {
    this.insetPx = px;
    this.#applyViewOffset();
  }

  /** Same idea for a bottom sheet on phones: centre the stage in the space above it. */
  setInsetBottom(px) {
    this.insetBottomPx = px;
    this.#applyViewOffset();
  }

  #applyViewOffset() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    const dx = Math.round((this.insetPx ?? 0) / 2);
    const dy = Math.round(Math.min(this.insetBottomPx ?? 0, h * 0.6) / 2);
    if (dx > 0 || dy > 0) this.camera.setViewOffset(w + 2 * dx, h + 2 * dy, 2 * dx, 2 * dy, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  /** Push the latest auction state (price, clock, status, leader). */
  update(auction) {
    this.state = {
      status: auction.status,
      currentPrice: auction.currentPrice,
      startingPrice: auction.startingPrice,
      bidCount: auction.bidCount,
      startTime: auction.startTime,
      endTime: auction.endTime,
      leaderName: auction.highestBidder?.name,
      winnerName: auction.winner?.name,
      title: auction.artwork?.title,
      artist: auction.profile?.displayName,
    };
    if (auction.status === 'ended' && !this.hammered) this.#settleSold();
    this.#drawScreen(true);
  }

  /** A new bid: raise that bidder's paddle and flash the screen. */
  bid({ amount, bidderId, bidderName, mine = false }) {
    this.flashUntil = performance.now() + 900;
    // the same bidder re-bidding just raises their paddle again
    const existing = this.paddles.find((p) => p.bidderId === bidderId);
    if (existing) this.#removePaddle(existing);
    while (this.paddles.length >= MAX_PADDLES) this.#removePaddle(this.paddles[0]);
    // spread paddles out: skip seats that would line up behind (or in front of) a raised paddle
    const onScreen = this.#visibleSeats();
    const raisedX = this.paddles.map((p) => p.screenX);
    const clear = onScreen.filter((v) => raisedX.every((x) => Math.abs(x - v.screenX) > 0.22));
    const visible = clear.length ? clear : onScreen;
    const taken = this.paddles.map((p) => visible.findIndex((v) => v.i === p.seat));
    const pick = visible[seatFor(bidderId, visible.length, taken)];
    const seat = pick.seat;
    const seatIndex = pick.i;

    const number = paddleNumber(bidderName);
    const face = canvasTexture(256, 256, (ctx) => {
      ctx.fillStyle = mine ? '#c9a24d' : '#f3eee3';
      ctx.beginPath();
      ctx.arc(128, 128, 126, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = mine ? '#85672c' : '#1a1a1e';
      ctx.stroke();
      ctx.fillStyle = '#121115';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${number.length > 3 ? 74 : 96}px "Inter Variable", Inter, system-ui, sans-serif`;
      ctx.fillText(number, 128, 136);
    });
    const tag = canvasTexture(512, 128, (ctx) => {
      ctx.fillStyle = 'rgba(10,10,12,0.82)';
      ctx.beginPath();
      ctx.roundRect(4, 4, 504, 120, 60);
      ctx.fill();
      ctx.strokeStyle = mine ? '#e3c27a' : 'rgba(201,162,77,0.7)';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = mine ? '#fff3d6' : '#e3c27a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 64px "Inter Variable", Inter, system-ui, sans-serif';
      ctx.fillText(mine ? `You · ${formatINR(amount)}` : formatINR(amount), 256, 68);
    });

    const group = new THREE.Group();
    const handle = new THREE.Mesh(this.paddleHandleGeo, this.paddleHandleMat);
    handle.position.y = -0.27;
    // a plain disc for the body, with a flat printed face toward the room (always reads upright)
    const disc = new THREE.Mesh(this.paddleDiscGeo, this.paddleEdgeMat);
    disc.rotation.x = Math.PI / 2;
    disc.position.y = 0.12;
    const faceMat = new THREE.MeshStandardMaterial({ map: face.texture, roughness: 0.6 });
    const printed = new THREE.Mesh(this.paddleFaceGeo, faceMat);
    printed.position.set(0, 0.12, 0.012);
    const tagMat = new THREE.SpriteMaterial({ map: tag.texture, transparent: true, depthTest: false, opacity: 0 });
    const sprite = new THREE.Sprite(tagMat);
    sprite.scale.set(0.95, 0.24, 1);
    sprite.position.y = 0.58;
    sprite.renderOrder = 10;
    group.add(handle, disc, printed, sprite);
    group.position.set(seat.x + 0.18, 0.9, seat.z - 0.05);
    group.lookAt(this.eye.x, 0.9, this.eye.z); // face the viewer's seat
    this.scene.add(group);

    const paddle = {
      group,
      bidderId,
      seat: seatIndex,
      screenX: pick.screenX ?? 0,
      born: performance.now(),
      mats: [faceMat, tagMat],
      textures: [face.texture, tag.texture],
      sprite,
    };
    this.paddles.push(paddle);
    if (this.reducedMotion) {
      group.position.y = 1.95;
      tagMat.opacity = 1;
    }
  }

  /** Seats whose raised paddle would land in the uncovered part of the screen (not under the panel). */
  #visibleSeats() {
    this.camera.updateMatrixWorld();
    const { clientWidth: w } = this.container;
    const right = w ? 1 - (2 * this.insetPx) / w - 0.08 : 0.9; // NDC x of the panel's left edge, with a margin
    const bottom =
      this.insetBottomPx && this.container.clientHeight
        ? -1 + (2 * this.insetBottomPx) / this.container.clientHeight + 0.1
        : -0.85;
    const v = new THREE.Vector3();
    const all = this.seats.map((seat, i) => ({ seat, i }));
    const onScreen = all.filter((entry) => {
      v.set(entry.seat.x + 0.18, 2.3, entry.seat.z).project(this.camera);
      entry.screenX = v.x;
      // not the front row: a paddle there would rise in front of the lot
      return entry.seat.row >= 1 && v.z < 1 && v.x > -0.92 && v.x < right && v.y > bottom && v.y < 0.85;
    });
    return onScreen.length >= 3 ? onScreen : all;
  }

  /** The auction closed: dim the house, strike the gavel, show the result. */
  hammer({ sold }) {
    if (this.hammered) return;
    this.hammered = true;
    this.state.status = 'ended';
    this.#drawScreen(true);
    if (this.reducedMotion) {
      this.#settleSold();
      return;
    }
    const start = performance.now();
    this.tweens.push({
      start,
      duration: 1400,
      step: (t) => {
        // lift (0–0.45), strike (0.45–0.6), rest
        const lift = t < 0.45 ? easeInOut(t / 0.45) : t < 0.6 ? 1 - easeInOut((t - 0.45) / 0.15) : 0;
        this.gavelPivot.rotation.x = -0.08 + lift * 0.95;
        if (t > 0.6 && !this.struck) {
          this.struck = true;
          if (sold) this.targetFov = this.baseFov - 7; // lean in on the sold lot
          this.flashUntil = performance.now() + 700;
          this.podiumLight.intensity = 60;
        }
        if (t > 0.6) this.podiumLight.intensity = THREE.MathUtils.lerp(60, 18, (t - 0.6) / 0.4);
      },
    });
    this.tweens.push({
      start: start + 700,
      duration: 1600,
      step: (t) => {
        // the house lights go down; the lot keeps its light
        this.#dimHouse(t, sold);
      },
    });
  }

  /** t: 0 (house up) → 1 (house down, the lot alone in its light). */
  #dimHouse(t, sold) {
    this.ambient.intensity = THREE.MathUtils.lerp(0.55, 0.14, t);
    this.hemi.intensity = THREE.MathUtils.lerp(0.85, 0.2, t);
    this.houseLights.forEach((l) => (l.intensity = THREE.MathUtils.lerp(9, 1.5, t)));
    this.sconces.forEach((l) => (l.intensity = THREE.MathUtils.lerp(2.2, 0.8, t)));
    this.stageWash.intensity = THREE.MathUtils.lerp(26, 8, t);
    this.artLight.intensity = THREE.MathUtils.lerp(90, sold ? 140 : 70, t);
  }

  #settleSold() {
    this.hammered = true;
    this.#dimHouse(1, this.state.bidCount > 0);
  }

  /* ---------- loop ---------- */

  #removePaddle(p) {
    this.scene.remove(p.group);
    p.mats.forEach((m) => m.dispose());
    p.textures.forEach((t) => t.dispose());
    this.paddles = this.paddles.filter((x) => x !== p);
  }

  #loop = () => {
    this.frame = requestAnimationFrame(this.#loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const now = performance.now();

    // paddles: rise, hold, lower
    for (const p of [...this.paddles]) {
      const age = (now - p.born) / 1000;
      if (this.reducedMotion) {
        if (age > PADDLE_HOLD_S + 1) this.#removePaddle(p);
        continue;
      }
      let y = 0.9;
      let opacity = 0;
      if (age < PADDLE_RISE_S) {
        y = 0.9 + 1.05 * easeOutBack(age / PADDLE_RISE_S);
        opacity = age / PADDLE_RISE_S;
      } else if (age < PADDLE_RISE_S + PADDLE_HOLD_S) {
        y = 1.95 + Math.sin((age - PADDLE_RISE_S) * 5) * 0.02;
        opacity = 1;
      } else if (age < PADDLE_RISE_S + PADDLE_HOLD_S + PADDLE_LOWER_S) {
        const t = (age - PADDLE_RISE_S - PADDLE_HOLD_S) / PADDLE_LOWER_S;
        y = 1.95 - 1.05 * easeInOut(t);
        opacity = 1 - t;
      } else {
        this.#removePaddle(p);
        continue;
      }
      p.group.position.y = y;
      p.mats[1].opacity = opacity;
    }

    for (const tween of [...this.tweens]) {
      const t = Math.min(1, (now - tween.start) / tween.duration);
      if (t >= 0) tween.step(t);
      if (t >= 1) this.tweens = this.tweens.filter((x) => x !== tween);
    }

    // camera: where you look, a gentle breathing drift, lean in with the wheel
    this.fov += (this.targetFov - this.fov) * Math.min(1, dt * 6);
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
    const t = now / 1000;
    const sway = this.reducedMotion ? 0 : Math.sin(t * 0.35) * 0.012;
    this.camera.position.set(this.eye.x + (this.reducedMotion ? 0 : Math.sin(t * 0.21) * 0.05), this.eye.y + sway, this.eye.z);
    this.camera.rotation.set(this.basePitch + this.pitch, this.baseYaw + this.yaw, 0);

    this.#drawScreen();
    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    cancelAnimationFrame(this.frame);
    this.resizeObserver?.disconnect();
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.onPointerDown);
    el.removeEventListener('pointermove', this.onPointerMove);
    el.removeEventListener('pointerup', this.onPointerUp);
    el.removeEventListener('pointercancel', this.onPointerUp);
    el.removeEventListener('wheel', this.onWheel);
    el.removeEventListener('touchmove', this.onTouch);
    el.removeEventListener('touchend', this.onTouch);
    [...this.paddles].forEach((p) => this.#removePaddle(p));
    this.disposables.forEach((d) => d.dispose?.());
    this.renderer.dispose();
    el.remove();
  }
}

export function webglAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
  } catch {
    return false;
  }
}
