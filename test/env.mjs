// ブラウザなしで本物の描画（ANGLE/WebGL2）を動かす試験台
import createGL from 'gl'; import { createCanvas, GlobalFonts } from '@napi-rs/canvas'; import fs from 'fs';
GlobalFonts.loadSystemFonts();
globalThis.document = globalThis.document || { createElementNS: (n, t) => createCanvas(1, 1) };
const { Game } = await import(process.env.GAME || '../src/main.js');
export function start({ w = 390, h = 844, dpr = 2, store = new Map(), inset = [28, 20] } = {}) {
  const gw = Math.round(w * Math.min(dpr, 2)), gh = Math.round(h * Math.min(dpr, 2)), gl = createGL(gw, gh, { antialias: true, preserveDrawingBuffer: true }, { contextType: 'webgl2' });
  const canvas = { width: gw, height: gh, style: {}, addEventListener() {}, removeEventListener() {}, getContext: () => gl };
  const ext = gl.getExtension('STACKGL_resize_drawingbuffer'); let cw = gw, ch = gh; Object.defineProperty(canvas, 'width', { get: () => cw, set: v => { cw = v; } }); Object.defineProperty(canvas, 'height', { get: () => ch, set: v => { ch = v; if (ext) ext.resize(cw, ch); } });
  const hud = createCanvas(10, 10), g = new Game({ gl: canvas, ctxGL: gl, hud, mk: (a, b) => createCanvas(a, b), AC: null, store: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k), get length() { return store.size; }, key: i => [...store.keys()][i] }, w, h, dpr });
  g.q.lvl = -99; g.setInset(...inset); g.env.gl2 = gl;
  const run = (s, dt = 1 / 60, draw = false) => { const r = g.view.render; if (!draw) g.view.render = function (d) { this.time += d; this.night = Math.max(0, this.night - d * 0.35); this.stepParticles(d); }; for (let t = 0; t < s; t += dt) g.frame(dt); g.view.render = r; };
  const shot = f => { g.dirty = true; g.frame(1e-4); const W = canvas.width, H = canvas.height, px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); const c = createCanvas(W, H), x = c.getContext('2d'), im = x.createImageData(W, H); for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; x.putImageData(im, 0, 0); x.drawImage(hud, 0, 0, W, H); fs.writeFileSync(f, c.toBuffer('image/png')); };
  let id = 1; const trace = (pts, sub = 1) => { const i = id++; g.down(i, pts[0][0], pts[0][1]); for (const p of pts.slice(1)) { g.move(i, p[0], p[1]); } const e = pts[pts.length - 1]; g.up(i, e[0], e[1]); };
  const tap = (x, y) => { const i = id++; g.down(i, x, y); g.up(i, x, y); }; const press = n => { g.dirty = true; g.frame(1e-4); const b = g.btns.find(q => q.id === n); if (!b) throw new Error('no button ' + n + ' in ' + g.btns.map(q => q.id)); tap(b.x + b.w / 2, b.y + b.h / 2); g.frame(1e-4); };
  const at = (x, z) => { const p = g.view.toScreen(x, 0, z); return [p.x, p.y]; };
  return { g, gl, run, shot, trace, tap, press, at, store };
}
