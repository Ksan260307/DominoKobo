// ドミノの倒れ方の計算（描画なし）。1単位 = 約2cm。
// 1枚ずつを「底の辺を軸に倒れる板」として解き、隣との接触は板どうしの幾何で決める。
import { GIMMICKS } from './gimmicks.js';

export const H = 2.4, W = 1.2, T = 0.36, STEP = 1.1;
export const BOARD = { hx: 25, hz: 37 };
export const MAX_DOMINOES = 2000;
const HALF_PI = Math.PI / 2;
const G = 46;                                   // 倒れる重力（ゲーム用にゆっくりめ）
const A = 1.5 * G / (H * H + T * T);
const OM_MIN = Math.sqrt(2 * A * (Math.hypot(H, T) - H)) * 1.25;
export const BALL_G = 34;
const DT = 1 / 120;
const CELL = 2.5;

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const keyOf = (x, z) => (Math.floor(x / CELL) + 512) * 1024 + Math.floor(z / CELL) + 512;

export class Domino {
  constructor(i, x, y, z, yaw, col, owner, src) {
    this.i = i; this.x = x; this.y = y; this.z = z; this.yaw = yaw;
    this.nx = Math.cos(yaw); this.nz = Math.sin(yaw);
    this.col = col; this.owner = owner; this.src = src;
    this.dir = 1; this.th = 0; this.om = 0; this.state = 0; // 0 立つ 1 動く 2 止まった
    this.age = 0; this.still = 0; this.maxTh = HALF_PI; this.nb = null; this.prev = null; this.next = null;
    this.tw = (((i * 7919) % 100) / 100 - 0.5) * 0.09; this.landed = false; this.by = null;
  }
}

const sameRow = (a, b) => a.src && b.src ? a.src.s === b.src.s && Math.abs(a.src.o - b.src.o) < 2.6 : !a.src && !b.src;

export class Sim {
  constructor(board) {
    this.doms = []; this.gims = []; this.balls = []; this.act = [];
    this.events = []; this.focus = []; this.grid = new Map();
    this.acc = 0; this.time = 0; this.fallen = 0; this.quiet = 0; this.running = false;
    for (const d of board.doms) this.add(d.x, 0, d.z, d.yaw, d.col, null, d);
    const rows = new Map(); for (const d of this.doms) { let r = rows.get(d.src.s); if (!r) rows.set(d.src.s, r = []); r.push(d); } // 同じ列の前後の板
    for (const r of rows.values()) { r.sort((a, b) => a.src.o - b.src.o); for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i], L = Math.hypot(b.x - a.x, b.z - a.z); if (L < 2.8 || (L < 6.5 && b.src.o - a.src.o < 7 && this.paved(a, b, L))) { b.prev = a; a.next = b; } } }
    for (const b of board.gims) {
      const def = GIMMICKS[b.type];
      const g = { src: b, type: b.type, def, x: b.x, z: b.z, yaw: b.yaw, flip: b.flip ? -1 : 1, range: b.range || 0,
        c: Math.cos(b.yaw), s: Math.sin(b.yaw), t: -1, done: false, inner: [], v: {}, pulse: 0 };
      for (const q of def.inner || []) {
        const p = toWorld(g, q[0], q[2] || 0);
        g.inner.push(this.add(p.x, q[1], p.z, b.yaw, q[3] === undefined ? 200 : q[3], g, null));
      }
      if (def.init) def.init(g, this);
      this.gims.push(g);
    }
  }
  add(x, y, z, yaw, col, owner, src) {
    const d = new Domino(this.doms.length, x, y, z, yaw, col, owner, src);
    this.doms.push(d);
    const k = keyOf(x, z); let c = this.grid.get(k);
    if (!c) this.grid.set(k, c = []);
    c.push(d); return d;
  }
  // 倒れきった（または、ほかの列に引っかかって止まった）板から、同じ列のすぐ先へ伝える。離れているときは、間の板が倒れてから
  pass(d) {
    const q = d.dir > 0 ? d.next : d.prev; d.sent = true;
    if (!q || q.state !== 0) return;
    const dx = q.x - d.x, dz = q.z - d.z, L = Math.hypot(dx, dz); if ((dx * d.nx + dz * d.nz) * d.dir <= 0) return;
    if (L > 2.8 && !this.paved(d, q, L, true)) { d.sent = false; return; }
    this.push(q, dx, dz, OM_MIN * 1.6); if (L > 2.8) this.far = (this.far || 0) + 1;
  }
  // a と b の間の切れ目を、ほかの列の板がずっと埋めているか（重なったところで板を引いたあと）。そのときは、倒れた板づたいに b へ伝わる
  paved(a, b, L, down) {
    const n = Math.ceil(L / 0.5), q = [];
    for (let i = 1; i < n; i++) { const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n; if (Math.min(i, n - i) * L / n > 1.2 && !this.near(x, z, 1.5, q).some(d => d.src && (!down || (d.state !== 0 && d.th > 0.9)) && !sameRow(d, a) && !sameRow(d, b))) return false; }
    return true;
  }
  near(x, z, r, out) {
    out.length = 0;
    const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL), z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL);
    for (let a = x0; a <= x1; a++) for (let b = z0; b <= z1; b++) {
      const c = this.grid.get((a + 512) * 1024 + b + 512);
      if (c) for (const d of c) { const dx = d.x - x, dz = d.z - z; if (dx * dx + dz * dz <= r * r) out.push(d); }
    }
    return out;
  }
  // 外から押す（指、ボール、風など）。向き (px,pz) に近い側へ倒す
  push(d, px, pz, om) {
    if (d.state !== 0) return false;
    const c = d.nx * px + d.nz * pz;
    this.activate(d, c >= 0 ? 1 : -1, om);
    return true;
  }
  activate(d, dir, om) {
    if (d.state !== 0) return;
    d.state = 1; d.dir = dir; d.om = Math.max(om, OM_MIN); d.age = 0; d.still = 0; this.fallen++;
    this.act.push(d); this.buildNb(d); this.quiet = 0; this.running = true;
    this.events.push({ t: 'click', x: d.x, y: d.y, z: d.z, v: d.om, col: d.col });
    this.focus.push({ x: d.x + d.nx * dir * 1.2, y: d.y, z: d.z + d.nz * dir * 1.2, w: 1 });
  }
  buildNb(i) {
    const dx = i.nx * i.dir, dz = i.nz * i.dir, sx = -dz, sz = dx;
    const cand = this.near(i.x + dx * 1.4, i.z + dz * 1.4, 2.6, []);
    const nb = [];
    for (const j of cand) {
      if (j === i) continue;
      const dy = i.y - j.y; if (dy < -0.45 || dy > 1.3) continue;
      const rx = j.x - i.x, rz = j.z - i.z, a = rx * dx + rz * dz, b = rx * sx + rz * sz;
      const cn = j.nx * dx + j.nz * dz, cs = -j.nz * dx + j.nx * dz;
      const ej = Math.abs(cn) * T / 2 + Math.abs(cs) * W / 2, fj = Math.abs(cs) * T / 2 + Math.abs(cn) * W / 2;
      const side = Math.abs(cn) < 0.35;
      if (Math.abs(b) > W / 2 + fj + (side ? 0.16 : -0.04)) continue;
      if (a < 0.05) continue;
      const g = Math.max(0, a - T / 2 - ej); if (g >= H * 0.985) continue;
      nb.push({ j, g, cn, side, dy, b, a, hit: false });
    }
    nb.sort((p, q) => p.g - q.g);
    i.nb = nb;
  }
  contact(i, c) {
    const j = c.j;
    if (j.state === 0) {
      const lim = Math.asin(clamp(c.g / H, 0, 1));
      if (i.th <= lim) return;
      i.th = lim;
      let dir;
      if (c.side) {                              // 横腹に当たった：当てた板の中心から離れる側へ
        const s = (j.x - i.x) * j.nx + (j.z - i.z) * j.nz;
        dir = s >= -0.02 ? 1 : -1;
      } else dir = c.cn >= 0 ? 1 : -1;
      const tr = i.om * 0.56;
      this.activate(j, dir, c.side ? Math.max(tr, OM_MIN * 1.6) : tr * (0.6 + 0.4 * Math.abs(c.cn)));
      if (!sameRow(i, j)) {                      // 列の途中が別の列に倒されたら、反対どなりも逆向きに倒れて両側へ広がる（片側だけ立ち残らない）
        const q = dir > 0 ? j.prev : j.next, on = (q && (q.x - j.x) * j.nx * dir + (q.z - j.z) * j.nz * dir > 0) ? (dir > 0 ? j.next : j.prev) : q;
        if (on && on.state === 0 && (Math.abs(c.cn) < 0.92 || on === j.next)) this.push(on, on.x - j.x, on.z - j.z, OM_MIN * 1.6);
      }
      j.by = i; i.om *= 0.5; c.hit = true;
      return;
    }
    const cd = c.cn * j.dir;
    if (!c.hit && Math.abs(c.cn) < 0.92 && (j.by !== i)) { if (i.maxTh > 1.32) i.maxTh = 1.32; return; } // 別の列が先に倒れていた：上に重なる
    if (c.side) {
      const f = clamp(j.th / 1.1, 0, 1), lim = Math.asin(clamp(c.g / H, 0, 1)) * (1 - f) + 1.32 * f;
      if (i.th > lim) { i.th = lim; if (i.om > j.om) i.om = j.om; }
      return;
    }
    if (cd < 0) {                                 // 向かい合わせ：頭どうしがぶつかって止まる
      if (j.th > 1.3) { if (i.th > 1.4) { i.th = 1.4; i.om = Math.min(i.om, 0); } return; }
      const C = H * Math.sin(i.th) + H * Math.sin(j.th) - Math.max(c.g, 0.1);
      if (C > 0) {
        const cut = C / (2 * H * Math.max(0.3, Math.cos(i.th)));
        i.th = Math.max(0, i.th - cut); if (i.om > 0) i.om = 0;
        if (j.state === 1) { j.th = Math.max(0, j.th - cut); if (j.om > 0) j.om = 0; }
      }
      return;
    }
    const ph = Math.atan2(Math.sin(j.th) * cd, Math.cos(j.th));
    const cp = Math.cos(ph), sp = Math.sin(ph), G1 = c.g + T;
    const q = clamp((G1 * cp - T + c.dy * sp) / H, -0.99, 0.99);
    const lim = ph + Math.asin(q);
    if (i.th <= lim) return;
    const err = i.th - lim;
    const k = clamp(1 + (-G1 * sp + c.dy * cp) / (H * Math.sqrt(1 - q * q)), 0.25, 1.3);
    if (j.state === 2) { i.th = lim; if (i.om > 0) i.om = 0; return; }
    const w = 1 / (1 + k * k);
    i.th -= err * w; j.th = Math.min(j.maxTh, j.th + err * w * k);
    const rel = i.om - k * j.om;
    if (rel > 0) { i.om -= rel * w * 1.05; j.om += rel * w * k * 1.05; }
  }
  step(dt) {
    this.time += dt;
    const act = this.act;
    for (let n = 0; n < act.length; n++) {
      const d = act[n];
      d.om += A * (H * Math.sin(d.th) - T * Math.cos(d.th)) * dt;
      d.om *= 1 - 0.25 * dt; d.th += d.om * dt; d.age += dt;
      if (d.th < 0) { d.th = 0; d.om = Math.max(d.om, OM_MIN); }
      if (d.th >= d.maxTh) {
        if (!d.landed) { d.landed = true; if (d.om > 1.5) this.events.push({ t: 'land', x: d.x, y: d.y, z: d.z, v: d.om }); }
        d.th = d.maxTh; d.om = d.om > 1.6 ? -d.om * 0.16 : 0;
      }
    }
    for (let n = act.length - 1; n >= 0; n--) { const nb = act[n].nb; for (let m = 0; m < nb.length; m++) this.contact(act[n], nb[m]); }
    for (let n = 0; n < act.length; n++) { const nb = act[n].nb; for (let m = 0; m < nb.length; m++) if (nb[m].j.state !== 0) this.contact(act[n], nb[m]); }
    let k = 0;
    for (let n = 0; n < act.length; n++) {
      const d = act[n];
      const mv = Math.abs(d.th - (d.pth === undefined ? 9 : d.pth)); d.pth = d.th;
      if (mv < 0.0006 && d.age > 0.25) d.still += dt; else d.still = 0;
      if (!d.sent && (d.landed || d.still > 0.1 || d.age > 1.2)) this.pass(d);
      if (d.still > 0.3 || d.age > 9) { d.state = 2; d.om = 0; d.nb = null; d.dirty = true; } else act[k++] = d;
    }
    act.length = k;
    this.checkTriggers();
    let busy = act.length > 0;
    for (const g of this.gims) if (g.t >= 0 && !g.done) { g.t += dt; g.def.step(g, this, dt); busy = true; }
    for (const b of this.balls) if (b.alive) { this.stepBall(b, dt); if (b.mode === 'free') busy = true; }
    if (busy) this.quiet = 0; else this.quiet += dt;
  }
  update(dt) { this.acc += Math.min(dt, 0.1); while (this.acc >= DT) { this.step(DT); this.acc -= DT; } }

  // --- 仕掛けの起動 ---
  trigger(g, d) {
    if (g.t >= 0) return;
    g.t = 0; this.quiet = 0; this.running = true;
    const p = toWorld(g, g.def.trig ? (g.def.trig[0] + g.def.trig[1]) / 2 : 0, 0);
    this.events.push({ t: 'switch', x: p.x, y: 1, z: p.z });
    this.focus.push({ x: g.x, y: 1, z: g.z, w: 3 });
    if (g.def.fire) g.def.fire(g, this);
  }
  checkTriggers() {
    for (const g of this.gims) {
      if (g.t >= 0) continue;
      const def = g.def;
      if (def.trigInner !== undefined) { if (g.inner[def.trigInner].th > 0.55) this.trigger(g); continue; }
      const [x0, x1, hz, y1] = def.trig;
      for (const d of this.act) {
        const ex = d.x - g.x, ez = d.z - g.z; if (ex * ex + ez * ez > 90) continue;
        if (d.owner === g) continue;
        const ux = d.nx * d.dir, uz = d.nz * d.dir, sn = Math.sin(d.th), cs = Math.cos(d.th);
        let hit = false;
        for (let m = 0; m < 9 && !hit; m++) {
          const L = H * (m < 3 ? 1 : m < 6 ? 0.75 : 0.5), b = ((m % 3) - 1) * 0.5;
          const wx = d.x + ux * (T / 2 + L * sn) - uz * b - g.x, wz = d.z + uz * (T / 2 + L * sn) + ux * b - g.z, wy = d.y + L * cs;
          const lx = wx * g.c + wz * g.s, lz = -wx * g.s + wz * g.c;
          if (lx >= x0 && lx <= x1 && Math.abs(lz) <= hz && wy <= y1) hit = true;
        }
        if (hit) {
          const fw = ux * g.c + uz * g.s;       // 機械の本体にもたれて止まる
          if (fw > 0.5) {
            const px = (d.x - g.x) * g.c + (d.z - g.z) * g.s + fw * T / 2, gap = (def.stop - px) / fw;
            if (gap < H) d.maxTh = Math.min(d.maxTh, Math.max(d.th, Math.asin(clamp(gap / H, 0, 1))));
          }
          this.trigger(g, d); break;
        }
      }
      if (g.t < 0) for (const b of this.balls) {
        if (!b.alive || b.mode !== 'free' || b.from === g) continue;
        const wx = b.x - g.x, wz = b.z - g.z, lx = wx * g.c + wz * g.s, lz = -wx * g.s + wz * g.c;
        if (lx + b.r >= x0 && lx - b.r <= x1 && Math.abs(lz) <= hz + b.r * 0.6 && b.y - b.r <= y1) { b.vx *= 0.15; b.vz *= 0.15; b.spent = true; this.trigger(g); break; }
      }
    }
  }

  // --- ボール ---
  addBall(o) { const b = Object.assign({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0.5, mode: 'held', alive: true, spent: false, roll: 0, hx: 1, hz: 0, life: 0, col: 0, hits: 0 }, o); this.balls.push(b); return b; }
  stepBall(b, dt) {
    if (b.mode !== 'free') return;
    b.life += dt;
    b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt;
    const over = Math.abs(b.x) < BOARD.hx + 0.6 && Math.abs(b.z) < BOARD.hz + 0.6;
    b.vy -= BALL_G * dt;
    const sp = Math.hypot(b.vx, b.vz);
    if (over && b.y <= b.r && b.y > -0.5) {
      b.y = b.r;
      if (b.vy < -4) { this.events.push({ t: 'thud', x: b.x, y: 0, z: b.z, v: -b.vy }); b.vy *= -0.32; if (b.onLand) { b.onLand(b); b.onLand = null; } } else b.vy = 0;
      if (b.onLand) { b.onLand(b); b.onLand = null; }
      const ns = Math.max(0, sp - 3.6 * dt); if (sp > 0) { b.vx *= ns / sp; b.vz *= ns / sp; }
    }
    if (sp > 0.01) { b.hx = b.vx / sp; b.hz = b.vz / sp; b.roll += sp * dt / b.r; }
    if (!b.spent) this.focus.push({ x: b.x, y: Math.max(0, b.y - 0.5), z: b.z, w: 2 });
    if (b.y < -14) { b.alive = false; return; }
    if (!(b.high && b.y > 2.7 + b.r)) {
      const q = this.near(b.x, b.z, b.r + 0.9, this._q || (this._q = []));
      for (const d of q) {
        if (b.y - b.r > d.y + H || b.y + b.r < d.y) continue;
        const rx = b.x - d.x, rz = b.z - d.z, la = rx * d.nx + rz * d.nz, lb = -rx * d.nz + rz * d.nx;
        const ca = clamp(la, -T / 2, T / 2), cb = clamp(lb, -W / 2, W / 2), cy = clamp(b.y, d.y, d.y + H);
        const dd = (la - ca) ** 2 + (lb - cb) ** 2 + (b.y - cy) ** 2;
        if (dd > b.r * b.r) continue;
        if (d.state === 0) {
          let px = b.vx, pz = b.vz; const v = Math.hypot(px, pz);
          if (v < 0.05) { px = -rx; pz = -rz; }
          const m = Math.hypot(px, pz) || 1, c = (px * d.nx + pz * d.nz) / m;
          if (Math.abs(c) < 0.3) { px = -d.nx * la; pz = -d.nz * la; }
          this.push(d, px, pz, clamp(v * 0.42, OM_MIN * 1.5, 5));
          b.vx *= 0.62; b.vz *= 0.62; if (b.vy < 0) b.vy *= 0.4;
          b.hits++; b.spent = true;
        } else if (la * d.dir < 0 && b.y - b.r < d.y + 0.6) { // 倒した板の後ろで止まる
          const mv = -d.dir * (T / 2 + b.r) - la; if (mv * d.dir < 0) { b.x += d.nx * mv * 0.3; b.z += d.nz * mv * 0.3; } const vn = (b.vx * d.nx + b.vz * d.nz) * d.dir; if (vn > 0) { b.vx -= d.nx * d.dir * vn; b.vz -= d.nz * d.dir * vn; }
        } else { const f = 1 - 2.2 * dt; b.vx *= f; b.vz *= f; }
      }
    }
    if ((sp < 0.05 && b.y <= b.r + 0.01 && b.life > 0.2) || b.life > 12) { b.mode = 'rest'; b.spent = true; }
  }
  // 当たる範囲の中でいちばん手前の1列を倒す（風・ハンマー・砲弾の着地）
  sweep(test, px, pz, om) {
    let best = 1e9; const hit = [];
    for (const d of this.doms) { if (d.state !== 0) continue; const v = test(d); if (v === null) continue; hit.push([v, d]); if (v < best) best = v; }
    let n = 0; for (const [v, d] of hit) if (v < best + 0.55) { this.push(d, px, pz, om); n++; }
    return n;
  }
  get finished() { return this.running && this.quiet > 0.9; }
}

export function toWorld(g, lx, lz) { return { x: g.x + lx * g.c - lz * g.s, z: g.z + lx * g.s + lz * g.c }; }
export function toLocal(g, x, z) { const dx = x - g.x, dz = z - g.z; return { x: dx * g.c + dz * g.s, z: -dx * g.s + dz * g.c }; }
