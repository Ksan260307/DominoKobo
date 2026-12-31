import { Sim, BOARD, MAX_DOMINOES, toWorld } from './sim.js';
import { GIMMICKS, ORDER, RANGES } from './gimmicks.js';
import { Board, gimBox, angDiff } from './board.js';
import { sample } from './sample.js';
import { SAMPLES } from './samples.js';
import { View, PALETTE } from './view.js';
import { Audio } from './audio.js';
import { Library } from './library.js';
import { boardsUI } from './boards.js';

const FONT = '"Noto Sans JP","Noto Sans CJK JP",system-ui,sans-serif';
export const VERSION = '0.5';
const SLOP = 12; // 指のぶれとして見逃す幅(px)
const INK = '#26304f', PANEL = 'rgba(250,247,240,0.96)', ACC = '#f0692a', BLUE = '#2f7fe0';

const inBox = (b, x, y, m) => x >= b.x - m && x <= b.x + b.w + m && y >= b.y - m && y <= b.y + b.h + m;
export class Game {
  constructor(env) { // env: {gl, hud, mk, AC, store, ctxGL, w, h, dpr}
    this.env = env; this.board = new Board(); this.view = new View(env.gl, env.mk, env.ctxGL); this.audio = new Audio(env.AC);
    this.mode = 'edit'; this.tool = 'draw'; this.color = 0; this.sel = null; this.menu = null; this.toast = null; this.slow = false; this.follow = true;
    this.inset = { t: 0, b: 0, l: 0, r: 0 }; this.wide = false; this.ptr = new Map(); this.btns = []; this.blocks = []; this.dirty = true; this.time = 0; this.result = null; this.q = { avg: 16, n: 0, lvl: 0 };
    this.thumbs = {}; for (const t of ORDER) this.thumbs[t] = this.view.thumb(t, 176);
    this.resize(env.w, env.h, env.dpr);
    this.audio.on = this.get('sound') !== '0'; this.lib = new Library(env.store); this.lib.migrate(k => this.get(k), (k, v) => this.set(k, v)); this.pics = new Map();
    let ok = false; const s = this.get('auto'); if (s) { try { this.board.load(s); ok = true; } catch (e) { ok = false; } }
    if (!ok) sample(this.board); else this.board.tag = this.get('cur') || null;
    this.first = !s; this.at0 = s ? +this.get('autoat') || 0 : 0; /* 開いたときの盤の日時 */ this.need = false; this.rebuild(); this.view.b.dist = this.view.fitDist(); this.view.snap = true;
  }
  get(k) { try { return this.env.store.getItem('domino.' + k); } catch (e) { return null; } }
  set(k, v) { try { this.env.store.setItem('domino.' + k, v); return true; } catch (e) { return false; } }
  resize(w, h, dpr) {
    const wide = w > h * 1.05 && w >= 560, base = wide ? -Math.PI / 2 : 0; // 横向きでは盤も横に寝かせる
    if (wide !== this.wide) { if (this.ptr.size) this.release(); this.wide = wide; this.view.b.yaw += base - this.view.base; if (this.keep) this.keep.yaw += base - this.view.base; }
    this.w = w; this.h = h; this.dpr = dpr; const f = this.view.b.dist && this.view.w ? this.view.b.dist / this.view.fitDist() : 1;
    const cap = [2, 1.6, 1.25, 1, 0.8][Math.max(0, this.q.lvl)]; this.view.resize(w, h, Math.min(dpr, cap)); this.view.base = base; this.layout(); this.view.b.dist = this.view.fitDist() * f; if (this.keep) this.keep.dist = this.view.fitDist(); const c = this.env.hud, r = Math.min(dpr, this.q.lvl > 0 ? 2 : 3); c.width = Math.round(w * r); c.height = Math.round(h * r); this.hr = r; this.dirty = true;
  }
  setInset(t, b, l = 0, r = 0) { const o = this.inset; if (!(t >= 0 && b >= 0) || (t === o.t && b === o.b && l === o.l && r === o.r)) return; const f = this.view.b.dist / this.view.fitDist(); this.inset = { t, b, l, r }; this.layout(); this.view.b.dist = this.view.fitDist() * f; this.dirty = true; }
  // 横向きの部品の置き場所。右側に1本の帯（高さが足りない画面では2本）
  side() {
    const { t, b, r } = this.inset, w = this.w, y = t + 10, B = this.h - b - 10, H = B - y, low = H < 500, W = low ? 268 : 196, x = w - r - 12 - W, o = { x, y, W, H, low };
    if (!low) {
      const tw = (W - 12) / 3, u = (W - 16) / 3; o.top = [[x, y, u, 46], [x + u + 8, y, u, 46], [x, y + 54, W, 44], [x + (u + 8) * 2, y, u, 46]]; o.tool = i => [x + i * (tw + 6), y + 106, tw, 62]; o.go = [x, B - 70, W, 70]; o.panel = [x, y + 176, W, H - 176 - 78]; o.cols = 2;
    } else {
      const tw = 84, x2 = x + W - tw, th = Math.min(62, (H - 84 - 56 - 6 * 5) / 3); o.top = [[x2, y, 39, 39], [x2 + 45, y, 39, 39], [x2, y + 45, 39, 39], [x2 + 45, y + 45, 39, 39]]; o.tool = i => [x2, y + 92 + i * (th + 6), tw, th]; o.go = [x2, B - 56, tw, 56]; o.panel = [x, y, W - tw - 8, H]; o.cols = 3;
    }
    return o;
  }
  layout() {
    const v = this.view, i = this.inset;
    if (this.wide) { const run = this.mode === 'run'; v.left = i.l + 14; v.top = i.t + (run ? 60 : 14); v.bot = i.b + (run ? (this.result ? 132 : 84) : 14); v.right = run ? i.r + 14 : this.w - this.side().x + 14; return; }
    v.left = v.right = 0; this.view.top = 58 + this.inset.t; this.view.bot = this.mode === 'run' ? (this.result ? 236 : 96) + this.inset.b : 176 + this.inset.b; }
  rebuild() { this.need = false; this.wait = this.board.spots(); this.sim = new Sim(this.board); this.view.setSim(this.sim); this.dirty = true; }
  autoState() { return { b: this.board.serialize(), tag: this.board.tag || '', at: +this.get('autoat') || 0 }; }
  save0() { if (this.get('auto') !== this.board.serialize() && !(this.first && !this.board.hist.length)) this.save(); } // 変わっていなければ書かない
  save() { this.set('auto', this.board.serialize()); this.set('autoat', String(Date.now())); this.set('cur', this.board.tag || ''); if (this.cloud) this.cloud.pushAuto(); }
  changed() { this.rebuild(); this.save(); }
  say(t, s = 2.4) { this.toast = { t, s }; this.dirty = true; }

  // ---- 進める ----
  frame(dt) {
    const raw = dt; dt = Math.min(dt, 0.1); this.time += dt; if (this.need) this.rebuild(); const run = this.mode === 'run';
    if (run) {
      this.sim.update(dt * (this.slow ? 0.3 : 1)); const ev = this.sim.events;
      if (ev.length) { for (const e of ev) this.view.effect(e); const F = this.view.f; this.audio.frame(ev, e => { const dx = e.x - F.x, dz = e.z - F.z, r = Math.hypot(dx, dz), a = F.yaw + F.oy; return { v: 1 / (1 + (r / 26) ** 2), p: (-dx * Math.sin(a) + dz * Math.cos(a)) / 26 }; }, this.slow); ev.length = 0; this.dirty = true; }
      this.view.syncRun(dt);
      if (!this.result && this.sim.finished) { this.result = { n: this.sim.fallen, all: this.sim.doms.length, t: 0, s: this.sim.time - 0.9 }; this.layout(); this.overview(); this.audio.play('finish', 0.45); this.dirty = true; }
      if (this.result) { const r = this.result; r.t += dt; if (r.t < 1) this.dirty = true; }
    }
    if (this.toast) { this.toast.s -= dt; if (this.toast.s <= 0) this.toast = null; this.dirty = true; }
    if (this.mode === 'edit' && this.first && this.time - (this.pt || 0) > 0.08) { this.pt = this.time; this.dirty = true; }
    const fw = run && this.follow && !this.result; if (!fw && run) this.sim.focus.length = 0;
    this.view.camera(dt, run, fw);
    this.view.helpers({ edit: !run, sel: this.sel, bad: this.sel && this.board.clash(this.sel), start: this.board.start, startDir: this.board.startDir, gims: this.board.gims, spots: this.wait });
    this.view.render(dt * (this.slow && run ? 0.5 : 1));
    if (this.dirty) { this.dirty = false; this.hud(); }
    this.perf(raw);
  }
  perf(dt) { // 重い端末では描画の細かさを自動で下げる
    const q = this.q; if (dt > 0.6) return; q.avg += (dt * 1000 - q.avg) * 0.05; q.n++; q.t = (q.t || 0) + dt;
    if ((q.n > 120 || (q.n > 12 && q.t > 1.5)) && q.avg > 23 && q.lvl >= 0 && q.lvl < 4) {
      q.lvl++; q.n = 0; q.t = 0; q.avg = 16; this.resize(this.w, this.h, this.dpr); const u = this.view.sun, m = u.shadow;
      if (q.lvl === 2) { m.mapSize.set(1024, 1024); if (m.map) { m.map.dispose(); m.map = null; } } if (q.lvl === 4) u.castShadow = false;
    }
  }

  // ---- 倒す ----
  go(d) {
    if (this.mode === 'edit') { this.sel = null; this.rebuild(); this.keep = Object.assign({}, this.view.b); }
    const b = this.board; let s = d || this.sim.doms.find(q => q.src && q.src === b.start);
    if (!s && !this.sim.gims.length) { this.say('先に盤を指でなぞって、ドミノを並べてね'); return; }
    this.mode = 'run'; this.result = null; this.first = false; this.menu = null; this.layout(); this.overview(); this.dirty = true;
    if (s) { const k = d ? (d.pushDir || 1) : b.startDir, ux = s.nx * k, uz = s.nz * k; this.view.startFollow({ x: s.x, y: s.y, z: s.z, ux, uz }); this.sim.push(s, ux, uz, 1.5); }
    else { const g = this.sim.gims[0]; this.view.startFollow({ x: g.x, y: 0, z: g.z, ux: g.c, uz: g.s }); this.kick(g); }
  }
  kick(g) { if (g.def.trigInner !== undefined) this.sim.push(g.inner[g.def.trigInner], g.c, g.s, 1.5); else this.sim.trigger(g); }
  stand() { this.rebuild(); this.result = null; this.view.pLive && this.view.pd.forEach(p => { p.l = 0; }); }
  again() { this.stand(); this.go(); }
  overview() { const v = this.view.b; v.x = v.z = 0; v.yaw = this.view.base; v.dist = this.view.fitDist(); }
  edit() { this.mode = 'edit'; this.stand(); this.layout(); if (this.keep) Object.assign(this.view.b, this.keep); }

  // ---- 指 ----
  // 中断（通知・アプリ切りかえ・取りこぼし）で残った指をぜんぶ片づける
  drawing(id) { const p = this.ptr.get(id); return !!p && (p.k === 'draw' || p.k === 'erase'); }
  release() { for (const id of [...this.ptr.keys()]) { const p = this.ptr.get(id); this.up(id, p.x, p.y, true); } this.ptr.clear(); this.two = null; this.dirty = true; }
  down(id, x, y, primary) {
    if ((primary && this.ptr.size) || this.ptr.has(id)) this.release();
    this.audio.unlock(); this.dirty = true; if (this.hold) return;
    const bt = this.hit(x, y); if (bt) { this.ptr.set(id, { x, y, x0: x, y0: y, k: bt.drag ? 'pal' : 'btn', b: bt, on: true }); return; }
    if (!this.menu && this.blocks.some(b => inBox(b, x, y, 0))) { this.ptr.set(id, { x, y, x0: x, y0: y, k: 'none', panel: true }); return; } // 板の部分は下の盤に通さない
    if (this.menu) { this.ptr.set(id, { x, y, x0: x, y0: y, k: 'none' }); if (!this.menu.name && !this.blocks.some(b => inBox(b, x, y, 0))) this.menu = null; return; }
    const p = { x, y, x0: x, y0: y, k: 'none', t: this.time, far: 0 }; this.ptr.set(id, p);
    const world = [...this.ptr.values()].filter(q => q.k !== 'btn' && q.k !== 'pal' && !q.panel);
    if (world.length >= 2) { this.abort(); for (const q of world) q.k = 'cam'; this.two = null; return; }
    if (this.mode === 'run') { p.k = 'orbit'; return; }
    const g = this.view.ground(x, y); if (!g) { p.k = 'pan'; return; }
    p.g0 = g;
    const hitG = this.board.gimAt(g.x, g.z, this.sel ? 0.8 : 0.4);
    if (this.tool === 'gim' && hitG) { this.sel = hitG; p.k = 'gim'; p.g = hitG; p.dx = hitG.x - g.x; p.dz = hitG.z - g.z; return; }
    if (this.tool === 'gim') { p.k = 'pan'; return; }
    if (this.tool === 'erase') { p.k = 'erase'; this.board.mark(); p.n = this.board.erase(g.x, g.z, 1.5); if (p.n) { this.rebuild(); this.audio.play('put', 0.2, 0.8); } return; }
    p.k = 'draw';
  }
  move(id, x, y) {
    const p = this.ptr.get(id); if (!p) return; const ox = p.x, oy = p.y; p.x = x; p.y = y; p.far = Math.max(p.far || 0, Math.hypot(x - p.x0, y - p.y0));
    if (p.k === 'cam') { const c = [...this.ptr.values()].filter(q => q.k === 'cam'); if (c.length >= 2) this.pinch(c[0], c[1]); return; }
    if (p.k === 'orbit') { if (p.far > SLOP) { const f = this.view.f; if (this.follow && !this.result) { f.oy += (x - ox) * 0.007; f.op = Math.max(-0.5, Math.min(0.8, f.op + (y - oy) * 0.005)); } else this.pan(ox, oy, x, y); } return; }
    if (p.k === 'pan') { this.pan(ox, oy, x, y); return; }
    if (p.k === 'btn') { const on = inBox(p.b, x, y, 18); if (on !== p.on) { p.on = on; this.dirty = true; } return; }
    if (p.k === 'pal') { p.on = p.far < 24; if ((this.wide ? x < p.b.x - 14 : y < p.b.y - 14) && p.far > 14) { this.board.mark(); const g = this.view.ground(x, y - 50) || { x: 0, z: 0 }; const q = this.board.addGim(p.b.drag, g.x, g.z, this.view.base); this.sel = q; p.k = 'gim'; p.g = q; p.dx = p.dz = 0; p.lift = 50; p.moved = true; p.fresh = true; this.need = true; } return; }
    const g = this.view.ground(x, y - (p.lift || 0)); if (!g) return;
    if (p.k === 'draw') {
      if (!p.st) { if (p.far < SLOP) return; this.board.mark(); p.st = this.board.beginStroke(p.g0, this.color); p.cnt = 0; }
      this.board.strokeTo(g); if (p.st.items.length !== p.cnt) { p.cnt = p.st.items.length; this.need = true; this.dirty = true; this.audio.play('put', 0.16, 0.9 + (p.cnt % 8) * 0.05); }
      if (p.st.full && !p.warn) { p.warn = true; this.say(`ドミノは${MAX_DOMINOES}個までです`); }
    } else if (p.k === 'erase') { const n = this.board.erase(g.x, g.z, 1.5); if (n) { p.n += n; this.need = true; this.audio.play('put', 0.2, 0.8); } }
    else if (p.k === 'gim') { if (!p.moved) { if (p.far < SLOP) return; this.board.mark(); this.board.lift(p.g); p.moved = true; } p.g.x = Math.max(-BOARD.hx, Math.min(BOARD.hx, g.x + p.dx)); p.g.z = Math.max(-BOARD.hz, Math.min(BOARD.hz, g.z + p.dz)); this.need = true; this.dirty = true; }
  }
  up(id, x, y, cancel) {
    if (!cancel) this.audio.unlock();
    const p = this.ptr.get(id); if (!p) return; this.ptr.delete(id); this.dirty = true;
    if (p.k === 'btn' || p.k === 'pal') { // 画面は押している間も描き直されるので、いま出ている同じ名前のボタンを探して動かす
      if (cancel || !(p.k === 'pal' ? (p.far || 0) < 24 : inBox(p.b, x, y, 18))) return; const b = this.btns.find(q => q.id === p.b.id); if (b) { this.audio.play('tap', 0.2); b.fn(); } return; }
    if (p.k === 'orbit') { if (p.far < SLOP && !cancel) this.tapRun(x, y); return; }
    if (p.k === 'draw') {
      if (p.st) { const g = this.view.ground(x, y); this.board.endStroke(g); this.first = false; this.changed(); if (!p.st.items.length) this.board.unmark(); }
      else if (!cancel) this.tapEdit(x, y, p.g0);
    } else if (p.k === 'erase') { if (p.n) { this.first = false; this.changed(); } else { const g = this.board.gimAt(p.g0.x, p.g0.z); if (g && p.far < SLOP && !cancel) { this.board.delGim(g); this.changed(); } else this.board.unmark(); } }
    else if (p.k === 'gim' && p.moved) { this.first = false; this.board.settle(p.g, true); this.changed(); this.audio.play('knock', 0.3); if (this.board.clash(p.g)) this.say('ほかの仕掛けと重なっています'); }
    else if (p.k === 'pan' && this.tool === 'gim' && p.far < SLOP) this.sel = null;
  }
  abort() { // 2本目の指が来たら、なぞりかけを取り消してカメラ操作にする
    for (const p of this.ptr.values()) { if (p.k === 'draw' && p.st) { this.board.cancelStroke(); this.board.revert(); p.st = null; this.rebuild(); } if (p.k === 'gim' && p.moved) { this.board.settle(p.g, false); this.changed(); } if (p.k === 'erase') { if (p.n) this.changed(); else this.board.unmark(); } }
  }
  pinch(a, b) {
    const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, d = Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), an = Math.atan2(b.y - a.y, b.x - a.x), t = this.two; this.two = { cx, cy, d, an }; if (!t) return;
    if (this.mode === 'run' && this.follow && !this.result) { const f = this.view.f; f.k = Math.max(0.45, Math.min(3, f.k * t.d / d)); f.oy -= angDiff(an, t.an); return; }
    const v = this.view.b; v.dist = Math.max(16, Math.min(this.view.fitDist() * 1.25, v.dist * t.d / d)); v.yaw -= angDiff(an, t.an); this.pan(t.cx, t.cy, cx, cy);
  }
  pan(x0, y0, x1, y1) { const a = this.view.ground(x0, y0), b = this.view.ground(x1, y1); if (!a || !b) return; const v = this.view.b, m = 6; let dx = a.x - b.x, dz = a.z - b.z; const l = Math.hypot(dx, dz); if (l > m) { dx *= m / l; dz *= m / l; } v.x = Math.max(-BOARD.hx, Math.min(BOARD.hx, v.x + dx)); v.z = Math.max(-BOARD.hz, Math.min(BOARD.hz, v.z + dz)); }
  tapRun(x, y) {
    if (this.result) return; const d = this.view.pickDomino(x, y, 26);
    if (d && d.state === 0) { this.view.f.track = { x: d.x, y: d.y, z: d.z }; this.sim.push(d, d.nx, d.nz, 1.5); return; }
    const g = this.view.ground(x, y); if (!g) return; const q = this.board.gimAt(g.x, g.z, 0.6); if (q) { const s = this.sim.gims.find(e => e.src === q); if (s && s.t < 0) { this.view.f.track = { x: s.x, y: 0, z: s.z }; this.kick(s); } }
  }
  tapEdit(x, y, g) {
    const q = this.board.gimAt(g.x, g.z, 0.2); if (q) { this.tool = 'gim'; this.sel = q; return; }
    const d = this.view.pickDomino(x, y, 24); if (!d || !d.src) return;
    const b = this.board, near = b.start && [0.4, 1.2, 2].some(h => { const o = this.view.toScreen(b.start.x, h, b.start.z); return Math.hypot(o.x - x, o.y - y) < 16; }); // 小さい画面では隣と近いので、少しずれても同じドミノとみなす
    b.mark(); if (near || b.start === d.src) { b.startDir *= -1; this.say('倒す向きを反対にしました'); } else { b.start = d.src; b.startDir = 1; this.say('ここから倒します（もう一度さわると向きが反対に）'); } this.save();
  }
  // ---- 仕掛けの操作 ----
  addAt(t) { this.board.mark(); const c = this.view.b, g = this.board.addGim(t, c.x, c.z, this.view.base); for (let k = 0; k < 40 && this.board.clash(g); k++) { const a = k * 2.4, r = 2 + k * 0.55; g.x = c.x + Math.cos(a) * r; g.z = c.z + Math.sin(a) * r; this.board.settle(g, false); } this.board.settle(g, false); this.sel = g; this.first = false; this.changed(); }
  turn(k) { const g = this.sel; if (!g) return; this.board.mark(); this.board.lift(g); const b0 = gimBox(g); g.yaw = Math.round((g.yaw + k * Math.PI / 12) / (Math.PI / 12)) * Math.PI / 12; const b1 = gimBox(g); g.x += b0.x - b1.x; g.z += b0.z - b1.z; this.board.settle(g, false); this.changed(); }
  opt() { const g = this.sel; if (!g) return; this.board.mark(); if (g.type === 'cannon') { g.range = RANGES[(RANGES.indexOf(g.range) + 1) % RANGES.length]; this.say('飛ぶ距離：' + ['近い', 'ふつう', '遠い'][RANGES.indexOf(g.range)]); } else g.flip = !g.flip; this.changed(); }
  del() { const g = this.sel; if (!g) return; this.board.mark(); this.board.delGim(g); this.sel = null; this.changed(); }
  undo() { if (this.board.undo()) { this.sel = null; this.changed(); } else this.say('これ以上もどせません'); }
  redo() { if (this.board.redo()) { this.sel = null; this.changed(); } else this.say('やり直すものはありません'); }
  back() { if (this.menu) { this.menu = this.menu.back || null; this.dirty = true; return true; } if (this.mode === 'run') { this.edit(); return true; } if (this.sel) { this.sel = null; this.dirty = true; return true; } return false; }

  // ---- 画面の部品 ----
  panel(x, y, w, h) { this.blocks.push({ x, y, w, h }); }
  hit(x, y) { for (let i = this.btns.length - 1; i >= 0; i--) { const b = this.btns[i]; if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b; } return null; }
  rr(x, y, w, h, r) { const c = this.c; r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  text(t, x, y, s, col, al = 'center', wt = 700, max) { const c = this.c; c.font = `${wt} ${s}px ${FONT}`; c.textAlign = al; c.textBaseline = 'middle'; c.fillStyle = col; if (max) { const w = c.measureText(t).width; if (w > max) c.font = `${wt} ${s * max / w}px ${FONT}`; } c.fillText(t, x, y); }
  btn(x, y, w, h, fn, o = {}) {
    const b = { x, y, w, h, fn, drag: o.drag, id: o.id || o.t }; this.btns.push(b); const c = this.c, on = [...this.ptr.values()].some(p => p.b && p.on && p.b.id === b.id && (p.k === 'btn' || p.k === 'pal')), r = o.r === undefined ? 14 : o.r;
    if (!o.bare) { if (o.sh !== false) { c.save(); c.shadowColor = 'rgba(15,20,50,.3)'; c.shadowBlur = 8; c.shadowOffsetY = 2; } this.rr(x, y, w, h, r); c.fillStyle = o.bg || PANEL; c.fill(); if (o.sh !== false) c.restore(); }
    if (on) { this.rr(x, y, w, h, r); c.fillStyle = 'rgba(20,30,70,.16)'; c.fill(); }
    if (o.off) c.globalAlpha = 0.32; const col = o.col || INK; if (o.icon) { this.icon(o.icon, x + w / 2, y + (o.t ? h * 0.36 : h / 2), o.is || 20, col); if (o.t) this.text(o.t, x + w / 2, y + h * 0.78, o.fs || 11, col, 'center', 700, w - 6); } else if (o.t) this.text(o.t, x + w / 2, y + h / 2 + 1, o.fs || 15, col, 'center', 700, w - 12); if (o.off) c.globalAlpha = 1;
  }
  icon(n, x, y, s, col) {
    const c = this.c, k = s / 20; c.save(); c.translate(x, y); c.scale(k, k); c.strokeStyle = c.fillStyle = col; c.lineWidth = 2.4; c.lineCap = c.lineJoin = 'round'; c.beginPath();
    const L = (...p) => { c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); };
    if (n === 'draw') { for (const [a, b, r] of [[-7, 4, -0.5], [-1, -1, -0.2], [6, -3, 0.15]]) { c.save(); c.translate(a, b); c.rotate(r); c.rect(-1.8, -6, 3.6, 11); c.restore(); } c.fill(); }
    else if (n === 'gim') { c.arc(0, 0, 5, 0, 7); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; L(Math.cos(a) * 7, Math.sin(a) * 7, Math.cos(a) * 9.4, Math.sin(a) * 9.4); } c.stroke(); }
    else if (n === 'erase') { c.rotate(-0.6); c.rect(-8, -4.5, 16, 9); c.stroke(); c.beginPath(); c.rect(-8, -4.5, 7, 9); c.fill(); }
    else if (n === 'undo') { c.arc(1, 1.5, 6.5, -2.5, 1.9); c.stroke(); c.beginPath(); L(-8, -7, -5.2, -1.4, 1, -3.6); c.stroke(); }
    else if (n === 'redo') { c.scale(-1, 1); c.arc(1, 1.5, 6.5, -2.5, 1.9); c.stroke(); c.beginPath(); L(-8, -7, -5.2, -1.4, 1, -3.6); c.stroke(); }
    else if (n === 'box') { L(-9, -7, -3, -7, -1, -4.6, 9, -4.6, 9, 7.4, -9, 7.4, -9, -7); L(0, -1.6, 0, 4.4); L(-3, 1.8, 0, 4.6, 3, 1.8); c.stroke(); }
    else if (n === 'more') { for (const k of [-6, 0, 6]) { c.moveTo(k + 1.6, 0); c.arc(k, 0, 1.6, 0, 7); } c.fill(); }
    else if (n === 'menu') { L(-8, -6, 8, -6); L(-8, 0, 8, 0); L(-8, 6, 8, 6); c.stroke(); }
    else if (n === 'rotL' || n === 'rotR') { if (n === 'rotR') c.scale(-1, 1); c.arc(0, 1, 7, -2.4, 2.4); c.stroke(); c.beginPath(); L(-10, -5, -5, -3.4, -4, -9); c.stroke(); }
    else if (n === 'del') { L(-7, -6, 7, -6); L(-2.5, -8.6, 2.5, -8.6); L(-5.2, -6, -4.2, 8.5, 4.2, 8.5, 5.2, -6); L(-1.6, -2, -1.4, 5); L(1.6, -2, 1.4, 5); c.stroke(); }
    else if (n === 'flip') { L(0, -9, 0, 9); L(-4, -5, -9, 0, -4, 5); L(4, -5, 9, 0, 4, 5); c.stroke(); }
    else if (n === 'range') { c.arc(4, 3, 5, 0, 7); L(4, 3, 4, 3.1); c.stroke(); c.beginPath(); c.moveTo(-9, 6); c.quadraticCurveTo(-4, -11, 3, -5); c.stroke(); }
    else if (n === 'cam') { c.rect(-9, -5, 12, 10); L(3, -1, 9, -5, 9, 5, 3, 1); c.stroke(); }
    else if (n === 'all') { L(-9, -4, -9, -8, -5, -8); L(9, -4, 9, -8, 5, -8); L(-9, 4, -9, 8, -5, 8); L(9, 4, 9, 8, 5, 8); c.stroke(); }
    else if (n === 'full') { L(-9, -3, -9, -8, -4, -8); L(9, -3, 9, -8, 4, -8); L(-9, 3, -9, 8, -4, 8); L(9, 3, 9, 8, 4, 8); c.stroke(); }
    else if (n === 'slow') { c.arc(0, 0, 8.4, 0, 7); L(0, -5, 0, 0, 3.6, 2.4); c.stroke(); }
    else if (n === 'again') { c.arc(0, 0, 7.4, -0.9, 4.4); c.stroke(); c.beginPath(); L(5.4, -10, 5, -5, 0, -5.4); c.stroke(); }
    else if (n === 'edit') { L(-8, 8, -7, 3, 4.5, -8.5, 8.4, -4.6, -3, 7, -8, 8); c.stroke(); }
    c.restore();
  }
  hud() {
    const c = this.c = this.env.hud.getContext('2d'), w = this.w, h = this.h, T = this.inset.t + 10, B = h - this.inset.b - 10; c.setTransform(this.hr, 0, 0, this.hr, 0, 0); c.clearRect(0, 0, w, h); this.btns = []; this.blocks = [];
    if (this.mode === 'run') this.hudRun(c, w, h, T, B); else if (this.wide) this.hudWide(c, w, h, T, B); else this.hudEdit(c, w, h, T, B);
    if (this.toast) { c.font = `700 14px ${FONT}`; const tw = Math.min(w - 32, c.measureText(this.toast.t).width + 32), cx = this.wide && this.mode === 'edit' ? Math.max(this.side().x / 2, tw / 2 + 16) : w / 2, y = T + (this.wide ? 4 : 56); c.globalAlpha = Math.min(1, this.toast.s * 3); this.rr(cx - tw / 2, y, tw, 36, 18); c.fillStyle = 'rgba(28,34,66,.92)'; c.fill(); this.text(this.toast.t, cx, y + 19, 14, '#fff', 'center', 700, tw - 20); c.globalAlpha = 1; }
    if (this.mode === 'edit' && !this.menu && !this.toast && this.wait.length) this.hintPill(c, w, T);
    if (this.menu) this.hudMenu(c, w, h); this.syncField();
    if (this.hold) { c.fillStyle = 'rgba(16,20,46,.55)'; c.fillRect(0, 0, w, h); this.text(this.hold, w / 2, h / 2, 17, '#fff', 'center', 700, w - 40); }
  }
  hudRun(c, w, h, T, B) {
    const s = this.sim; this.rr(w / 2 - 74, T, 148, 42, 21); c.fillStyle = 'rgba(28,34,66,.82)'; c.fill(); c.font = `800 22px ${FONT}`; this.text(`${s.fallen}`, w / 2 + 2, T + 22, 22, '#fff', 'right', 800); this.text(` / ${s.doms.length}個`, w / 2 + 4, T + 23, 13, '#cdd6f5', 'left');
    this.fullBtn(this.inset.l + 12, T);
    const g = 8, full = this.wide ? Math.min(w - this.inset.l - this.inset.r - 24 - 260, 420) : w - 24, bw = (full - g * 3) / 4, y = B - 62, X0 = this.wide ? w - this.inset.r - 12 - full : 12; this.panel(X0 - 6, y, full + 12, h - y);
    this.btn(X0, y, bw, 58, () => this.edit(), { t: 'ならべる', icon: 'edit' });
    this.btn(X0 + (bw + g), y, bw, 58, () => { this.slow = !this.slow; }, { t: 'スロー', icon: 'slow', bg: this.slow ? BLUE : PANEL, col: this.slow ? '#fff' : INK });
    this.btn(X0 + (bw + g) * 2, y, bw, 58, () => { this.follow = !this.follow; const f = this.view.f; f.oy = f.op = 0; }, { t: this.follow ? '追いかけ' : '全体', icon: this.follow ? 'cam' : 'all', id: 'cam' });
    this.btn(X0 + (bw + g) * 3, y, bw, 58, () => this.again(), { t: 'もう一度', icon: 'again', bg: ACC, col: '#fff' });
    if (this.result) { const r = this.result, k = Math.min(1, r.t * 3), e = 1 - (1 - k) ** 3, all = r.n >= r.all, bw2 = this.wide ? 240 : Math.min(300, w - 40), cx = this.wide ? this.inset.l + 14 + bw2 / 2 : w / 2, y2 = (this.wide ? B - 112 : y - 128) + (1 - e) * 30; c.globalAlpha = e; c.save(); c.shadowColor = 'rgba(10,15,40,.4)'; c.shadowBlur = 18; this.rr(cx - bw2 / 2, y2, bw2, 108, 22); c.fillStyle = PANEL; c.fill(); c.restore(); this.text(all ? 'ぜんぶ倒れた！' : 'ここまで倒れた！', cx, y2 + 28, 17, all ? ACC : INK, 'center', 800); this.text(`${r.n}個`, cx, y2 + 62, 32, INK, 'center', 800); this.text(all ? `${r.s.toFixed(1)}秒` : this.wait.length ? '青い点をなぞると、つづきも倒れるよ' : `のこり ${r.all - r.n}個`, cx, y2 + 92, 12, !all && this.wait.length ? BLUE : '#6b7493', 'center', 700, bw2 - 20); c.globalAlpha = 1; }
  }
  // 見本のつぎ足せる場所が残っているあいだだけ出す、ひとこと
  hintPill(c, w, T) {
    const t = this.board.guide.t, s = this.wide ? this.side().x : w, L = this.wide ? this.inset.l + 180 + this.padL() : 64, R = this.wide ? 24 : 64, m = s - L - R; if (!t || m < 120) return;
    c.font = `700 13px ${FONT}`; const tw = Math.min(m, c.measureText(t).width + 42), cx = this.wide ? L + m / 2 : w / 2, y = T + (this.wide ? 4 : 54); this.rr(cx - tw / 2, y, tw, 32, 16); c.fillStyle = 'rgba(250,247,240,.93)'; c.fill();
    c.fillStyle = BLUE; c.beginPath(); c.arc(cx - tw / 2 + 16, y + 16, 5, 0, 7); c.fill(); this.text(t, cx + 9, y + 17, 13, INK, 'center', 700, tw - 40);
  }
  hudEdit(c, w, h, T, B) {
    const b = this.board, n = this.sim.doms.length;
    const pw = Math.min(104, w - 24 - 220), bx = w - 12 - 214; const P = 12 + (w > 480 ? this.padL() : 0); this.rr(P, T, pw, 42, 21); c.fillStyle = 'rgba(28,34,66,.82)'; c.fill(); this.text(`${n}個`, P + pw / 2, T + 22, 17, '#fff', 'center', 800, pw - 14); if (bx - 12 - pw >= 60) this.fullBtn(20 + pw, T); else this.fullBtn(12, T + 50);
    this.topBtns([bx, T, 44, 44], [bx + 49, T, 44, 44], [bx + 98, T, 67, 44], [bx + 170, T, 44, 44]);
    if (!n && !this.stroke) { this.text('盤を指でなぞると', w / 2, h * 0.36, 20, '#3a3f5c', 'center', 800); this.text('ドミノが並びます', w / 2, h * 0.36 + 28, 20, '#3a3f5c', 'center', 800); }
    // 下の段：道具と「たおす」
    this.panel(0, B - 64, w, h - B + 64); const y = B - 64, gw = 104, tw = (w - 24 - gw - 10 - 12) / 3, tools = [['draw', 'なぞる'], ['gim', '仕掛け'], ['erase', '消す']];
    tools.forEach(([k, t], i) => this.btn(12 + i * (tw + 6), y, tw, 60, () => { this.tool = k; this.sel = null; }, { t, icon: k, bg: this.tool === k ? BLUE : PANEL, col: this.tool === k ? '#fff' : INK }));
    const pu = this.first ? 3 + 3 * Math.sin(this.time * 5) : 0; if (pu) { this.rr(w - 12 - gw - pu, y - pu, gw + pu * 2, 60 + pu * 2, 22); c.fillStyle = 'rgba(255,190,90,.55)'; c.fill(); }
    this.btn(w - 12 - gw, y, gw, 60, () => this.go(), { t: 'たおす！', bg: ACC, col: '#fff', fs: 20, r: 20 });
    const y2 = y - 8;
    if (this.tool === 'draw') { const m = PALETTE.length, s = Math.min(34, (w - 40) / m - 6), tw2 = m * (s + 6) + 14, x0 = (w - tw2) / 2; this.panel(x0, y2 - s - 14, tw2, s + 14); this.rr(x0, y2 - s - 14, tw2, s + 14, 18); c.fillStyle = PANEL; c.fill();
      PALETTE.forEach((_, i) => { const x = x0 + 10 + i * (s + 6), yy = y2 - s - 7; this.swatch(i, x, yy, s); }); }
    else if (this.tool === 'erase') { const q = Math.min(w - 24, 366), x = (w - q) / 2; this.panel(x, y2 - 56, q, 56); this.rr(x, y2 - 56, q, 54, 18); c.fillStyle = PANEL; c.fill(); this.text('こするとドミノが消えます', x + 12, y2 - 38, 12.5, INK, 'left', 700, q - 136); this.text('さわると仕掛けが消えます', x + 12, y2 - 19, 12.5, INK, 'left', 700, q - 136); this.btn(x + q - 114, y2 - 51, 108, 44, () => this.wipe(), { t: 'ぜんぶ消す', id: 'wipe', bg: '#e9e6dd', col: '#cc3a3f', fs: 14, sh: false }); }
    else if (this.sel) this.hudSel(c, w, y2);
    else { const g = 6, cw = (w - 24 - 16 - g * 4) / 5, ch = cw + 17, ph = ch * 2 + g + 16 + 20, y0 = y2 - ph; this.panel(12, y0, w - 24, ph); this.rr(12, y0, w - 24, ph, 18); c.fillStyle = PANEL; c.fill(); this.text('置きたい場所まで引っぱってね', w / 2, y0 + 15, 12, '#6b7493');
      ORDER.forEach((t, i) => { const x = 20 + (i % 5) * (cw + g), yy = y0 + 26 + Math.floor(i / 5) * (ch + g); this.cell(t, x, yy, cw, ch); }); }
  }
  // 全画面のボタン（ページだけ。もう全画面のときや、できない画面では出さない）
  fullBtn(x, y) { const f = this.env.full; if (f && f.button()) this.btn(x, y, 44, 42, () => { f.want = true; }, { icon: 'full', r: 16, id: 'full' }); }
  padL() { const f = this.env.full; return f ? f.pad().left : 0; } // iPadの全画面で左上に出る×印をよける
  topBtns(u, d, b, m, small) {
    this.btn(...u, () => this.undo(), { icon: 'undo', r: 16, id: 'undo', off: !this.board.hist.length }); this.btn(...d, () => this.redo(), { icon: 'redo', r: 16, id: 'redo', off: !this.board.redoS.length });
    this.btn(...b, () => this.openBoards(), Object.assign({ icon: 'box', r: 16, id: 'boards' }, small ? {} : { t: '保存・開く', is: 17 })); this.btn(...m, () => { this.menu = 'main'; }, { icon: 'menu', r: 16, id: 'menu' });
  }
  swatch(i, x, yy, s) { const c = this.c, p = PALETTE[i]; this.btn(x - 3, yy - 5, s + 6, s + 10, () => { this.color = i; }, { bare: true, id: 'col' + i }); if (this.color === i) { this.rr(x - 3, yy - 3, s + 6, s + 6, 11); c.fillStyle = INK; c.fill(); } this.rr(x, yy, s, s, 9); if (i) c.fillStyle = '#' + p.toString(16).padStart(6, '0'); else { const g = c.createLinearGradient(x, yy, x + s, yy + s); ['#ef5350', '#ffb02e', '#f7e04a', '#43c27a', '#3a96e8', '#9a63dd'].forEach((q, j) => g.addColorStop(j / 5, q)); c.fillStyle = g; } c.fill(); }
  cell(t, x, yy, cw, ch, lw) { const c = this.c; this.btn(x, yy, cw, ch, () => this.addAt(t), { bare: true, drag: t, id: 'g' + t }); this.rr(x, yy, cw, cw, 12); c.save(); c.clip(); c.drawImage(this.thumbs[t], x, yy, cw, cw); c.restore(); this.text(GIMMICKS[t].name, x + cw / 2, yy + cw + 9, 11, INK, 'center', 700, lw || cw + 4); }
  // 横向きの編集画面
  hudWide(c, w, h, T) {
    const o = this.side(), n = this.sim.doms.length, L = this.inset.l + 12; this.panel(o.x - 6, 0, w - o.x + 6, h);
    const P = L + this.padL(); this.rr(P, T, 104, 42, 21); c.fillStyle = 'rgba(28,34,66,.82)'; c.fill(); this.text(`${n}個`, P + 52, T + 22, 17, '#fff', 'center', 800); this.fullBtn(P + 112, T);
    this.topBtns(...o.top, o.low);
    [['draw', 'なぞる'], ['gim', '仕掛け'], ['erase', '消す']].forEach(([k, t], i) => this.btn(...o.tool(i), () => { this.tool = k; this.sel = null; }, { t, icon: k, bg: this.tool === k ? BLUE : PANEL, col: this.tool === k ? '#fff' : INK }));
    const pu = this.first ? 3 + 3 * Math.sin(this.time * 5) : 0, [gx, gy, gw, gh] = o.go; if (pu) { this.rr(gx - pu, gy - pu, gw + pu * 2, gh + pu * 2, 22); c.fillStyle = 'rgba(255,190,90,.55)'; c.fill(); }
    this.btn(...o.go, () => this.go(), { t: 'たおす！', bg: ACC, col: '#fff', fs: o.low ? 18 : 24, r: 20 });
    if (!n) { const cx = o.x / 2; this.text('盤を指でなぞると', cx, h * 0.42, 24, '#3a3f5c', 'center', 800); this.text('ドミノが並びます', cx, h * 0.42 + 34, 24, '#3a3f5c', 'center', 800); }
    const [x, y, W, H] = o.panel, box = ph => { this.rr(x, y, W, Math.min(H, ph), 18); c.fillStyle = PANEL; c.fill(); };
    if (this.tool === 'draw') { const s = Math.min(46, (W - 20) / 3 - 8, (H - 20) / 3 - 8), g = (W - s * 3) / 4; box((s + g) * 3 + g); PALETTE.forEach((_, i) => this.swatch(i, x + g + (i % 3) * (s + g), y + g + Math.floor(i / 3) * (s + g), s)); }
    else if (this.tool === 'erase') { box(172); ['こするとドミノが、', 'さわると仕掛けが', '消えます。'].forEach((t, i) => this.text(t, x + W / 2, y + 24 + i * 22, 13.5, INK, 'center', 700, W - 16)); this.btn(x + 10, y + 104, W - 20, 54, () => this.wipe(), { t: 'ぜんぶ消す', id: 'wipe', bg: '#e9e6dd', col: '#cc3a3f', sh: false }); }
    else if (this.sel) this.selWide(x, y, W, H, box);
    else { const m = o.cols, R = Math.ceil(ORDER.length / m), g = 6, cw = Math.min((W - 16 - g * (m - 1)) / m, (H - 28 - 8 - g * (R - 1)) / R - 17), ch = cw + 17, gx2 = (W - cw * m) / (m + 1); box(28 + R * (ch + g) + 4); this.text(o.low ? '盤へ引っぱってね' : '左の盤へ引っぱってね', x + W / 2, y + 15, 12, '#6b7493', 'center', 700, W - 12);
      ORDER.forEach((t, i) => this.cell(t, x + gx2 + (i % m) * (cw + gx2), y + 28 + Math.floor(i / m) * (ch + g), cw, ch, cw + gx2 - 4)); }
  }
  selWide(x, y, W, H, box) {
    const c = this.c, g = this.sel, d = GIMMICKS[g.type], bh = Math.min(56, (H - 122) / 2.5); box(H < 290 ? H : 110 + (bh + 6) * 2 + 54);
    this.rr(x + 10, y + 10, 40, 40, 9); c.save(); c.clip(); c.drawImage(this.thumbs[g.type], x + 10, y + 10, 40, 40); c.restore(); this.text(d.name, x + 58, y + 31, 15, INK, 'left', 800, W - 66);
    const ws = d.desc, k = Math.ceil(ws.length / 2), long = ws.length > 12; this.text(long ? ws.slice(0, k) : ws, x + 12, y + 65, 12, '#6b7493', 'left', 600, W - 24); if (long) this.text(ws.slice(k), x + 12, y + 81, 12, '#6b7493', 'left', 600, W - 24);
    const bw = (W - 26) / 2, y1 = y + 96, o = [['rotL', '左へ回す', () => this.turn(-1)], ['rotR', '右へ回す', () => this.turn(1)]]; if (g.type === 'cannon') o.push(['range', '距離', () => this.opt()]); if (g.type === 'hammer') o.push(['flip', '左右反対', () => this.opt()]); o.push(['del', '消す', () => this.del()]);
    o.forEach(([i, t, f], n) => { const last = n === 2 && o.length === 3; this.btn(x + 10 + (n % 2) * (bw + 6), y1 + (n >> 1) * (bh + 6), last ? bw * 2 + 6 : bw, bh, f, { icon: i, t, id: i, is: bh < 48 ? 15 : 20, bg: '#e9e6dd', sh: false, col: i === 'del' ? '#cc3a3f' : INK }); });
    this.btn(x + 10, y1 + (bh + 6) * 2 + 2, W - 20, Math.min(44, H - 96 - (bh + 6) * 2 - 10), () => { this.sel = null; }, { t: 'できた', bg: BLUE, col: '#fff', fs: 14, r: 16, sh: false });
  }
  hudSel(c, w, y2) {
    const g = this.sel, d = GIMMICKS[g.type], ph = 112, y0 = y2 - ph; this.panel(12, y0, w - 24, ph); this.rr(12, y0, w - 24, ph, 18); c.fillStyle = PANEL; c.fill();
    this.rr(22, y0 + 8, 34, 34, 8); c.save(); c.clip(); c.drawImage(this.thumbs[g.type], 22, y0 + 8, 34, 34); c.restore();
    this.text(d.name, 64, y0 + 18, 15, INK, 'left', 800); this.text(d.desc, 64, y0 + 35, 11.5, '#6b7493', 'left', 600);
    this.btn(w - 96, y0 + 6, 76, 40, () => { this.sel = null; }, { t: 'できた', bg: BLUE, col: '#fff', fs: 13, r: 16, sh: false });
    const o = [['rotL', '左へ回す', () => this.turn(-1)], ['rotR', '右へ回す', () => this.turn(1)]]; if (g.type === 'cannon') o.push(['range', '距離', () => this.opt()]); if (g.type === 'hammer') o.push(['flip', '左右反対', () => this.opt()]); o.push(['del', '消す', () => this.del()]);
    const bw = (w - 24 - 20 - (o.length - 1) * 6) / o.length; o.forEach(([i, t, f], k) => this.btn(22 + k * (bw + 6), y0 + 50, bw, 52, f, { icon: i, t, id: i, bg: '#e9e6dd', sh: false, col: i === 'del' ? '#cc3a3f' : INK }));
  }
  hudMenu(c, w, h) {
    c.fillStyle = 'rgba(16,20,46,.55)'; c.fillRect(0, 0, w, h); this.btns = []; this.blocks = []; const mw = Math.min(340, w - 32), x = (w - mw) / 2;
    if (this.menu === 'help') { const L = [['なぞる', '盤をなぞると列が並びます'], ['枝分かれ', '列の横からなぞり始めます'], ['始める場所', 'ドミノにさわって決めます'], ['仕掛け', '列の上へ引っぱると向きが合います'], ['残す', '「保存・開く」で名前をつけて残せます'], ['見る向き', '指2本で拡大・移動・回転'], ['倒している間', 'ほかのドミノや仕掛けにもさわれます']]; const S = Math.min(50, (h - 128) / L.length), mh = 112 + L.length * S, y = (h - mh) / 2; this.rr(x, y, mw, mh, 24); c.fillStyle = '#faf7f0'; c.fill(); this.text('遊び方', w / 2, y + 30, 18, INK, 'center', 800); L.forEach((q, i) => { this.text(q[0], x + 22, y + 66 + i * S, Math.min(14, S * 0.36), ACC, 'left', 800); this.text(q[1], x + 22, y + 66 + i * S + S * 0.38, Math.min(13, S * 0.34), INK, 'left', 600, mw - 44); }); this.text(`ドミノ工房 ${VERSION}${this.env.info ? '　' + this.env.info : ''}`, w / 2, y + mh - 18, 11, '#8a91a8', 'center', 600, mw - 44); return; }
    if (this.menu !== 'main') { this.hudBoards(c, w, h); return; }
    const rows = [['盤の保存と読み込み', () => this.openBoards(), { id: 'm-boards', bg: BLUE, col: '#fff' }], [`見本の盤（${SAMPLES.length}個）`, () => this.openSamples(), { id: 'm-samples', bg: ACC, col: '#fff' }], ['ぜんぶ消す', () => this.wipe(), { col: '#cc3a3f' }], [this.audio.on ? '音：あり' : '音：なし', () => { this.audio.on = !this.audio.on; this.set('sound', this.audio.on ? '1' : '0'); }, { id: 'snd' }], ['遊び方', () => { this.menu = 'help'; }]];
    const q = Math.min(1, (h - 16) / 342), mh = 342 * q, y = (h - mh) / 2; this.sheet(x, y, mw, mh, 'メニュー', q);
    rows.forEach(([t, f, o], i) => this.btn(x + 18, y + (58 + i * 55) * q, mw - 36, 48 * q, f, Object.assign({ t, bg: '#e9e6dd', sh: false }, o)));
  }
  after(t) { this.menu = null; this.sel = null; this.first = false; this.changed(); if (t) this.say(t); this.overview(); }
}
Object.assign(Game.prototype, boardsUI);
