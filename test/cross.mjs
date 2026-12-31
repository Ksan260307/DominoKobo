// 列を重ねたときの倒れ残りを数える：SRC=<srcのフォルダ> node test/cross.mjs [各回数] [種] [細かく出す数]
// 指でなぞるのと同じ道（beginStroke → strokeTo → endStroke）で並べ、それぞれの列の1枚目を順に押して、全部倒れるかを見る
import path from 'path'; import { pathToFileURL } from 'url';
const SRC = path.resolve(process.env.SRC || new URL('../src', import.meta.url).pathname), im = f => import(pathToFileURL(path.join(SRC, f)));
const { Board, domOverlap } = await im('board.js'), { Sim } = await im('sim.js');
const N = +process.argv[2] || 400, S0 = +process.argv[3] || 1, SHOW = +process.argv[4] || 0, C = Math.cos, S = Math.sin;
export const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const fit = p => p.map(([x, z]) => [Math.max(-23, Math.min(23, x)), Math.max(-35, Math.min(35, z))]);
// なめらかな線：向きがゆっくり変わる
const curve = (r, x, z, a, len, bend, o = []) => { let k = (r() - 0.5) * bend; const n = Math.round(len / 0.6); for (let i = 0; i <= n; i++) { o.push([x, z]); if (i % 12 === 11) k = (r() - 0.5) * bend; a += k * 0.6; x += C(a) * 0.6; z += S(a) * 0.6; } return o; };
const through = (r, px, pz, a, len, bend) => { const b = curve(r, px, pz, a + Math.PI, len, bend), f = curve(r, px, pz, a, len, bend); return fit([...b.reverse(), ...f.slice(1)]); };
const shake = (r, p, s) => p.map(([x, z]) => [x + (r() - 0.5) * s, z + (r() - 0.5) * s]);
export const KINDS = {
  'ふつうの2列を交差': r => { const a = r() * 6.28; return [through(r, 0, 0, a, 14, 0.12), through(r, (r() - 0.5) * 8, (r() - 0.5) * 8, a + 0.45 + r() * 2.24, 14, 0.12)]; },
  '浅い角度で交差': r => { const a = r() * 6.28; return [through(r, 0, 0, a, 15, 0.04), through(r, 0, 0, a + (r() < 0.5 ? 1 : -1) * (0.08 + r() * 0.45), 15, 0.04)]; },
  '3列を交差': r => { const a = r() * 6.28; return [0, 1, 2].map(k => through(r, (r() - 0.5) * 12, (r() - 0.5) * 12, a + k * 1.05 + (r() - 0.5) * 0.7, 14, 0.12)); },
  '列の途中から枝分かれ': r => { const a = r() * 6.28, m = through(r, 0, 0, a, 14, 0.08); return [m, fit(curve(r, (r() - 0.5) * 0.6, (r() - 0.5) * 0.6, a + (r() < 0.5 ? 1 : -1) * (0.5 + r() * 2), 14, 0.1))]; },
  '列の途中へ合流': r => { const a = r() * 6.28, m = through(r, 0, 0, a, 14, 0.08); return [m, fit(curve(r, (r() - 0.5) * 0.6, (r() - 0.5) * 0.6, a + (r() < 0.5 ? 1 : -1) * (0.5 + r() * 2), 14, 0.1)).reverse()]; },
  '一筆で輪をかく': r => { const a = r() * 6.28, R = 3 + r() * 5, o = []; let x = -C(a) * 14, z = -S(a) * 14; const d = r() < 0.5 ? 1 : -1; for (let i = 0; i < 20; i++) o.push([x += C(a) * 0.65, z += S(a) * 0.65]); let b = a; const n = Math.round(6.28 * R / 0.6), w = 0.9 + r() * 0.25; for (let i = 0; i < n * w; i++) { b += d * 6.28 / n; o.push([x += C(b) * 0.6, z += S(b) * 0.6]); } for (let i = 0; i < 22; i++) o.push([x += C(b) * 0.65, z += S(b) * 0.65]); return [fit(o)]; },
  '一筆でぐちゃぐちゃ': r => { let x = (r() - 0.5) * 20, z = (r() - 0.5) * 20, a = r() * 6.28; const o = [[x, z]]; for (let k = 0; k < 7; k++) { const tx = (r() - 0.5) * 26, tz = (r() - 0.5) * 26; for (let i = 0; i < 60; i++) { const w = Math.atan2(tz - z, tx - x); a += Math.atan2(S(w - a), C(w - a)) * 0.22; x += C(a) * 0.55; z += S(a) * 0.55; o.push([x, z]); if (Math.hypot(tx - x, tz - z) < 2) break; } } return [fit(o)]; },
};
export function build(strokes, r) { const b = new Board(); for (const p0 of strokes) { const p = shake(r, p0, 0.15), v = q => ({ x: q[0], z: q[1] }); b.beginStroke(v(p[0]), 0); for (const q of p.slice(1)) b.strokeTo(v(q)); b.endStroke(v(p[p.length - 1])); } return b; }
const BACK = !!process.env.BACK; // BACK=1：最後の1枚から逆向きに倒す
export function topple(b, order) {
  const s = new Sim(b), settle = () => { let t = 0; while (t < 60) { s.step(1 / 120); t += 1 / 120; if (s.quiet > 0.3) break; } return t; };
  let t = 0; for (const id of order) { const d = s.doms.filter(q => q.src && q.src.s === id).sort((p, q) => BACK ? q.src.o - p.src.o : p.src.o - q.src.o)[0], k = BACK ? -1 : 1; if (d && d.state === 0) s.push(d, d.nx * k, d.nz * k, 1.5); t += settle(); }
  return { s, t, up: s.doms.filter(d => d.state === 0) };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let shown = 0;
  for (const [name, f] of Object.entries(KINDS)) {
    let bad = 0, left = 0, tot = 0, over = 0, far = 0, bads = [];
    for (let i = 0; i < N; i++) {
      const r = rng(S0 * 100003 + i * 7919 + name.length * 31), b = build(f(r), r), ids = [...new Set(b.doms.map(d => d.s))], { up, s } = topple(b, ids); far += s.far || 0; tot += b.doms.length;
      let ov = 0; for (let j = 0; j < b.doms.length; j++) for (let k = j + 1; k < b.doms.length; k++) if (domOverlap(b.doms[j], b.doms[k], -0.02)) ov++; if (ov) over++;
      if (up.length) { bad++; left += up.length; bads.push(i); }
    }
    console.log(`${name}：倒れ残り ${bad}/${N}回（${left}/${tot}個）　板のめりこみ ${over}回　離れて伝わった ${far}か所`, SHOW ? bads.slice(0, SHOW).join(' ') : '');
  }
}
