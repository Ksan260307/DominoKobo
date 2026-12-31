// 見本20個を、ゲームの画面（3D）で開いて1枚の絵にまとめる：node tools/sheet.mjs <page.html> <out.png>
import { phone } from '../test/phone.mjs'; import { createCanvas, loadImage } from '@napi-rs/canvas'; import fs from 'fs';
const [,, page, out] = process.argv, p = await phone({ dir: page, w: 1180, h: 820, dpr: 1 }), g = p.g(); await p.run(0.5); fs.mkdirSync('/tmp/shots/s', { recursive: true }); const names = []; let slow = 0;
await p.press('menu'); await p.press('m-samples'); await p.run(0.3); const pages = () => g.btns.filter(b => /^s:/.test(b.id)).map(b => b.id); let ids = pages(); while (g.btns.some(b => b.id === 'next') && ids.length < 20) { await p.press('next'); await p.run(0.3); const more = pages(); if (ids.includes(more[0])) break; ids = ids.concat(more); }
await p.press('close');
for (const id of ids) {
  await p.press('menu'); await p.press('m-samples'); await p.run(0.3); if (!g.btns.some(b => b.id === id)) { await p.press(g.menu.samples ? 'prev' : 'next'); await p.run(0.3); }
  const t = performance.now(); await p.press(id); slow = Math.max(slow, performance.now() - t); await p.run(3); names.push(g.board.guide.n); p.shot(`/tmp/shots/s/${id.slice(2)}.png`);
}
console.log(ids.length, '開くのにかかった時間の最大', slow.toFixed(0), 'ms', p.errs);
const side = g.side().x, S = 0.5, cw = Math.round(side * S), ch = 820 * S, col = 4, c = createCanvas(col * (cw + 12) + 12, 5 * (ch + 40) + 12), x = c.getContext('2d'); x.fillStyle = '#faf7f0'; x.fillRect(0, 0, c.width, c.height);
for (let i = 0; i < ids.length; i++) { const im = await loadImage(`/tmp/shots/s/${ids[i].slice(2)}.png`), X = 12 + (i % col) * (cw + 12), Y = 12 + Math.floor(i / col) * (ch + 40); x.drawImage(im, 0, 0, side, 820, X, Y, cw, ch); x.fillStyle = '#26304f'; x.font = '700 22px "Noto Sans CJK JP"'; x.textAlign = 'center'; x.fillText(names[i], X + cw / 2, Y + ch + 27); }
fs.writeFileSync(out, c.toBuffer('image/png'));
