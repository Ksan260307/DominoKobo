// 全画面（ブラウザーで開くページだけ）。ブラウザーは「さわったとき」しか全画面を許さないので、
// 最初に「さわってはじめる」の幕を出し、どこをさわっても全画面で始まるようにする。
// 全画面が終わったら（iPadのSafariは指を下へ動かすと終わることがある）同じ幕を出して、1回さわれば戻れるようにする。
export function fullscreen(D, W, { unlock, changed, say }) {
  const $ = i => D.getElementById(i), root = D.documentElement, el = $('start'), big = $('start-big'), note = $('start-note'), skip = $('start-skip');
  const std = !!root.requestFullscreen, ask = root.requestFullscreen || root.webkitRequestFullscreen, now = () => !!(D.fullscreenElement || D.webkitFullscreenElement);
  const allowed = () => { const a = D.fullscreenEnabled, b = D.webkitFullscreenEnabled; return !!ask && (a === undefined && b === undefined ? true : !!(a || b)); };
  const ua = (W.navigator && W.navigator.userAgent) || '', apple = /iPad|iPhone|Macintosh/.test(ua) && W.navigator.maxTouchPoints > 1;
  let fails = 0, was = false, open = false, trying = 0, played = false;
  const can = () => allowed() && fails < 2;
  const cover = back => { open = true; big.textContent = back ? 'さわってつづける' : 'さわってはじめる'; note.textContent = can() ? (back ? '盤はそのまま残っています' : '全画面ではじまります') : 'この画面では全画面にできません。このまま遊べます。'; skip.style.display = back ? 'block' : 'none'; el.style.display = 'flex'; };
  const hide = () => { open = false; el.style.display = 'none'; played = true; };
  const refused = n => { if (!n || n !== trying || now()) return; trying = 0; fails++; say('ここでは全画面にできませんでした。このまま遊べます', 4); };
  // 指を離したときの中から、まっすぐ呼ぶこと（あとで呼ぶと断られる）
  const enter = () => {
    if (now() || !can()) return false; const n = trying = Date.now() + Math.random();
    try { const p = std ? ask.call(root, { navigationUI: 'hide' }) : ask.call(root); if (p && p.then) p.then(() => {}, () => refused(n)); } catch (e) { refused(n); return true; }
    W.setTimeout(() => refused(n), 2500); return true; // 断っても何も知らせてこないブラウザー用
  };
  const go = e => { if (!open) return; if (e && e.cancelable) e.preventDefault(); hide(); unlock(); enter(); };
  const stay = e => { if (!open) return; if (e.cancelable) e.preventDefault(); e.stopPropagation(); hide(); unlock(); };
  for (const n of ['touchend', 'click']) { skip.addEventListener(n, stay, { passive: false }); el.addEventListener(n, go, { passive: false }); }
  for (const n of ['touchstart', 'touchmove']) el.addEventListener(n, e => { if (e.cancelable && n === 'touchmove') e.preventDefault(); }, { passive: false });
  big.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') go(e); });
  const change = () => { const f = now(); if (f === was) return; was = f; if (f) { trying = 0; fails = 0; if (open) hide(); } else if (played) cover(true); changed(); };
  for (const n of ['fullscreenchange', 'webkitfullscreenchange']) D.addEventListener(n, change);
  for (const n of ['fullscreenerror', 'webkitfullscreenerror']) D.addEventListener(n, () => refused(trying));
  cover(false);
  // want：盤の上の小さなボタンが押された印。続けて届く touchend か click の中で全画面にする
  const api = { want: false, on: now, button: () => can() && !now(), take() { if (api.want) { api.want = false; enter(); } }, pad: () => now() && apple ? { top: 28, left: 60 } : { top: 0, left: 0 } };
  return api;
}
