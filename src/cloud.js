// iPad用のページだけで使う。Safariはページの中の保存を閉じたときに消すことがあるので、claude.ai の自分だけの置き場にも同じものを入れる。
const wait = ms => new Promise(r => setTimeout(r, ms));
export class Store { // localStorage が使えないときは、cloud につながっている間だけ手元に持つ
  constructor(ls) { this.ls = ls; this.mem = new Map(); this.soft = false; }
  getItem(k) { if (this.mem.has(k)) return this.mem.get(k); try { return this.ls ? this.ls.getItem(k) : null; } catch (e) { return null; } }
  setItem(k, v) { try { if (!this.ls) throw new Error('no store'); this.ls.setItem(k, v); this.mem.delete(k); } catch (e) { if (!this.soft) throw e; this.mem.set(k, String(v)); } }
  removeItem(k) { this.mem.delete(k); try { if (this.ls) this.ls.removeItem(k); } catch (e) { /* もともと無い */ } }
  keys() { const r = new Set(this.mem.keys()); try { for (let i = 0; this.ls && i < this.ls.length; i++) r.add(this.ls.key(i)); } catch (e) { /* 使えない */ } return [...r]; }
}
export class Cloud {
  constructor(g, store) { this.g = g; this.lib = g.lib; this.store = store; this.state = 'wait'; this.q = new Map(); this.busy = null; this.sentAt = new Map(); this.gone = new Set(); this.lib.on = (id, k) => this.push(id, k); store.soft = true; }
  async open(claude) {
    try { const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]), id = db && user ? await user.id() : null; if (!id) return this.off(); this.col = db.collection('data/users/' + id); }
    catch (e) { return this.off(); }
    this.stop = this.col.onSnapshot(s => { if (!s.metadata.fromCache) this.merge(s); }, () => this.off());
  }
  off() { this.state = 'off'; this.store.soft = false; this.g.cloudReady(null); this.g.dirty = true; }
  merge(s) {
    const first = this.state !== 'on', R = new Map(s.docs.map(d => [d.id, d.data()])); this.state = 'on'; const busy = k => this.q.has(k) || this.busy === k;
    for (const [k, v] of R) { if (!k.startsWith('b-') || typeof v.b !== 'string' || busy(k) || this.gone.has(k)) continue; const id = k.slice(2), o = this.lib.get(id); if (!o || (v.rev || 0) > (o.rev || 0)) this.lib.write({ id, name: String(v.name || ''), at: +v.at || 0, rev: +v.rev || 0, n: +v.n || 0, g: +v.g || 0, up: 1, b: v.b }, true); else if (!o.up && v.rev === o.rev) this.lib.write(Object.assign({}, o, { up: 1 }), true); }
    for (const o of this.lib.list()) { const k = 'b-' + o.id; if (busy(k)) continue; if (o.up && !R.has(k) && R.has('auto') && Date.now() - (this.sentAt.get(k) || 0) > 60000) this.lib.remove(o.id, true); else if (!o.up || (!R.has(k) && !R.has('auto'))) this.q.set(k, 'put'); } // up なのに向こうにない＝ほかの画面で消した。向こうが空のとき（auto も無い）は、手元を消さずに送り直す
    if (first) { const a = R.get('auto') || null; this.g.cloudReady(a); this.last = a && a.b; this.pushAuto(); } this.g.dirty = true; this.run();
  }
  push(id, kind) { if (kind === 'del') this.gone.add('b-' + id); this.q.set('b-' + id, kind); this.run(); }
  pushAuto() { if (this.state !== 'on') return; clearTimeout(this.t); this.t = setTimeout(() => { this.q.set('auto', 'put'); this.run(); }, 1200); }
  flush() { if (this.t) { clearTimeout(this.t); this.t = 0; if (this.state === 'on') { this.q.set('auto', 'put'); this.run(); } } }
  async run() { // 1件ずつ順番に送る
    if (this.busy || this.state !== 'on') return;
    while (this.q.size && this.state === 'on') {
      const [k, kind] = this.q.entries().next().value; this.q.delete(k); this.busy = k; let err = null, sent = 0;
      for (let i = 0; i < 4; i++) {
        try {
          if (kind === 'del') await this.col.doc(k).delete();
          else if (k === 'auto') { const a = this.g.autoState(); if (!a.at || a.b === this.last) break; await this.col.doc(k).set(a); this.last = a.b; }
          else { const o = this.lib.get(k.slice(2)); if (!o) break; const { id, up, ...v } = o; sent = o.rev; await this.col.doc(k).set(v); this.sentAt.set(k, Date.now()); }
          err = null; break;
        } catch (e) { err = e || {}; if (err.code !== 'unavailable' && err.code !== 'resource_exhausted') break; await wait(700 * 2 ** i + Math.random() * 400); }
      }
      this.busy = null;
      if (err) { if (k !== 'auto') { this.g.say(kind === 'del' ? '消したことを送れませんでした。もう一度ためしてください' : err.code === 'quota_exceeded' ? '保存がいっぱいです。いらない盤を消してください' : '保存を送れませんでした。閉じる前にもう一度保存してください', 6); } }
      else if (kind === 'put' && k !== 'auto') { const o = this.lib.get(k.slice(2)); if (o && o.rev === sent) { this.lib.write(Object.assign({}, o, { up: 1 }), true); this.g.saved(o); } }
      this.g.dirty = true;
    }
  }
}
