// 不具合の知らせが読める形で画面に出るか
import { phone } from './phone.mjs'; const dir = process.argv[2]; let bad = 0; const ok = (m, c) => { if (!c) bad++; console.log(c ? 'ok  ' : 'NG  ', m); };
const p = await phone({ dir }), m = p.D.getElementById('err'), f = p.g().frame; p.g().frame = () => { throw new Error('ためしの不具合'); }; await p.run(0.1); ok('1コマで失敗しても説明が出る', m.style.display === 'flex' && /ためしの不具合/.test(m.textContent) && /0\.\d/.test(m.textContent)); console.log(m.textContent);
p.g().frame = f.bind(p.g()); m.dispatchEvent(new p.W.Event('pointerdown')); await p.run(0.2); ok('さわると閉じて続けられる', m.style.display === 'none'); await p.press('仕掛け'); ok('閉じたあとボタンが効く', p.g().tool === 'gim'); process.exit(bad);
