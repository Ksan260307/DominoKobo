// 見本の盤の試験：設計どおり倒れるか、青い点をなぞると残りも全部倒れるか（なぞり方をずらして何度も）
// 使い方：node test/samples.mjs [ずらす回数] [ずれの大きさ]
import { SAMPLES, sampleBoard } from '../src/samples.js'; import { Board, domOverlap, gimBox } from '../src/board.js'; import { run, trace } from './samples.lib.mjs'; import { GIMMICKS } from '../src/gimmicks.js';
const N = +process.argv[2] || 40, J = process.argv[3] ? +process.argv[3] : 0.7; let bad = 0, all = 0, miss = 0; const star = new Set();
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
for (const S of SAMPLES) for (const turn of S.up ? [false, true] : [false]) {
  const s0 = sampleBoard(S, turn), b = new Board(); b.load(s0); if (b.serialize() !== s0) { bad++; console.log('NG 開いて書き出すと変わる', S.id); }
  const { s, t } = run(b), left = s.doms.filter(d => d.state === 0 && d.src).length, gl = s.gims.filter(g => g.t < 0).length; let ov = 0, out = 0; for (let i = 0; i < b.doms.length; i++) { const d = b.doms[i]; if (Math.abs(d.x) > 24.7 || Math.abs(d.z) > 36.7) out++; for (let j = i + 1; j < b.doms.length; j++) if (domOverlap(d, b.doms[j], -0.02)) ov++; }
  let gc = 0; for (const g of b.gims) { star.add(g.type); if (b.clash(g)) gc++; const q = gimBox(g); if (b.doms.some(d => Math.abs(Math.cos(q.yaw) * (d.x - q.x) + Math.sin(q.yaw) * (d.z - q.z)) < q.hx && Math.abs(-Math.sin(q.yaw) * (d.x - q.x) + Math.cos(q.yaw) * (d.z - q.z)) < q.hz)) gc++; }
  if (left !== S.wait || ov || out || gc) { bad++; console.log('NG', S.name, `残り${left}（設計${S.wait}） 重なり${ov} はみ出し${out} 仕掛けの重なり${gc}`); }
  let nb = 0, worst = 0; const ex = []; for (let k = 0; k < N; k++) { const r = rng(k * 7919 + 17), c = new Board(); c.load(s0); for (const g of c.guide.p) trace(c, g, r, k ? J : 0); if (process.env.DBG) globalThis.last = c; const e = run(c), u = e.s.doms.filter(d => d.state === 0).length + e.s.gims.filter(g => g.t < 0).length; all++; if (u) { nb++; worst = Math.max(worst, u); ex.push(k); if (!k) { bad++; console.log('NG 点の上をそのままなぞっても残る', S.name, u); } } }
  miss += nb; console.log(`${S.name}${turn ? '（横向き）' : ''}：${b.doms.length}個 仕掛け${b.gims.length} ${t.toFixed(0)}秒 待っている${left}個・仕掛け${gl}｜つぎ足すと残る回 ${nb}/${N}${nb ? `（最大${worst}個） ${ex.slice(0, 4)}` : ''}`);
}
const no = Object.keys(GIMMICKS).filter(k => !star.has(k)); if (no.length) { bad++; console.log('NG 出番のない仕掛け', no.join()); } if (SAMPLES.length !== 20) { bad++; console.log('NG 数', SAMPLES.length); }
console.log(`見本 ${SAMPLES.length}個　設計とのちがい ${bad}件　ずらしてなぞったとき残る ${miss}/${all}回`); process.exit(bad ? 1 : 0);
