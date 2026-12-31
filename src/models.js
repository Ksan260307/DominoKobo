// 仕掛けの形。動かない部品は1つのメッシュにまとめ、動く部品だけ別にする
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GIMMICKS } from './gimmicks.js';

export const C = { red: 0xe5484d, orange: 0xf08a24, yellow: 0xf5c33b, green: 0x3fb27f, teal: 0x2aa7a1, blue: 0x3b82d6, navy: 0x2c3a5e, purple: 0x8a63d2, pink: 0xee6fa0, white: 0xfaf6ee, cream: 0xf0e2c4, wood: 0xc98b4f, dark: 0x5b3b22, grey: 0x9aa3b2, steel: 0x6b7587, black: 0x2b2f3a, gold: 0xe9b44c, water: 0x4fb7e8 };

export function bevelBox(w, h, d, b) {
  const p = [], n = [], hx = w / 2, hy = h / 2, hz = d / 2; b = Math.min(b, hx * 0.9, hy * 0.9, hz * 0.9);
  const V = (sx, sy, sz, ax) => [sx * (ax === 0 ? hx : hx - b), sy * (ax === 1 ? hy : hy - b), sz * (ax === 2 ? hz : hz - b)];
  const tri = (a, c, e) => {
    const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [e[0] - a[0], e[1] - a[1], e[2] - a[2]];
    let m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...m) || 1; m = m.map(q => q / l);
    if (m[0] * a[0] + m[1] * a[1] + m[2] * a[2] < 0) { [c, e] = [e, c]; m = m.map(q => -q); }
    for (const q of [a, c, e]) { p.push(...q); n.push(...m); }
  };
  const quad = (a, c, e, f) => { tri(a, c, e); tri(a, e, f); };
  for (const s of [-1, 1]) {
    quad(V(s, -1, -1, 0), V(s, 1, -1, 0), V(s, 1, 1, 0), V(s, -1, 1, 0));
    quad(V(-1, s, -1, 1), V(1, s, -1, 1), V(1, s, 1, 1), V(-1, s, 1, 1));
    quad(V(-1, -1, s, 2), V(1, -1, s, 2), V(1, 1, s, 2), V(-1, 1, s, 2));
    for (const t of [-1, 1]) {
      quad(V(s, t, -1, 0), V(s, t, 1, 0), V(s, t, 1, 1), V(s, t, -1, 1));
      quad(V(s, -1, t, 0), V(s, 1, t, 0), V(s, 1, t, 2), V(s, -1, t, 2));
      quad(V(-1, s, t, 1), V(1, s, t, 1), V(1, s, t, 2), V(-1, s, t, 2));
      for (const r of [-1, 1]) tri(V(s, t, r, 0), V(s, t, r, 1), V(s, t, r, 2));
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g;
}
const _c = new THREE.Color(), _m = new THREE.Matrix4(), _e = new THREE.Euler();
class Part {
  constructor() { this.g = []; }
  put(g, x, y, z, col, r) {
    if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv');
    _m.makeRotationFromEuler(_e.set(r ? r[0] : 0, r ? r[1] : 0, r ? r[2] : 0)); _m.setPosition(x, y, z); g.applyMatrix4(_m);
    const n = g.attributes.position.count, a = new Float32Array(n * 3); _c.setHex(col); for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.g.push(g); return this;
  }
  box(w, h, d, x, y, z, col, r, b) { return this.put(bevelBox(w, h, d, b === undefined ? 0.06 : b), x, y, z, col, r); }
  cyl(r1, r2, h, x, y, z, col, r, s) { return this.put(new THREE.CylinderGeometry(r1, r2, h, s || 20), x, y, z, col, r); }
  ball(R, x, y, z, col) { return this.put(new THREE.SphereGeometry(R, 18, 12), x, y, z, col); }
  tor(R, t, x, y, z, col, r, arc) { return this.put(new THREE.TorusGeometry(R, t, 8, 28, arc || Math.PI * 2), x, y, z, col, r); }
  lathe(pts, x, y, z, col) { return this.put(new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(q[0], q[1])), 26), x, y, z, col); }
  shape(pts, depth, x, y, z, col, r) { const s = new THREE.Shape(pts.map(q => new THREE.Vector2(q[0], q[1]))); const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }); g.translate(0, 0, -depth / 2); return this.put(g, x, y, z, col, r); }
  geo() { return mergeGeometries(this.g); }
}
export const mats = {};
export function initMats() {
  mats.std = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 40, specular: 0x333333 });
  mats.two = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 30, specular: 0x222222, side: THREE.DoubleSide });
  mats.water = new THREE.MeshPhongMaterial({ color: 0x3fa9e0, shininess: 90, specular: 0x99bbcc, transparent: true, opacity: 0.86 });
  mats.glow = new THREE.MeshBasicMaterial({ color: 0xffd34d });
}
const cache = {};
function mk(key, fn, mat) { const g = cache[key] || (cache[key] = fn(new Part()).geo()); const m = new THREE.Mesh(g, mat || mats.std); m.castShadow = true; m.receiveShadow = true; return m; }
const pivot = (x, y, z, mesh) => { const o = new THREE.Group(); o.position.set(x, y, z); o.add(mesh); return o; };

// 入口の赤い板（ここに倒れると動き出す）
const paddle = x => { const o = pivot(x, 0.12, 0, mk('paddle', p => p.box(0.16, 1.5, 1.5, 0, 0.75, 0, C.red).box(0.18, 0.5, 0.5, -0.02, 0.95, 0, C.white))); return o; };
const plate = (p, d, col) => p.box(d.L[1] - d.L[0], 0.14, d.Z[1] - d.Z[0], (d.L[0] + d.L[1]) / 2, 0.07, (d.Z[0] + d.Z[1]) / 2, col, null, 0.05);
const PAD = { slope: -3.55, bridge: -3.65, gate: -3.35, elevator: -5.1, fan: -1.75, cannon: -2.35, hammer: -1.75, firework: -1.55 };

const B = {
  bell(o, d) {
    o.add(mk('bell', p => { plate(p, d, C.cream); for (const z of [-1.2, 1.2]) p.box(0.34, 4.9, 0.34, 0, 2.5, z, C.red).box(0.8, 0.3, 0.6, 0, 0.25, z, C.dark); return p.box(0.44, 0.34, 3.6, 0, 4.95, 0, C.red).box(0.6, 0.16, 4, 0, 5.2, 0, C.black); }));
    const b = pivot(0, 4.75, 0, mk('bellB', p => p.lathe([[0, 0], [0.32, -0.05], [0.5, -0.35], [0.58, -0.9], [0.72, -1.3], [0.9, -1.5], [0.82, -1.52], [0.5, -1.0], [0, -0.9]], 0, -0.1, 0, C.gold).tor(0.8, 0.05, 0, -1.4, 0, C.orange, [Math.PI / 2, 0, 0]).cyl(0.04, 0.04, 1, 0, -1.3, 0, C.black).ball(0.18, 0, -1.8, 0, C.black), mats.two)); o.add(b);
    return (g) => { const t = g.t; b.rotation.z = t < 0 ? 0 : 0.62 * Math.exp(-t * 0.8) * Math.sin(t * 7.2); };
  },
  slope(o, d) {
    o.add(mk('slope', p => {
      plate(p, d, C.cream); const f = GIMMICKS.slope.y, top = [], N = 18; for (let i = 0; i <= N; i++) { const x = -2.85 + i * (6.5 / N); top.push([x, Math.max(0.16, f(Math.max(-2.2, Math.min(3.7, x))) - 0.5)]); }
      p.shape([[-2.85, 0.1], ...top, [3.65, 0.1]], 1.15, 0, 0, 0, C.blue);
      for (const z of [-0.68, 0.68]) p.shape([[-2.85, 0.1], ...top.map(q => [q[0], q[1] + 0.42]), [3.65, 0.1]], 0.2, 0, 0, z, C.yellow);
      return p.box(0.25, 1.4, 1.55, -2.95, 3.4, 0, C.yellow);
    }));
    const pin = pivot(-1.55, 0, 0, mk('pin', p => p.box(0.14, 0.9, 1.2, 0, 3.2, 0, C.red))); o.add(pin);
    return g => { pin.position.y = g.t < 0 ? 0 : -Math.min(1.1, g.t * 6); };
  },
  seesaw(o, d) {
    o.add(mk('seesaw', p => plate(p, d, C.cream).shape([[-0.7, 0.1], [0.7, 0.1], [0.12, 0.82], [-0.12, 0.82]], 1.5, 0, 0, 0, C.green).cyl(0.16, 0.16, 1.9, 0, 0.78, 0, C.dark, [Math.PI / 2, 0, 0])));
    const k = pivot(0, 0.86, 0, mk('plank', p => p.box(6, 0.2, 1.3, 0, 0.06, 0, C.orange).box(1, 0.1, 1.05, -2.35, 0.2, 0, C.red).tor(0.36, 0.09, 2.5, 0.2, 0, C.dark, [Math.PI / 2, 0, 0]))); o.add(k);
    return g => { k.rotation.z = -(g.v.a === undefined ? 0.235 : g.v.a); };
  },
  bridge(o, d) {
    o.add(mk('bridge', p => { plate(p, d, C.cream); // 池のふち
      p.box(1.0, 0.36, 2.4, -2.35, 0.26, 0, C.wood).box(1.7, 0.36, 2.4, 2.95, 0.26, 0, C.wood);
      p.box(4.0, 0.34, 0.22, 0.13, 0.2, -1.72, C.grey).box(4.0, 0.34, 0.22, 0.13, 0.2, 1.72, C.grey);
      for (const z of [-1.05, 1.05]) p.box(0.3, 3.4, 0.3, -2.0, 1.8, z, C.purple).cyl(0, 0.3, 0.5, -2.0, 3.75, z, C.yellow, null, 4);
      return p.box(0.24, 0.24, 2.3, -2.0, 3.35, 0, C.purple).box(0.12, 0.5, 1.0, -2.95, 0.68, 0, C.yellow); }));
    const w = new THREE.Mesh(cache.wat || (cache.wat = new THREE.BoxGeometry(3.8, 0.2, 3.3)), mats.water); w.position.set(0.15, 0.2, 0); w.receiveShadow = true; o.add(w);
    const k = pivot(-1.85, 0.36, 0, mk('deck', p => { for (let i = 0; i < 8; i++) p.box(0.48, 0.14, 1.5, 0.28 + i * 0.52, 0, 0, i % 2 ? C.wood : C.orange, null, 0.03); return p.box(4.2, 0.12, 0.12, 2.1, 0.1, -0.78, C.dark).box(4.2, 0.12, 0.12, 2.1, 0.1, 0.78, C.dark); })); o.add(k);
    const ch = [-0.8, 0.8].map(z => { const m = mk('chain', p => p.cyl(0.035, 0.035, 1, 0, 0.5, 0, C.black, null, 6)); m.receiveShadow = false; m.position.set(-2.0, 3.3, z); o.add(m); return m; });
    return (g) => { const a = g.v.a === undefined ? 1.5 : g.v.a; k.rotation.z = a; const ex = -1.85 + Math.cos(a) * 3.2, ey = 0.36 + Math.sin(a) * 3.2; for (const m of ch) { const dx = ex + 2, dy = ey - 3.3; m.scale.y = Math.hypot(dx, dy); m.rotation.z = Math.atan2(-dx, dy); } };
  },
  gate(o, d) {
    const X = 0.0;
    o.add(mk('gate', p => { plate(p, d, C.cream);
      const f = GIMMICKS.gate.y, top = []; for (let i = 0; i <= 14; i++) { const x = -2.4 + i * (5.6 / 14); top.push([x, Math.max(0.16, f(Math.max(-1.5, x)) - 0.75)]); }
      p.shape([[-2.4, 0.1], ...top, [3.2, 0.1]], 1.7, 0, 0, 0, C.wood).box(0.22, 1.9, 1.7, -2.45, 1.0, 0, C.teal);
      for (const z of [-1.3, 1.3]) { p.box(0.9, 4.0, 0.62, X, 2.05, z, C.teal); for (const x of [-0.3, 0.3]) p.box(0.26, 0.4, 0.62, X + x, 4.2, z, C.teal); }
      return p.box(0.7, 0.7, 2.2, X, 3.55, 0, C.teal).tor(0.55, 0.1, X - 0.36, 3.6, 0, C.yellow, [0, Math.PI / 2, 0]).tor(0.55, 0.1, X + 0.36, 3.6, 0, C.yellow, [0, Math.PI / 2, 0]); }));
    const k = pivot(X, 0, 0, mk('door', p => { for (let i = -2; i <= 2; i++) p.box(0.2, 2.5, 0.2, 0, 1.75, i * 0.4, C.black, null, 0.03); return p.box(0.24, 0.2, 1.95, 0, 1.2, 0, C.steel).box(0.24, 0.2, 1.95, 0, 2.4, 0, C.steel); })); o.add(k);
    return g => { k.position.y = 2.1 * (g.v.o || 0); };
  },
  elevator(o, d) {
    o.add(mk('elev', p => { plate(p, d, C.cream);
      for (const x of [-4.4, -2.75]) for (const z of [-0.85, 0.85]) p.box(0.2, 6.0, 0.2, x, 3.05, z, C.navy);
      p.box(2.1, 0.3, 2.1, -3.57, 6.1, 0, C.navy).cyl(0.42, 0.42, 0.3, -3.57, 6.45, 0, C.yellow, [Math.PI / 2, 0, 0]).box(1.85, 0.14, 0.14, -3.57, 3.4, -0.85, C.navy).box(1.85, 0.14, 0.14, -3.57, 3.4, 0.85, C.navy);
      const cs = [C.pink, C.pink, C.purple, C.blue, C.teal, C.green]; d.steps.forEach((s, i) => p.box(1.12, s[1], 1.7, s[0] - (i ? 0 : 0.3), s[1] / 2 + 0.02, 0, cs[i], null, 0.04)); p.box(0.75, 2.98, 1.7, -2.3, 1.5, 0, C.pink, null, 0.04);
      return p; }));
    const k = pivot(-3.57, 0, 0, mk('car', p => p.box(1.35, 0.16, 1.4, 0, 0.1, 0, C.yellow).box(1.35, 0.5, 0.1, 0, 0.35, -0.68, C.yellow).box(1.35, 0.5, 0.1, 0, 0.35, 0.68, C.yellow))); o.add(k);
    const r = mk('rope', p => p.cyl(0.05, 0.05, 1, 0, 0.5, 0, C.black, null, 6)); r.position.x = -3.57; o.add(r);
    return g => { const h = g.v.h || 0; k.position.y = h; r.position.y = h + 0.2; r.scale.y = 5.9 - h; };
  },
  fan(o, d) {
    o.add(mk('fan', p => { plate(p, d, C.cream); p.cyl(0.75, 0.95, 0.35, -0.35, 0.3, 0, C.white).cyl(0.16, 0.2, 1.4, -0.35, 1.1, 0, C.grey).cyl(0.42, 0.5, 0.9, -0.25, 2.3, 0, C.white, [0, 0, Math.PI / 2]);
      for (const x of [0.15, 0.75]) p.tor(1.35, 0.06, x, 2.3, 0, C.steel, [0, Math.PI / 2, 0]).tor(0.7, 0.04, x, 2.3, 0, C.steel, [0, Math.PI / 2, 0]);
      for (let i = 0; i < 6; i++) p.box(0.05, 2.7, 0.05, 0.75, 2.3, 0, C.steel, [i * Math.PI / 6, 0, 0], 0.01).box(0.05, 2.7, 0.05, 0.15, 2.3, 0, C.steel, [i * Math.PI / 6, 0, 0], 0.01);
      return p; }));
    const k = pivot(0.45, 2.3, 0, mk('blade', p => { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; p.box(0.06, 1.05, 0.55, 0, Math.cos(a) * 0.68, Math.sin(a) * 0.68, C.blue, [a, 0.45, 0], 0.02); } return p.cyl(0.2, 0.2, 0.3, 0, 0, 0, C.red, [0, 0, Math.PI / 2]); })); o.add(k);
    return g => { k.rotation.x = g.v.r || 0; };
  },
  cannon(o, d) {
    o.add(mk('cannon', p => { plate(p, d, C.cream); for (const z of [-0.75, 0.75]) p.box(2.0, 0.7, 0.24, -0.2, 0.75, z, C.wood).cyl(0.62, 0.62, 0.2, 0.35, 0.72, z * 1.28, C.dark, [Math.PI / 2, 0, 0]).cyl(0.18, 0.18, 0.3, 0.35, 0.72, z * 1.3, C.yellow, [Math.PI / 2, 0, 0]).cyl(0.42, 0.42, 0.2, -0.95, 0.52, z * 1.28, C.dark, [Math.PI / 2, 0, 0]); return p; }));
    const k = pivot(0, 1.35, 0, mk('barrel', p => p.lathe([[0, -1.15], [0.5, -1.05], [0.68, -0.6], [0.6, 0.4], [0.52, 1.5], [0.64, 1.55], [0.64, 1.85], [0.42, 1.87], [0.42, 0.6], [0, 0.5]], 0, 0, 0, C.navy).tor(0.63, 0.07, 0, -0.35, 0, C.gold, [Math.PI / 2, 0, 0]).ball(0.24, 0, -1.25, 0, C.gold), mats.two)); k.rotation.z = -Math.PI / 2 + 0.55; o.add(k);
    const f = new THREE.Mesh(cache.fz || (cache.fz = new THREE.SphereGeometry(0.17, 8, 6)), mats.glow); f.visible = false; o.add(f);
    return g => { const q = g.v.k || 0; k.position.x = -q * 0.55; f.visible = g.v.fuse >= 0; if (f.visible) { f.position.set(-1.7 + g.v.fuse * 1.1, 1.2 + g.v.fuse * 0.75, 0); f.scale.setScalar(0.8 + 0.5 * Math.random()); } };
  },
  hammer(o, d) {
    o.add(mk('hammer', p => { plate(p, d, C.cream); for (const x of [-0.75, 1.55]) for (const z of [-1, 1]) p.box(0.26, 5.3, 0.26, x, 2.65, z * 0.62, C.purple, [-z * 0.2, 0, 0]); return p.box(2.9, 0.3, 0.3, 0.4, 5.2, 0, C.yellow).box(0.2, 0.2, 2.2, -0.75, 1.0, 0, C.purple).box(0.2, 0.2, 2.2, 1.55, 1.0, 0, C.purple); }));
    const k = pivot(0.4, 5.1, 0, mk('head', p => p.cyl(0.09, 0.09, 3.6, 0, -1.8, 0, C.wood).cyl(0.52, 0.52, 1.5, 0, -3.7, 0, C.red, [Math.PI / 2, 0, 0]).cyl(0.56, 0.56, 0.2, 0, -3.7, 0.72, C.steel, [Math.PI / 2, 0, 0]).cyl(0.56, 0.56, 0.2, 0, -3.7, -0.72, C.steel, [Math.PI / 2, 0, 0]))); o.add(k);
    return g => { const a = g.v.a === undefined ? -1.35 : g.v.a; k.rotation.x = -a * (g.flip || 1); };
  },
  firework(o, d) {
    o.add(mk('fire', p => { plate(p, d, C.cream).box(2.1, 0.7, 2.1, 0.3, 0.45, 0, C.black); const cs = [C.red, C.yellow, C.blue, C.green]; [[-0.6, 0.6], [0.6, -0.6], [-0.6, -0.6], [0.6, 0.6]].forEach((q, i) => p.cyl(0.32, 0.32, 1.5, 0.3 + q[0], 1.2, q[1], cs[i]).cyl(0.24, 0.24, 0.04, 0.3 + q[0], 1.96, q[1], C.black).tor(0.33, 0.05, 0.3 + q[0], 1.9, q[1], C.white, [Math.PI / 2, 0, 0])); return p.cyl(0.4, 0.4, 1.9, 0.3, 1.35, 0, C.pink).cyl(0.31, 0.31, 0.04, 0.3, 2.31, 0, C.black).tor(0.41, 0.06, 0.3, 2.25, 0, C.white, [Math.PI / 2, 0, 0]); }));
    const f = new THREE.Mesh(cache.fz || (cache.fz = new THREE.SphereGeometry(0.17, 8, 6)), mats.glow); f.visible = false; o.add(f);
    return g => { f.visible = g.v.fuse >= 0; if (f.visible) { f.position.set(-1.3 + g.v.fuse * 0.6, 0.9, 0); f.scale.setScalar(0.8 + 0.5 * Math.random()); } };
  }
};
export function buildGimmick(type) {
  const o = new THREE.Group(), d = GIMMICKS[type], pose = B[type](o, d); let pd = null;
  if (PAD[type] !== undefined) { pd = paddle(PAD[type]); o.add(pd); }
  o.userData.pose = g => { pose(g); if (pd) pd.rotation.z = g.t < 0 ? 0 : -Math.min(0.42, g.t * 5); };
  o.userData.pose({ t: -1, v: {}, flip: 1 });
  return o;
}
const BC = [[C.white, C.red], [C.red, C.white], [C.yellow, C.orange], [C.pink, C.white], [C.gold, C.dark], [C.green, C.white], [C.black, C.steel]];
export function ballGeo(k) { return cache['b' + k] || (cache['b' + k] = (() => { const g = new THREE.SphereGeometry(1, 22, 16).toNonIndexed(); g.deleteAttribute('uv'); const p = g.attributes.position, a = new Float32Array(p.count * 3), A = new THREE.Color(BC[k][0]), Q = new THREE.Color(BC[k][1]);
  for (let i = 0; i < p.count; i += 3) { const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, c = Math.abs(y) < 0.383 ? Q : A; for (let j = 0; j < 3; j++) { a[(i + j) * 3] = c.r; a[(i + j) * 3 + 1] = c.g; a[(i + j) * 3 + 2] = c.b; } } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; })()); }
