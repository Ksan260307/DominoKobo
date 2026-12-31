import { start } from './env.mjs'; import { ORDER, GIMMICKS, RANGES } from '../src/gimmicks.js'; import { inPort, outPort } from '../src/board.js';
const OUT = process.env.OUT || '/tmp/shots'; import fs from 'fs'; fs.mkdirSync(OUT, { recursive: true });
let bad = 0; const ok = (c, m, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'NG  ', m, x); };
const e = start({ dpr: 1 }), { g } = e;
const reset = () => { if (g.mode === 'run') g.edit(); g.menu = null; g.board.clear(); g.board.hist = []; g.board.redoS = []; g.fresh = null; g.tool = 'draw'; g.sel = null; g.after(''); g.toast = null; e.run(0.6); };
const W = (pts) => pts.map(p => e.at(p[0], p[1])); const seg = (a, b, n = 30) => Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
const go = (max = 60) => { e.press('たおす！'); let t = 0; while (!g.result && t < max) { e.run(0.25); t += 0.25; } return `${g.sim.fallen}/${g.sim.doms.length} ${t}s`; };
const all = () => g.sim.fallen === g.sim.doms.length && g.sim.doms.length > 0;
const SEC = process.argv[2] || 'all', on = k => SEC === 'all' || SEC === k; let r;
if (on('trace')) {
// なぞる
reset(); e.trace(W(seg([-20, 0], [20, 0]))); r = go(); ok(all(), '直線', r);
reset(); e.trace(W(Array.from({ length: 80 }, (_, i) => [18 * Math.cos(i / 14), 20 * Math.sin(i / 28)]))); r = go(); ok(all(), '曲線', r); e.shot(OUT + '/curve.png');
reset(); e.trace(W(seg([-1, 0], [1.2, 0], 5))); r = go(); ok(all(), 'とても短い列', r);
reset(); e.tap(...e.at(0, 0)); ok(g.board.doms.length === 0, '1回さわっただけでは置かない');
reset(); { const p = []; for (let k = 0; k < 25; k++) { const z = -34 + k * 2.8, d = k % 2 ? 1 : -1; for (let i = 0; i <= 20; i++) p.push([-d * -22 + d * -44 * i / 20 * 1, z]); } e.trace(W(p)); } var long = g.board.doms.length; e.shot(OUT + '/long.png'); r = go(200); ok(all(), 'とても長い列', long + '個 ' + r);
reset(); e.trace(W(seg([-18, 0], [18, 0]))); e.trace(W(seg([0, -20], [0, 20]))); e.shot(OUT + '/cross.png'); e.press('たおす！'); e.run(5); var f1 = g.sim.fallen; { const d = g.sim.doms.find(q => q.src.s === Math.max(...g.board.doms.map(w => w.s)) && q.state === 0 && q.src.o === 0); g.follow = false; e.run(1); g.result = null; const p = g.view.toScreen(d.x, 1.2, d.z); e.tap(p.x, p.y); } e.run(5); ok(all(), '交差：片方ずつ倒して両方倒れきる', f1 + ' → ' + g.sim.fallen + '/' + g.sim.doms.length); g.follow = true;
reset(); e.trace(W(seg([-18, 0], [18, 0]))); e.trace(W(seg([4, 0], [12, 18]))); r = go(); ok(all(), '枝分かれ', r);
reset(); g.down(90, 200, 400); for (let i = 0; i < 6; i++) { g.move(90, 200 + i, 380 - i * 9); } g.move(90, 220, 300); var mid = g.board.doms.length; g.down(91, 100, 500); g.move(91, 60, 540); g.up(91, 60, 540); g.up(90, 220, 300); ok(mid > 0 && g.board.doms.length === 0, '指2本でなぞりかけを取り消し', mid + '→' + g.board.doms.length);
}
if (on('gim')) {
// 仕掛けを1つずつ：列の上へ引っぱって置く
for (const t of ORDER) for (const mode of ['列の上に置く', '先に置いてなぞる']) {
  reset(); const y = 4;
  const drag = (x, z) => { e.press('仕掛け'); const b = g.btns.find(q => q.id === 'g' + t), i = 77, p = e.at(x, z); g.down(i, b.x + 20, b.y + 20); for (let k = 1; k <= 12; k++) g.move(i, b.x + 20 + (p[0] - b.x - 20) * k / 12, b.y + 20 + (p[1] + 50 - b.y - 20) * k / 12); g.up(i, p[0], p[1] + 50); g.frame(0.01); };
  if (mode === '列の上に置く') { e.trace(W(seg([-22, y], [22, y]))); drag(-2, y); } else { drag(-2, y); e.press('できた'); e.press('なぞる'); e.trace(W(seg([-22, y], [22, y]))); }
  const q = g.board.gims[0], o = outPort(q);
  if (t === 'hammer') { e.press('なぞる'); e.trace(W(seg([o.x, o.z + 0.6], [o.x, o.z + 16]))); }
  g.sel = q; g.tool = 'gim'; if (mode === '列の上に置く') { e.shot(`${OUT}/g_${t}_a.png`); } g.sel = null;
  r = go(); const after = g.sim.doms.filter(d => d.src && d.x * 1 > q.x + 5 && Math.abs(d.z - y) < 2), side = g.sim.doms.filter(d => d.src && d.z > y + 2);
  const trig = g.sim.gims[0].t >= 0, pass = t === 'firework' ? trig : t === 'hammer' ? side.length > 5 && side.every(d => d.state) : t === 'cannon' ? after.some(d => d.state) : after.length > 5 && after.every(d => d.state);
  ok(trig && pass, `${GIMMICKS[t].name}（${mode}）`, r);
}
// 大砲の距離・ハンマーの反対・回転
for (const k of [0, 1, 2]) { reset(); const c = g.board.addGim('cannon', -16, 0, 0); c.range = RANGES[k]; g.changed(); e.trace(W(seg([-16 + RANGES[k], 0], [22, 0]))); g.board.start = null; e.trace(W(seg([-24, 0], [-19.5, 0]))); g.board.start = g.board.doms.at(-1) && g.board.row(g.board.doms.at(-1).s)[0]; r = go(); ok(all(), '大砲の距離 ' + RANGES[k], r); }
{ reset(); const c = g.board.addGim('hammer', 0, 0, 0); g.changed(); g.tool = 'gim'; g.sel = c; e.press('flip'); const o = outPort(c); e.press('できた'); e.press('なぞる'); e.trace(W(seg([-18, 0], [-2.7, 0]))); e.trace(W(seg([o.x, o.z - 0.6], [o.x, -20]))); r = go(); ok(all(), 'ハンマー左右反対', r); }
}
if (on('turn')) {
{ let n = 0, m = 0; for (const t of ORDER) for (let k = 0; k < 24; k++) { reset(); const a = k * Math.PI / 12, q = g.board.addGim(t, 0, 0, a); g.board.settle(q, false); const i = inPort(q); g.changed(); e.trace(W(seg([i.x - Math.cos(a) * 9, i.z - Math.sin(a) * 9], [i.x, i.z]))); const o = outPort(q); if (o) e.trace(W(seg([o.x + Math.cos(o.yaw) * 0.5, o.z + Math.sin(o.yaw) * 0.5], [o.x + Math.cos(o.yaw) * 9, o.z + Math.sin(o.yaw) * 9]))); g.go(); let u = 0; while (!g.result && u < 30) { e.run(0.25); u += 0.25; } m++; if (all()) n++; else console.log('   ', t, k * 15 + '度', g.sim.fallen + '/' + g.sim.doms.length); } ok(n === m, '仕掛け10個×24方向', n + '/' + m); }
}
if (on('save')) {
// もどす・保存
reset(); e.trace(W(seg([-18, 0], [18, 0]))); const s1 = g.board.serialize(); e.trace(W(seg([0, -20], [0, 20]))); g.addAt('bell'); g.undo(); g.undo(); ok(g.board.serialize().replace(/"n":\d+|"rb":\d+/g, '') === s1.replace(/"n":\d+|"rb":\d+/g, ''), '1手もどす ×2');
{ g.addAt('gate'); const a = g.board.serialize(); e.press('boards'); e.press('new'); e.press('nameok'); g.menu = null; g.board.clear(); g.changed(); e.press('boards'); e.press(g.btns.find(b => b.id.startsWith('open:')).id); ok(g.board.serialize() === a, '保存して開く'); const e2 = start({ dpr: 1, store: e.store }); ok(e2.g.board.serialize() === a, '開き直しても続きから'); }
{ e.store.set('domino.auto', '{こわれた'); const e3 = start({ dpr: 1, store: e.store }); ok(e3.g.board.gims.length === 10, '保存がこわれていても見本で始まる'); }
{ const n = g.board.doms.length; g.board.lift(g.board.gims[0]); const back = g.board.doms.length; g.board.settle(g.board.gims[0], false); ok(g.board.doms.length === n, '仕掛けを持ち上げて戻すと列が元どおり', n + '→' + back + '→' + g.board.doms.length); }
reset(); g.go(); ok(g.mode === 'edit' && g.toast, '何もないとき「たおす」は案内だけ'); 
{ sampleRun(); function sampleRun() { reset(); g.menu = 'main'; e.press('m-samples'); for (let k = 0; k < 3 && !g.btns.some(b => b.id === 's:all'); k++) e.press('next'); e.press('s:all'); if (g.menu) e.press('ok1'); g.board.doms = g.board.doms.filter(d => d.s !== g.board.doms[g.board.doms.length - 1].s); g.board.gims = g.board.gims.slice(0, 10); g.changed(); r = go(80); ok(all() && g.sim.gims.every(q => q.t >= 0), '見本コース', r); e.press('もう一度'); let u = 0; while (!g.result && u < 80) { e.run(0.25); u += 0.25; } ok(all(), '見本をもう一度', u + 's'); e.press('ならべる'); ok(g.mode === 'edit' && g.sim.doms.every(d => !d.state), '並べ直し'); } }
}
ok(e.gl.getError() === 0, 'WebGLエラーなし'); console.log(bad ? `失敗 ${bad}` : 'すべて合格'); process.exit(bad ? 1 : 0);
