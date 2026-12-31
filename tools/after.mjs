// つぎ足したあとの盤の拡大図：node tools/after.mjs id 回 ずれ x z 幅
import { createCanvas } from '@napi-rs/canvas'; import fs from 'fs'; const A = process.argv.slice(2); process.argv.length = 2;
const { SAMPLES, sampleBoard } = await import('../src/samples.js'), { Board, gimBox } = await import('../src/board.js'), { Sim } = await import('../src/sim.js'), { trace, run } = await import('../test/samples.lib.mjs');
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647, S = 700, jobs = []; for (let i = 0; i < A.length; i += 6) jobs.push(A.slice(i, i + 6)); const c = createCanvas(S * jobs.length, S), X = c.getContext('2d');
jobs.forEach(([id, k, j, cx, cz, w], n) => { const b = new Board(); b.load(sampleBoard(SAMPLES.find(q => q.id === id))); const G = b.guide.p, r = rng(+k * 7919 + 17), base = new Set(b.doms.map(d => d.x + ',' + d.z)); for (const g of G) trace(b, g, r, +k ? +j : 0); const { s } = run(b), up = new Set(s.doms.filter(d => d.state === 0).map(d => d.src));
  X.save(); X.beginPath(); X.rect(n * S, 0, S, S); X.clip(); X.fillStyle = n % 2 ? '#eee' : '#fff'; X.fillRect(n * S, 0, S, S); X.translate(n * S + S / 2, S / 2); X.scale(S / w, S / w); X.translate(-cx, -cz);
  for (const g of b.gims) { const q = gimBox(g); X.save(); X.translate(q.x, q.z); X.rotate(q.yaw); X.fillStyle = 'rgba(80,80,110,.3)'; X.fillRect(-q.hx, -q.hz, q.hx * 2, q.hz * 2); X.restore(); }
  for (const g of G) { X.strokeStyle = '#19f'; X.lineWidth = 0.08; X.beginPath(); g.forEach((q, i) => X[i ? 'lineTo' : 'moveTo'](q[0], q[1])); X.stroke(); }
  for (const d of b.doms) { X.save(); X.translate(d.x, d.z); X.rotate(d.yaw); X.fillStyle = up.has(d) ? '#e33' : base.has(d.x + ',' + d.z) ? '#444' : '#2a2'; X.fillRect(-0.18, -0.6, 0.36, 1.2); X.fillStyle = '#fc0'; X.fillRect(0.05, -0.1, 0.4, 0.2); X.restore(); } X.restore(); });
fs.writeFileSync('/tmp/look/after.png', c.toBuffer('image/png'));
