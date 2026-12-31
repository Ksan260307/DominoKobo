// 設計図（designs.mjs）を src/samples.data.js に焼く：node tools/bake.mjs
import fs from 'fs'; import { DESIGNS, make } from './designs.mjs'; import { Sim } from '../src/sim.js';
const r2 = v => Math.round(v * 100), L = DESIGNS.map(d => {
  const b = make(d), s = new Sim(b), q = s.doms.find(e => e.src === b.start); s.push(q, q.nx, q.nz, 1.5); for (let t = 0; t < 150 && !s.finished; t += 1 / 120) s.step(1 / 120);
  const o = JSON.parse(b.serialize());
  return { id: d.id, name: d.name, hint: d.hint, up: d.up || 0, wait: s.doms.filter(e => e.state === 0 && e.src).length, n: b.sid, c: s.doms.length, d: o.d.flatMap(e => [r2(e[0]), r2(e[1]), Math.round(e[2] * 1000), e[3], e[4], Math.round(e[5] * 100), e[6]]), g: o.g.map(e => ({ t: e.t, x: e.x, z: e.z, y: e.y, f: e.f, r: e.r, c: [] })), p: b.guides.map(g => g.filter((_, i) => i % 2 === 0 || i === g.length - 1).map(e => [r2(e[0]) / 100, r2(e[1]) / 100])) };
});
fs.writeFileSync(new URL('../src/samples.data.js', import.meta.url), '// tools/bake.mjs が作る。手で直さない\nexport const DATA = ' + JSON.stringify(L) + ';\n'); console.log(L.length + '個', fs.statSync(new URL('../src/samples.data.js', import.meta.url)).size + 'バイト');
