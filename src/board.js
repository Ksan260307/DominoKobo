// 盤面の編集：なぞって並べる、交差と枝分かれの処理、仕掛けの設置、もどす、保存
import { W, T, H, STEP, BOARD, MAX_DOMINOES, toWorld, toLocal } from './sim.js';
import { GIMMICKS, RANGES } from './gimmicks.js';

const COS = Math.cos, SIN = Math.sin;
const round = v => Math.round(v * 1000) / 1000;
const angDiff = (a, b) => Math.atan2(SIN(a - b), COS(a - b));
const inBoard = (x, z, m = 0.7) => Math.abs(x) <= BOARD.hx - m && Math.abs(z) <= BOARD.hz - m;
const clampB = p => ({ x: Math.max(-BOARD.hx + 0.8, Math.min(BOARD.hx - 0.8, p.x)), z: Math.max(-BOARD.hz + 0.8, Math.min(BOARD.hz - 0.8, p.z)) });

function boxOverlap(ax, az, ayaw, ahx, ahz, bx, bz, byaw, bhx, bhz) {
  const dx = bx - ax, dz = bz - az;
  const axes = [[COS(ayaw), SIN(ayaw)], [-SIN(ayaw), COS(ayaw)], [COS(byaw), SIN(byaw)], [-SIN(byaw), COS(byaw)]];
  for (const [ux, uz] of axes) {
    const ra = ahx * Math.abs(axes[0][0] * ux + axes[0][1] * uz) + ahz * Math.abs(axes[1][0] * ux + axes[1][1] * uz);
    const rb = bhx * Math.abs(axes[2][0] * ux + axes[2][1] * uz) + bhz * Math.abs(axes[3][0] * ux + axes[3][1] * uz);
    if (Math.abs(dx * ux + dz * uz) > ra + rb) return false;
  }
  return true;
}
const domOverlap = (a, b, m) => {
  const dx = a.x - b.x, dz = a.z - b.z; if (dx * dx + dz * dz > 1.8) return false;
  return boxOverlap(a.x, a.z, a.yaw, T / 2 + m, W / 2 + m, b.x, b.z, b.yaw, T / 2, W / 2);
};
const GAP = 1.3;                                // 交差で交点からあける最大の幅。これより広いと倒れた板が向こうへ届かない
// a が dir の向きに倒れたとき b に当たるか（sim.js の buildNb と同じ決まり。m は余裕）
export function hits(a, dir, b, m = 0) {
  const c = COS(a.yaw) * dir, s = SIN(a.yaw) * dir, rx = b.x - a.x, rz = b.z - a.z, f = rx * c + rz * s, l = Math.abs(rz * c - rx * s); if (f < 0.05 + m || f > 4) return false;
  const e = b.yaw - a.yaw, cn = Math.abs(COS(e)), cs = Math.abs(SIN(e));
  return l <= W / 2 + cs * T / 2 + cn * W / 2 + (cn < 0.35 ? 0.16 : -0.04) - m && f - T / 2 - cn * T / 2 - cs * W / 2 < H * 0.985 - m;
}
export function gimBox(g) {
  const d = GIMMICKS[g.type], cx = (d.L[0] + d.L[1]) / 2, cz = (d.Z[0] + d.Z[1]) / 2;
  const f = { x: g.x, z: g.z, c: COS(g.yaw), s: SIN(g.yaw) }, p = toWorld(f, cx, cz * (g.flip ? -1 : 1));
  return { x: p.x, z: p.z, yaw: g.yaw, hx: (d.L[1] - d.L[0]) / 2, hz: (d.Z[1] - d.Z[0]) / 2 };
}
const frame = g => ({ x: g.x, z: g.z, c: COS(g.yaw), s: SIN(g.yaw) });
export function inPort(g) { const d = GIMMICKS[g.type], p = toWorld(frame(g), d.L[0], 0); return { x: p.x, z: p.z, yaw: g.yaw }; }
export function outPort(g) {
  const o = GIMMICKS[g.type].out; if (!o) return null;
  const k = g.flip ? -1 : 1, p = toWorld(frame(g), o[0], o[1] * k);
  return { x: p.x, z: p.z, yaw: g.yaw + o[2] * k };
}

export class Board {
  constructor() { this.doms = []; this.gims = []; this.start = null; this.startDir = 1; this.sid = 1; this.hist = []; this.redoS = []; this.rb = 0; this.tag = null; this.guide = null; }

  // ---- 保存ともどす ----
  serialize() {
    const ids = new Map(this.gims.map((g, i) => [g, i]));
    return JSON.stringify({ v: 1, d: this.doms.map(d => [round(d.x), round(d.z), round(d.yaw), d.col, d.s, d.o, d.conn ? ids.get(d.conn) : -1]),
      g: this.gims.map(g => ({ t: g.type, x: round(g.x), z: round(g.z), y: round(g.yaw), f: g.flip ? 1 : 0, r: g.range || 0, c: (g.cut || []).map(d => [round(d.x), round(d.z), round(d.yaw), d.col, d.s, d.o]) })),
      s: this.start ? this.doms.indexOf(this.start) : -1, sd: this.startDir, n: this.sid, rb: this.rb, u: this.guide || undefined }); // u：見本の、つぎ足せる場所。見本のほかには付かない
  }
  load(str) {
    const o = JSON.parse(str); if (!o || o.v !== 1 || !Array.isArray(o.d) || !Array.isArray(o.g)) throw new Error('bad save');
    const gims = o.g.filter(g => GIMMICKS[g.t]).map(g => ({ type: g.t, x: +g.x, z: +g.z, yaw: +g.y, flip: !!g.f, range: g.r || 0, cut: (g.c || []).map(q => ({ x: q[0], z: q[1], yaw: q[2], col: q[3], s: q[4], o: q[5] })) }));
    const doms = o.d.slice(0, MAX_DOMINOES).map(q => ({ x: +q[0], z: +q[1], yaw: +q[2], col: q[3] | 0, s: q[4], o: q[5], conn: q[6] >= 0 ? gims[q[6]] : null }));
    this.gims = gims; this.doms = doms; this.start = doms[o.s] || null; this.startDir = o.sd || 1; this.sid = o.n || 1; this.rb = o.rb || 0; this.guide = okGuide(o.u) ? o.u : null;
    this.fixStart();
  }
  // 履歴の1つ = { s: 盤, tag: 開いている保存の名札 }
  snap() { return { s: this.serialize(), tag: this.tag }; }
  back(o) { this.load(o.s); this.tag = o.tag || null; }
  mark() { this.was = { h: this.hist.slice(), r: this.redoS, o: this.snap() }; const l = this.hist[this.hist.length - 1]; if (!l || l.s !== this.was.o.s) this.hist.push(this.was.o); if (this.hist.length > 100) this.hist.shift(); this.redoS = []; }
  unmark() { if (this.was) { this.hist = this.was.h; this.redoS = this.was.r; this.was = null; } } // 結局なにも変えなかったとき。やり直しの分も残す
  revert() { if (this.was) { this.back(this.was.o); this.unmark(); } }
  undo() { while (this.hist.length) { const o = this.hist.pop(), c = this.snap(); if (o.s === c.s) continue; this.redoS.push(c); this.back(o); return true; } return false; }
  redo() { while (this.redoS.length) { const o = this.redoS.pop(), c = this.snap(); if (o.s === c.s) continue; this.hist.push(c); this.back(o); return true; } return false; }
  clear() { this.doms = []; this.gims = []; this.start = null; this.startDir = 1; this.guide = null; }
  // つぎ足せる場所のうち、まだドミノも仕掛けもない点
  spots() {
    const o = []; if (!this.guide) return o; const near = new Set(), k = (x, z) => Math.round(x / 1.5) * 1000 + Math.round(z / 1.5); for (const d of this.doms) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) near.add(k(d.x + i * 1.5, d.z + j * 1.5));
    const free = (x, z) => !(near.has(k(x, z)) && this.doms.some(d => (d.x - x) ** 2 + (d.z - z) ** 2 < 1.7)) && !this.gimAt(x, z, 0.2);
    for (const p of this.guide.p) { let a = 0; for (let i = 1; i < p.length; i++) { const L = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); a += L; if (a >= 1.5) { a = 0; if (free(p[i][0], p[i][1])) o.push({ x: p[i][0], z: p[i][1], yaw: Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]) }); } } }
    return o;
  }
  fixStart() { if (!this.start || !this.doms.includes(this.start)) { this.start = this.doms[0] || null; this.startDir = 1; } }

  color(c) { return c === 0 ? 100 + (this.rb++ % 48) : c; }

  // ---- なぞる ----
  beginStroke(p, col) {
    const st = { id: this.sid++, col, o: 0, brush: null, last: null, items: [], full: false, raw0: { x: p.x, z: p.z }, from: null };
    // 仕掛けの出口の近くから始めたら、出口にそろえる
    for (const g of this.gims) { const q = outPort(g); if (q && Math.hypot(q.x - p.x, q.z - p.z) < 2.2) { st.from = q; break; } }
    const s = clampB(st.from ? { x: st.from.x + COS(st.from.yaw) * 0.6, z: st.from.z + SIN(st.from.yaw) * 0.6 } : p);
    st.brush = { x: s.x, z: s.z }; st.path = [{ x: s.x, z: s.z }]; st.acc = 0; st.finger = { x: p.x, z: p.z }; st.raw = [[p.x, p.z]]; st.rb0 = this.rb;
    this.stroke = st; return st;
  }
  strokeTo(p, end) {
    const st = this.stroke; if (!st) return; p = clampB(p); if (st.raw) st.raw.push([p.x, p.z]);
    const R = end ? 0.05 : 0.85;                  // 指の少し後ろをついていく筆：手ぶれが消えて曲線がなめらかになる
    for (let guard = 0; guard < 4000; guard++) {
      const dx = p.x - st.brush.x, dz = p.z - st.brush.z, d = Math.hypot(dx, dz);
      if (d <= R) break;
      const s = Math.min(0.12, d - R); if (s < 1e-4) break;
      st.brush.x += dx / d * s; st.brush.z += dz / d * s; this.advance(st, s);
    }
  }
  advance(st, s) {
    st.path.push({ x: st.brush.x, z: st.brush.z }); st.acc += s;
    if (!st.items.length ? st.acc < 0.25 : st.acc < STEP) return;
    if (this.doms.length >= MAX_DOMINOES) { st.full = true; return; }
    const n = st.path.length, q = st.path[Math.max(0, n - 6)], b = st.brush;
    const yaw = Math.atan2(b.z - q.z, b.x - q.x);
    const first = !st.items.length, pos = first ? st.path[0] : b;
    const d = { x: pos.x, z: pos.z, yaw, col: this.color(st.col), s: st.id, o: st.o, conn: null }; st.o += 1;
    if (first) st.acc = Math.hypot(b.x - pos.x, b.z - pos.z); else st.acc = 0;
    // 1つ前の向きを、前後の真ん中の向きに直す
    const pv = st.items[st.items.length - 1];
    if (pv) { const pp = st.items[st.items.length - 2]; pv.yaw = pp ? Math.atan2(d.z - pp.z, d.x - pp.x) : Math.atan2(d.z - pv.z, d.x - pv.x); }
    st.items.push(d); this.doms.push(d);
  }
  cancelStroke() { const st = this.stroke; if (!st) return; const k = new Set(st.items); this.doms = this.doms.filter(d => !k.has(d)); this.stroke = null; this.fixStart(); }
  endStroke(p) {
    const st = this.stroke; if (!st) return null; if (p) this.strokeTo(p, true); this.aim(st); this.stroke = null;
    if (!st.items.length) return st;
    if (st.items.length === 1 && st.from) st.items[0].yaw = st.from.yaw;
    this.resolve(st.id); this.fixStart(); return st;
  }
  // 見本のつぎ足せる場所をなぞったときは、両はしを点の道にそろえる。指が少しずれても、前の列と先の列にちゃんとつながる
  aim(st) {
    if (!this.guide || !st.items.length || !st.raw) return; const raw = st.raw, len = p => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; }, D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), NEAR = 3;
    const cut = (p, l) => { const o = [p[0]]; let a = 0; for (let i = 1; i < p.length; i++) { a += D(p[i], p[i - 1]); if (a > l) break; o.push(p[i]); } return o; }, mine = new Set(st.items), ways = [];
    for (const p of this.guide.p) { const e = p[p.length - 1], q1 = p.filter(q => D(q, p[0]) > 1.7 && D(q, e) > 1.7), m = q1.length ? q1 : [p[p.length >> 1]], free = m.filter(q => !this.doms.some(d => !mine.has(d) && (d.x - q[0]) ** 2 + (d.z - q[1]) ** 2 < 1.2)).length; if (free >= m.length * 0.5) ways.push(p, p.slice().reverse()); }
    const L = len(raw), side = q => { let best = null, bd = NEAR; for (const w of ways) { const d = D(w[0], q[0]); if (d >= bd) continue; const a = cut(w, 3.5), b = cut(q, 5), A = a[a.length - 1], B = b[b.length - 1], c = (A[0] - w[0][0]) * (B[0] - q[0][0]) + (A[1] - w[0][1]) * (B[1] - q[0][1]); if (c > 0.2 * D(A, w[0]) * D(B, q[0])) { bd = d; best = w; } } return best; };
    const back = raw.slice().reverse(), a = side(raw), b = side(back); if (!a && !b) return; let pts;
    if (a && b && a[0] === b[b.length - 1] && b[0] === a[a.length - 1] && (len(a) < 11 || L < 7)) pts = a;
    else { const k = Math.min(3, L * 0.4), A = a ? cut(a, k) : null, B = b ? cut(b, k).reverse() : null, far = (q, w) => !w || D(q, w[0]) > k + 1.6; pts = [...(A || []), ...raw.filter(q => far(q, a) && far(q, b)), ...(B || [])]; }
    if (pts.length < 2) return; this.doms = this.doms.filter(d => !mine.has(d)); this.rb = st.rb0; st.items = []; st.from = null; st.o = 0; st.acc = 0; st.raw = null; st.brush = { x: pts[0][0], z: pts[0][1] }; st.path = [{ x: pts[0][0], z: pts[0][1] }];
    for (const q of pts.slice(1)) this.strokeTo({ x: q[0], z: q[1] }); const e = pts[pts.length - 1]; this.strokeTo({ x: e[0], z: e[1] }, true);
  }
  row(id) { return this.doms.filter(d => d.s === id).sort((a, b) => a.o - b.o); }
  resolve(id) {
    // 仕掛けの場所にかかったものは置かない
    const boxes = this.gims.map(gimBox);
    let mine = this.row(id);
    const drop = new Set();
    for (const d of mine) for (const b of boxes) if (boxOverlap(d.x, d.z, d.yaw, T / 2, W / 2 * 0.8, b.x, b.z, b.yaw, b.hx, b.hz)) { drop.add(d); break; }
    this.remove(drop); mine = this.row(id);
    this.portFill(mine); mine = this.row(id);
    // 交差：両方の列に、相手が通れるすき間をあける。足りないと、先に倒れた列が相手の板を逆向きに倒し、その先が立ったまま残る
    const rows = new Map(); for (const d of this.doms) { if (!rows.has(d.s)) rows.set(d.s, []); rows.get(d.s).push(d); }
    const segs = [];
    for (const r of rows.values()) { r.sort((a, b) => a.o - b.o); for (let i = 1; i < r.length; i++) if (Math.hypot(r[i].x - r[i - 1].x, r[i].z - r[i - 1].z) < 2.3) segs.push([r[i - 1], r[i]]); }
    const crosses = [];
    for (const [a, b] of segs) if (a.s === id) for (const [c, d] of segs) {
      if (c.s === id && c.o - b.o < 1.5) continue;
      const X = segX(a, b, c, d); if (X) crosses.push(X);
    }
    const used = [];
    for (const X of crosses) {
      if (used.some(u => Math.hypot(u.x - X.x, u.z - X.z) < 1.3)) continue;
      // 相手の倒れる幅に入らず、角どうしも当たらない距離。浅い角度で足りないときは、すき間をあけずに heal で列どうしを編みこむ
      const sn = Math.abs(SIN(X.y1 - X.y2)), cs = Math.sqrt(1 - sn * sn), half = Math.max(0.97, (W / 2 + 0.03 + W / 2 * cs) / sn + T / 2, T / 2 + 0.05 + W / 2 * (1 + cs) / sn);
      if (!(half <= GAP)) continue;
      if (this.sides(X, X.y1, X.a.s, X.a.o) && this.sides(X, X.y2, X.c.s, X.c.o)) { used.push(X); this.gap(X, X.a.s, X.a.o, half); this.gap(X, X.c.s, X.c.o, half); }
    }
    // すき間をならした前からある列の板が、別の列にかかったら引く
    const fresh = this.doms.filter(d => d.moved), cut = new Set(); for (const d of fresh) { delete d.moved; if (d.s !== id && this.doms.some(q => q !== d && q.s !== id && !cut.has(q) && domOverlap(d, q, 0.02))) cut.add(d); } this.remove(cut);
    // 重なりを消す（新しいほうを引く）
    mine = this.row(id); const dead = new Set();
    const others = this.doms.filter(d => d.s !== id);
    for (const d of mine) {
      for (const q of others) if (domOverlap(d, q, 0.03)) { dead.add(d); break; }
      if (!dead.has(d)) for (const q of mine) if (q.o < d.o - 0.2 && !dead.has(q) && domOverlap(d, q, 0.03)) { dead.add(d); break; }
    }
    this.remove(dead); this.heal(mine, dead);
  }
  // 引いた板のせいで切れたところを、なぞった道の上でつなぎ直す。同じ列の手前からつなげなければ、となりの列の倒れる板からつなぐ
  heal(mine, dead) {
    const boxes = this.gims.map(gimBox), rows = new Map(); this.lanes = [];  // lanes：交差であけた、相手の列の通り道。ここはふさがない
    for (const d of this.doms) { if (!rows.has(d.s)) rows.set(d.s, []); rows.get(d.s).push(d); }
    for (const r of rows.values()) { r.sort((a, b) => a.o - b.o); for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i], L = Math.hypot(b.x - a.x, b.z - a.z); if (L > 1.7 && L < 2.8 && hits(a, 1, b)) this.lanes.push({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, yaw: Math.atan2(b.z - a.z, b.x - a.x), hx: L / 2, a, b }); } }
    for (let i = 0; i < mine.length; i++) {
      if (dead.has(mine[i]) && i > 0 && dead.has(mine[i - 1])) continue;
      if (!dead.has(mine[i])) { const n = mine[i + 1]; if (!n || dead.has(n) || hits(mine[i], 1, n, 0) || Math.hypot(n.x - mine[i].x, n.z - mine[i].z) > 6) continue; this.weave(mine[i], [], n, boxes); continue; }
      let k = i; while (k < mine.length && dead.has(mine[k])) k++;
      this.weave(mine[i - 1], mine.slice(i, k), mine[k], boxes);
    }
  }
  weave(a, mid, b, boxes) {
    if ((!a && !b) || (a && b && hits(a, 1, b, 0.03))) return;
    const path = [a, ...mid, b].filter(Boolean); if (path.length < 2) return;
    for (let i = 1; i < path.length; i++) if (boxes.some(q => { const m = { x: (path[i].x + path[i - 1].x) / 2, z: (path[i].z + path[i - 1].z) / 2 }; return Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z) > 1.8 && boxOverlap(m.x, m.z, 0, 0.2, 0.2, q.x, q.z, q.yaw, q.hx, q.hz); })) return; // 仕掛けをまたぐ切れ目
    const like = b || a, set = new Set([a, b]), node = [];
    for (let i = 1, len = 0; i < path.length; i++) {
      const p = path[i - 1], q = path[i], L = Math.hypot(q.x - p.x, q.z - p.z), n = Math.max(1, Math.round(L / 0.1)), dy = angDiff(q.yaw, p.yaw);
      for (let k = 0; k < n; k++) for (const w of [0, 0.22, -0.22, 0.44, -0.44]) {
        const t = k / n, yaw = p.yaw + dy * t, c = { x: p.x + (q.x - p.x) * t - SIN(yaw) * w, z: p.z + (q.z - p.z) * t + COS(yaw) * w, yaw, at: len + L * t, w, o: p.o + (q.o - p.o) * t };
        const near = this.doms.filter(d => Math.abs(d.x - c.x) < 3 && Math.abs(d.z - c.z) < 3);
        if (!inBoard(c.x, c.z, 0.3) || near.some(d => domOverlap(c, d, 0.04)) || this.lanes.some(l => l.a !== a && l.b !== b && boxOverlap(c.x, c.z, c.yaw, T / 2, W / 2, l.x, l.z, l.yaw, l.hx, W / 2 - 0.05)) || boxes.some(d => boxOverlap(c.x, c.z, c.yaw, T / 2, W / 2, d.x, d.z, d.yaw, d.hx, d.hz))) continue;
        c.near = near.filter(d => !set.has(d) && (d.s !== like.s || Math.abs(d.o - c.o) > 3)); node.push(c);
      }
      len += L;
    }
    const cost = (p, q) => { const d = Math.hypot(p.x - q.x, p.z - q.z); return d < 0.62 ? 1e9 : (d - 1.15) ** 2 + 0.35; };
    const solve = (from, to) => { // from と to は板。null なら、となりの列の板
      let best = null, bc = 1e9;
      for (let i = 0; i < node.length; i++) {
        const c = node[i]; c.c = 1e9; c.p = null; const side = c.w * c.w * 0.6;
        if (from) { if (hits(from, 1, c, 0.06)) c.c = cost(from, c) + side; } else if (c.near.some(q => hits(q, 1, c, 0.08))) c.c = side;
        for (let k = 0; k < i; k++) { const p = node[k]; if (p.c >= c.c || c.at - p.at > 2.6 || c.at - p.at < 0.5) continue; const v = p.c + cost(p, c) + side; if (v < c.c && hits(p, 1, c, 0.06)) { c.c = v; c.p = p; } }
        if (c.c >= bc) continue;
        const v = c.c + (to ? hits(c, 1, to, 0.06) ? cost(c, to) : 1e9 : c.near.some(q => hits(c, 1, q, 0.08)) ? 0 : 1e9); if (v < bc) { bc = v; best = c; }
      }
      const out = []; for (let c = best; c; c = c.p) out.unshift(c); return out;
    };
    const put = l => { for (const c of l) if (this.doms.length < MAX_DOMINOES) this.doms.push({ x: c.x, z: c.z, yaw: c.yaw, col: this.color(like.col >= 100 ? 0 : like.col), s: like.s, o: c.o, conn: null }); };
    const far = (p, dir) => this.doms.some(q => !set.has(q) && (q.s !== p.s || Math.abs(q.o - p.o) > 3) && Math.abs(q.x - p.x) < 3 && Math.abs(q.z - p.z) < 3 && (dir > 0 ? hits(p, 1, q, 0.05) : hits(q, 1, p, 0.05)));
    if (a && b) { const l = solve(a, b); if (l.length) return put(l); }
    if (b && !far(b, -1)) put(solve(null, b));
    if (a && !far(a, 1)) put(solve(a, null));
  }
  sides(X, yaw, s, o) { // 交点の前後に同じ列の板があるか
    let a = false, b = false;
    for (const d of this.doms) if (d.s === s && Math.abs(d.o - o) < 5) { const t = (d.x - X.x) * COS(yaw) + (d.z - X.z) * SIN(yaw); if (t < -0.35 && t > -2.6) a = true; if (t > 0.35 && t < 2.6) b = true; }
    return a && b;
  }
  // 交点の前後 half のところに板が来るように、近くの数枚の間隔をならす
  gap(X, s, o, half) {
    const r = this.row(s).filter(d => Math.abs(d.o - o) < 9); let at = -1, bd = 0.5;
    for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i], dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1; if (L2 > 2.7) continue; const t = Math.max(0, Math.min(1, ((X.x - a.x) * dx + (X.z - a.z) * dz) / L2)), e = Math.hypot(a.x + dx * t - X.x, a.z + dz * t - X.z); if (e < bd) { bd = e; at = i; } }
    if (at < 0) return;                         // もう広いすき間の中
    const dead = new Set(), add = [];
    for (const k of [-1, 1]) {
      const l = []; let t = 0, p = X;
      for (let i = k < 0 ? at - 1 : at; r[i] && l.length < 6; i += k) { const e = Math.hypot(r[i].x - p.x, r[i].z - p.z); if (l.length && e > 1.6) break; t += e; l.push({ d: r[i], t }); p = r[i]; }
      if (!l.length) continue;
      const yaw0 = l[0].d.yaw, pos = v => { let i = 0; while (i < l.length - 1 && l[i].t < v) i++; const q = l[i], a = i ? l[i - 1] : { t: 0, d: { x: X.x, z: X.z, yaw: yaw0, o: k < 0 ? r[at - 1].o + 0.5 : r[at].o - 0.5 } }, f = (v - a.t) / (q.t - a.t || 1); return { x: a.d.x + (q.d.x - a.d.x) * f, z: a.d.z + (q.d.z - a.d.z) * f, yaw: a.d.yaw + angDiff(q.d.yaw, a.d.yaw) * Math.min(1, f), o: a.d.o + (q.d.o - a.d.o) * f }; };
      let bm = -1, bn = 1, bc = 1e9;
      for (let m = 1; m < l.length; m++) { const v = l[m].t - half; if (v < 0.75) continue; const n = Math.max(1, Math.round(v / STEP)), c = Math.abs(v / n - STEP) + m * 0.03; if (c < bc) { bc = c; bm = m; bn = n; } }
      const like = l[0].d, make = v => { const q = pos(v); add.push({ ...q, col: like.col, s, conn: null, moved: true }); };
      if (bm < 0) { for (const q of l) if (q.t < half + 0.7) dead.add(q.d); make(half); continue; } // 列の端が近い
      const sp = (l[bm].t - half) / bn; for (let m = 0; m < bm; m++) dead.add(l[m].d); for (let n = 0; n < bn; n++) make(half + n * sp);
    }
    this.remove(dead); for (const d of add) if (this.doms.length < MAX_DOMINOES) this.doms.push(d);
  }
  remove(set) { if (set.size) this.doms = this.doms.filter(d => !set.has(d)); }
  // 列の切れ目が仕掛けの入口・出口に少し届かないとき、足りない分を足す
  portFill(mine, only) {
    if (!mine.length) return;
    const runs = []; let r = [mine[0]];
    for (let i = 1; i < mine.length; i++) { if (Math.hypot(mine[i].x - mine[i - 1].x, mine[i].z - mine[i - 1].z) > 2.3) { runs.push(r); r = []; } r.push(mine[i]); }
    runs.push(r);
    for (const g of this.gims) {
      if (only && g !== only) continue;
      const ip = inPort(g), op = outPort(g);
      for (const q of runs) {
        const e = q[q.length - 1], s = q[0];
        const de = Math.hypot(e.x - ip.x, e.z - ip.z); if (de < 5 && angOK(e, ip)) this.join(e, { x: ip.x - COS(ip.yaw) * 0.5, z: ip.z - SIN(ip.yaw) * 0.5, yaw: ip.yaw }, e, g, 1);
        if (op) { const t = { x: op.x + COS(op.yaw) * 0.6, z: op.z + SIN(op.yaw) * 0.6, yaw: op.yaw }; const ds = Math.hypot(s.x - op.x, s.z - op.z); if (ds < 5 && angOK(op, s)) this.join(t, s, s, g, -1); }
      }
    }
  }
  // a から b まで、なめらかな曲線で板を足す（end=1 なら b を含む、-1 なら a を含む）
  join(a, b, like, g, end) {
    const L = Math.hypot(b.x - a.x, b.z - a.z); if (L < 0.62 || (L < 1.75 && end === 0)) return;
    const n = Math.max(1, Math.round(L / STEP)), k = L * 0.9, out = [];
    const f = t => { const h1 = 2 * t * t * t - 3 * t * t + 1, h2 = t * t * t - 2 * t * t + t, h3 = -2 * t * t * t + 3 * t * t, h4 = t * t * t - t * t; return { x: h1 * a.x + h2 * COS(a.yaw) * k + h3 * b.x + h4 * COS(b.yaw) * k, z: h1 * a.z + h2 * SIN(a.yaw) * k + h3 * b.z + h4 * SIN(b.yaw) * k }; };
    for (let i = end < 0 ? 0 : 1; i < n + (end > 0 ? 1 : 0); i++) {
      const p = f(i / n), q0 = f(Math.max(0, i / n - 0.02)), q1 = f(Math.min(1, i / n + 0.02));
      const d = { x: p.x, z: p.z, yaw: Math.atan2(q1.z - q0.z, q1.x - q0.x), col: this.color(like.col >= 100 ? 0 : like.col), s: like.s, o: end > 0 ? like.o + i / (n + 1) * 0.9 : like.o - 0.95 + i / (n + 1) * 0.9, conn: g };
      if (!inBoard(d.x, d.z, 0.3) || this.doms.length + out.length >= MAX_DOMINOES || this.doms.some(q => q !== a && q !== b && domOverlap(d, q, 0.02))) continue;
      out.push(d);
    }
    this.doms.push(...out);
  }

  // ---- 仕掛け ----
  addGim(type, x, z, yaw) { const g = { type, x, z, yaw: yaw || 0, flip: false, range: type === 'cannon' ? RANGES[1] : 0, cut: [] }; this.gims.push(g); return g; }
  // 列の上に置いたら列の向きに合わせ、場所のかかる板をどける
  settle(g, snap) {
    const d = GIMMICKS[g.type];
    if (snap) {
      let best = null, bd = 2.2;
      for (const q of this.doms) { const e = Math.hypot(q.x - g.x, q.z - g.z); if (e < bd) { bd = e; best = q; } }
      if (best) {
        const r = this.row(best.s), i = r.indexOf(best), a = r[Math.max(0, i - 2)], b = r[Math.min(r.length - 1, i + 2)];
        g.yaw = a !== b && Math.hypot(a.x - b.x, a.z - b.z) < 6 ? Math.atan2(b.z - a.z, b.x - a.x) : best.yaw;
        const cx = (d.L[0] + d.L[1]) / 2; g.x = best.x - COS(g.yaw) * cx; g.z = best.z - SIN(g.yaw) * cx;
      }
    }
    for (let i = 0; i < 3; i++) { const b = gimBox(g), ex = Math.abs(COS(g.yaw)) * b.hx + Math.abs(SIN(g.yaw)) * b.hz, ez = Math.abs(SIN(g.yaw)) * b.hx + Math.abs(COS(g.yaw)) * b.hz;
      const ox = Math.max(0, Math.abs(b.x) + ex - BOARD.hx + 0.2), oz = Math.max(0, Math.abs(b.z) + ez - BOARD.hz + 0.2); g.x -= Math.sign(b.x) * ox; g.z -= Math.sign(b.z) * oz; }
    const b = gimBox(g), cut = this.doms.filter(q => boxOverlap(q.x, q.z, q.yaw, T / 2, W / 2 * 0.8, b.x, b.z, b.yaw, b.hx, b.hz));
    g.cut = (g.cut || []).concat(cut.filter(q => !q.conn));
    const ids = new Set(cut.map(q => q.s)); this.remove(new Set(cut));
    if (cut.length) for (const id of ids) this.portFill(this.row(id), g);
    this.fixStart();
  }
  // 動かす前・消す前：どけた板を元に戻す
  lift(g) {
    const back = g.cut || []; g.cut = []; this.doms = this.doms.filter(q => q.conn !== g);
    const boxes = this.gims.filter(q => q !== g).map(gimBox);
    for (const q of back) if (this.doms.length < MAX_DOMINOES && !this.doms.some(e => domOverlap(q, e, 0)) && !boxes.some(b => boxOverlap(q.x, q.z, q.yaw, T / 2, W / 2 * 0.8, b.x, b.z, b.yaw, b.hx, b.hz))) this.doms.push(q);
    this.fixStart();
  }
  delGim(g) { this.lift(g); this.gims = this.gims.filter(q => q !== g); }
  clash(g) { const a = gimBox(g); return this.gims.some(q => { if (q === g) return false; const b = gimBox(q); return boxOverlap(a.x, a.z, a.yaw, a.hx, a.hz, b.x, b.z, b.yaw, b.hx, b.hz); }); }
  gimAt(x, z, m = 0.3) {
    let best = null, bd = 1e9;
    for (const g of this.gims) { const b = gimBox(g), l = toLocal({ x: b.x, z: b.z, c: COS(b.yaw), s: SIN(b.yaw) }, x, z); if (Math.abs(l.x) <= b.hx + m && Math.abs(l.z) <= b.hz + m) { const e = Math.hypot(l.x, l.z); if (e < bd) { bd = e; best = g; } } }
    return best;
  }
  erase(x, z, r) { const s = new Set(); for (const d of this.doms) if (Math.hypot(d.x - x, d.z - z) < r) s.add(d); this.remove(s); if (s.size) this.fixStart(); return s.size; }
}
function angOK(a, b) { return COS(Math.atan2(b.z - a.z, b.x - a.x) - a.yaw) > 0.35 && COS(a.yaw - b.yaw) > -0.2 && COS(Math.atan2(b.z - a.z, b.x - a.x) - b.yaw) > 0.2; }
function segX(a, b, c, d) {
  const rx = b.x - a.x, rz = b.z - a.z, sx = d.x - c.x, sz = d.z - c.z, den = rx * sz - rz * sx; if (Math.abs(den) < 1e-6) return null;
  const t = ((c.x - a.x) * sz - (c.z - a.z) * sx) / den, u = ((c.x - a.x) * rz - (c.z - a.z) * rx) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { x: a.x + rx * t, z: a.z + rz * t, y1: Math.atan2(rz, rx), y2: Math.atan2(sz, sx), a, c };
}

// ---- 見本コース ----
export class Turtle {
  constructor(board, x, z, yaw, col) { this.b = board; this.x = x; this.z = z; this.yaw = yaw; this.col = col || 0; this.s = board.sid++; this.o = 0; }
  put() { const d = { x: this.x, z: this.z, yaw: this.yaw, col: this.b.color(this.col), s: this.s, o: this.o++, conn: null }; this.b.doms.push(d); return d; }
  fwd(d) { this.x += COS(this.yaw) * d; this.z += SIN(this.yaw) * d; return this; }
  line(len) { const n = Math.round(len / STEP); for (let i = 0; i < n; i++) { this.put(); this.fwd(len / n); } return this; }
  arc(r, deg) { const a = deg * Math.PI / 180, len = Math.abs(a) * r, n = Math.max(2, Math.round(len / STEP)), da = a / n, ch = 2 * r * SIN(Math.abs(da) / 2); for (let i = 0; i < n; i++) { this.put(); this.yaw += da / 2; this.fwd(ch); this.yaw += da / 2; } return this; }
  gim(type, opt) { // いまの場所が入口になるように置き、出口へ移る
    const d = GIMMICKS[type], g = this.b.addGim(type, this.x - COS(this.yaw) * (d.L[0] + 0.45), this.z - SIN(this.yaw) * (d.L[0] + 0.45), this.yaw);
    Object.assign(g, opt || {}); const q = outPort(g); if (q) { this.x = q.x + COS(q.yaw) * 0.65; this.z = q.z + SIN(q.yaw) * 0.65; this.yaw = q.yaw; } this.s = this.b.sid++; this.o = 0; this.last = g; return this;
  }
  jump(d) { this.fwd(d); this.s = this.b.sid++; this.o = 0; return this; }
}
const okGuide = u => !!u && typeof u.t === 'string' && Array.isArray(u.p) && u.p.every(p => Array.isArray(p) && p.length > 1 && p.every(q => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1])));
export { boxOverlap, domOverlap, angDiff };
