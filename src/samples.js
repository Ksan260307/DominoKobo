// 見本の盤20個。中身は tools/designs.mjs から焼いた samples.data.js。ここからは読むだけで、書きかえない
import { DATA } from './samples.data.js';
const r3 = v => Math.round(v * 1000) / 1000;
export const SAMPLES = DATA.map(s => ({ id: s.id, name: s.name, hint: s.hint, up: s.up, wait: s.wait, count: s.c, gims: s.g.length, s }));
// 盤の文字列にする。turn：絵の見本を、横長の画面で上が上になる向きへ90度回す
const made = new Map();
export function sampleBoard(q, turn) {
  turn = !!(turn && q.up); const k = q.id + (turn ? 'w' : ''); if (made.has(k)) return made.get(k); const s = q.s, d = [], xy = (x, z) => turn ? [r3(z), r3(-x)] : [x, z], yw = y => turn ? r3(y - Math.PI / 2) : y;
  for (let i = 0; i < s.d.length; i += 7) { const [x, z] = xy(s.d[i] / 100, s.d[i + 1] / 100); d.push([x, z, yw(s.d[i + 2] / 1000), s.d[i + 3], s.d[i + 4], s.d[i + 5] / 100, s.d[i + 6]]); }
  const o = JSON.stringify({ v: 1, d, g: s.g.map(g => { const [x, z] = xy(g.x, g.z); return { t: g.t, x, z, y: yw(g.y), f: g.f, r: g.r, c: [] }; }), s: 0, sd: 1, n: s.n, rb: 0, u: { n: q.name, t: q.hint, p: s.p.map(p => p.map(e => xy(e[0], e[1]))) } });
  made.set(k, o); return o;
}
