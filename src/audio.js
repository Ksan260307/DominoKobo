// 音はすべて計算で作る（録音素材なし）
const TAU = Math.PI * 2;
let seed = 12345; const N = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
function make(sr, len, f) { const n = Math.floor(sr * len), a = new Float32Array(n); f(a, n, sr); let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(a[i])); if (m > 0) for (let i = 0; i < n; i++) a[i] *= 0.9 / m; const fd = Math.min(200, n >> 2); for (let i = 0; i < fd; i++) a[n - 1 - i] *= i / fd; return a; }
const modes = (a, n, sr, list, t0 = 0) => { for (const [f, g, d] of list) { const s = Math.floor(t0 * sr); for (let i = s; i < n; i++) { const t = (i - s) / sr; a[i] += g * Math.exp(-t * d) * Math.sin(TAU * f * t); } } };
const noise = (a, n, sr, g, d, lp, hp = 0, t0 = 0, env) => { let y = 0, z = 0; const k = 1 - Math.exp(-TAU * lp / sr), h = 1 - Math.exp(-TAU * hp / sr); for (let i = Math.floor(t0 * sr); i < n; i++) { const t = i / sr - t0; y += (N() - y) * k; z += (y - z) * h; a[i] += (y - (hp ? z : 0)) * g * (env ? env(t) : Math.exp(-t * d)); } };
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];

export const RECIPES = {
  // 木の板どうしが当たる「カタッ」＋ほんのり音程
  ...Object.assign({}, ...SCALE.map((s, k) => ({ ['c' + k]: [0.22, (a, n, sr) => { const f = 660 * Math.pow(2, s / 12); noise(a, n, sr, 1.5, 420, 7000, 900); modes(a, n, sr, [[1850 + k * 23, 0.5, 130], [2950 + k * 31, 0.3, 190], [f, 0.4, 26], [f * 2.76, 0.12, 60], [430, 0.35, 90]]); }] }))),
  land: [0.2, (a, n, sr) => { noise(a, n, sr, 1.2, 110, 1500, 80); modes(a, n, sr, [[210, 0.7, 40], [520, 0.3, 70]]); }],
  switch: [0.16, (a, n, sr) => { noise(a, n, sr, 1, 300, 5000, 600); modes(a, n, sr, [[1250, 0.5, 60], [830, 0.5, 45]]); modes(a, n, sr, [[1700, 0.6, 70]], 0.05); }],
  bell: [3.2, (a, n, sr) => modes(a, n, sr, [[523, 0.5, 1.1], [527, 0.4, 1.2], [1046, 0.6, 1.5], [1255, 0.42, 2], [1568, 0.3, 2.5], [2093, 0.3, 3.2], [2795, 0.2, 4.5], [4180, 0.12, 8]])],
  thud: [0.5, (a, n, sr) => { noise(a, n, sr, 1.5, 28, 380); modes(a, n, sr, [[78, 1, 12], [132, 0.6, 18], [320, 0.25, 40]]); }],
  splash: [0.9, (a, n, sr) => { noise(a, n, sr, 1.4, 0, 3800, 500, 0, t => Math.min(1, t * 40) * Math.exp(-t * 6)); for (let k = 0; k < 14; k++) modes(a, n, sr, [[700 + 900 * Math.abs(N()), 0.12, 45]], 0.06 + 0.5 * Math.abs(N())); }],
  boing: [0.45, (a, n, sr) => { let p = 0; for (let i = 0; i < n; i++) { const t = i / sr; p += TAU * (190 + 520 * t + 40 * Math.sin(t * 90) * Math.exp(-t * 6)) / sr; a[i] = Math.sin(p) * Math.exp(-t * 7) + 0.3 * Math.sin(p * 2) * Math.exp(-t * 11); } }],
  roll: [1.2, (a, n, sr) => { noise(a, n, sr, 1, 0, 420, 60, 0, t => Math.min(1, t * 8) * Math.min(1, (1.2 - t) * 3) * (0.7 + 0.3 * Math.sin(t * t * 60))); }],
  door: [0.75, (a, n, sr) => { for (let k = 0; k < 9; k++) { modes(a, n, sr, [[310 + k * 18, 0.35, 60], [1500, 0.2, 120]], k * 0.065); } noise(a, n, sr, 0.5, 0, 900, 100, 0, t => Math.max(0, 1 - t / 0.65)); modes(a, n, sr, [[110, 0.8, 22]], 0.6); }],
  gear: [1.8, (a, n, sr) => { for (let k = 0; k < 24; k++) modes(a, n, sr, [[620 + (k % 2) * 160 + k * 8, 0.3, 80], [2100, 0.12, 200]], k * 0.07); let p = 0; for (let i = 0; i < n; i++) { const t = i / sr; p += TAU * (120 + 70 * t) / sr; a[i] += 0.16 * Math.sin(p + Math.sin(p * 2)) * Math.min(1, t * 6) * Math.min(1, (1.75 - t) * 6 > 0 ? (1.75 - t) * 6 : 0); } }],
  ding: [1.3, (a, n, sr) => { modes(a, n, sr, [[1318, 0.6, 4], [2637, 0.25, 7]]); modes(a, n, sr, [[1760, 0.6, 3.4], [3520, 0.2, 7]], 0.12); }],
  fan: [3.6, (a, n, sr) => { noise(a, n, sr, 1.1, 0, 1100, 160, 0, t => Math.min(1, t / 0.7) * Math.min(1, Math.max(0, (3.6 - t) / 1.1)) * (0.75 + 0.25 * Math.sin(TAU * 21 * t))); let p = 0; for (let i = 0; i < n; i++) { const t = i / sr; p += TAU * 165 * Math.min(1, t / 0.7) * Math.min(1, (3.9 - t) / 1.1) / sr; a[i] += 0.06 * Math.sin(p) * Math.min(1, (3.6 - t)); } }],
  fuse: [0.85, (a, n, sr) => noise(a, n, sr, 1, 0, 9000, 2500, 0, t => (0.5 + 0.5 * Math.abs(N())) * Math.min(1, t * 20) * Math.min(1, (0.85 - t) * 12))],
  boom: [1.3, (a, n, sr) => { let p = 0; for (let i = 0; i < n; i++) { const t = i / sr; p += TAU * (42 + 110 * Math.exp(-t * 16)) / sr; a[i] = 1.2 * Math.sin(p) * Math.exp(-t * 4.5); } noise(a, n, sr, 2.4, 7, 900); noise(a, n, sr, 1, 40, 5000, 300); }],
  whoosh: [0.6, (a, n, sr) => noise(a, n, sr, 1, 0, 1500, 300, 0, t => Math.pow(Math.sin(Math.PI * Math.min(1, t / 0.6)), 2))],
  knock: [0.35, (a, n, sr) => { noise(a, n, sr, 1, 90, 2500, 150); modes(a, n, sr, [[240, 1, 25], [610, 0.5, 45], [980, 0.3, 70]]); }],
  launch: [0.8, (a, n, sr) => { let p = 0; for (let i = 0; i < n; i++) { const t = i / sr; p += TAU * (700 + 1500 * t) / sr; a[i] = 0.25 * Math.sin(p + 2 * Math.sin(TAU * 14 * t)) * Math.min(1, t * 20) * Math.max(0, 1 - t / 0.8); } noise(a, n, sr, 1.4, 14, 700); }],
  burst: [1.9, (a, n, sr) => { noise(a, n, sr, 2.4, 9, 700); modes(a, n, sr, [[62, 1, 8]]); for (let k = 0; k < 70; k++) { const t0 = 0.18 + 1.4 * Math.pow(Math.abs(N()), 1.3); if (t0 < 1.85) noise(a, Math.min(n, Math.floor((t0 + 0.03) * sr)), sr, 0.5 * (1.9 - t0), 260, 9000, 1800, t0); } }],
  finish: [1.6, (a, n, sr) => { [523, 659, 784, 1047].forEach((f, k) => modes(a, n, sr, [[f, 0.4, 4], [f * 2, 0.15, 7], [f * 3, 0.06, 10]], k * 0.11)); }],
  put: [0.09, (a, n, sr) => { noise(a, n, sr, 0.8, 380, 5000, 700); modes(a, n, sr, [[1500, 0.4, 130], [760, 0.4, 90]]); }],
  tap: [0.07, (a, n, sr) => modes(a, n, sr, [[880, 0.6, 80], [1320, 0.3, 120]])]
};
export function synth(name, sr) { const [len, f] = RECIPES[name]; return make(sr, len, f); }
const VOL = { land: 0.16, switch: 0.5, bell: 0.55, thud: 0.8, splash: 0.5, boing: 0.5, roll: 0.55, door: 0.5, gear: 0.42, ding: 0.4, fan: 0.4, fuse: 0.25, boom: 0.95, whoosh: 0.4, knock: 0.7, launch: 0.3, burst: 0.75, finish: 0.5, put: 0.22, tap: 0.2 };

export class Audio {
  constructor(AC) { this.AC = AC; this.on = true; this.buf = {}; this.voices = 0; this.step = 0; this.last = -1; }
  // 音が使えない端末でも、操作は止めない
  unlock() { if (!this.AC) return; try { this.open(); } catch (e) { this.fail = String(e && e.message || e); this.AC = null; this.ctx = null; } }
  open() {
    if (!this.ctx) {
      const c = new this.AC({ latencyHint: 'interactive' }), cp = c.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 5; cp.attack.value = 0.003; cp.release.value = 0.16; this.out = c.createGain(); this.out.gain.value = 0.9; this.out.connect(cp); cp.connect(c.destination);
      this.ctx = c; this.todo = Object.keys(RECIPES); this.fill();
    }
    if (this.ctx.state !== 'running') { const p = this.ctx.resume(); if (p && p.catch) p.catch(() => {}); }
  }
  fill() { if (!this.ctx) return; const t0 = Date.now(); while (this.todo.length && Date.now() - t0 < 9) this.load(this.todo.shift()); if (this.todo.length) setTimeout(() => this.fill(), 4); }
  load(n) { if (this.buf[n]) return this.buf[n]; const sr = Math.min(this.ctx.sampleRate, 32000), a = synth(n, sr), b = this.ctx.createBuffer(1, a.length, sr); b.getChannelData(0).set(a); return this.buf[n] = b; }
  play(n, vol, rate, pan) { try { this.start(n, vol, rate, pan); } catch (e) { this.fail = String(e && e.message || e); } }
  start(n, vol, rate, pan) {
    if (!this.on || !this.ctx || this.voices > 40) return; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.load(n); s.playbackRate.value = rate || 1; g.gain.value = vol; s.connect(g); let e = g;
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-0.8, Math.min(0.8, pan)); g.connect(p); e = p; } e.connect(this.out); this.voices++; s.onended = () => { this.voices--; s.disconnect(); g.disconnect(); if (e !== g) e.disconnect(); }; s.start();
  }
  // 1フレーム分の出来事を鳴らす。カタカタは同時3つまで
  frame(events, near, slow) {
    let c = 0, l = 0; const r = slow ? 0.8 : 1;
    for (const e of events) {
      const q = near ? near(e) : { v: 1, p: 0 };
      if (e.t === 'click') { if (c++ < 3) { const up = this.step++ % 18, k = up < 10 ? up : 18 - up; this.play('c' + k, (0.2 + Math.min(0.32, e.v * 0.07)) * q.v / (1 + c * 0.25), r * (0.97 + Math.random() * 0.06), q.p); } }
      else if (e.t === 'land') { if (l++ < 2) this.play('land', VOL.land * q.v, r * (0.9 + Math.random() * 0.2), q.p); }
      else if (VOL[e.t] !== undefined) this.play(e.t, VOL[e.t] * q.v * (e.t === 'bell' ? e.v : e.t === 'thud' ? Math.min(1, e.v / 14) : 1), r * (e.t === 'burst' || e.t === 'launch' ? 0.88 + Math.random() * 0.25 : 1), q.p);
    }
  }
}
