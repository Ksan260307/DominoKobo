import { Game, VERSION } from './main.js';
import { Store, Cloud } from './cloud.js';
import { fullscreen } from './full.js';
const WEB = typeof __WEB__ !== 'undefined' && __WEB__; // iPadなどのブラウザーで開くページ用
const $ = i => document.getElementById(i), gl = $('gl'), hud = $('hud');
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const ver = ((navigator.userAgent || '').match(/Chrome\/(\d+)/) || [])[1], size = () => [window.innerWidth, window.innerHeight, window.devicePixelRatio || 1], good = s => s[0] > 60 && s[1] > 60;
const where = WEB ? 'ブラウザー ' + (((navigator.userAgent || '').match(/Version\/[\d.]+|Chrome\/\d+|Firefox\/\d+/) || [])[0] || '不明') : 'WebView ' + (ver || '不明');
let shown = 0; window.setInset = (...a) => { window.__inset = a; };
if (!Array.prototype.at) Object.defineProperty(Array.prototype, 'at', { value(i) { return this[i < 0 ? this.length + i : i]; }, configurable: true, writable: true }); // 古いWebView用
// 困ったときに、そのまま写真で送れるように、読める形で画面に出す
function trouble(head, e) {
  if (shown++) return; const m = $('err'), at = String(e && e.stack || '').split('\n').slice(0, 3).join(' ').replace(/file:\/+android_asset\//g, '').slice(0, 260);
  m.textContent = head + '\n\n' + (e && e.message || e || '理由不明') + '\n' + at + '\n\nドミノ工房 ' + VERSION + '／' + where + '／画面 ' + size().join('×') + '\n\nこの画面を写真にとって送ってください。さわると閉じます。'; m.style.display = 'flex';
}
$('err').addEventListener('pointerdown', () => { if (window.__g) { $('err').style.display = 'none'; setTimeout(() => { shown = 0; }, 4000); } });
window.addEventListener('error', e => trouble('うまく動かないところがありました。', e.error || e.message));
window.addEventListener('unhandledrejection', e => trouble('うまく動かないところがありました。', e.reason));
// 盤の名前を打つ欄。文字入力は端末のものを使う
function field(el, onEnter) {
  el.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); onEnter(); } });
  el.addEventListener('blur', () => { try { window.scrollTo(0, 0); } catch (e) { /* なくてもよい */ } });
  return { value: () => el.value, place(x, y, w, h) { const s = el.style; s.left = x + 'px'; s.top = y + 'px'; s.width = w + 'px'; s.height = h + 'px'; }, show(v, focus) { el.value = v; el.style.display = 'block'; if (focus) { el.focus(); el.select(); } }, hide() { el.blur(); el.style.display = 'none'; } };
}
// 画面の角やバーにかからない幅（Safari用）
function safe() { const s = getComputedStyle($('safe')), n = k => Math.round(parseFloat(s[k]) || 0); return [n('paddingTop'), n('paddingBottom'), n('paddingLeft'), n('paddingRight')]; }
// 全画面と「さわってはじめる」の幕（ページだけ）。ゲームの準備より先に出す
let onFull = () => {}, later = null; const full = WEB ? fullscreen(document, window, { unlock: () => { if (window.__g) window.__g.audio.unlock(); }, changed: () => onFull(), say: (...a) => { if (window.__g) window.__g.say(...a); else later = a; } }) : null;
function boot(start) {
  let g, store = null, last = 0, lost = false; const [w, h, d] = size();
  try { store = window.localStorage; } catch (e) { store = { getItem: () => null, setItem() { throw new Error('no store'); } }; }
  if (WEB) store = new Store(store);
  if (WEB && start && start.auto) try { store.setItem('domino.auto', start.auto); store.setItem('domino.autoat', String(start.at || Date.now())); store.setItem('domino.cur', start.tag || ''); } catch (e) { /* 続きは置き場から読む */ }
  try { g = new Game({ gl, hud, mk, AC: window.AudioContext || window.webkitAudioContext, store, w, h, dpr: d, info: where, full, field: field($('name'), () => g.nameOk()) }); }
  catch (e) { trouble(WEB ? 'この画面では3Dを開けませんでした。Safariを新しくしてから、もう一度開いてください。' : 'このスマホでは3Dの画面を開けませんでした。「Android System WebView」を更新してから、もう一度開いてください。', e); return; }
  window.__g = g; window.setInset = (...a) => g.setInset(...a); window.goBack = () => g.back(); if (window.__inset) g.setInset(...window.__inset); const edges = () => { if (!WEB) return; const i = safe(), p = full.pad(); i[0] = Math.max(i[0], p.top); g.setInset(...i); }; edges();
  if (WEB) {
    const cl = window.claude, had = !!g.get('auto'); g.cloud = new Cloud(g, store);
    if (cl && cl.use) { if (!had) { g.hold = '前に作った盤をさがしています…'; setTimeout(() => { if (g.hold) { g.hold = null; g.dirty = true; } }, 9000); } g.cloud.open(cl); } else g.cloud.off();
    if (cl && cl.hot && cl.hot.snapshot) cl.hot.snapshot(() => { const a = g.autoState(); return { auto: a.at ? a.b : '', at: a.at, tag: a.tag }; });
    window.addEventListener('storage', () => { g.lib.reload(); g.dirty = true; }); // 別のタブで保存したとき
    window.addEventListener('pagehide', () => { g.save0(); g.cloud.flush(); });
    for (const n of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(n, e => e.preventDefault(), { passive: false }); // Safariのページ拡大を止める
    for (const n of ['touchend', 'click']) hud.addEventListener(n, () => { g.audio.unlock(); full.take(); }); // Safariは指を離したときにだけ音を許す
  }
  const fit = () => { const s = size(); if (good(s) && (s[0] !== g.w || s[1] !== g.h || s[2] !== g.dpr)) { g.resize(...s); edges(); } }; window.addEventListener('resize', fit);
  const on = (n, f) => hud.addEventListener(n, e => { if (e.cancelable) e.preventDefault(); f(e); }, { passive: false });
  on('pointerdown', e => { try { hud.setPointerCapture(e.pointerId); } catch (x) { /* なくても動く */ } g.down(e.pointerId, e.clientX, e.clientY, e.isPrimary); });
  on('pointermove', e => { const l = e.getCoalescedEvents ? e.getCoalescedEvents() : null; if (l && l.length > 1 && g.drawing(e.pointerId)) for (const q of l) g.move(e.pointerId, q.clientX, q.clientY); else g.move(e.pointerId, e.clientX, e.clientY); });
  on('pointerup', e => g.up(e.pointerId, e.clientX, e.clientY)); on('pointercancel', e => g.up(e.pointerId, e.clientX, e.clientY, true));
  for (const n of ['touchstart', 'touchmove']) hud.addEventListener(n, e => { if (e.cancelable) e.preventDefault(); }, { passive: false }); // スクロールや拡大に取られないように
  document.addEventListener('contextmenu', e => { if (e.target !== $('name')) e.preventDefault(); });
  const pause = () => { g.release(); g.save0(); last = 0; if (g.cloud) g.cloud.flush(); };
  document.addEventListener('visibilitychange', () => { pause(); const c = g.audio.ctx; if (c) { const p = document.hidden ? c.suspend() : c.resume(); if (p && p.catch) p.catch(() => {}); } if (!document.hidden) fit(); });
  window.addEventListener('blur', pause);
  gl.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; }); gl.addEventListener('webglcontextrestored', () => location.reload());
  if (WEB) { onFull = () => { pause(); fit(); edges(); g.dirty = true; for (const t of [120, 400, 900]) setTimeout(() => { fit(); edges(); }, t); }; if (full.on()) onFull(); if (later) g.say(...later); } // 切りかわりの途中は大きさが少しずつ変わる
  const loop = t => { requestAnimationFrame(loop); if (lost) return; const dt = last ? (t - last) / 1000 : 0.016; last = t; if (window.innerWidth !== g.w || window.innerHeight !== g.h) fit(); try { g.frame(dt); } catch (e) { trouble('うまく動かないところがありました。', e); } }; requestAnimationFrame(loop);
}
// 画面の大きさが決まる前に始まることがあるので、決まるまで待つ
function begin(d) { (function wait() { if (good(size())) boot(d); else requestAnimationFrame(wait); })(); }
const hot = WEB && window.claude && window.claude.hot;
if (hot && hot.ready) { let one = false; const go = d => { if (!one) { one = true; begin(d || {}); } }; hot.ready(go); setTimeout(go, 1500); } else begin(hot && hot.data || {});
