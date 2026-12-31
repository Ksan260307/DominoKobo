import { Turtle } from './board.js';
// 10個の仕掛けを全部通る見本コース
export function sample(b) {
  b.clear(); b.rb = 0;
  const t = new Turtle(b, -20, 32.5, 0, 0);
  t.line(7.7).gim('bell').line(5.5).gim('slope').line(5.5).arc(4.2, -180);
  t.line(2.2).gim('seesaw').line(4.4).gim('bridge').line(5.5).arc(4.2, 180);
  t.line(3.3).gim('gate').line(3.3).gim('elevator').line(7.7).arc(4.2, -180);
  t.line(4.4).gim('cannon', { range: 14 }); t.x = t.last.x - 13.6; t.z = t.last.z; t.jump(0);
  t.line(5.5).arc(4.2, 180);
  t.line(3.3).gim('fan').jump(5).line(4.4).gim('hammer', { flip: true });
  t.line(11);
  for (const r of [11, 11, 10, 9.4, 8, 7.4, 6]) t.arc(r, -90);
  t.arc(4, -60).gim('firework');
  b.start = b.doms[0]; b.startDir = 1;
}
