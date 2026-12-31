// 全画面の試験（ページだけ）。使い方：node test/full.mjs <ページのhtml>
import { phone } from './phone.mjs'; import { cloudMock } from './db.mjs'; import fs from 'fs';
const page = process.argv[2], src = fs.readFileSync(page, 'utf8'); let bad = 0, n = 0; const ok = (m, c, x = '') => { n++; if (!c) bad++; console.log((c ? 'ok   ' : 'NG   ') + m, x); };
const sleep = t => new Promise(r => setTimeout(r, t)), T = async (p, id) => { await p.press(id); await sleep(12); await p.run(0.12); }, has = (p, id) => p.g().btns.some(b => b.id === id), quiet = p => !p.errs.length && p.D.getElementById('err').style.display !== 'flex', seg = (p, a, b) => [p.at(...a), p.at(...b)];
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.3 Safari/605.1.15'; fs.mkdirSync('/tmp/shots/full', { recursive: true });
for (const [name, fsm, w, h, W2, H2] of [['iPad横', 'ok', 1180, 750, 1180, 820], ['iPad縦', 'ok', 820, 1080, 820, 1180], ['iPad横・古い名前の命令', 'webkit', 1080, 740, 1080, 810], ['iPadの2画面', 'webkit', 507, 750, 507, 820], ['スマホ縦', 'ok', 360, 640, 360, 740]]) {
  const p = await phone({ dir: page, w, h, dpr: 1, inset: [0, 0], fsm, cover: false, ua: IPAD, cloud: cloudMock() }), g = p.g(), L = m => name + '：' + m; p.fs.grow = f => f ? p.setSize(W2, H2) : p.setSize(w, h);
  ok(L('ひらくと「さわってはじめる」が出る'), p.covered() && /さわってはじめる/.test(p.cover()), p.cover()); ok(L('さわる前は全画面を頼まない'), p.fs.asks === 0);
  p.tapEl('start'); await sleep(15); await p.run(1.2); ok(L('1回さわると全画面で始まる'), !!p.fs.el && !p.covered() && p.fs.asks === 1 && p.fs.late === 0); ok(L('全画面は画面の部品が全部入る大もとに頼む'), p.fs.el === p.D.documentElement); ok(L('大きさが合う'), g.w === W2 && g.h === H2 && g.wide === (W2 > H2));
  await p.run(0.2); ok(L('全画面の間、全画面ボタンは出さない'), !has(p, 'full')); ok(L('上の時計や電池にかからない'), g.inset.t >= 28 && g.btns.every(b => b.y >= 28)); p.draw.on = true; p.shot(`/tmp/shots/full/${w}x${h}_full.png`);
  for (let i = 0; i < 60 && g.hold; i++) { await p.run(0.05); await sleep(10); }
  g.board.clear(); g.changed(); await T(p, 'なぞる'); await p.drag(seg(p, [-15, 0], [15, 0])); const c = g.board.doms.length; ok(L('全画面でなぞれる'), c > 20 && Math.abs(g.board.doms.at(-1).z) < 1.5, c);
  for (const id of ['仕掛け', '消す', 'なぞる']) await T(p, id); await T(p, 'undo'); ok(L('全画面でもどす'), g.board.doms.length === 0); await T(p, 'redo'); ok(L('全画面でやり直す'), g.board.doms.length === c);
  await T(p, 'boards'); await T(p, 'new'); p.type('ぜんがめん'); { const y = g.btns.find(b => /ok|save/.test(b.id)); await T(p, y.id); } ok(L('全画面で保存'), g.lib.list().some(o => o.name === 'ぜんがめん'), g.lib.list().map(o => o.name).join()); if (g.menu) await T(p, 'close');
  { const s = g.board.serialize(); p.setSize(H2, W2); await p.run(0.4); ok(L('全画面のまま回せる'), g.w === H2 && g.board.serialize() === s && !!p.fs.el); await T(p, '仕掛け'); ok(L('回したあとボタンが効く'), g.tool === 'gim'); await T(p, 'なぞる'); p.setSize(W2, H2); await p.run(0.4); }
  // なぞる途中で全画面が終わる（iPadで指を下へ動かしたとき）
  const a = p.finger(), c1 = g.board.doms.length; a.down(...p.at(-10, 8)); p.frame(); for (let i = 1; i <= 12; i++) { a.move(...p.at(-10, 8 + i * 0.8)); p.frame(); } const mid = g.board.doms.length; p.fs.set(null); await sleep(5); p.frame(); a.up(); await p.run(1.2);
  ok(L('なぞる途中で終わっても、並べた分は残る'), mid > c1 && g.board.doms.length >= mid - 1, `${c1}→${mid}→${g.board.doms.length}`); ok(L('終わると「さわってつづける」が出る'), p.covered() && /さわってつづける/.test(p.cover()), p.cover()); ok(L('大きさがもどる'), g.w === w && g.h === h);
  const s = g.board.serialize(), at = p.W.localStorage.getItem('domino.auto'); ok(L('終わったとき盤は保存ずみ'), at === s); p.tapEl('start'); await sleep(15); await p.run(1.2); ok(L('1回さわると全画面にもどり、盤は同じ'), !!p.fs.el && !p.covered() && g.board.serialize() === s);
  await T(p, 'たおす！'); await p.run(0.5); p.fs.set(null); await p.run(0.3); p.tapEl('start'); await sleep(15); for (let i = 0; i < 80 && !g.result; i++) await p.run(0.25); ok(L('倒している途中で終わって戻っても、最後まで進む'), !!g.result && !!p.fs.el); await T(p, 'ならべる');
  p.fs.set(null); await p.run(1); p.tapEl('start-skip'); await sleep(15); await p.run(0.3); ok(L('「全画面にしないで遊ぶ」でそのまま遊べる'), !p.fs.el && !p.covered()); ok(L('小さなボタンが出る'), has(p, 'full')); p.shot(`/tmp/shots/full/${w}x${h}_small.png`);
  const k = p.fs.asks; await T(p, 'full'); await p.run(0.3); ok(L('小さなボタンで全画面になる'), !!p.fs.el && p.fs.asks === k + 1 && p.fs.late === 0 && !has(p, 'full')); p.fs.set(null); await p.run(1); p.tapEl('start-skip'); await p.run(0.2); await T(p, 'たおす！'); ok(L('倒す画面にも小さなボタン'), has(p, 'full')); await T(p, 'full'); ok(L('倒す画面からも全画面になる'), !!p.fs.el && g.mode === 'run'); await T(p, 'ならべる');
  ok(L('音が鳴る・エラーなし'), quiet(p) && p.sounds() > 0, p.errs[0] || '');
}
// 全画面を許さない場所（Claudeアプリの中など）でも、さわれば普通に始まる
for (const [name, fsm, asks, silent] of [['断られる', 'refuse', 1], ['返事がない', 'silent', 1, 1], ['初めから許可がない', 'off', 0], ['機能がない（iPhoneなど）', 'none', 0]]) {
  const p = await phone({ dir: page, w: 1180, h: 750, dpr: 1, inset: [0, 0], fsm, cover: false, ua: IPAD, cloud: cloudMock() }), g = p.g(), L = m => name + '：' + m; for (let i = 0; i < 60 && g.hold; i++) { await p.run(0.05); await sleep(10); }
  if (!asks) ok(L('できないことを1行で出す'), /全画面にできません/.test(p.cover()), p.cover()); p.tapEl('start'); await sleep(silent ? 2600 : 30); await p.run(0.3);
  ok(L('さわると普通に始まる'), !p.covered() && !p.fs.el && p.fs.asks === asks); if (asks) ok(L('できなかったことを画面に出す'), /全画面にできませんでした/.test(g.toast && g.toast.t), g.toast && g.toast.t); else ok(L('押しても何も起きないボタンは出さない'), !has(p, 'full'));
  if (asks) { ok(L('もう一度ためせる'), has(p, 'full')); g.toast = null; await T(p, 'full'); await sleep(silent ? 2600 : 30); await p.run(0.2); ok(L('2回断られたら理由を出してボタンを消す'), !has(p, 'full') && /できませんでした/.test(g.toast && g.toast.t)); }
  g.board.clear(); g.changed(); await T(p, 'なぞる'); await p.drag(seg(p, [-15, 0], [15, 0])); ok(L('盤で遊べる'), g.board.doms.length > 20); await T(p, 'たおす！'); for (let i = 0; i < 80 && !g.result; i++) await p.run(0.25); ok(L('最後まで倒れる・エラーなし'), !!g.result && g.result.n === g.result.all && quiet(p), p.errs[0] || '');
}
{ const p = await phone({ dir: page, w: 1180, h: 750, dpr: 1, inset: [0, 0], fsm: 'ok', cover: false, ua: 'Mozilla/5.0 (Linux; Android 14) Chrome/130.0.0.0' }); p.fs.grow = f => p.setSize(1180, f ? 820 : 750); p.tapEl('start'); await sleep(15); await p.run(1); ok('Android・パソコンでは上をあけない', !!p.fs.el && p.g().inset.t === 0, p.g().inset.t); }
for (const [w, h] of [[1366, 950], [1180, 750], [1024, 640], [1180, 480], [844, 390], [820, 1080], [507, 750], [390, 844], [320, 568]]) { // 小さなボタンが、ほかのボタンに重ならず、画面の中にあるか
  const p = await phone({ dir: page, w, h, dpr: 1, inset: [0, 20], fsm: 'ok', cover: false }), g = p.g(), r = [], chk = m => { const f = g.btns.find(b => b.id === 'full'); if (!f) { r.push(m + ':ない'); return; } if (f.x < 0 || f.y < 0 || f.x + f.w > g.w || f.y + f.h > g.h) r.push(m + ':外'); for (const b of g.btns) if (b !== f && b.x < f.x + f.w && f.x < b.x + b.w && b.y < f.y + f.h && f.y < b.y + b.h) r.push(m + ':' + b.id); };
  p.fs.asks = 0; p.tapEl('start'); await sleep(12); p.fs.set(null); p.tapEl('start-skip'); await p.run(0.2); for (const t of ['なぞる', '仕掛け', '消す']) { await T(p, t); chk(t); } await T(p, 'たおす！'); chk('倒す'); ok(`${w}×${h}：小さなボタンが重ならず画面の中にある`, !r.length, r.join(' ')); }
ok('外へ出るリンクや移動がない', !/<a[\s>]|window\.open|location\.(href|assign|replace)|target=.?_blank/.test(src.replace(/<!--[\s\S]*?-->/g, '')));
console.log(`全画面：${n}項目 ${bad ? '失敗' + bad : 'すべて合格'}`); process.exit(bad ? 1 : 0);
