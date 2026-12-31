// 仕掛け10個の動き。局所座標は +x が進む向き。入口は -x 側、出口は +x 側（ハンマーだけ横）。
// L:[x0,x1] Z:[z0,z1] が場所取り。trig:[x0,x1,半幅,高さ] に板の頭かボールが入ると動き出す。
import { toWorld, BALL_G, H } from './sim.js';

const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
const at = (g, x, y, z) => { const p = toWorld(g, x, z || 0); return { x: p.x, y, z: p.z }; };
const say = (w, t, p, o) => w.events.push(Object.assign({ t, x: p.x, y: p.y, z: p.z }, o));
function setBall(g, b, x, y, z) {
  const p = toWorld(g, x, z || 0), d = Math.hypot(p.x - b.x, p.z - b.z);
  if (d < 1) b.roll += d / b.r;
  b.x = p.x; b.y = y; b.z = p.z; b.hx = g.c; b.hz = g.s;
}
function release(g, b, v, vy) { b.mode = 'free'; b.life = 0; b.vx = g.c * v; b.vz = g.s * v; b.vy = vy || 0; }
const look = (w, p, k, d) => w.focus.push({ x: p.x, y: p.y, z: p.z, w: k || 3, d });

const bell = {
  name: '鐘', desc: '下を通ると鳴る', L: [-1.2, 1.2], Z: [-1.5, 1.5], out: [1.2, 0, 0],
  inner: [[-0.55, 0], [0.55, 0]], trigInner: 0, top: 5,
  step(g, w) {
    const v = g.v, n = v.n || 0, times = [0.08, 0.95, 1.8, 2.6];
    if (n < 4 && g.t > times[n]) { say(w, 'bell', at(g, 0, 3.6), { v: [1, 0.6, 0.35, 0.18][n] }); v.n = n + 1; }
    if (g.t > 3.2) g.done = true;
  },
  busyFocus: false
};

const slope = {
  name: 'ボール坂', desc: 'ボールが転がり落ちる', L: [-4.5, 4], Z: [-1.4, 1.4], out: [4, 0, 0], trig: [-4.6, -3.1, 1.2, 2.45], stop: -3.0, top: 4.5,
  y(x) { const u = (x + 2.2) / 5.9; return 0.55 + 2.9 * (1 - u) * (1 - u); },
  init(g, w) { g.v.x = -2.2; g.v.vel = 0; g.v.b = w.addBall({ r: 0.55, from: g, col: 1 }); setBall(g, g.v.b, -2.2, 3.45); },
  step(g, w, dt) {
    const v = g.v; if (g.t < 0.22) return;
    if (!v.s) { v.s = 1; say(w, 'roll', at(g, 0, 1), { d: 1.1 }); }
    v.vel = Math.min(9.5, v.vel + (2.5 + 13 * Math.max(0, 1 - (v.x + 2.2) / 5.9)) * dt); v.x += v.vel * dt;
    setBall(g, v.b, v.x, this.y(Math.min(v.x, 3.7)));
    look(w, v.b, 3);
    if (v.x >= 3.6) { release(g, v.b, 8.5); g.done = true; }
  }
};

const seesaw = {
  name: 'シーソー', desc: '反対側のボールを飛ばす', L: [-3.6, 3.2], Z: [-1.2, 1.2], out: [3.2, 0, 0], trig: [-3.7, -1.3, 1.1, 1.75], stop: 9, top: 2,
  tilt: 0.235,
  init(g, w) { g.v.a = this.tilt; g.v.b = w.addBall({ r: 0.42, from: g, col: 2 }); setBall(g, g.v.b, 2.45, 0.24 + 0.55); },
  step(g, w) {
    const v = g.v, k = ease(g.t / 0.17); v.a = this.tilt * (1 - 2 * k);
    if (!v.s) { v.s = 1; say(w, 'thud', at(g, -2.6, 0.5), { v: 8 }); }
    if (!v.f && g.t > 0.1) {
      v.f = 1; const vy = 13.5, x0 = 2.45, y0 = 1.3, yt = 1.5, xt = 4.05;
      setBall(g, v.b, x0, y0); const t = (vy + Math.sqrt(vy * vy - 2 * BALL_G * (yt - y0))) / BALL_G;
      release(g, v.b, (xt - x0) / t, vy); say(w, 'boing', at(g, 2.4, 1), {});
    } else if (!v.f) setBall(g, v.b, 2.45, 0.79 + 0.5 * k);
    if (g.t > 0.3) g.done = true;
  }
};

const bridge = {
  name: 'はね橋', desc: '橋がおりて向こう岸へ', L: [-4.4, 3.8], Z: [-1.9, 1.9], out: [3.8, 0, 0], trig: [-4.5, -3.2, 1.2, 2.45], stop: -3.1, top: 4.8,
  init(g, w) { g.v.a = 1.5; g.v.w = 0; g.v.x = -2.45; g.v.vel = 0; g.v.b = w.addBall({ r: 0.5, from: g, col: 3 }); setBall(g, g.v.b, -2.45, 0.8); },
  step(g, w, dt) {
    const v = g.v;
    if (!v.down) {
      if (g.t > 0.12) { v.w += (0.8 + 9 * Math.cos(v.a)) * dt; v.a -= v.w * dt; }
      look(w, at(g, 0, 1), 3);
      if (v.a <= 0) { v.a = 0; v.w = -v.w * 0.22; v.n = (v.n || 0) + 1; if (v.n === 1) { say(w, 'thud', at(g, 1.8, 0.3), { v: 16 }); say(w, 'splash', at(g, 0, 0.2), {}); } if (v.n > 2) { v.down = g.t; v.a = 0; } }
      return;
    }
    v.vel = Math.min(8, v.vel + 9 * dt); v.x += v.vel * dt;
    if (!v.s) { v.s = 1; say(w, 'roll', at(g, 0, 0.5), { d: 0.9 }); }
    const y = v.x < 2.3 ? 0.8 + 0.12 * ease((v.x + 2) / 0.3) : 0.8 + 0.12 - 0.42 * ease((v.x - 2.3) / 1.3);
    setBall(g, v.b, v.x, y); look(w, v.b, 3);
    if (v.x > 3.6) { release(g, v.b, 7.5); g.done = true; }
  }
};

const gate = {
  name: 'ゲート', desc: '門が開いて大玉が出る', L: [-4.2, 3.4], Z: [-1.7, 1.7], out: [3.4, 0, 0], trig: [-4.3, -2.9, 1.2, 2.45], stop: -2.8, top: 4.6,
  y(x) { const u = Math.min(1, Math.max(0, (x + 1.5) / 4.6)); return 0.8 + 1.0 * (1 - u) * (1 - u); },
  init(g, w) { g.v.x = -1.35; g.v.vel = 0; g.v.o = 0; g.v.b = w.addBall({ r: 0.8, from: g, col: 4 }); setBall(g, g.v.b, -1.35, this.y(-1.35)); },
  step(g, w, dt) {
    const v = g.v; if (!v.s) { v.s = 1; say(w, 'door', at(g, 0, 2), {}); }
    v.o = ease((g.t - 0.1) / 0.6);
    if (g.t > 0.5) { v.vel = Math.min(8, v.vel + 7 * dt); v.x += v.vel * dt; if (!v.r) { v.r = 1; say(w, 'roll', at(g, 0, 1), { d: 1.1 }); } }
    setBall(g, v.b, v.x, this.y(v.x)); look(w, v.b, 3);
    if (v.x > 3.1) { release(g, v.b, 7.5); g.done = true; }
  }
};

const STEPS = [[-1.5, 3], [-0.4, 3], [0.7, 2.4], [1.8, 1.8], [2.9, 1.2], [4, 0.6]];
const elevator = {
  name: 'エレベーター', desc: '上の段へ運ぶ', L: [-6, 4.6], Z: [-1.4, 1.4], out: [4.6, 0, 0], trig: [-6.1, -4.7, 1.2, 2.45], stop: -4.6, top: 6.6, steps: STEPS,
  inner: STEPS.map((q, i) => [q[0], q[1], 0, 100 + i * 4]),
  init(g, w) { g.v.h = 0; g.v.x = -3.5; g.v.b = w.addBall({ r: 0.5, from: g, col: 5 }); setBall(g, g.v.b, -3.5, 0.62); },
  step(g, w, dt) {
    const v = g.v;
    if (!v.s && g.t > 0.15) { v.s = 1; say(w, 'gear', at(g, -3.5, 2), { d: 1.7 }); }
    v.h = 3 * ease((g.t - 0.15) / 1.7);
    if (g.t > 1.95) { if (!v.d) { v.d = 1; say(w, 'ding', at(g, -3.5, 4), {}); } v.x = Math.min(-2.2, v.x + 5.2 * dt); }
    setBall(g, v.b, v.x, v.h + 0.62 - (v.x > -2.6 ? 0.12 : 0)); look(w, v.b, 3);
    if (v.x >= -2.2) { const d = g.inner[0]; w.push(d, g.c, g.s, 2.2); v.b.spent = true; g.done = true; }
  }
};

const fan = {
  name: '扇風機', desc: '風で少し先の列を倒す', L: [-2.6, 1.4], Z: [-1.5, 1.5], out: [1.4, 0, 0], trig: [-2.7, -1.3, 1.2, 2.45], stop: -1.2, top: 4.2, reach: 9,
  init(g) { g.v.sp = 0; g.v.r = 0; },
  step(g, w, dt) {
    const v = g.v, me = this;
    if (!v.s) { v.s = 1; say(w, 'fan', at(g, 0, 2), { d: 3.6 }); }
    v.sp = g.t < 2.6 ? Math.min(1, g.t / 0.6) : Math.max(0, 1 - (g.t - 2.6) / 1.2); v.r += v.sp * 26 * dt;
    v.wind = g.t > 0.45 && g.t < 2.9;
    if (v.wind && !v.hit) {
      const f = Math.min(me.reach, (g.t - 0.45) * 8); look(w, at(g, 1.4 + f, 0.5), 3);
      const n = w.sweep(d => { const dx = d.x - g.x, dz = d.z - g.z, lx = dx * g.c + dz * g.s, lz = -dx * g.s + dz * g.c; if (lx < 1.3 || lx > 1.4 + f || Math.abs(lz) > 1.5 + (lx - 1.4) * 0.08 || d.y > 1) return null; return lx; }, g.c, g.s, 1.7);
      if (n) v.hit = true;
    }
    if (g.t > 3.8) g.done = true;
  }
};

export const RANGES = [10, 14, 18];
const cannon = {
  name: '大砲', desc: '遠くの列へ玉を飛ばす', L: [-3.2, 2.2], Z: [-1.4, 1.4], out: null, trig: [-3.3, -1.9, 1.2, 2.45], stop: -1.8, top: 3.4,
  init(g, w) { g.v.k = 0; if (!g.range) g.range = 14; },
  step(g, w, dt) {
    const v = g.v;
    if (!v.s) { v.s = 1; say(w, 'fuse', at(g, -1, 2), { d: 0.8 }); }
    v.fuse = g.t < 0.8 ? g.t / 0.8 : -1; if (g.t < 0.8) look(w, at(g, 0, 1.5), 3);
    v.k = Math.max(0, v.k - dt * 4);
    if (!v.f && g.t >= 0.8) {
      v.f = 1; v.k = 1; const m = at(g, 1.75, 2.35); say(w, 'boom', m, { gx: g.c, gz: g.s });
      const T = 0.75 + g.range * 0.028, D = g.range - 1.75, b = w.addBall({ r: 0.5, from: g, col: 6, high: true });
      b.x = m.x; b.y = m.y; b.z = m.z; release(g, b, D / T, (0.5 - m.y) / T + 0.5 * BALL_G * T);
      b.onLand = q => {
        w.sweep(d => { const r = Math.hypot(d.x - q.x, d.z - q.z); return r < 2.1 && d.y < 1 ? r : null; }, g.c, g.s, 3);
        say(w, 'dust', { x: q.x, y: 0, z: q.z }, {}); q.vx *= 0.4; q.vz *= 0.4; q.high = false; q.spent = true;
      };
    }
    if (g.t > 1.4) g.done = true;
  }
};

const hammer = {
  name: '振り子ハンマー', desc: '横の列をたたく', L: [-2.6, 2.1], Z: [-1.6, 1.6], out: [0.4, 1.6, Math.PI / 2], trig: [-2.7, -1.3, 1.2, 2.45], stop: -1.2, top: 5.6, side: true,
  init(g) { g.v.a = -1.35; g.v.w = 0; },
  step(g, w, dt) {
    const v = g.v; if (g.t < 0.1) return;
    v.w += (-9.5 * Math.sin(v.a) - v.w * (v.hit ? 1.1 : 0.05)) * dt; v.a += v.w * dt;
    if (!v.s) { v.s = 1; say(w, 'whoosh', at(g, 0.4, 2), {}); }
    if (!v.hit) look(w, at(g, 0.4, 1, g.flip * 3.4 * Math.sin(v.a)), 3);
    if (!v.hit && v.a > 0.42) {
      v.hit = 1; const n = w.sweep(d => { const dx = d.x - g.x, dz = d.z - g.z, lx = dx * g.c + dz * g.s, lz = (-dx * g.s + dz * g.c) * g.flip; if (Math.abs(lx - 0.4) > 1.35 || lz < 0.9 || lz > 3.6 || d.y > 1) return null; return lz; }, -g.s * g.flip, g.c * g.flip, 3.2);
      if (n) { say(w, 'knock', at(g, 0.4, 1.2, g.flip * 2), {}); v.w *= 0.25; }
    }
    if (g.t > 5) g.done = true;
  }
};

const firework = {
  name: '花火', desc: 'しあげに打ち上がる', L: [-2.4, 1.6], Z: [-1.4, 1.4], out: null, trig: [-2.5, -1.1, 1.2, 2.45], stop: -1.0, top: 2.6,
  init(g) { g.v.n = 0; g.v.sh = []; },
  step(g, w, dt) {
    const v = g.v, plan = [0.7, 1.15, 1.6, 2.1, 2.5, 3.1, 3.2, 3.35, 3.5];
    if (!v.s) { v.s = 1; say(w, 'fuse', at(g, 0, 2), { d: 0.7 }); }
    v.fuse = g.t < 0.7 ? g.t / 0.7 : -1;
    while (v.n < plan.length && g.t > plan[v.n]) {
      const k = v.n++, q = [[-0.6, 0.6], [0.6, -0.6], [-0.6, -0.6], [0.6, 0.6], [0, 0]][k % 5], p = at(g, 0.3 + q[0], 1.7, q[1]);
      const an = k * 2.4, sp = k > 4 ? 3 : 1.8;
      v.sh.push({ x: p.x, y: p.y, z: p.z, vx: Math.cos(an) * sp, vy: 23 + (k * 37 % 5), vz: Math.sin(an) * sp, t: 0, k, on: true }); say(w, 'launch', p, {});
    }
    for (const s of v.sh) if (s.on) {
      s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.vy -= 16 * dt;
      say(w, 'trail', s, {});
      if (s.vy < 2) { s.on = false; say(w, 'burst', s, { k: s.k }); }
    }
    look(w, { x: g.x, y: g.t < 0.7 ? 1.5 : 10, z: g.z }, 4, g.t < 0.7 ? 1 : 1.75);
    if (g.t > 6.4) g.done = true;
  }
};

export const GIMMICKS = { bell, slope, seesaw, bridge, gate, elevator, fan, cannon, hammer, firework };
export const ORDER = ['bell', 'slope', 'seesaw', 'bridge', 'gate', 'elevator', 'fan', 'cannon', 'hammer', 'firework'];
export { ease };
