// 見本の盤を、指だけで選んで開き、倒し、つぎ足し、残す：node test/pick.mjs <APK用のフォルダ> <ページのhtml> <phone|small|ipad|mini|low>
import { phone } from './phone.mjs'; import { SAMPLES } from '../src/samples.js';
const [,, A, P, name] = process.argv, C = { phone: { dir: A, w: 393, h: 873, dpr: 2, inset: [32, 0], seed: 3 }, small: { dir: A, w: 320, h: 568, dpr: 2, fps: 30, inset: [0, 0], seed: 5 }, ipad: { dir: P, w: 1180, h: 820, dpr: 1, seed: 7, inset: [24, 20] }, mini: { dir: P, w: 1133, h: 674, dpr: 1, seed: 9, inset: [0, 20] }, low: { dir: A, w: 844, h: 390, dpr: 1, seed: 11, inset: [0, 0] } };
let bad = 0, n = 0; const ok = (m, c, x = '') => { n++; if (!c) bad++; console.log((c ? 'ok   ' : 'NG   ') + name + ' ' + m, c ? '' : x); };
const p = await phone(C[name]), g = p.g(), T = async id => { await p.press(id); await p.run(0.1); }, has = id => g.btns.some(b => b.id === id);
const pick = async id => { await T('menu'); await T('m-samples'); await p.run(0.15); for (let k = 0; k < 6 && !has('s:' + id); k++) await T(k < 3 ? 'prev' : 'next'); await T('s:' + id); };
const finish = async () => { await T('たおす！'); for (let i = 0; i < 120 && !g.result; i++) await p.run(1); await p.run(1.2); };
const back = async () => { await T('ならべる'); await p.run(2); }; // 見る場所が編集の位置にもどるのを待つ
// 選ぶ画面：20個ぜんぶのボタンが画面の中にあり、重ならず、指で押せる大きさ
{ await T('menu'); await T('m-samples'); await p.run(0.3); const seen = new Set(); let pages = 0, small = 999, out = 0; g.smp = 0; while (1) { pages++; for (const b of g.btns) { small = Math.min(small, b.w, b.h); if (b.x < 0 || b.y < 0 || b.x + b.w > p.w || b.y + b.h > p.h) out++; if (b.id.startsWith('s:')) seen.add(b.id); } for (const a of g.btns) for (const b of g.btns) if (a !== b && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) out++; const at = g.menu.samples; if (!has('next')) break; await T('next'); if (g.menu.samples === at) break; } ok(`20個ならぶ（${pages}ページ）`, seen.size === 20, seen.size); ok('ボタンがはみ出さず、重ならない', !out, out); ok('ボタンが指で押せる大きさ', small >= 40, small); await T('close'); ok('×で閉じる', !g.menu); }
// 20個ぜんぶ：開く → 倒す → 青い点をなぞる → もう一度倒す
const before = g.board.serialize();
for (const q of SAMPLES) {
  await pick(q.id); ok(q.name + '：開く', !g.menu && g.board.guide && g.board.guide.n === q.name && g.sim.doms.length === q.count, [g.menu && Object.keys(g.menu), g.sim.doms.length, q.count]); await p.run(2.6); const dots = g.wait.length; ok(q.name + '：つぎ足す場所が出ている', dots > 0 && g.view.dots.visible && g.view.dots.count === dots, dots);
  await finish(); const left = g.result && g.sim.doms.filter(d => d.state === 0 && d.src).length; ok(q.name + '：倒す', left === q.wait, [left, q.wait]); await back();
  for (const path of g.board.guide.p) { const a = p.finger(), dx = (Math.sin(n) * 0.5), dz = (Math.cos(n * 1.7) * 0.5); await p.drag(path.map(e => p.at(e[0] + dx, e[1] + dz)), { speed: 350, a }); await p.run(0.15); }
  ok(q.name + '：点が消える', g.wait.length <= 2, g.wait.length); await finish(); const r = g.sim.doms.filter(d => d.state === 0 && d.src).length, gi = g.sim.gims.filter(e => e.t < 0).length; ok(q.name + '：つぎ足すと最後まで', r === 0 && gi === 0, [r, gi]); await back();
  // 1つ目だけ：いまの盤を開いたまま次へ行くと、たずねられる
  if (has('undo') && q !== SAMPLES[19]) { const now = g.board.serialize(); await pick(SAMPLES[19].id); ok(q.name + '：変えた盤は、たずねてから', !!(g.menu && g.menu.ask), ''); if (!g.menu) continue; await T('no'); ok(q.name + '：やめるで盤はそのまま', g.board.serialize() === now); if (g.menu) await T('close'); await pick(SAMPLES[19].id); await T('ok1'); await T('undo'); ok(q.name + '：もどすで元の盤', g.board.serialize() === now); await T('redo'); if (g.toast) await p.run(2.5); }
}
// 残す：見本の名前で保存。見本は一覧に入らず、変わらない
{ const lib = g.lib, N0 = lib.list().length; ok('見本は自分の一覧に入らない', !lib.list().some(o => SAMPLES.some(q => q.name === o.name)), lib.list().map(o => o.name)); await pick('smile'); if (g.menu) await T('ok1'); const was = g.board.serialize(); await p.run(2.6);
  await p.drag([p.at(-20, 20), p.at(-8, 22), p.at(4, 21)]); await p.run(0.2); await T('boards'); await T('new'); const f = p.field(); ok('名前をたずねる。初めの名前は見本の名前', g.menu && g.menu.name && (f ? f.value : g.menu.name.v) === 'にっこり', g.menu && g.menu.name && g.menu.name.v); await T('nameok'); await p.run(0.4); ok('自分の盤として残る', lib.list().length === N0 + 1 && lib.list().some(o => o.name === 'にっこり'), lib.list().map(o => o.name)); if (g.menu) await T('close');
  await pick('smile'); if (g.menu) await T('ok1'); ok('見本はもとのまま', g.board.serialize() === was); ok('開いただけの見本は、上書き先を持たない', !g.board.tag); await T('boards'); ok('一覧に「見本」のボタン', has('to-samples')); await T('new'); ok('2つ目は名前がずれる', (p.field() ? p.field().value : g.menu.name.v) === 'にっこり 2'); await T('no'); await T('to-samples'); ok('一覧から見本へ', g.menu && g.menu.samples !== undefined); await T('close');
  await T('menu'); await T('ぜんぶ消す'); await T('ok0'); ok('ぜんぶ消すと点も消える', !g.board.guide && !g.wait.length && !g.view.dots.visible || !g.wait.length); await p.run(0.2); ok('点がかくれる', !g.view.dots.visible); }
ok('エラーなし', !p.errs.length, p.errs.slice(0, 2)); console.log(`${name}: ${n - bad}/${n}`); process.exit(bad ? 1 : 0);
