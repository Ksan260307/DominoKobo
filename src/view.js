// 3D表示とカメラ
import * as THREE from 'three';
import { H, W, T, BOARD, MAX_DOMINOES, toWorld } from './sim.js';
import { GIMMICKS } from './gimmicks.js';
import { bevelBox, buildGimmick, ballGeo, initMats, mats } from './models.js';
import { gimBox, inPort, outPort } from './board.js';

export const PALETTE = [0, 0xe8484d, 0xf59a2e, 0xf7cf3f, 0x3dbb78, 0x2f8fe0, 0x8b5fd6, 0xf8f4ea, 0x343a4d];
const COLS = new Map();
export function domColor(c) {
  let q = COLS.get(c); if (q) return q; q = new THREE.Color();
  if (c >= 200) q.setHex(0xfbf3df); else if (c >= 100) q.setHSL(((c - 100) % 48) / 48, 0.78, 0.55, THREE.SRGBColorSpace); else q.setHex(PALETTE[c] || 0xffffff);
  COLS.set(c, q); return q;
}
const NP = 1600;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angd = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export class View {
  constructor(canvas, makeCanvas, ctxGL) {
    this.mk = makeCanvas;
    const r = this.r = new THREE.WebGLRenderer({ canvas, context: ctxGL, antialias: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(42, 0.5, 1, 700);
    initMats();
    this.hemi = new THREE.HemisphereLight(0xe8f0ff, 0x8a7a68, 1.75); this.scene.add(this.hemi);
    const s = this.sun = new THREE.DirectionalLight(0xfff0d8, 2.5); s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -0.0006; s.shadow.normalBias = 0.04; this.scene.add(s, s.target);
    this.makeStage();
    const g = bevelBox(T, H, W, 0.055), p = g.attributes.position, a = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const k = 0.7 + 0.3 * clamp((p.getY(i) + H / 2) / (H * 0.55), 0, 1); a[i * 3] = a[i * 3 + 1] = a[i * 3 + 2] = k; } g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    this.dmat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: 0x3a3a3a });
    const N = MAX_DOMINOES + 200, im = this.im = new THREE.InstancedMesh(g, this.dmat, N); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.count = 0; this.scene.add(im);
    this.gimObjs = new Map(); this.ballObjs = [];
    this.makeParticles(); this.makeHelpers();
    this.b = { x: 0, z: 0, dist: 95, pitch: 1.24, yaw: 0 };       // 並べるときのカメラ
    this.f = { x: 0, y: 0, z: 0, yaw: 0, dist: 29, on: false, k: 1, oy: 0, op: 0, track: null, lost: 0, hx: 0, hz: -1 };  // 追いかけカメラ
    this.pos = new THREE.Vector3(0, 90, 40); this.tgt = new THREE.Vector3(); this.night = 0; this.shake = 0; this.snap = true; this.time = 0; this.top = 0; this.bot = 0; this.left = 0; this.right = 0; this.base = 0;
  }
  resize(w, h, dpr) { this.w = w; this.h = h; this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  makeStage() {
    const S = 1024, c = this.mk(S, S), x = c.getContext('2d'); let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    x.fillStyle = '#ecd9b6'; x.fillRect(0, 0, S, S);
    const NB = 8; for (let i = 0; i < NB; i++) {
      const x0 = i * S / NB, l = 226 + rnd() * 14; x.fillStyle = `rgb(${l | 0},${(l * 0.9) | 0},${(l * 0.755) | 0})`; x.fillRect(x0, 0, S / NB, S);
      for (let k = 0; k < 26; k++) { x.strokeStyle = `rgba(150,105,60,${0.05 + rnd() * 0.08})`; x.lineWidth = 0.6 + rnd() * 1.6; x.beginPath(); const a = x0 + rnd() * S / NB; x.moveTo(a, 0); x.bezierCurveTo(a + rnd() * 14 - 7, S * 0.3, a + rnd() * 14 - 7, S * 0.6, a + rnd() * 10 - 5, S); x.stroke(); }
      x.fillStyle = 'rgba(110,72,38,.28)'; x.fillRect(x0, 0, 1.6, S);
    }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; this.tex = tex;
    const bw = BOARD.hx * 2 + 1.6, bd = BOARD.hz * 2 + 1.6;
    const top = new THREE.Mesh(new THREE.PlaneGeometry(bw - 0.5, bd - 0.5), new THREE.MeshPhongMaterial({ map: tex, shininess: 18, specular: 0x222222 })); top.rotation.x = -Math.PI / 2; top.receiveShadow = true; this.scene.add(top);
    const body = new THREE.Mesh(bevelBox(bw, 1.6, bd, 0.24), new THREE.MeshPhongMaterial({ color: 0xb27943, shininess: 25 })); body.position.y = -0.812; this.scene.add(body);
    // 背景：夕方の空のようなグラデーション
    const sg = new THREE.SphereGeometry(180, 24, 16), sp = sg.attributes.position, sc = new Float32Array(sp.count * 3), A = new THREE.Color(0x1b2145), M = new THREE.Color(0x4c5aa0), Z = new THREE.Color(0x2a3160), q = new THREE.Color();
    for (let i = 0; i < sp.count; i++) { const y = sp.getY(i) / 180; q.copy(M).lerp(y > 0 ? A : Z, clamp(Math.abs(y) * 1.7, 0, 1)); sc[i * 3] = q.r; sc[i * 3 + 1] = q.g; sc[i * 3 + 2] = q.b; }
    sg.setAttribute('color', new THREE.BufferAttribute(sc, 3)); this.sky = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false })); this.sky.renderOrder = -10; this.sky.frustumCulled = false; this.scene.add(this.sky);
  }
  makeParticles() {
    this.pp = new Float32Array(NP * 3); this.pc = new Float32Array(NP * 4); this.ps = new Float32Array(NP * 2); this.pd = []; this.pi = 0;
    for (let i = 0; i < NP; i++) this.pd.push({ l: 0 });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pp, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('col', new THREE.BufferAttribute(this.pc, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('sz', new THREE.BufferAttribute(this.ps, 2).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { k: { value: 800 } },
      vertexShader: 'attribute vec4 col; attribute vec2 sz; uniform float k; varying vec4 vC; varying float vA; void main(){ vC=col; vA=sz.y; vec4 p=modelViewMatrix*vec4(position,1.0); gl_PointSize=min(k*sz.x/max(1.0,-p.z),220.0); gl_Position=projectionMatrix*p; }',
      fragmentShader: 'precision mediump float; varying vec4 vC; varying float vA; void main(){ float d=length(gl_PointCoord-0.5)*2.0; float a=vC.a*(1.0-smoothstep(vA>0.5?0.1:0.55,1.0,d)); gl_FragColor=vec4(vC.rgb*a, vA>0.5?0.0:a); }' });
    this.pmat = m; this.pts = new THREE.Points(g, m); this.pts.frustumCulled = false; this.pts.renderOrder = 5; this.scene.add(this.pts); this.pLive = 0;
  }
  // 粒：o = 位置・速度・寿命・大きさ・色・光るか・重力・空気抵抗・広がり
  spark(x, y, z, vx, vy, vz, l, s, r, g, b, add, gr, dr, grow) { const p = this.pd[this.pi]; this.pi = (this.pi + 1) % NP; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.l = p.L = l; p.s = s; p.r = r; p.g = g; p.b = b; p.add = add ? 1 : 0; p.gr = gr; p.dr = dr; p.grow = grow || 0; this.pLive = 1; }
  stepParticles(dt) {
    if (!this.pLive) { this.pts.visible = false; return; } let n = 0;
    for (let i = 0; i < NP; i++) { const p = this.pd[i], j = i * 3, k = i * 4; if (p.l > 0) { p.l -= dt; const f = Math.exp(-p.dr * dt); p.vx *= f; p.vy = p.vy * f - p.gr * dt; p.vz *= f; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.05 && p.gr > 0) { p.y = 0.05; p.vy *= -0.3; } n++; }
      if (p.l > 0) { const a = Math.min(1, p.l / p.L * 1.6); this.pp[j] = p.x; this.pp[j + 1] = p.y; this.pp[j + 2] = p.z; this.pc[k] = p.r; this.pc[k + 1] = p.g; this.pc[k + 2] = p.b; this.pc[k + 3] = a * (p.add ? 1 : 0.6); this.ps[i * 2] = p.s + p.grow * (p.L - p.l); this.ps[i * 2 + 1] = p.add; } else { this.ps[i * 2] = 0; this.pc[k + 3] = 0; this.pp[j + 1] = -99; } }
    const g = this.pts.geometry.attributes; g.position.needsUpdate = g.col.needsUpdate = g.sz.needsUpdate = true; this.pts.visible = n > 0; this.pLive = n;
  }
  effect(e) {
    const R = Math.random, x = e.x, y = e.y, z = e.z;
    if (e.t === 'boom') { this.shake = 0.5; for (let i = 0; i < 26; i++) { const a = R() * 6.28, s = R() * 2.4; this.spark(x, y, z, e.gx * (3 + R() * 9) + Math.cos(a) * s, 2 + R() * 4, e.gz * (3 + R() * 9) + Math.sin(a) * s, 0.7 + R() * 0.7, 0.9, 0.86, 0.86, 0.9, 0, -0.6, 2.6, 1.6); } for (let i = 0; i < 22; i++) this.spark(x, y, z, e.gx * (8 + R() * 14) + R() * 4 - 2, 4 + R() * 7, e.gz * (8 + R() * 14) + R() * 4 - 2, 0.35 + R() * 0.3, 0.7, 1, 0.65, 0.2, 1, 6, 2); }
    else if (e.t === 'dust' || (e.t === 'thud' && e.v > 9)) { this.shake = Math.max(this.shake, 0.22); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28, s = 3 + R() * 3; this.spark(x, 0.2, z, Math.cos(a) * s, 0.8 + R(), Math.sin(a) * s, 0.5 + R() * 0.4, 0.6, 0.93, 0.86, 0.72, 0, 0, 3.5, 1); } }
    else if (e.t === 'splash') { for (let i = 0; i < 46; i++) { const a = R() * 6.28, s = 1 + R() * 3; this.spark(x + R() * 3 - 1.5, 0.4, z + R() * 2 - 1, Math.cos(a) * s, 5 + R() * 6, Math.sin(a) * s, 0.6 + R() * 0.4, 0.28, 0.6, 0.85, 1, 0, 22, 0.4); } }
    else if (e.t === 'switch') { for (let i = 0; i < 8; i++) { const a = R() * 6.28; this.spark(x, 1.4, z, Math.cos(a) * 4, 3 + R() * 3, Math.sin(a) * 4, 0.35, 0.35, 1, 0.85, 0.3, 1, 8, 1); } }
    else if (e.t === 'bell') { for (let i = 0; i < 18; i++) { const a = i / 18 * 6.28; this.spark(x, y, z, Math.cos(a) * 7 * e.v, Math.sin(a) * 7 * e.v, 0, 0.5, 0.4, 1, 0.9, 0.45, 1, 0, 2); } }
    else if (e.t === 'launch') { for (let i = 0; i < 10; i++) this.spark(x, y, z, R() * 3 - 1.5, 2 + R() * 5, R() * 3 - 1.5, 0.5, 0.6, 1, 0.8, 0.5, 1, 4, 1.5); }
    else if (e.t === 'trail') { if (R() < 0.45) this.spark(x, y, z, R() - 0.5, -2, R() - 0.5, 0.45, 0.45, 1, 0.75, 0.35, 1, 3, 1); }
    else if (e.t === 'burst') {
      this.night = 1; const n = 120, c = new THREE.Color().setHSL((e.k * 0.381) % 1, 1, 0.6), c2 = new THREE.Color().setHSL((e.k * 0.381 + 0.12) % 1, 1, 0.7), v0 = 11 + (e.k % 3) * 2;
      for (let i = 0; i < n; i++) { const u = 1 - 2 * (i + 0.5) / n, a = i * 2.39996, q = Math.sqrt(1 - u * u), v = v0 * (e.k % 2 && i % 3 === 0 ? 0.55 : 1) * (0.94 + R() * 0.12), cc = i % 3 ? c : c2; this.spark(x, y, z, Math.cos(a) * q * v, u * v, Math.sin(a) * q * v, 1.25 + R() * 0.7, 0.85, cc.r, cc.g, cc.b, 1, 3.2, 1.25); }
      this.spark(x, y, z, 0, 0, 0, 0.16, 9, 1, 0.95, 0.8, 1, 0, 0);
    }
  }
  makeHelpers() {
    const flat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide });
    this.hm = { ok: flat(0x2f8fe0, 0.34), ng: flat(0xe5484d, 0.42), arrow: flat(0xffffff, 0.92), ring: flat(0xe5484d, 0.85), wind: flat(0x7fd4ff, 0.3), mark: new THREE.MeshPhongMaterial({ color: 0xff7a1a, emissive: 0x7a2a00 }) };
    const pl = new THREE.PlaneGeometry(1, 1); pl.rotateX(-Math.PI / 2);
    const sh = new THREE.Shape([[-0.5, -0.45], [0.5, 0], [-0.5, 0.45], [-0.25, 0]].map(q => new THREE.Vector2(q[0], q[1]))), ar = new THREE.ShapeGeometry(sh); ar.rotateX(-Math.PI / 2);
    const h = this.help = new THREE.Group(); this.selP = new THREE.Mesh(pl, this.hm.ok); this.arI = new THREE.Mesh(ar, this.hm.arrow); this.arO = new THREE.Mesh(ar, this.hm.arrow); h.add(this.selP, this.arI, this.arO); h.visible = false; this.scene.add(h);
    const rg = new THREE.RingGeometry(1.0, 1.3, 32); rg.rotateX(-Math.PI / 2); const r2 = new THREE.RingGeometry(0.25, 0.5, 24); r2.rotateX(-Math.PI / 2);
    this.rings = []; this.ringG = [rg, r2];
    const ws = new THREE.ShapeGeometry(new THREE.Shape([[0, -1.5], [9, -2.2], [9, 2.2], [0, 1.5]].map(q => new THREE.Vector2(q[0], q[1])))); ws.rotateX(-Math.PI / 2); this.windG = ws; this.winds = [];
    const dg = new THREE.CircleGeometry(0.36, 16); dg.rotateX(-Math.PI / 2); this.dots = new THREE.InstancedMesh(dg, flat(0x1f7be8, 0.8), 400); this.dots.count = 0; this.dots.frustumCulled = false; this.dots.visible = false; this.scene.add(this.dots);
    const cone = new THREE.ConeGeometry(0.62, 1.25, 18); cone.rotateZ(-Math.PI / 2); this.mark = new THREE.Mesh(cone, this.hm.mark); this.mark.castShadow = true; this.scene.add(this.mark); this.mark.visible = false;
  }
  // ---- ドミノの姿勢 ----
  place(d) {
    const e = this.im.instanceMatrix.array, o = d.i * 16, sg = d.dir, c = Math.cos(d.th), s = Math.sin(d.th), tw = d.tw * s, yw = d.yaw + tw, ux = Math.cos(yw) * sg, uz = Math.sin(yw) * sg;
    const px = d.x + d.nx * sg * T / 2, pz = d.z + d.nz * sg * T / 2, k = H / 2, q = T / 2;
    const tx = ux * c, ty = -s, tz = uz * c, hx = ux * s, hy = c, hz = uz * s;
    e[o] = tx; e[o + 1] = ty; e[o + 2] = tz; e[o + 3] = 0; e[o + 4] = hx; e[o + 5] = hy; e[o + 6] = hz; e[o + 7] = 0; e[o + 8] = -uz; e[o + 9] = 0; e[o + 10] = ux; e[o + 11] = 0;
    e[o + 12] = px + hx * k - tx * q; e[o + 13] = d.y + hy * k - ty * q; e[o + 14] = pz + hz * k - tz * q; e[o + 15] = 1;
  }
  setSim(sim) {
    this.sim = sim; const im = this.im, col = im.instanceColor.array; im.count = Math.min(sim.doms.length, MAX_DOMINOES + 200);
    for (let i = 0; i < im.count; i++) { const d = sim.doms[i], c = domColor(d.col); this.place(d); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true;
    const live = new Set(sim.gims.map(g => g.src));
    for (const [k, o] of this.gimObjs) if (!live.has(k)) { this.scene.remove(o); this.gimObjs.delete(k); }
    for (const g of sim.gims) { let o = this.gimObjs.get(g.src); if (!o) { o = buildGimmick(g.type); this.gimObjs.set(g.src, o); this.scene.add(o); } o.position.set(g.x, 0, g.z); o.rotation.y = -g.yaw; o.userData.pose(g); }
    this.syncBalls();
  }
  syncBalls() {
    const bs = this.sim.balls;
    for (let i = 0; i < Math.max(bs.length, this.ballObjs.length); i++) {
      let m = this.ballObjs[i]; const b = bs[i]; if (!b) { m.visible = false; continue; }
      if (!m) { m = new THREE.Mesh(ballGeo(b.col), mats.std); m.castShadow = true; m.receiveShadow = true; m.rotation.order = 'YXZ'; this.scene.add(m); this.ballObjs[i] = m; }
      m.geometry = ballGeo(b.col); m.visible = b.alive; m.position.set(b.x, b.y, b.z); m.scale.setScalar(b.r); m.rotation.set(0, Math.atan2(-b.hz, b.hx), -b.roll, 'YXZ');
    }
  }
  syncRun(dt) {
    const s = this.sim; if (s.act.length || this._dirty) { for (const d of s.act) this.place(d); for (const d of s.doms) if (d.dirty) { d.dirty = false; this.place(d); } this.im.instanceMatrix.needsUpdate = true; }
    for (const g of s.gims) if (g.t >= 0) {
      this.gimObjs.get(g.src).userData.pose(g);
      if (g.type === 'fan' && g.v.wind && !g.done) for (let i = 0; i < 2; i++) { const p = toWorld(g, 1.4 + Math.random() * 1.5, Math.random() * 2.8 - 1.4); this.spark(p.x, 0.8 + Math.random() * 2.6, p.z, g.c * 13, 0, g.s * 13, 0.6, 0.3, 0.75, 0.92, 1, 0, 0, 0.3); }
    }
    this.syncBalls();
  }
  // ---- 手助けの印 ----
  helpers(o) { // {edit, sel, bad, start, startDir, gims}
    const g = o.edit ? o.sel : null; this.help.visible = !!g;
    if (g) {
      const b = gimBox(g), q = inPort(g), u = outPort(g); this.selP.position.set(b.x, 0.03, b.z); this.selP.rotation.y = -b.yaw; this.selP.scale.set(b.hx * 2 + 0.7, 1, b.hz * 2 + 0.7); this.selP.material = o.bad ? this.hm.ng : this.hm.ok;
      const pu = 0.3 * Math.sin(this.time * 5); const pa = (m, p, k) => { m.position.set(p.x + Math.cos(p.yaw) * k, 0.08, p.z + Math.sin(p.yaw) * k); m.rotation.y = -p.yaw; m.scale.setScalar(1.5); }; pa(this.arI, q, -1.3 + pu); this.arO.visible = !!u; if (u) pa(this.arO, u, 1.3 + pu);
    }
    let n = 0, m = 0;
    if (o.edit) for (const e of o.gims) {
      if (e.type === 'cannon') { let r = this.rings[n]; if (!r) { r = new THREE.Group(); r.add(new THREE.Mesh(this.ringG[0], this.hm.ring), new THREE.Mesh(this.ringG[1], this.hm.ring)); this.scene.add(r); this.rings.push(r); } n++; r.visible = true; r.position.set(e.x + Math.cos(e.yaw) * e.range, 0.05, e.z + Math.sin(e.yaw) * e.range); }
      if (e.type === 'fan') { let w = this.winds[m]; if (!w) { w = new THREE.Mesh(this.windG, this.hm.wind); this.scene.add(w); this.winds.push(w); } m++; w.visible = true; w.position.set(e.x + Math.cos(e.yaw) * 1.5, 0.04, e.z + Math.sin(e.yaw) * 1.5); w.rotation.y = -e.yaw; }
    }
    for (; n < this.rings.length; n++) this.rings[n].visible = false; for (; m < this.winds.length; m++) this.winds[m].visible = false;
    const w = o.edit && o.spots ? o.spots : null; this.dots.visible = !!(w && w.length); // 見本の、つぎ足せる場所
    if (w && w !== this.dotsOf) { this.dotsOf = w; const a = this.dots.instanceMatrix.array; this.dots.count = Math.min(w.length, 400); for (let i = 0; i < this.dots.count; i++) { const e = i * 16; a.fill(0, e, e + 16); a[e] = a[e + 5] = a[e + 10] = a[e + 15] = 1; a[e + 12] = w[i].x; a[e + 13] = 0.06; a[e + 14] = w[i].z; } this.dots.instanceMatrix.needsUpdate = true; }
    const s = o.edit ? o.start : null; this.mark.visible = !!s;
    if (s) { const k = 1.5 + 0.35 * Math.sin(this.time * 6), a = s.yaw; this.mark.position.set(s.x - Math.cos(a) * o.startDir * k, 1.9, s.z - Math.sin(a) * o.startDir * k); this.mark.rotation.y = o.startDir > 0 ? -a : -a + Math.PI; }
  }
  // ---- カメラ ----
  fitDist() { // 盤全体が入る距離
    const t = Math.tan(this.cam.fov * Math.PI / 360), a = this.w / this.h;
    if (this.base) { // 横向き：盤の長いほうを横に。四すみが空いているところに入る距離
      const c = Math.cos(this.b.pitch), s = Math.sin(this.b.pitch), aw = (this.w - this.left - this.right) / this.h, ah = 1 - (this.top + this.bot) / this.h, Z = BOARD.hx + 1, X = BOARD.hz + 1.2; return Math.max(X / (t * aw) + Z * c, Z * s / (t * ah) + Z * c * 0.6);
    }
    return Math.max((BOARD.hx + 1.6) / (t * a), (BOARD.hz * Math.sin(this.b.pitch) + 6) / (t * (1 - (this.top + this.bot) / this.h)));
  }
  camera(dt, run, follow) {
    let px, py, pz, tx, ty, tz, k;
    const F = this.f;
    if (run && follow) {
      this.pickFocus(dt);
      const t = F.track; if (t) { const q = 1 - Math.exp(-dt * 3.6), ox = F.x, oz = F.z; F.x = lerp(F.x, t.x, q); F.y = lerp(F.y, t.y, q); F.z = lerp(F.z, t.z, q);
        const mx = F.x - ox, mz = F.z - oz; F.hx = lerp(F.hx, mx / Math.max(dt, 1e-3), 1 - Math.exp(-dt * 1.4)); F.hz = lerp(F.hz, mz / Math.max(dt, 1e-3), 1 - Math.exp(-dt * 1.4));
        const sp = Math.hypot(F.hx, F.hz); if (sp > 2.5 && !t.d) { const want = Math.atan2(F.hz, F.hx) + 0.55; F.yaw += angd(want, F.yaw) * (1 - Math.exp(-dt * Math.min(1, sp / 9) * 0.9)); }
        F.dist = lerp(F.dist, 29 * (t.d || 1), 1 - Math.exp(-dt * 2)); }
      const D = F.dist * F.k, pt = clamp(0.62 + F.op - (F.dist > 38 ? 0.42 : 0), 0.12, 1.45), yw = F.yaw + F.oy, up = F.dist > 34 ? (F.dist - 34) * 0.12 : 0;
      tx = F.x + F.hx * 0.16; ty = F.y + 0.8 + up; tz = F.z + F.hz * 0.16; px = tx - Math.cos(yw) * Math.cos(pt) * D; py = Math.max(1.5, F.y + Math.sin(pt) * D); pz = tz - Math.sin(yw) * Math.cos(pt) * D; k = 1 - Math.exp(-dt * 4);
    } else {
      const b = this.b, yw = b.yaw - Math.PI / 2; // yaw=0 で奥(-z)を向く
      const off = (this.bot - this.top) / 2 / this.h * 2 * b.dist * Math.tan(this.cam.fov * Math.PI / 360) / Math.max(0.5, Math.sin(b.pitch));
      const sd = (this.right - this.left) / this.h * b.dist * Math.tan(this.cam.fov * Math.PI / 360);
      tx = b.x - Math.cos(yw) * off - Math.sin(yw) * sd; tz = b.z - Math.sin(yw) * off + Math.cos(yw) * sd; ty = 0; px = tx - Math.cos(yw) * Math.cos(b.pitch) * b.dist; pz = tz - Math.sin(yw) * Math.cos(b.pitch) * b.dist; py = Math.sin(b.pitch) * b.dist; k = 1 - Math.exp(-dt * (run ? 4 : 11));
    }
    if (this.snap || !Number.isFinite(this.pos.x + this.tgt.x)) { k = 1; this.snap = false; }
    this.pos.set(lerp(this.pos.x, px, k), lerp(this.pos.y, py, k), lerp(this.pos.z, pz, k)); this.tgt.set(lerp(this.tgt.x, tx, k), lerp(this.tgt.y, ty, k), lerp(this.tgt.z, tz, k));
    this.cam.position.copy(this.pos); if (this.shake > 0.01) { const s = this.shake; this.cam.position.x += (Math.random() - 0.5) * s; this.cam.position.y += (Math.random() - 0.5) * s; this.shake *= Math.exp(-dt * 6); }
    this.cam.lookAt(this.tgt); this.cam.updateMatrixWorld();
    const wide = !(run && follow), S = wide ? clamp(this.b.dist * 0.5, 16, 48) : 26 * Math.max(1, F.k), s = this.sun, cx = wide ? clamp(this.tgt.x, -BOARD.hx, BOARD.hx) : this.tgt.x, cz = wide ? clamp(this.tgt.z, -BOARD.hz, BOARD.hz) : this.tgt.z;
    const st = S / 60; s.target.position.set(Math.round(cx / st) * st, 0, Math.round(cz / st) * st); s.position.set(s.target.position.x - 22, 46, s.target.position.z + 16); const c = s.shadow.camera; if (c.right !== S) { c.left = -S; c.right = S; c.top = S; c.bottom = -S; c.near = 1; c.far = 120; c.updateProjectionMatrix(); }
  }
  startFollow(d) { const F = this.f; F.x = d.x; F.y = d.y || 0; F.z = d.z; F.track = { x: d.x, y: 0, z: d.z }; F.yaw = Math.atan2(d.uz, d.ux) + 0.75; F.hx = d.ux * 6; F.hz = d.uz * 6; F.dist = 29; F.k = 1; F.oy = 0; F.op = 0; F.lost = 0; F.prio = 0; }
  pickFocus(dt) {
    const F = this.f, ev = this.sim.focus; let best = null, bs = 1e9;
    for (const e of ev) { const r = Math.hypot(e.x - F.track.x, e.z - F.track.z), far = r > 9 + F.lost * 14; if (far && !(e.w > 3)) continue; const s = r - e.w * 1.2 - (e.w > 3 ? 100 : 0); if (s < bs) { bs = s; best = e; } }
    if (best) { F.track = { x: best.x, y: Math.min(best.y, 12), z: best.z, d: best.d }; F.lost = 0; } else { F.lost += dt; if (F.lost > 1.1 && ev.length) { const e = ev[ev.length - 1]; F.track = { x: e.x, y: Math.min(e.y, 12), z: e.z, d: e.d }; F.lost = 0; } }
    ev.length = 0;
  }
  ray(x, y) { const v = new THREE.Vector3(x / this.w * 2 - 1, 1 - y / this.h * 2, 0.5).unproject(this.cam).sub(this.cam.position).normalize(); return { o: this.cam.position.clone(), d: v }; }
  ground(x, y) { const r = this.ray(x, y); if (r.d.y > -0.02) return null; const t = -r.o.y / r.d.y; return { x: r.o.x + r.d.x * t, z: r.o.z + r.d.z * t }; }
  toScreen(x, y, z) { const v = new THREE.Vector3(x, y, z).project(this.cam); return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h, z: v.z }; }
  pickDomino(x, y, tol) { const s = this.sim; if (!s) return null; let best = null, bd = tol; for (const d of s.doms) { if (d.th > 0.9) continue; for (const h of [0.4, 1.2, 2.0]) { const p = this.toScreen(d.x, d.y + h, d.z), e = Math.hypot(p.x - x, p.y - y); if (p.z < 1 && e < bd) { bd = e; best = d; } } } return best; }
  render(dt) {
    this.time += dt; this.night = Math.max(0, this.night - dt * 0.35); const n = Math.min(1, this.night * 1.6); this.hemi.intensity = 1.75 - n * 1.0; this.sun.intensity = 2.5 - n * 1.7; this.sky.material.color.setScalar(1 - n * 0.6);
    this.pmat.uniforms.k.value = this.h * this.r.getPixelRatio() / (2 * Math.tan(this.cam.fov * Math.PI / 360));
    this.sky.position.copy(this.cam.position); this.stepParticles(dt); this.r.render(this.scene, this.cam);
  }
  thumb(type, S) { // 仕掛けの小さな絵を3Dの形から作る
    const sc = new THREE.Scene(), o = buildGimmick(type), d = GIMMICKS[type], b = { x: (d.L[0] + d.L[1]) / 2, z: 0 }; sc.add(new THREE.HemisphereLight(0xffffff, 0x998877, 2.1)); const l = new THREE.DirectionalLight(0xffffff, 2.4); l.position.set(-4, 9, 7); sc.add(l, o);
    const size = Math.max(d.L[1] - d.L[0], (d.top || 3) * 1.25) * 0.6, c = new THREE.OrthographicCamera(-size, size, size, -size, 0.1, 80); c.position.set(b.x - 9, 11, 22); c.lookAt(b.x, (d.top || 3) * 0.42, 0);
    const im = new THREE.InstancedMesh(this.im.geometry, this.dmat, 8); let n = 0; const M = new THREE.Matrix4(); for (const q of d.inner || []) { M.makeTranslation(q[0], q[1] + H / 2, 0); im.setMatrixAt(n, M); im.setColorAt(n++, domColor(q[3] || 200)); } im.count = n; if (n) sc.add(im);
    const balls = { slope: [-2.2, 3.45, 0.55, 1], gate: [-1.35, 1.8, 0.8, 4], elevator: [-3.5, 0.62, 0.5, 5], seesaw: [2.45, 0.79, 0.42, 2], bridge: [-2.45, 0.8, 0.5, 3] }[type]; if (balls) { const m = new THREE.Mesh(ballGeo(balls[3]), mats.std); m.position.set(balls[0], balls[1], 0); m.scale.setScalar(balls[2]); sc.add(m); }
    const r = this.r, pr = r.getPixelRatio(); r.setPixelRatio(1); r.setSize(S, S, false); const sh = r.shadowMap.enabled; r.shadowMap.enabled = false; r.setClearColor(0xdfe8fb, 1); r.render(sc, c);
    const px = new Uint8Array(S * S * 4), gl = r.getContext(); gl.readPixels(0, 0, S, S, gl.RGBA, gl.UNSIGNED_BYTE, px); r.shadowMap.enabled = sh; r.setPixelRatio(pr); r.setClearColor(0, 1);
    const cv = this.mk(S, S), x = cv.getContext('2d'), im2 = x.createImageData(S, S); for (let y = 0; y < S; y++) im2.data.set(px.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), y * S * 4); x.putImageData(im2, 0, 0); return cv;
  }
}
