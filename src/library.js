// 名前をつけて保存した盤の置き場。1つの盤 = 1つのキー（domino.b.<id>）。
const P = 'domino.b.';
export class Library {
  constructor(store) { this.s = store; this.m = null; this.on = null; } // on(id, 'put'|'del')：保存先がほかにもあるとき（iPad用のページ）に知らせる
  keys() { const s = this.s, r = []; try { if (s.keys) return s.keys(); for (let i = 0; i < s.length; i++) r.push(s.key(i)); } catch (e) { /* 使えない端末 */ } return r; }
  all() { // こわれた1件があっても、ほかは読める
    if (this.m) return this.m; this.m = new Map();
    for (const k of this.keys()) if (k && k.startsWith(P)) try { const o = JSON.parse(this.s.getItem(k)); if (o && typeof o.b === 'string') this.m.set(k.slice(P.length), Object.assign(o, { id: k.slice(P.length) })); } catch (e) { /* 読めない1件は出さない */ }
    return this.m;
  }
  reload() { this.m = null; }
  list() { return [...this.all().values()].sort((a, b) => (b.at || 0) - (a.at || 0) || (a.id < b.id ? -1 : 1)); }
  get(id) { return id ? this.all().get(id) || null : null; }
  has(b) { return this.list().find(o => o.b === b) || null; }
  freeName() { let k = 0; for (const o of this.all().values()) { const m = /^盤 (\d+)$/.exec(o.name || ''); if (m) k = Math.max(k, +m[1]); } return '盤 ' + (k + 1); }
  write(o, quiet) { const { id, ...v } = o; try { this.s.setItem(P + id, JSON.stringify(v)); } catch (e) { return false; } this.all().set(id, Object.assign(v, { id })); if (!quiet && this.on) this.on(id, 'put'); return true; }
  // id がなければ新しい1件。保存できたら id、できなければ null
  put({ id, name, b, n, g, at }) { const now = Date.now(), old = this.get(id); id = id || 'n' + now.toString(36) + Math.random().toString(36).slice(2, 6); return this.write({ id, name: name || (old && old.name) || this.freeName(), at: at === undefined ? now : at, rev: Math.max(now, old ? (old.rev || 0) + 1 : 0), n, g, up: 0, b }) ? id : null; }
  rename(id, name) { const o = this.get(id); return !!o && this.write(Object.assign({}, o, { name, rev: Math.max(Date.now(), (o.rev || 0) + 1), up: 0 })); }
  remove(id, quiet) { try { this.s.removeItem(P + id); } catch (e) { return false; } this.all().delete(id); if (!quiet && this.on) this.on(id, 'del'); return true; }
  // 0.1と0.2の「保存1〜3」を一覧に移す（元のデータは残す）
  migrate(get, set) { if (get('libv')) return; let ok = true; for (let i = 1; i <= 3; i++) { const s = get('slot' + i); if (!s || this.get('slot' + i)) continue; try { const o = JSON.parse(s); if (!this.put({ id: 'slot' + i, name: `保存 ${i}`, b: s, n: +get('slotn' + i) || o.d.length, g: o.g.length, at: 0 })) ok = false; } catch (e) { /* 読めないものは移さない */ } } if (ok) set('libv', '1'); }
}
