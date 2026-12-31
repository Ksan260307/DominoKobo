// claude.ai の置き場（db と user）のまね。説明書にある決まりだけを写した：パスの数、256KB、読んだものは変えられない、最初は手元の写し(fromCache)が来ることがある、など
export function cloudMock({ docs = new Map(), uid = 'u_test', delay = 30, mode = 'ok' } = {}) {
  const subs = new Set(), log = [], later = f => new Promise((res, rej) => setTimeout(() => { try { res(f()); } catch (e) { rej(e); } }, delay)), E = c => Object.assign(new Error(c), { code: c }), st = { mode, fail: null };
  const deep = o => { if (o && typeof o === 'object') { Object.values(o).forEach(deep); Object.freeze(o); } return o; };
  const snap = (col, fromCache = false) => ({ metadata: { fromCache, hasPendingWrites: false }, docs: fromCache ? [] : [...docs].filter(([p]) => p.startsWith(col + '/') && !p.slice(col.length + 1).includes('/')).map(([p, v]) => ({ id: p.slice(col.length + 1), exists: true, data: () => deep(JSON.parse(v)), metadata: { fromCache: false, hasPendingWrites: false } })) });
  const tell = () => { for (const s of subs) setTimeout(() => subs.has(s) && s.next(snap(s.col)), delay); };
  const seg = (p, odd) => { const a = p.split('/'); if ((a.length % 2 === 1) !== odd || a.some(q => !/^[\w\-.~:@+]+$/.test(q))) throw new TypeError('path ' + p); return p; };
  const doc = p => { seg(p, false); return { set: d => later(() => { if (st.fail) throw E(st.fail); const j = JSON.stringify(d); if (!d || Array.isArray(d) || j.length > 256 * 1024 || !p.startsWith(`data/users/${uid}/`)) throw E('invalid_argument'); docs.set(p, j); log.push(['set', p]); tell(); }), delete: () => later(() => { if (st.fail) throw E(st.fail); docs.delete(p); log.push(['del', p]); tell(); }) }; };
  const db = { doc, collection: c => { seg(c, true); return { doc: i => doc(c + '/' + i), onSnapshot: (next, error) => { const s = { col: c, next, error }; subs.add(s); setTimeout(() => { if (st.mode === 'dead') return error(E('revoked')); next(snap(c, true)); setTimeout(() => next(snap(c)), delay); }, delay); return () => subs.delete(s); } }; } };
  return { docs, log, st, tell, use: n => st.mode === 'null' ? Promise.resolve(null) : st.mode === 'never' ? new Promise(() => {}) : later(() => n === 'db' ? db : n === 'user' ? { id: async () => uid } : null) };
}
