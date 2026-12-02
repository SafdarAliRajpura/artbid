import * as THREE from 'three';
import { AdminScene, canvasTexture, easeOutBack } from './base';

const RADIUS = 1;
const THICKNESS = 0.16;

/** The seal's face: an engraved "A", the wordmark around the rim, and a ring of dots. */
function drawFace(ctx, canvas, { light, dark }) {
  const s = canvas.width;
  const c = s / 2;
  const grad = ctx.createRadialGradient(c * 0.7, c * 0.6, s * 0.05, c, c, s * 0.55);
  grad.addColorStop(0, light);
  grad.addColorStop(1, dark);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);

  ctx.strokeStyle = 'rgba(60,40,10,0.55)';
  ctx.lineWidth = s * 0.012;
  ctx.beginPath();
  ctx.arc(c, c, s * 0.44, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(c, c, s * 0.3, 0, Math.PI * 2);
  ctx.stroke();

  // dots between the rings
  ctx.fillStyle = 'rgba(60,40,10,0.5)';
  for (let i = 0; i < 36; i += 1) {
    const a = (i / 36) * Math.PI * 2;
    if (i % 9 === 0) continue;
    ctx.beginPath();
    ctx.arc(c + Math.cos(a) * s * 0.37, c + Math.sin(a) * s * 0.37, s * 0.007, 0, Math.PI * 2);
    ctx.fill();
  }

  // wordmark on the top arc
  ctx.font = `600 ${Math.round(s * 0.055)}px "Cormorant Garamond Variable", "Cormorant Garamond", Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const word = 'ARTBID · LIVE AUCTION HOUSE ·';
  const span = Math.PI * 1.25;
  [...word].forEach((ch, i) => {
    const a = -Math.PI / 2 - span / 2 + (i / (word.length - 1)) * span;
    ctx.save();
    ctx.translate(c + Math.cos(a) * s * 0.37, c + Math.sin(a) * s * 0.37);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
  });

  // the engraved A: dark cut with a highlight edge
  ctx.font = `600 ${Math.round(s * 0.36)}px "Cormorant Garamond Variable", "Cormorant Garamond", Georgia, serif`;
  ctx.fillStyle = 'rgba(255,245,210,0.55)';
  ctx.fillText('A', c - s * 0.006, c + s * 0.012);
  ctx.fillStyle = 'rgba(70,45,10,0.75)';
  ctx.fillText('A', c, c + s * 0.02);
}

/**
 * A gold ArtBid seal that turns slowly and tips toward the cursor: the dashboard's welcome mark.
 * It flips in once when it first appears.
 */
export class SealScene extends AdminScene {
  constructor(container, options = {}) {
    super(container, { ...options, fov: 30, maxPixelRatio: 2, transparent: true });
    this.renderer.setClearColor(0x000000, 0);
    this.camera.position.set(0, 0, 5.2);

    const p = this.palette;
    this.face = canvasTexture(512, 512, (ctx, canvas) => drawFace(ctx, canvas, { light: '#f6e2a8', dark: '#a37b2c' }));
    // the cylinder's caps are mapped a quarter-turn round: stand the A upright
    this.face.texture.center.set(0.5, 0.5);
    this.face.texture.rotation = Math.PI / 2;
    this.bump = this.face.texture;
    this.faceMat = this.track(
      new THREE.MeshStandardMaterial({
        map: this.face.texture,
        bumpMap: this.bump,
        bumpScale: 0.04,
        metalness: 0.85,
        roughness: 0.35,
        color: 0xffffff,
      })
    );
    this.edgeMat = this.track(new THREE.MeshStandardMaterial({ color: p.gold, metalness: 0.95, roughness: 0.25 }));

    // a coin: a ribbed edge and two faces
    const coin = new THREE.Mesh(this.track(new THREE.CylinderGeometry(RADIUS, RADIUS, THICKNESS, 96, 1, false)), [
      this.edgeMat,
      this.faceMat,
      this.faceMat,
    ]);
    coin.rotation.x = Math.PI / 2;
    const rim = new THREE.Mesh(this.track(new THREE.TorusGeometry(RADIUS, THICKNESS * 0.42, 16, 96)), this.edgeMat);
    this.coin = new THREE.Group();
    this.coin.add(coin, rim);
    this.scene.add(this.coin);

    // a warm key light that glints across the face as it turns, and a cool rim
    this.key = new THREE.PointLight(0xfff1d6, 30, 20, 1.6);
    this.key.position.set(2.2, 2.4, 4);
    this.rim = new THREE.PointLight(0x9fb8ff, 12, 20, 1.6);
    this.rim.position.set(-3, -1.5, 2);
    this.scene.add(this.key, this.rim);
    this.ambient.intensity = 0.5;

    this.tiltX = 0;
    this.tiltY = 0;
    this.begin();
  }

  applyTheme(p) {
    this.edgeMat.color.set(p.gold);
    this.ambient.intensity = 0.5;
  }

  tick(dt, t) {
    const intro = this.reducedMotion ? 1 : easeOutBack(Math.min(1, t / 1.3));
    const spin = this.reducedMotion ? 0.35 : t * 0.45;
    const wantX = this.pointer.inside ? -this.pointer.y * 0.45 : Math.sin(t * 0.6) * 0.12;
    const wantY = this.pointer.inside ? this.pointer.x * 0.6 : 0;
    this.tiltX += (wantX - this.tiltX) * Math.min(1, dt * 5);
    this.tiltY += (wantY - this.tiltY) * Math.min(1, dt * 5);
    this.coin.rotation.set(this.tiltX, spin + this.tiltY + (1 - intro) * Math.PI * 2, 0);
    this.coin.scale.setScalar(0.6 + 0.4 * intro);
    this.coin.position.y = this.reducedMotion ? 0 : Math.sin(t * 1.1) * 0.05;
    // the glint moves with the turn
    this.key.position.x = 2.2 + Math.sin(t * 0.7) * 1.5;
    return this.reducedMotion ? this.pointer.inside || t < 0.1 : true;
  }
}
