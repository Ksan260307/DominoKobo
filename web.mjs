import fs from 'fs'; const [,, js, out] = process.argv; let h = fs.readFileSync(new URL('src/index.html', import.meta.url), 'utf8'); const code = fs.readFileSync(js, 'utf8').replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const about = 'ドミノ倒しの3Dゲームです。盤を指でなぞるとドミノの列が並び、鐘やシーソー、大砲など10種類の仕掛けを置いて、最後まで倒して楽しみます。作った盤は名前をつけて保存し、あとで開けます。明るい木の盤に虹色のドミノが並ぶ見た目で、iPadの横向きにもスマホの縦向きにも合います。Domino toppling sandbox game.';
h = h.replace('<!doctype html>', '<!DOCTYPE html>').replace('</title>', `</title>\n<meta name="claude:search" content="${about}">\n<meta name="apple-mobile-web-app-capable" content="yes">`).replace('<script src="game.js"></script>', () => `<script>${code}</script>`);
const lic = fs.readFileSync(new URL('app/licenses.txt', import.meta.url), 'utf8').replace(/--+/g, '—'); h = h.replace('</head>', `<!--\n${lic}\n--></head>`);
if (/src="game\.js"/.test(h) || !h.includes('claude:search')) throw new Error('組み立てに失敗'); fs.writeFileSync(out, h);
