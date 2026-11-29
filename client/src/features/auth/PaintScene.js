import * as THREE from 'three';
import { STROKES, SWASH } from '@/components/brand/Logo';

/*
 * A living oil painting: coloured "dye" is carried around by a slow curl-noise flow (so it swirls
 * like wet paint), cursor movement and keystrokes add new strokes, and the result is lit as thick
 * impasto (a height map from the paint, with a moving highlight). Everything runs in two small
 * shader passes on a ping-pong texture, so it stays cheap even on phones.
 */

// Palettes (linear-ish RGB). Sign in leans gold and ivory; sign up brings in vermilion.
const PALETTES = {
  front: [
    [0.79, 0.64, 0.3], // gilt
    [0.95, 0.93, 0.89], // gesso
    [0.55, 0.42, 0.18], // dark gold
    [0.71, 0.26, 0.18], // vermilion (sparingly)
    [0.12, 0.11, 0.14], // ink
  ],
  back: [
    [0.71, 0.26, 0.18], // vermilion
    [0.79, 0.64, 0.3], // gilt
    [0.95, 0.93, 0.89], // gesso
    [0.42, 0.13, 0.12], // oxblood
    [0.12, 0.11, 0.14], // ink
  ],
};
const BASE = [0.045, 0.043, 0.055];
const MAX_SPLATS = 12;

const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec2 mod289(vec2 x){return x-floor(x*(1.0/289.0))*289.0;}
vec3 permute(vec3 x){return mod289(((x*34.0)+1.0)*x);}
float snoise(vec2 v){
  const vec4 C=vec4(0.211324865405187,0.366025403784439,-0.577350269189626,0.024390243902439);
  vec2 i=floor(v+dot(v,C.yy)); vec2 x0=v-i+dot(i,C.xx);
  vec2 i1=(x0.x>x0.y)?vec2(1.0,0.0):vec2(0.0,1.0);
  vec4 x12=x0.xyxy+C.xxzz; x12.xy-=i1; i=mod289(i);
  vec3 p=permute(permute(i.y+vec3(0.0,i1.y,1.0))+i.x+vec3(0.0,i1.x,1.0));
  vec3 m=max(0.5-vec3(dot(x0,x0),dot(x12.xy,x12.xy),dot(x12.zw,x12.zw)),0.0); m=m*m; m=m*m;
  vec3 x=2.0*fract(p*C.www)-1.0; vec3 h=abs(x)-0.5; vec3 ox=floor(x+0.5); vec3 a0=x-ox;
  m*=1.79284291400159-0.85373472095314*(a0*a0+h*h);
  vec3 g; g.x=a0.x*x0.x+h.x*x0.y; g.yz=a0.yz*x12.xz+h.yz*x12.yw;
  return 130.0*dot(m,g);
}
// divergence-free flow: the curl of a noise field, so paint swirls instead of piling up
vec2 curl(vec2 p, float t){
  float e=0.01;
  float n1=snoise(vec2(p.x, p.y+e)+t), n2=snoise(vec2(p.x, p.y-e)+t);
  float n3=snoise(vec2(p.x+e, p.y)+t), n4=snoise(vec2(p.x-e, p.y)+t);
  return vec2(n1-n2, -(n3-n4))/(2.0*e);
}
`;

const VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

// Pass 1: carry the paint along the flow, add this frame's strokes, let it settle slowly.
const ADVECT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uPrev;
uniform float uTime, uDt, uAspect, uFlow, uSwirl;
uniform vec2 uSwirlAt;
uniform vec3 uBase;
uniform int uCount;
uniform vec4 uSplat[${MAX_SPLATS}];   // x, y, radius, strength
uniform vec3 uColor[${MAX_SPLATS}];
uniform vec2 uDir[${MAX_SPLATS}];     // stroke direction (elongates the dab)
${NOISE}
void main(){
  vec2 p = vec2(vUv.x * uAspect, vUv.y);
  vec2 vel = curl(p * 1.6, uTime * 0.035) * 0.012 * uFlow;
  // a vortex (page switch / success): paint spirals around a point
  vec2 d = vec2((vUv.x - uSwirlAt.x) * uAspect, vUv.y - uSwirlAt.y);
  float r = length(d);
  vel += vec2(-d.y, d.x) / (r * r + 0.04) * 0.004 * uSwirl;
  vec2 src = vUv - vel * uDt * 60.0 / vec2(uAspect, 1.0);
  vec3 c = texture2D(uPrev, src).rgb;
  for (int i = 0; i < ${MAX_SPLATS}; i++) {
    if (i >= uCount) break;
    vec4 s = uSplat[i];
    vec2 q = vec2((vUv.x - s.x) * uAspect, vUv.y - s.y);
    vec2 dir = uDir[i];
    // elongate along the stroke direction like a brush dab
    float along = dot(q, dir), across = dot(q, vec2(-dir.y, dir.x));
    float k = exp(-(along * along / (s.z * s.z * 3.0) + across * across / (s.z * s.z)));
    c = mix(c, uColor[i], clamp(k * s.w, 0.0, 1.0));
  }
  c = mix(c, uBase, 0.00035 * uDt * 60.0); // very slowly returns to the dark ground
  gl_FragColor = vec4(c, 1.0);
}
`;

// Pass 2: light it as thick oil paint, add canvas grain, and (on success) reveal the logo.
const DISPLAY = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uPaint, uLogo;
uniform vec2 uTexel, uLight;
uniform float uTime, uAspect, uLogoMix, uLogoSize;
float lum(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  // swirl the view toward the centre as the logo forms
  vec2 c = vUv - 0.5; c.x *= uAspect;
  float r = length(c);
  float ang = uLogoMix * 3.2 * exp(-r * 2.2);
  vec2 rc = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * c; rc.x /= uAspect;
  vec2 uv = rc + 0.5;
  vec3 col = texture2D(uPaint, uv).rgb;
  // impasto: height from the paint, normal from its slope, a soft moving highlight
  float hL = lum(texture2D(uPaint, uv - vec2(uTexel.x, 0.0)).rgb);
  float hR = lum(texture2D(uPaint, uv + vec2(uTexel.x, 0.0)).rgb);
  float hD = lum(texture2D(uPaint, uv - vec2(0.0, uTexel.y)).rgb);
  float hU = lum(texture2D(uPaint, uv + vec2(0.0, uTexel.y)).rgb);
  vec3 n = normalize(vec3((hL - hR) * 2.4, (hD - hU) * 2.4, 1.0));
  vec3 l = normalize(vec3(uLight, 0.9));
  float diff = clamp(dot(n, l), 0.0, 1.0);
  float spec = pow(clamp(dot(reflect(-l, n), vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 24.0);
  col = col * (0.62 + 0.5 * diff) + vec3(1.0, 0.93, 0.8) * spec * 0.35 * smoothstep(0.08, 0.5, lum(col));
  // canvas weave + grain
  vec2 px = gl_FragCoord.xy;
  float weave = 0.5 + 0.5 * sin(px.x * 1.3) * sin(px.y * 1.3);
  col *= 0.96 + 0.04 * weave;
  col += (hash(px + uTime) - 0.5) * 0.025;
  // the brush "A" forms out of the paint on success
  vec2 lp = vec2((vUv.x - 0.5) * uAspect, vUv.y - 0.5) / uLogoSize + 0.5;
  float mask = (lp.x > 0.0 && lp.x < 1.0 && lp.y > 0.0 && lp.y < 1.0) ? texture2D(uLogo, lp).r : 0.0;
  vec3 gold = vec3(0.86, 0.72, 0.4) * (0.8 + 0.4 * diff) + spec * 0.5;
  col = mix(col, mix(col * 0.25, gold, mask), uLogoMix);
  // vignette
  float v = smoothstep(1.15, 0.25, length((vUv - 0.5) * vec2(uAspect * 0.8, 1.0)));
  col *= 0.72 + 0.28 * v;
  gl_FragColor = vec4(col, 1.0);
}
`;

export class PaintScene {
  constructor(container, { side = 'front', reducedMotion = false, onReady }) {
    this.container = container;
    this.reducedMotion = reducedMotion;
    this.side = side;
    this.splats = [];
    this.swirl = 0;
    this.swirlAt = new THREE.Vector2(0.5, 0.5);
    this.logoMix = 0;
    this.lastPointer = null;
    this.colorIndex = 0;
    this.onReady = onReady;

    const { clientWidth: w, clientHeight: h } = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.scene = new THREE.Scene();
    this.scene.add(this.quad);

    this.#makeTargets(w, h);
    this.advect = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: ADVECT,
      uniforms: {
        uPrev: { value: null },
        uTime: { value: 0 },
        uDt: { value: 1 / 60 },
        uAspect: { value: w / h },
        uFlow: { value: 1 },
        uSwirl: { value: 0 },
        uSwirlAt: { value: this.swirlAt },
        uBase: { value: new THREE.Vector3(...BASE) },
        uCount: { value: 0 },
        uSplat: { value: Array.from({ length: MAX_SPLATS }, () => new THREE.Vector4()) },
        uColor: { value: Array.from({ length: MAX_SPLATS }, () => new THREE.Vector3()) },
        uDir: { value: Array.from({ length: MAX_SPLATS }, () => new THREE.Vector2(1, 0)) },
      },
    });
    this.display = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: DISPLAY,
      uniforms: {
        uPaint: { value: null },
        uLogo: { value: this.#logoTexture() },
        uTexel: { value: new THREE.Vector2(1 / this.simW, 1 / this.simH) },
        uLight: { value: new THREE.Vector2(-0.4, 0.5) },
        uTime: { value: 0 },
        uAspect: { value: w / h },
        uLogoMix: { value: 0 },
        uLogoSize: { value: 0.5 },
      },
    });

    this.#seed();
    this.#bind();
    this.clock = new THREE.Clock();
    if (reducedMotion) {
      // a still painting: let the composition settle, draw it once, and stop
      for (let i = 0; i < 90; i++) this.#step(1 / 60, i / 60);
      this.#render(0);
      this.onReady?.();
    } else {
      this.frame = requestAnimationFrame(this.#loop);
    }
  }

  #makeTargets(w, h) {
    const scale = Math.min(1, 640 / Math.max(w, h)); // the paint itself can be low-res; lighting hides it
    this.simW = Math.max(64, Math.round(w * scale));
    this.simH = Math.max(64, Math.round(h * scale));
    const gl = this.renderer.getContext();
    const half = this.renderer.capabilities.isWebGL2 || gl.getExtension('OES_texture_half_float');
    const opts = {
      type: half ? THREE.HalfFloatType : THREE.UnsignedByteType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
      depthBuffer: false,
    };
    const old = [this.read, this.write];
    this.read = new THREE.WebGLRenderTarget(this.simW, this.simH, opts);
    this.write = new THREE.WebGLRenderTarget(this.simW, this.simH, opts);
    // start on the dark ground
    this.renderer.setRenderTarget(this.read);
    this.renderer.setClearColor(new THREE.Color(...BASE), 1);
    this.renderer.clear();
    this.renderer.setRenderTarget(null);
    old.forEach((t) => t?.dispose());
  }

  #logoTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, 512, 512);
    ctx.save();
    ctx.translate(40, 70);
    ctx.scale(432 / 56, 432 / 56);
    ctx.translate(-4.4, -8.6);
    ctx.fillStyle = '#fff';
    [...STROKES, SWASH].forEach((d) => ctx.fill(new Path2D(d)));
    ctx.restore();
    const t = new THREE.CanvasTexture(c);
    t.flipY = true;
    this.logoTex = t;
    return t;
  }

  /** The opening composition: a few dozen broad strokes in the page's palette. */
  #seed() {
    const palette = PALETTES[this.side];
    for (let i = 0; i < 42; i++) {
      const a = Math.random() * Math.PI * 2;
      this.splats.push({
        x: Math.random(),
        y: Math.random(),
        r: 0.035 + Math.random() * 0.08,
        s: 0.75 + Math.random() * 0.25,
        color: palette[i % (palette.length - 1)], // the last colour is ink: leave it out of the composition
        dir: [Math.cos(a), Math.sin(a)],
      });
    }
  }

  #bind() {
    this.onPointer = (e) => {
      if (this.reducedMotion) return;
      const r = this.container.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = 1 - (e.clientY - r.top) / r.height;
      const now = performance.now();
      if (this.lastPointer) {
        const dx = x - this.lastPointer.x;
        const dy = y - this.lastPointer.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.004) {
          const palette = PALETTES[this.side];
          this.colorIndex = (this.colorIndex + (dist > 0.03 ? 1 : 0)) % (palette.length - 1);
          this.splats.push({
            x,
            y,
            r: 0.018 + Math.min(0.03, dist * 0.6),
            s: Math.min(0.9, 0.25 + dist * 12),
            color: palette[this.colorIndex],
            dir: [dx / dist, dy / dist],
          });
        }
      }
      this.lastPointer = { x, y, at: now };
      this.light = [x * 2 - 1, y * 2 - 1];
    };
    window.addEventListener('pointermove', this.onPointer, { passive: true });
    this.resizeObserver = new ResizeObserver(() => this.#resize());
    this.resizeObserver.observe(this.container);
  }

  #resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.advect.uniforms.uAspect.value = w / h;
    this.display.uniforms.uAspect.value = w / h;
    this.display.uniforms.uLogoSize.value = Math.min(0.55, 0.5 * Math.min(1, h / w) + 0.2);
    if (this.reducedMotion) this.#render(0);
  }

  /* ---------- public API ---------- */

  /** A keystroke: a small dab near the form. `kind`: 'text' | 'secret' | 'error'. */
  stroke(kind = 'text') {
    if (this.reducedMotion) return;
    const palette = PALETTES[this.side];
    const a = Math.random() * Math.PI * 2;
    // around the panel in the middle, not under it
    const radius = 0.28 + Math.random() * 0.18;
    const x = 0.5 + Math.cos(a) * radius * 0.75;
    const y = 0.5 + Math.sin(a) * radius;
    const color =
      kind === 'error' ? [0.78, 0.22, 0.16] : kind === 'secret' ? [0.12, 0.11, 0.14] : palette[Math.floor(Math.random() * 3)];
    const dir = [-Math.sin(a), Math.cos(a)];
    this.splats.push({ x, y, r: 0.045, s: 0.8, color, dir });
    if (kind === 'error') {
      // a ring of vermilion splashes around the form, and a jolt in the flow
      for (let i = 0; i < 7; i++) {
        const b = (i / 7) * Math.PI * 2 + Math.random() * 0.4;
        this.splats.push({
          x: 0.5 + Math.cos(b) * 0.3,
          y: 0.5 + Math.sin(b) * 0.4,
          r: 0.07 + Math.random() * 0.04,
          s: 0.9,
          color,
          dir: [Math.cos(b), Math.sin(b)],
        });
      }
      this.swirlAt.set(0.5, 0.5);
      this.swirl = Math.max(this.swirl, 1.2);
    }
  }

  /** Switch palettes (sign in ↔ sign up) with a sweeping swirl. */
  setSide(side) {
    if (side === this.side) return;
    this.side = side;
    if (this.reducedMotion) return;
    this.swirlAt.set(0.5, 0.5);
    this.swirl = 2.2;
    const palette = PALETTES[side];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      this.splats.push({
        x: 0.5 + Math.cos(a) * 0.35,
        y: 0.5 + Math.sin(a) * 0.42,
        r: 0.06,
        s: 0.8,
        color: palette[i % (palette.length - 1)],
        dir: [-Math.sin(a), Math.cos(a)],
      });
    }
  }

  /** Success: the paint spirals into the brush "A". */
  celebrate() {
    if (this.reducedMotion) return Promise.resolve();
    return new Promise((resolve) => {
      const start = performance.now();
      this.celebrating = (now) => {
        const t = Math.min(1, (now - start) / 1500);
        this.logoMix = t < 0.85 ? (t / 0.85) ** 1.6 : 1;
        this.swirl = Math.max(this.swirl, 2.5 * (1 - t));
        if (t >= 1) {
          this.celebrating = null;
          resolve();
        }
      };
    });
  }

  /* ---------- loop ---------- */

  #step(dt, time) {
    const u = this.advect.uniforms;
    const batch = this.splats.splice(0, MAX_SPLATS);
    u.uCount.value = batch.length;
    batch.forEach((s, i) => {
      u.uSplat.value[i].set(s.x, s.y, s.r, s.s);
      u.uColor.value[i].set(...s.color);
      u.uDir.value[i].set(s.dir[0], s.dir[1]);
    });
    u.uPrev.value = this.read.texture;
    u.uTime.value = time;
    u.uDt.value = dt;
    u.uSwirl.value = this.swirl;
    this.quad.material = this.advect;
    this.renderer.setRenderTarget(this.write);
    this.renderer.render(this.scene, this.camera);
    [this.read, this.write] = [this.write, this.read];
  }

  #render(time) {
    const d = this.display.uniforms;
    d.uPaint.value = this.read.texture;
    d.uTime.value = time;
    d.uLogoMix.value = this.logoMix;
    if (this.light) d.uLight.value.lerp(new THREE.Vector2(...this.light), 0.05);
    this.quad.material = this.display;
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.scene, this.camera);
  }

  #loop = () => {
    this.frame = requestAnimationFrame(this.#loop);
    const dt = Math.min(this.clock.getDelta(), 1 / 30);
    const time = this.clock.elapsedTime;
    this.celebrating?.(performance.now());
    this.swirl *= Math.exp(-dt * 1.6);
    // the painting keeps living on its own: an unseen hand adds a soft stroke now and then
    this.nextAmbient = (this.nextAmbient ?? 0) - dt;
    if (this.nextAmbient <= 0) {
      this.nextAmbient = 0.45 + Math.random() * 0.5;
      const palette = PALETTES[this.side];
      const a = Math.random() * Math.PI * 2;
      this.splats.push({
        x: Math.random(),
        y: Math.random(),
        r: 0.03 + Math.random() * 0.05,
        s: 0.45 + Math.random() * 0.3,
        color: palette[Math.floor(Math.random() * (palette.length - 1))],
        dir: [Math.cos(a), Math.sin(a)],
      });
    }
    this.#step(dt, time);
    this.#render(time);
    if (this.onReady) {
      this.onReady();
      this.onReady = null;
    }
  };

  dispose() {
    cancelAnimationFrame(this.frame);
    window.removeEventListener('pointermove', this.onPointer);
    this.resizeObserver.disconnect();
    [this.read, this.write].forEach((t) => t.dispose());
    this.advect.dispose();
    this.display.dispose();
    this.logoTex.dispose();
    this.quad.geometry.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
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
