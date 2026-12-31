// 設計図を上から見た絵と、倒した結果を出す：node tools/look.mjs [id…]
import { createCanvas } from '@napi-rs/canvas'; import fs from 'fs';
import { DESIGNS, make } from './designs.mjs'; import { Sim } from '../src/sim.js'; import { PALETTE } from '../src/view.js'; import { gimBox } from '../src/board.js'; import { domOverlap, Board } from '../src/board.js';
const run = b => { const s = new Sim(b), d = s.doms.find(q => q.src === b.start); s.push(d, d.nx, d.nz, 1.5); let t = 0; while (t < 150) { s.step(1 / 120); t += 1 / 120; if (s.finished) break; } return { s, t }; };
const ids = process.argv.slice(2), L = DESIGNS.filter(d => !ids.length || ids.includes(d.id)), S = ids.length && ids.length < 4 ? 12 : 6, W = 50 * S, H = 74 * S, N = Math.min(L.length, ids.length ? 4 : 7), c = createCanvas(N * (W + 8), Math.ceil(L.length / N) * (H + 26)), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
L.forEach((d, i) => {
  const b = make(d), n = b.doms.length, { s, t } = run(b), up = new Set(s.doms.filter(q => q.state === 0 && q.src).map(q => q.src)); let ov = 0; for (let j = 0; j < n; j++) for (let k = j + 1; k < n; k++) if (domOverlap(b.doms[j], b.doms[k], -0.02)) ov++;
  const b2 = make(d); for (const g of b2.guides) { b2.beginStroke({ x: g[0][0], z: g[0][1] }, 7); for (const q of g.slice(1)) b2.strokeTo({ x: q[0], z: q[1] }); const l = g[g.length - 1]; b2.endStroke({ x: l[0], z: l[1] }); } const r2 = run(b2), up2 = r2.s.doms.filter(q => q.state === 0), g2 = r2.s.gims.filter(g => g.t < 0).length, g1 = s.gims.filter(g => g.t < 0).length;
  const out = b.doms.filter(q => Math.abs(q.x) > (d.up ? 24.6 : 24.4) || Math.abs(q.z) > (d.up ? 24.6 : 36.4)).length;
  console.log(d.id.padEnd(10), `${n}個 仕掛け${b.gims.length} ${t.toFixed(0)}秒 残り${up.size}(仕掛け${g1}) 重なり${ov} はみ出し${out} ｜つぎ足し後 ${b2.doms.length}個 ${r2.t.toFixed(0)}秒 残り${up2.length}(仕掛け${g2})`, up2.slice(0, 3).map(q => q.x.toFixed(0) + ',' + q.z.toFixed(0)).join(' '));
  const ox = (i % N) * (W + 8), oy = Math.floor(i / N) * (H + 26); x.save(); x.beginPath(); x.rect(ox, oy, W, H); x.clip(); x.fillStyle = '#e8dcc0'; x.fillRect(ox, oy, W, H); x.translate(ox + W / 2, oy + H / 2); x.scale(S, S);
  if (d.up) { x.strokeStyle = '#d5c7a5'; x.lineWidth = 0.1; x.strokeRect(-25, -25, 50, 50); }
  for (const g of b.gims) { const q = gimBox(g); x.save(); x.translate(q.x, q.z); x.rotate(q.yaw); x.fillStyle = 'rgba(80,80,110,.35)'; x.fillRect(-q.hx, -q.hz, q.hx * 2, q.hz * 2); x.fillStyle = '#334'; x.font = '1.6px sans-serif'; x.fillText(g.type, -q.hx + 0.2, 0.4); x.restore(); }
  for (const q of b.doms) { const sn = Math.sin(q.yaw), cs = Math.cos(q.yaw), k = q.col; x.strokeStyle = k >= 100 ? `hsl(${((k - 100) % 48) * 7.5},78%,48%)` : '#' + PALETTE[k].toString(16).padStart(6, '0'); x.lineWidth = 0.4; x.beginPath(); x.moveTo(q.x + sn * 0.6, q.z - cs * 0.6); x.lineTo(q.x - sn * 0.6, q.z + cs * 0.6); x.stroke(); if (up.has(q)) { x.fillStyle = '#000'; x.beginPath(); x.arc(q.x, q.z, 0.2, 0, 7); x.fill(); } }
  x.fillStyle = '#19f'; for (const g of b.guides) for (let j = 0; j < g.length; j += 2) { x.beginPath(); x.arc(g[j][0], g[j][1], 0.22, 0, 7); x.fill(); } x.fillStyle = '#f00'; for (const q of up2) { x.beginPath(); x.arc(q.x, q.z, 0.3, 0, 7); x.fill(); }
  x.restore(); x.fillStyle = '#222'; x.font = '16px sans-serif'; x.fillText(d.name, ox + 4, oy + H + 18);
});
fs.mkdirSync('/tmp/look', { recursive: true }); fs.writeFileSync('/tmp/look/look.png', c.toBuffer('image/png'));
