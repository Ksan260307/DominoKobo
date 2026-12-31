// 見本の盤20個の設計図。node tools/bake.mjs で src/samples.data.js に焼く。
// 座標は x：右、z：手前（下）。角度は 0=右、90=下、-90=上。盤は x±25、z±37。
// up:1 は絵の見本。横長の画面でも上が上になるよう90度回して開くので、x も z も ±24 に収める。
import { Board, Turtle } from '../src/board.js';
import { STEP } from '../src/sim.js';
import { sample } from '../src/sample.js';
const R = 1, O = 2, Y = 3, G = 4, B = 5, V = 6, W = 7, K = 8, rad = Math.PI / 180, C = a => Math.cos(a * rad), S = a => Math.sin(a * rad);
// 点を通るなめらかな線
export const smooth = (p, step = 0.5) => { const o = []; for (let i = 0; i < p.length - 1; i++) { const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c, n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step)); for (let k = 0; k < n; k++) { const t = k / n, f = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); o.push([f(0), f(1)]); } } o.push(p[p.length - 1]); return o; };
const ring = (x, z, r, a0, a1, n = 0) => { const L = Math.abs(a1 - a0) * rad * r, m = n || Math.max(4, Math.round(L / 0.6)), o = []; for (let i = 0; i <= m; i++) { const a = a0 + (a1 - a0) * i / m; o.push([x + C(a) * r, z + S(a) * r]); } return o; };
const spiral = (x, z, r0, r1, a0, a1) => { const o = [], L = Math.abs(a1 - a0) * rad * (r0 + r1) / 2, m = Math.round(L / 0.5); for (let i = 0; i <= m; i++) { const u = i / m, a = a0 + (a1 - a0) * u, r = r0 + (r1 - r0) * u; o.push([x + C(a) * r, z + S(a) * r]); } return o; };
class Plan extends Board {
  constructor() { super(); this.guides = []; }
  at(x, z, deg, col) { return new Turtle(this, x, z, deg * rad, col); }
  draw(pts, col = 0, raw) { const p = raw ? pts : smooth(pts); this.beginStroke({ x: p[0][0], z: p[0][1] }, col); for (const q of p.slice(1)) this.strokeTo({ x: q[0], z: q[1] }); const l = p[p.length - 1]; this.endStroke({ x: l[0], z: l[1] }); return this; }
  // つぎ足せる場所（青い点の道）
  add(...pts) { this.guides.push(smooth(pts, 0.4)); return this; }
  // 三角形に広がるドミノ。先頭の1枚から n 段。col(段, 横) で色
  fan(x, z, deg, n, col, dz = 1.3, dx = 1.36, max = 99) { for (let k = 0; k < n; k++) { const m = Math.min(k + 1, max), sh = k + 1 > max && (k + 1 - max) % 2 ? 0.5 : 0; for (let i = 0; i < m; i++) { const u = (i - (m - 1) / 2) * dx + sh * dx / 2 * ((k % 4) < 2 ? 1 : 1), f = k * dz; this.doms.push({ x: x + C(deg) * f - S(deg) * u, z: z + S(deg) * f + C(deg) * u, yaw: deg * rad, col: this.color(col(k, i, m)), s: this.sid++, o: 0, conn: null }); } } return this; }
}
export const DESIGNS = [
  { id: 'rainbow', name: 'にじの道', hint: '道の先を、すきなだけのばそう', f(b) {
    const t = b.at(-17, 32, 0, 0); t.line(33).arc(4.5, -180).line(33).arc(4.5, 180).line(33).arc(4.5, -180).line(16.5);
    b.add([-1, 5], [-9, 5], [-18, 3], [-19, -3], [-12, -7], [0, -8], [13, -10], [18, -17], [11, -23], [0, -24]);
  } },
  { id: 'fireworks', name: '花火まつり', hint: '枝をのばすと、花火がふえるよ', f(b) {
    b.at(0, 33, -90, Y).line(26.4);
    b.draw([[0, 20], [-2, 13], [-9, 5], [-16, -5]], O); b.draw([[0, 20], [2, 13], [9, 5], [16, -5]], O);
    b.at(0, 6.6, -90, Y).line(28.6).gim('firework'); b.at(-16.6, -6.2, -118, O).gim('firework'); b.at(16.6, -6.2, -62, O).gim('firework');
    b.at(-9, -20, -110, V).line(4.4).gim('firework'); b.at(9, -20, -70, V).line(4.4).gim('firework');
    b.add([0, -4], [-1, -9], [-6, -14], [-8.6, -18.8]); b.add([0, -4], [1, -9], [6, -14], [8.6, -18.8]);
  } },
  { id: 'bells', name: '鐘のなる道', hint: '2本の道をつなぐと、鐘が8回なるよ', f(b) {
    const t = b.at(-21, 22, 0, Y); for (let i = 0; i < 4; i++) t.line(5.5).gim('bell'); t.line(4.4);
    const u = b.at(14, 3, 180, O); for (let i = 0; i < 4; i++) u.line(4.4).gim('bell'); u.arc(6, 180).line(5.5).arc(6, 100);
    b.add([14, 22], [20, 20.6], [22.6, 13], [20.6, 5], [15.2, 3]);
  } },
  { id: 'seesaw', name: 'シーソーぐるぐる', hint: 'まん中のシーソーへ、道をつなごう', f(b) {
    const t = b.at(-14, 20, 0, R); for (const [c, l] of [[R, 5.5], [O, 9.9], [B, 5.5], [G, 6.6]]) { t.col = c; t.line(l).gim('seesaw').line(l).arc(5, -90); }
    b.at(-6, 2, 0, V).gim('seesaw').line(3.3).arc(3.4, -300);
    b.add([t.x - 0.8, t.z], [t.x + 2.4, t.z - 0.4], [t.x + 4.6, t.z - 3.6], [t.x + 3, t.z - 7.4], [-11, 5], [-10, 2.6], [-6.8, 2]);
  } },
  { id: 'race', name: 'ボール坂レース', hint: 'まん中のコースも、つないで走らせよう', f(b) {
    b.at(0, 35, -90, W).line(4.4); b.draw([[0, 32], [-3, 28.5], [-10, 27.5], [-15, 24.5], [-15.4, 21]], R); b.draw([[0, 32], [3, 28.5], [10, 27.5], [15, 24.5], [15.4, 21]], B);
    for (const [x, c] of [[-15.4, R], [15.4, B]]) b.at(x, 20, -90, c).gim('slope').line(5.5).gim('slope').line(5.5).gim('bell').line(5.5);
    b.at(0, 20, -90, Y).gim('slope').line(5.5).gim('slope').line(5.5).gim('firework');
    b.add([0, 31], [0, 21]);
  } },
  { id: 'river', name: '川とはね橋', hint: '川にも道をつなぐと、水がながれるよ', f(b) {
    const t = b.at(-15, 35, -90, O); t.line(13.2).gim('bridge').line(14.3).arc(6, 90).line(5.5).gim('bridge').line(5.5).arc(6, 90).line(2.2);
    const w = []; for (let i = 0; i <= 40; i++) w.push([20 - i * 0.7, 7 + S(i * 36) * 0.9]);
    b.draw([...w, [-10.6, 8.6], [-10.6, 10.6], [-8.6, 11.8], ...w.slice(0, 39).reverse().map(q => [q[0], q[1] + 5]), [21.6, 13.6], [21.6, 15.6], [20, 17], ...w.slice(1).map(q => [q[0], q[1] + 10])], B);
    b.add([t.x, t.z - 1], [t.x + 0.4, t.z + 2], [22, 2], [22.6, 5.4], [20.6, 7]);
  } },
  { id: 'bowling', name: 'ボウリング', hint: '上をまわって、2つめのレーンへつなごう', f(b) {
    const pin = k => (k % 3 === 1 ? R : W);
    b.at(-12, 35, -90, B).line(6.6).gim('gate').line(6.6); b.fan(-12, 13.4, -90, 10, pin);
    b.at(12, -31, 90, G).line(4.4).gim('gate').line(6.6); b.fan(12, -11.4, 90, 10, pin);
    b.add([-12, 0], [-13, -8], [-12, -20], [-7, -29], [2, -34], [9, -34.6], [12, -32]);
  } },
  { id: 'elevator', name: 'のぼって おりて', hint: '右のエレベーターまで、下をまわろう', f(b) {
    const t = b.at(-16, 34, -90, V); t.line(12.1).gim('elevator').line(9.9).arc(8, 180).line(4.4).gim('slope').line(5.5).gim('seesaw').line(3.3);
    b.at(16, 18, -90, G).line(4.4).gim('elevator').line(5.5).gim('bell').line(4.4).gim('firework');
    b.add([t.x, t.z - 1], [1, t.z + 6], [8, 32], [14.4, 28], [16, 19]);
  } },
  { id: 'fan', name: 'せんぷうきの風', hint: '風がとどく先に、ドミノをつなごう', f(b) {
    const t = b.at(-20, 32, -14, B); t.line(12).gim('fan').jump(5).line(12).arc(4.4, -152).line(12).gim('fan').jump(5).line(12).arc(4.4, 152).line(12).gim('fan').jump(5).line(6);
    b.at(-1, -23, 180, G).gim('fan').jump(5).line(3.3).arc(3.4, 300);
    b.add([t.x - 1, t.z + 0.25], [t.x + 6, t.z - 2.4], [21.6, -13], [21, -20], [13, -23.4], [6, -23], [0, -23]);
  } },
  { id: 'hammer', name: 'ハンマーのまがり角', hint: 'まん中の花火まで、道をのばそう', f(b) {
    const t = b.at(-21, 33, 0, 0), f = { flip: true }; t.line(33).gim('hammer', f).line(50).gim('hammer', f).line(29).gim('hammer', f).line(36).gim('hammer', f).line(14).gim('hammer', f).line(14);
    b.at(-8, -6, 90, R).line(6.6).gim('firework');
    b.add([t.x, t.z + 1], [t.x, t.z - 6], [t.x - 3, t.z - 13], [-2, -15.6], [-7, -13], [-8, -7]);
  } },
  { id: 'cannon', name: '大砲でまとあて', hint: '2つめの大砲へつないで、もう1発！', f(b) {
    b.at(-11, 35, -90, K).line(4.4).gim('cannon', { range: 18 }); b.at(11, 13, -90, K).line(2.2).gim('cannon', { range: 18 });
    for (const [x, z] of [[-11, 8.5], [11, -11.3]]) { b.draw(ring(x, z, 1.6, -90, 200), R, 1); for (const [a, r] of [[45, 3], [225, 3]]) b.draw([[x + C(a) * 1.8, z + S(a) * 1.8], [x + C(a) * 4, z + S(a) * 4]], W, 1); b.draw(ring(x, z, 5, 0, 360), W, 1); for (const a of [-45, -135]) b.draw([[x + C(a) * 5.4, z + S(a) * 5.4], [x + C(a) * 7.8, z + S(a) * 7.8]], R, 1); b.draw(ring(x, z, 8.6, 0, 360), R, 1); }
    b.add([-2.5, 7.6], [-2.4, 12], [1, 17.4], [7, 19.4], [10.6, 17.6], [11, 13.6]);
  } },
  { id: 'heart', name: 'ハート', up: 1, hint: '中の小さなハートにも、つなげよう', f(b) {
    const h = (k, x0, z0, a, c) => { const o = []; for (let i = 0; i <= 60; i++) { const q = a + (180 - a) * (1 - i / 60) * 1; const u = q * rad; o.push([x0 + k * 16 * Math.sin(u) ** 3, z0 - k * (13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u))]); } return o; };
    b.at(0, 23, -90, R).line(4.4); const H = h(1.25, 0, -2, 6); b.draw([[0, 19.5], ...H], R, 1); b.draw([[0, 19.5], ...H].map(q => [-q[0], q[1]]), R, 1);
    b.at(0, 12, -90, O).line(2.2); const I = h(0.56, 0, 1, 9); b.draw([[0, 10.2], ...I], O, 1); b.draw([[0, 10.2], ...I].map(q => [-q[0], q[1]]), O, 1);
    b.add([0, 19.4], [0, 12.6]);
  } },
  { id: 'smile', name: 'にっこり', up: 1, hint: '目にも道をつなごう', f(b) {
    b.draw([[-16, 1], [-14, 2.4], ...ring(0, -1, 12.5, 156, 24), [14, 2.4], [19.2, 0]], R); b.draw(ring(0, 0, 21, 0, 360), Y, 1);
    for (const k of [-1, 1]) { b.draw(spiral(k * 8, -7, 3.4, 1.2, k > 0 ? -90 : -90, k > 0 ? 400 : -580), B, 1); b.add([k * 8, -19.4], [k * 9, -15], [k * 8, -10.8]); }
  } },
  { id: 'fish', name: 'さかな', up: 1, hint: '目やあわにも、つなげてみよう', f(b) {
    b.draw([[22, -12], [18, -7], [13, 0], [6, 7], [-3, 10.6], [-13, 8], [-19.5, 0], [-13, -8], [-3, -10.6], [6, -7], [13, 0], [18, 7], [22, 12]], O);
    b.draw([[-5, -10.6], [-2, -7], [-0.6, 0], [-2, 7]], Y); b.draw([[2, -9.2], [5, -5], [6, 0], [5.4, 4]], Y);
    b.draw(ring(-11, -2, 2, -60, 290), K, 1); b.draw(ring(-20, -13, 2.4, 60, 410), B, 1); b.draw(ring(-13, -19.6, 2, 60, 410), B, 1);
    b.add([-8, -9.8], [-9.4, -5]); b.add([-18.6, -3.4], [-19.6, -7], [-20, -10.8]); b.add([-18, -14.4], [-15, -18]);
  } },
  { id: 'star', name: 'お星さま', up: 1, hint: 'まわりの輪にも、つなげよう', f(b) {
    const v = k => -90 + k * 144, p = []; for (let k = 0; k <= 5; k++) { const a = v(k), r = 19; if (k) p.push([C(a - 5) * (r - 2), S(a - 5) * (r - 2)]); p.push([C(a) * r, S(a) * r]); if (k < 5) p.push([C(a + 5) * (r - 2), S(a + 5) * (r - 2)]); }
    b.draw(p, Y, 1); b.draw(ring(0, 0, 23, -78, 268), V, 1);
    b.add([-0.3, -19], [0.8, -21], [2.6, -22.6], [4.6, -22.6]);
  } },
  { id: 'flower', name: 'お花', up: 1, hint: 'くきをのばして、もう1つさかせよう', f(b) {
    const fl = (x, z, r, c, m, n) => { b.draw(ring(x, z, r * 0.32, 90, 440), m, 1); for (let k = 0; k < n; k++) { const a = 90 + (k + 1) * 360 / (n + 1), q = (e, d) => [x + C(a + d) * r * e, z + S(a + d) * r * e]; b.draw([q(0.38, -5), q(0.62, -13), q(0.86, -13), q(1, 0), q(0.86, 13), q(0.62, 13), q(0.5, 7)], c); } };
    b.at(-5, 23.4, -90, G).line(25.3); fl(-5, -8, 15, R, Y, 7);
    b.draw([[-5, 16], [-9, 13], [-15, 13], [-19, 16], [-14, 18], [-9, 17.4]], G);
    b.at(14.5, 18, -90, G).line(3.3); fl(14.5, 10.5, 8, V, O, 5);
    b.add([-5, 23], [-4.2, 20], [-1.6, 18.6], [3, 19.6], [8, 22.4], [12.6, 22.4], [14.5, 18.8]);
  } },
  { id: 'snail', name: 'かたつむり', up: 1, hint: '頭の先から、はっぱまでつなごう', f(b) {
    const s = spiral(-5, -3, 1.6, 13, -90, 90 + 360 * 3); b.draw(s, V, 1);
    b.draw([[-5, 10.2], [3, 11.4], [10, 11], [14, 7], [15, 0], [15.4, -5]], G); b.draw([[-4, 11], [-12, 13.6], [-21, 14]], G);
    b.draw([[15.2, -3], [13, -8], [12, -12]], G); b.draw([[15.3, -3], [18, -8], [19.6, -12]], G);
    b.draw(spiral(18, -19.4, 3.6, 1, 60, -420), G, 1);
    b.add([19.2, -11], [20, -14], [20.2, -16]);
  } },
  { id: 'tree', name: 'もみの木', up: 1, hint: '木の下のプレゼントへ、枝をのばそう', f(b) {
    b.at(0, 23.4, -90, O).line(5.5); const o = [[0, 18], [-6, 16.6], [-16, 16.4], [-18.6, 14.4], [-16, 12]]; let k = 1; for (let i = 1; i < 6; i++) { const z = 16.4 - i * 5, x = 18.4 - i * 2.9; o.push([k * (x - 2), z + 0.8], [k * (x + 0.4), z - 1.4], [k * (x - 2.4), z - 3.6]); k = -k; } o.push([0, -14]);
    b.draw(o, G); b.at(0, -14.6, -90, Y).gim('firework');
    for (const [k, c] of [[1, R], [-1, B]]) { b.draw(ring(k * 13, 20.4, 2.8, 180, 540), c, 1); b.add([0, 22.4], [k * 2, 20.6], [k * 6, 20.2], [k * 9.6, 20.4]); }
  } },
  { id: 'fuji', name: 'ドミノの富士山', up: 1, hint: 'ふもとから、木までのばそう', f(b) {
    b.draw([...spiral(15, -16, 1.4, 5.2, 0, -810), [9, -22.4], [3, -22], [0.6, -19.6], [0, -17]], R);
    b.fan(0, -15.4, 90, 26, (k, i, m) => k < 7 + 1.6 * Math.abs(((i + 40 - (m >> 1)) % 4) - 2) ? W : k > 22 ? G : B);
    for (const k of [-1, 1]) { b.fan(k * 18.6, -3, 90, 6, () => G, 1.3, 1.24); b.add([k * 14.28, 18.3], [k * 15, 20.6], [k * 18.6, 22.4], [k * 22.6, 19.4], [k * 23.8, 8], [k * 23.8, -3], [k * 22.2, -7.6], [k * 19.6, -7.6], [k * 18.6, -4.2]); }
  } },
  { id: 'all', name: '仕掛けぜんぶのせ', hint: '枝をのばして、花火をもう1つ', f(b) { sample(b); b.at(-20, -21, -90, V).line(2.2).gim('firework'); b.add([-15.2, 0.6], [-16.6, -4], [-19.6, -11], [-20, -20.4]); } },
];
export function make(d) { const b = new Plan(); d.f(b); b.start = b.doms[0]; b.startDir = 1; return b; }
