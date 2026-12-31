// 盤の保存と読み込みの画面。this は Game
import { PALETTE } from './view.js';
import { SAMPLES, sampleBoard } from './samples.js';
const INK = '#26304f', ACC = '#f0692a', BLUE = '#2f7fe0', SUB = '#6b7493', KEY = '#e9e6dd', RED = '#cc3a3f', PAPER = '#faf7f0';
const two = n => String(n).padStart(2, '0');
export const day = t => { if (!t) return '前の版で保存'; const d = new Date(t), n = new Date(); return (d.getFullYear() === n.getFullYear() ? '' : d.getFullYear() + '/') + `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${two(d.getMinutes())}`; };
export const boardsUI = {
  // ---- 動き ----
  openBoards() { this.menu = { list: 0 }; this.sel = null; },
  // 見本の盤。選ぶだけで、書きかえも消すこともできない。開いたものは写しで、残すときは新しい名前になる
  openSamples() { this.menu = { samples: this.smp | 0 }; this.sel = null; },
  openSample(id) { const q = SAMPLES.find(e => e.id === id); if (!q) return; this.guard(() => { this.board.mark(); this.board.load(sampleBoard(q, this.wide)); this.board.tag = null; this.fresh = this.board.serialize(); this.tool = 'draw'; this.after(`「${q.name}」を開きました`); }); },
  newName() { const n = this.board.guide && this.board.guide.n; if (!n) return this.lib.freeName(); const u = new Set(this.lib.list().map(o => o.name)); let k = 1; while (u.has(k > 1 ? `${n} ${k}` : n)) k++; return k > 1 ? `${n} ${k}` : n; },
  blank() { return !this.board.doms.length && !this.board.gims.length; },
  unsaved() { if (this.blank() || this.first) return false; const s = this.board.serialize(); return s !== this.fresh && !this.lib.has(s); },
  store(id, name) { // いまの盤を入れる。id があれば上書き
    const o = this.lib.put({ id, name: name || (id ? undefined : this.newName()), b: this.board.serialize(), n: this.sim.doms.length, g: this.board.gims.length }); if (!o) { this.say('保存できませんでした。いらない盤を消すと入ることがあります', 5); return null; }
    this.board.tag = o; this.save(); if (this.cloud && this.cloud.state === 'on') this.say('保存しています…', 20); else this.saved(this.lib.get(o)); return o;
  },
  saved(o) { const c = this.cloud && this.cloud.state !== 'on'; this.say(c ? `「${o.name}」をこの画面に保存しました` : `「${o.name}」を保存しました`); },
  saveNew() { if (this.blank()) { this.say('盤がからっぽです'); return; } this.menu = { name: { title: '名前をつけて保存', v: this.newName(), ok: '保存', fn: v => { if (this.store(null, v)) this.menu = { list: 0 }; } }, back: { list: 0 } }; },
  saveOver(id, back) { const o = this.lib.get(id); if (!o) return; if (this.blank()) { this.say('盤がからっぽです'); return; } this.ask(`「${o.name}」に上書きしますか？`, '前に保存した中身は、いまの盤に変わります', [['上書き', () => { this.store(id); this.menu = { list: 0 }; }, ACC]], back); },
  rename(id) { const o = this.lib.get(id); if (!o) return; this.menu = { name: { title: '名前を変える', v: o.name, ok: '変える', focus: true, fn: v => { this.say(this.lib.rename(id, v) ? '名前を変えました' : '変えられませんでした'); this.menu = { card: id, back: { list: 0 } }; } }, back: { card: id, back: { list: 0 } } }; },
  drop(id) { const o = this.lib.get(id); if (!o) return; this.ask(`保存した「${o.name}」を消しますか？`, '消した保存は、元にもどせません', [['消す', () => { const ok = this.lib.remove(id); if (ok && this.board.tag === id) { this.board.tag = null; this.save(); } this.say(ok ? `「${o.name}」を消しました` : '消せませんでした'); this.menu = { list: 0 }; }, RED]], { card: id, back: { list: 0 } }); },
  open(id) { const o = this.lib.get(id); if (!o) return; this.guard(() => { this.board.mark(); try { this.board.load(o.b); } catch (e) { this.board.unmark(); this.say('この盤は開けませんでした'); return; } this.board.tag = id; this.after(`「${o.name}」を開きました`); }); },
  // いまの盤をまだ保存していないときは、先にたずねる
  guard(fn) {
    if (!this.unsaved()) { fn(); return; } const cur = this.lib.get(this.board.tag), back = this.menu;
    this.ask('いまの盤は、まだ保存していません', cur ? `「${cur.name}」を開いてから変えたところがあります` : '開いたあとも「もどす」で、いまの盤にもどせます', [[cur ? '上書き保存してから開く' : '保存してから開く', () => { if (this.store(cur ? cur.id : null)) fn(); }, BLUE], ['保存しないで開く', fn, null]], back);
  },
  wipe() { if (this.blank()) { this.menu = null; this.say('もうからっぽです'); return; } this.ask('盤の上をぜんぶ消しますか？', '消したあとも「もどす」で元にもどせます', [['ぜんぶ消す', () => { this.board.mark(); this.board.clear(); this.board.tag = null; this.tool = 'draw'; this.after('ぜんぶ消しました'); }, RED]], null, 'ask-wipe'); },
  ask(t, sub, opts, back) { this.menu = { ask: t, sub, opts, back }; },
  // 前に開いていた盤が、閉じたあと別の置き場から届いたとき
  cloudReady(a) {
    this.hold = null; this.dirty = true; if (!a || typeof a.b !== 'string') return; const now = this.board.serialize(); if (a.b === now || (+a.at || 0) <= this.at0) return;
    const idle = this.mode === 'edit' && !this.board.hist.length && !this.board.redoS.length && !this.ptr.size;
    if (idle) { try { this.board.load(a.b); this.board.tag = a.tag || null; this.set('auto', a.b); this.set('autoat', String(a.at)); this.set('cur', a.tag || ''); this.first = false; this.rebuild(); this.overview(); } catch (e) { this.board.load(now); } }
    else if (!this.lib.has(a.b)) { let o; try { o = JSON.parse(a.b); } catch (e) { return; } if (o.d.length || o.g.length) { this.lib.put({ name: '前に作っていた盤', b: a.b, n: o.d.length, g: o.g.length, at: +a.at || undefined }); this.say('前に作っていた盤を、保存の一覧に入れました', 5); } }
  },
  // ---- 絵 ----
  pic(o, turn) { // 上から見た小さい絵
    const k = o.id + (turn ? 'w' : 't'), p = this.pics.get(k); if (p && p.rev === o.rev) return p.c; const S = 3, W = 50, H = 74, c = this.env.mk((turn ? H : W) * S, (turn ? W : H) * S), x = c.getContext('2d');
    x.fillStyle = '#e8dcc0'; x.fillRect(0, 0, c.width, c.height); x.scale(S, S); if (turn) { x.translate(H / 2, W / 2); x.rotate(Math.PI / 2); } else x.translate(W / 2, H / 2);
    try { const b = JSON.parse(o.b); for (const g of b.g) { const t = this.thumbs[g.t]; if (!t) continue; x.save(); x.translate(g.x, g.z); if (turn) x.rotate(-Math.PI / 2); x.beginPath(); x.arc(0, 0, 4.6, 0, 7); x.fillStyle = '#fffaf0'; x.fill(); x.clip(); x.drawImage(t, -4.6, -4.6, 9.2, 9.2); x.restore(); }
      x.lineWidth = 0.75; for (const d of b.d) { const q = d[3], s = Math.sin(d[2]), e = Math.cos(d[2]); x.strokeStyle = q >= 200 ? '#8d8470' : q >= 100 ? `hsl(${((q - 100) % 48) * 7.5},78%,48%)` : '#' + (PALETTE[q] || 0x999999).toString(16).padStart(6, '0'); x.beginPath(); x.moveTo(d[0] - s * -0.9, d[1] + e * -0.9); x.lineTo(d[0] - s * 0.9, d[1] + e * 0.9); x.stroke(); }
      if (o.dots && b.u) { x.fillStyle = '#1f7be8'; for (const p of b.u.p) { let a = 9; for (let i = 0; i < p.length; i++) { if (i) a += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (a < 1.7) continue; a = 0; x.beginPath(); x.arc(p[i][0], p[i][1], 0.5, 0, 7); x.fill(); } } }
    } catch (e) { /* 絵だけの失敗 */ }
    if (this.pics.size > 60) this.pics.clear(); this.pics.set(k, { rev: o.rev, c }); return c;
  },
  sheet(x, y, w, h, t, q = 1, less = 0) { const c = this.c; this.panel(x, y, w, h); this.rr(x, y, w, h, 24); c.fillStyle = PAPER; c.fill(); if (!t) return; this.text(t, x + 20, y + 30 * q, 18 * Math.max(0.8, q), INK, 'left', 800, w - 84 - less); this.btn(x + w - 54, y + (q < 1 ? 4 : 8), 46, Math.max(40, 44 * q), () => { this.menu = null; }, { t: '×', fs: 24, bg: PAPER, sh: false, id: 'close' }); },
  cut(t, x, y, s, col, max, wt = 800) { const c = this.c; this.text('', x, y, s, col, 'left', wt); if (c.measureText(t).width > max) { let a = [...t]; while (a.length > 1 && c.measureText(a.join('') + '…').width > max) a.pop(); t = a.join('') + '…'; } this.text(t, x, y, s, col, 'left', wt); },
  frameOf(o, x, y, w, h) { const c = this.c; this.rr(x, y, w, h, 7); c.save(); c.clip(); c.drawImage(this.pic(o, w > h), x, y, w, h); c.restore(); },
  hudBoards(c, w, h) {
    const m = this.menu, top = this.inset.t + 8, bot = h - this.inset.b - 8, b = (t, x, y, bw, bh, f, bg, o) => this.btn(x, y, bw, bh, f, Object.assign({ t, bg: bg || KEY, col: bg ? '#fff' : INK, sh: false, fs: 14 }, o));
    if (m.ask) {
      const mw = Math.min(360, w - 24), x = (w - mw) / 2, n = m.opts.length, col = n > 1, mh = 92 + (col ? (n + 1) * 54 : 62), y = Math.max(top, (h - mh) / 2); this.sheet(x, y, mw, mh); this.text(m.ask, w / 2, y + 32, 16, INK, 'center', 800, mw - 28); this.text(m.sub || '', w / 2, y + 60, 12.5, SUB, 'center', 600, mw - 28); const no = () => { this.menu = m.back || null; };
      if (col) { m.opts.forEach(([t, f, bg], i) => b(t, x + 16, y + 84 + i * 54, mw - 32, 48, f, bg, { id: 'ok' + i })); b('やめる', x + 16, y + 84 + n * 54, mw - 32, 48, no, null, { id: 'no' }); }
      else { const bw = (mw - 40) / 2; b('やめる', x + 16, y + 88, bw, 52, no, null, { id: 'no' }); b(m.opts[0][0], x + 24 + bw, y + 88, bw, 52, m.opts[0][1], m.opts[0][2], { id: 'ok0' }); } return;
    }
    if (m.name) { // 文字を打つ板が下から出るので、上のほうに置く
      const mw = Math.min(400, w - 24), x = (w - mw) / 2, y = top + (h > 500 ? 16 : 0), bw = (mw - 40) / 2; this.sheet(x, y, mw, 178); this.text(m.name.title, w / 2, y + 28, 17, INK, 'center', 800); this.rr(x + 16, y + 50, mw - 32, 50, 12); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = '#b9bfd0'; c.lineWidth = 1.5; c.stroke(); m.name.box = [x + 20, y + 54, mw - 40, 42]; if (!this.env.field) this.text(m.name.v, x + 28, y + 76, 17, INK, 'left', 600);
      b('やめる', x + 16, y + 114, bw, 50, () => { this.menu = m.back; }, null, { id: 'no' }); b(m.name.ok, x + 24 + bw, y + 114, bw, 50, () => this.nameOk(), BLUE, { id: 'nameok' }); return;
    }
    if (m.samples !== undefined) { this.hudSamples(c, w, h, top, bot, b); return; }
    const wide = w > 520, mw = Math.min(600, w - 20), x = (w - mw) / 2;
    if (m.card) {
      const o = this.lib.get(m.card); if (!o) { this.menu = { list: 0 }; this.dirty = true; return; } const mh = Math.min(bot - top, wide ? 372 : 456), y = top + (bot - top - mh) / 2, turn = this.wide, S = mh / (wide ? 372 : 456); this.sheet(x, y, mw, mh, ' ', S); this.cut(o.name, x + 20, y + 30 * S, 18, INK, mw - 90);
      const ph = (wide ? 280 : 148) * S, pw = turn ? mw * 0.46 : ph * 50 / 74, py = y + 60 * S, H = turn ? pw / 1.48 : ph; this.frameOf(o, x + 20, py, pw, H); const tx = x + 36 + pw, tw = x + mw - tx - 14;
      this.text(day(o.at), tx, py + 10, 14, SUB, 'left', 600, tw); this.text(`ドミノ ${o.n}個`, tx, py + 31, 14, INK, 'left', 700, tw); this.text(`仕掛け ${o.g}個`, tx, py + 52, 14, INK, 'left', 700, tw);
      const bx = wide ? tx : x + 20, bw = x + mw - 20 - bx, by = wide ? py + 68 : py + ph + 14, st = (y + mh - 6 - by) / 4, hh = Math.min(52, st - 7), half = bw / 2 - 4;
      b('開く', bx, by, bw, hh, () => this.open(o.id), BLUE, { id: 'c-open' }); b('いまの盤で上書き', bx, by + st, bw, hh, () => this.saveOver(o.id, m), null, { id: 'c-over' }); b('名前を変える', bx, by + st * 2, half, hh, () => this.rename(o.id), null, { id: 'c-name' }); b('消す', bx + half + 8, by + st * 2, half, hh, () => this.drop(o.id), null, { id: 'c-del', col: RED }); b('一覧にもどる', bx, by + st * 3, bw, hh, () => { this.menu = m.back || { list: 0 }; }, null, { id: 'c-back' }); return;
    }
    // 一覧
    const L = this.lib.list(), cur = this.lib.get(this.board.tag), mh = Math.min(bot - top, 640), y = top + (bot - top - mh) / 2, tight = mh < 420; this.sheet(x, y, mw, mh, '盤の保存と読み込み', tight ? 0.86 : 1, 86); b('見本', x + mw - 128, y + (tight ? 7 : 9), 68, tight ? 36 : 42, () => this.openSamples(), ACC, { id: 'to-samples' }); let yy = y + (tight ? 50 : 60); const bh = tight ? 42 : 50;
    if (cur) { const bw = (mw - 40) / 2; if (!tight) { this.cut(`いま開いているのは「${cur.name}」${cur.b === this.board.serialize() ? '' : '（変更あり）'}`, x + 18, yy + 4, 13, SUB, mw - 36, 600); yy += 20; } b('上書き保存', x + 16, yy, bw, bh, () => { if (this.blank()) this.say('盤がからっぽです'); else this.store(cur.id); }, ACC, { id: 'over' }); b('別の名前で保存', x + 24 + bw, yy, bw, bh, () => this.saveNew(), null, { id: 'new' }); }
    else b('いまの盤を保存', x + 16, yy, mw - 32, bh, () => this.saveNew(), ACC, { id: 'new', fs: 16 });
    yy += bh + 10; const end = y + mh - 26, turn = this.wide || wide, R = 72, room = end - yy, pages0 = Math.max(1, Math.floor(room / R)), pg = L.length > pages0, per = pg ? Math.max(1, Math.floor((room - 50) / R)) : pages0, N = Math.max(1, Math.ceil(L.length / per)); m.list = Math.max(0, Math.min(N - 1, m.list | 0));
    if (!L.length) { this.text('まだ保存した盤はありません', w / 2, yy + 40, 14, SUB, 'center', 600); }
    L.slice(m.list * per, (m.list + 1) * per).forEach((o, i) => {
      const ry = yy + i * R, pw = turn ? 86 : 39, tx = x + 24 + pw + 10, nb = w < 350 ? 54 : 64, bx = x + mw - 16 - 54 - nb + (nb < 60 ? 6 : 0); this.rr(x + 12, ry, mw - 24, R - 6, 14); c.fillStyle = o.id === this.board.tag ? '#e3ecfa' : '#f1ede2'; c.fill(); this.frameOf(o, x + 20, ry + 4, pw, 58);
      this.cut(o.name, tx, ry + 21, 15, INK, bx - tx - 8); this.text(day(o.at), tx, ry + 39, 11.5, SUB, 'left', 600, bx - tx - 8); this.text(`${o.n}個${o.g ? `・仕掛け${o.g}` : ''}${this.cloud && !o.up ? (this.cloud.state === 'off' ? '・この画面だけ' : '・送信中') : ''}`, tx, ry + 54, 11.5, SUB, 'left', 600, bx - tx - 8);
      b('開く', bx, ry + 10, nb, 46, () => this.open(o.id), BLUE, { id: 'open:' + o.id }); this.btn(bx + nb + 6, ry + 10, 44, 46, () => { this.menu = { card: o.id, back: { list: m.list } }; }, { icon: 'more', bg: KEY, sh: false, id: 'more:' + o.id });
    });
    if (pg) { const py = end - 46; b('前へ', x + 16, py, 92, 42, () => { m.list--; }, null, { id: 'prev', off: !m.list }); b('次へ', x + mw - 108, py, 92, 42, () => { m.list++; }, null, { id: 'next', off: m.list >= N - 1 }); this.text(`${m.list + 1} / ${N}`, w / 2, py + 22, 14, INK, 'center', 700); }
    this.text(this.cloud ? { wait: '保存先につないでいます…', on: 'あなたのclaude.aiに保存します。閉じても残ります', off: '保存先につながりません。閉じると消えることがあります' }[this.cloud.state] : this.env.note || 'このスマホの中に保存します', w / 2, y + mh - 13, 11, this.cloud && this.cloud.state === 'off' ? RED : SUB, 'center', 600, mw - 30);
  },
  // 見本をえらぶ画面。2ページまでに収めて、絵がいちばん大きくなる並べ方をさがす
  hudSamples(c, w, h, top, bot, b) {
    const m = this.menu, turn = this.wide || w > h, mw = Math.min(1080, w - 16), H = bot - top, tight = H < 420, head = tight ? 48 : 58, n = SAMPLES.length, g = tight ? 8 : 10, cap = tight ? 18 : 38, asp = turn ? 74 / 50 : 50 / 74; let best = null;
    for (let col = 2; col < 9; col++) for (let row = 1; row < 7; row++) { const N = Math.ceil(n / (col * row)); if (N > 3) continue; const fw = (mw - 24 - g * (col - 1)) / col, fh = (H - head - (N > 1 ? 58 : 14) - g * (row - 1)) / row - cap, pw = Math.min(fw - 8, (fh - 6) * asp); if (pw < 40) continue; const s = pw * pw / asp * [0, 1, 0.65, 0.4][N]; if (!best || s > best.s) best = { s, col, row, N, fw, pw }; }
    if (!best) best = { col: 2, row: 1, N: n / 2, fw: (mw - 32) / 2, pw: 60 };
    const { col, row, N, pw } = best, fw = Math.min(best.fw, pw + 40), ph = pw / asp, ch = ph + cap + 6, W = Math.max(Math.min(mw, 320), col * fw + (col - 1) * g + 24), SH = head + row * ch + (row - 1) * g + (N > 1 ? 58 : 14), x = (w - W) / 2, y = top + (H - SH) / 2, x0 = x + (W - col * fw - (col - 1) * g) / 2;
    this.sheet(x, y, W, SH, '見本の盤', tight ? 0.86 : 1); if (W > 460) this.text('青い点のところに、ドミノをつぎ足せるよ', x + 120, y + (tight ? 26 : 31), 13, SUB, 'left', 600, W - 190);
    m.samples = this.smp = Math.max(0, Math.min(N - 1, m.samples | 0)); let made = 0;
    SAMPLES.slice(m.samples * col * row, (m.samples + 1) * col * row).forEach((q, i) => {
      const cx = x0 + (i % col) * (fw + g), cy = y + head + Math.floor(i / col) * (ch + g), o = { id: 's:' + q.id, rev: 1, dots: 1 }, k = o.id + (turn ? 'w' : 't'); b('', cx, cy, fw, ch, () => this.openSample(q.id), null, { id: 's:' + q.id, bg: '#f1ede2' });
      // 絵は一度に3枚まで作る。残りは次のコマで作って、開いた瞬間に止まらないようにする
      if (this.pics.has(k) || made < 3) { if (!this.pics.has(k)) { made++; o.b = sampleBoard(q, turn); } this.frameOf(o, cx + (fw - pw) / 2, cy + 4, pw, ph); } else { this.rr(cx + (fw - pw) / 2, cy + 4, pw, ph, 7); c.fillStyle = '#e8dcc0'; c.fill(); this.dirty = true; }
      this.text(q.name, cx + fw / 2, cy + ph + (tight ? 14 : 16), tight ? 11.5 : 13, INK, 'center', 800, fw - 6); if (!tight) this.text(`${q.count}個${q.gims ? `・仕掛け${q.gims}` : ''}`, cx + fw / 2, cy + ph + 33, 11, SUB, 'center', 600, fw - 6);
    });
    if (N > 1) { const py = y + SH - 52; b('前へ', x + 14, py, 96, 44, () => { m.samples--; }, null, { id: 'prev', off: !m.samples }); b('次へ', x + W - 110, py, 96, 44, () => { m.samples++; }, null, { id: 'next', off: m.samples >= N - 1 }); this.text(`${m.samples + 1} / ${N}`, w / 2, py + 23, 14, INK, 'center', 700); }
  },
  // 名前を打つところだけは、端末の文字入力を使う
  nameOk() { const n = this.menu && this.menu.name; if (!n) return; const f = this.env.field, v = String(f ? f.value() : n.v).replace(/\s+/g, ' ').trim().slice(0, 30); n.fn(v || n.v); this.dirty = true; },
  syncField() { const f = this.env.field, n = this.menu && this.menu.name; if (!f) return; if (!n) { if (this.fieldOn) { this.fieldOn = null; f.hide(); } return; } f.place(...n.box); if (this.fieldOn !== n) { this.fieldOn = n; f.show(n.v, n.focus); } }
};
