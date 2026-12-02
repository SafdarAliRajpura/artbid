import * as THREE from 'three';
import { AdminScene, canvasTexture } from './base';
import { compactRupees, flowColumn } from '../adminMath';

const X = { collector: -5.2, artwork: 0, artist: 5.2 };
const HEIGHT = 5.6;
const MAX_NODES = 10;

/** Keeps the biggest nodes and folds the rest into "Others". */
function topNodes(nodes, label) {
  if (nodes.length <= MAX_NODES) return { list: nodes, others: null };
  const keep = nodes.slice(0, MAX_NODES - 1);
  const rest = nodes.slice(MAX_NODES - 1);
  const others = {
    id: '__others',
    name: `${rest.length} others`,
    title: `${rest.length} more ${label}`,
    total: rest.reduce((s, n) => s + n.total, 0),
    ids: new Set(rest.map((n) => n.id)),
  };
  return { list: [...keep, others], others };
}

/**
 * Where the money goes: collectors on the left, artworks in the middle, artists on the right,
 * paid sales flowing between them as streams of gold particles (more money, more particles)
 * and refunds flowing back in red. Hover a bar to light up its paths.
 */
export class MoneyFlowScene extends AdminScene {
  constructor(container, { data, onHover, ...options }) {
    super(container, { ...options, fov: 36 });
    this.onHover = onHover;
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.dotTex = this.track(
      canvasTexture(64, 64, (ctx) => {
        const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.4, 'rgba(255,255,255,0.6)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 64, 64);
      }).texture
    );
    this.setData(data);
    this.begin();
  }

  #label(text, align, color) {
    const { texture } = canvasTexture(512, 64, (ctx, c) => {
      ctx.fillStyle = color;
      ctx.font = '500 30px "Inter Variable", Inter, system-ui, sans-serif';
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      const t = text.length > 26 ? `${text.slice(0, 25)}…` : text;
      ctx.fillText(t, align === 'left' ? 8 : align === 'right' ? c.width - 8 : c.width / 2, c.height / 2);
    });
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
    sprite.scale.set(3.6, 0.45, 1);
    return sprite;
  }

  setData(data) {
    this.group.clear();
    this.streams = [];
    this.bars = [];
    const p = this.palette;
    const text = this.theme === 'day' ? '#1c1a16' : '#f3eee3';
    const columns = {
      collector: topNodes(data.collectors, 'collectors'),
      artwork: topNodes(data.artworks, 'artworks'),
      artist: topNodes(data.artists, 'artists'),
    };
    const slots = {};
    for (const [kind, { list }] of Object.entries(columns)) {
      slots[kind] = flowColumn(list, { height: HEIGHT, gap: 0.1 });
      for (const node of list) {
        const slot = slots[kind].get(node.id);
        const mat = new THREE.MeshStandardMaterial({
          color: kind === 'artwork' ? p.goldBright : p.gold,
          metalness: 0.8,
          roughness: 0.3,
          emissive: p.goldDeep,
          emissiveIntensity: 0.15,
        });
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.22, slot.h, 0.22), mat);
        bar.position.set(X[kind], slot.y, 0);
        bar.userData = { kind, node };
        this.group.add(bar);
        this.bars.push(bar);
        const name = node.name ?? node.title ?? '';
        const label = this.#label(
          `${name} · ${compactRupees(node.total)}`,
          kind === 'collector' ? 'right' : kind === 'artist' ? 'left' : 'center',
          text
        );
        if (kind === 'collector') label.position.set(X.collector - 2.05, slot.y, 0);
        else if (kind === 'artist') label.position.set(X.artist + 2.05, slot.y, 0);
        else label.position.set(0, slot.y + slot.h / 2 + 0.16, 0.2);
        if (kind === 'artwork') label.scale.set(2.8, 0.35, 1);
        this.group.add(label);
      }
    }

    // column titles
    for (const [kind, title] of [
      ['collector', 'Collectors'],
      ['artwork', 'Artworks'],
      ['artist', 'Artists'],
    ]) {
      const t = this.#label(title.toUpperCase(), 'center', p.subtle);
      t.position.set(X[kind], HEIGHT / 2 + 0.75, 0);
      t.scale.set(2.4, 0.3, 1);
      this.group.add(t);
    }

    const slotOf = (kind, id) => {
      const col = columns[kind];
      const key = col.others && col.others.ids.has(id) ? '__others' : id;
      return slots[kind].get(key);
    };
    // offsets inside each bar, so several streams from one node fan out
    const fan = {};
    const yIn = (kind, id, share) => {
      const slot = slotOf(kind, id);
      if (!slot) return 0;
      const k = `${kind}:${id}`;
      const used = fan[k] ?? 0;
      fan[k] = used + share;
      return slot.y + slot.h / 2 - (used + share / 2) * slot.h;
    };
    const totals = (kind, id) => {
      const col = columns[kind];
      const key = col.others && col.others.ids.has(id) ? '__others' : id;
      return col.list.find((n) => n.id === key)?.total || 1;
    };

    const maxAmount = Math.max(1, ...data.flows.map((f) => f.amount));
    for (const flow of data.flows) {
      const y0 = yIn('collector', flow.collector, flow.amount / totals('collector', flow.collector));
      const y1 = yIn('artwork', flow.artwork, flow.amount / totals('artwork', flow.artwork));
      const y2 = yIn('artist', flow.artist, flow.amount / totals('artist', flow.artist));
      const z = (Math.random() - 0.5) * 0.3;
      const path = new THREE.CurvePath();
      path.add(
        new THREE.CubicBezierCurve3(
          new THREE.Vector3(X.collector + 0.12, y0, z),
          new THREE.Vector3(X.collector + 2.6, y0, z),
          new THREE.Vector3(-2.6, y1, z),
          new THREE.Vector3(-0.12, y1, z)
        )
      );
      path.add(
        new THREE.CubicBezierCurve3(
          new THREE.Vector3(0.12, y1, z),
          new THREE.Vector3(2.6, y1, z),
          new THREE.Vector3(X.artist - 2.6, y2, z),
          new THREE.Vector3(X.artist - 0.12, y2, z)
        )
      );
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(path.getSpacedPoints(80)),
        new THREE.LineBasicMaterial({ color: p.gold, transparent: true, opacity: 0.18 })
      );
      this.group.add(line);

      // gold particles for the money paid, red ones flowing back for refunds
      const count = Math.round(6 + (flow.amount / maxAmount) * 34);
      const refundCount = flow.refunded > 0 ? Math.max(3, Math.round(count * (flow.refunded / flow.amount))) : 0;
      const make = (n, color, size) => {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
        const mat = new THREE.PointsMaterial({
          map: this.dotTex,
          color,
          size,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        const pts = new THREE.Points(geo, mat);
        this.group.add(pts);
        return { pts, n, phase: Array.from({ length: n }, (_, i) => i / n + Math.random() * 0.02) };
      };
      this.streams.push({
        flow,
        path,
        line,
        gold: make(count, p.goldBright, 0.14),
        red: refundCount ? make(refundCount, 0xf06a6e, 0.16) : null,
        speed: 0.08 + Math.random() * 0.03,
      });
    }
    this.wake();
  }

  tick(dt, t) {
    // particles travel along their paths; refunds travel back
    const v = new THREE.Vector3();
    for (const s of this.streams) {
      for (const [stream, dir] of [
        [s.gold, 1],
        [s.red, -1],
      ]) {
        if (!stream) continue;
        const arr = stream.pts.geometry.attributes.position.array;
        for (let i = 0; i < stream.n; i += 1) {
          let k = (stream.phase[i] + (this.reducedMotion ? 0 : t * s.speed * dir)) % 1;
          if (k < 0) k += 1;
          s.path.getPointAt(k, v);
          arr[i * 3] = v.x;
          arr[i * 3 + 1] = v.y;
          arr[i * 3 + 2] = v.z;
        }
        stream.pts.geometry.attributes.position.needsUpdate = true;
      }
    }

    // hover a bar: its paths light up
    let focus = null;
    if (this.pointer.inside) {
      const hit = this.pick(this.bars)[0];
      focus = hit?.object.userData ?? null;
      this.onHover?.(focus ? { ...focus, ...this.toScreen(hit.object.position) } : null);
    }
    for (const s of this.streams) {
      const on = !focus || focus.node.id === s.flow[focus.kind] || (focus.node.ids && focus.node.ids.has(s.flow[focus.kind]));
      s.line.material.opacity = on ? (focus ? 0.55 : 0.18) : 0.04;
      s.gold.pts.material.opacity = on ? 1 : 0.15;
      if (s.red) s.red.pts.material.opacity = on ? 1 : 0.15;
    }

    const sway = this.reducedMotion ? 0 : Math.sin(t * 0.15) * 0.12;
    const { clientWidth: w, clientHeight: h } = this.container;
    const dist = 15.5 / Math.min(1.25, Math.max(0.7, w / h / 2));
    this.camera.position.set(Math.sin(sway) * dist, 1.2, Math.cos(sway) * dist);
    this.camera.lookAt(0, 0.2, 0);
    return this.reducedMotion ? this.pointer.inside : true;
  }
}
