// 音の検査：無音・NaN・切れ目・大きさ・作る時間
import { RECIPES, synth } from '../src/audio.js';
const sr = 32000; let bad = 0; const T0 = performance.now(), rows = [];
for (const n of Object.keys(RECIPES)) { const t0 = performance.now(), a = synth(n, sr), ms = performance.now() - t0; let nan = 0, pk = 0, sq = 0, zc = 0, dc = 0; for (let i = 0; i < a.length; i++) { const v = a[i]; if (!Number.isFinite(v)) nan++; pk = Math.max(pk, Math.abs(v)); sq += v * v; dc += v; if (i && (v > 0) !== (a[i - 1] > 0)) zc++; }
  const rms = Math.sqrt(sq / a.length), end = Math.max(...a.slice(-8).map(Math.abs)), start = Math.abs(a[0]), ok = !nan && pk > 0.5 && pk <= 1 && rms > 0.01 && end < 0.02 && Math.abs(dc / a.length) < 0.02; if (!ok) bad++;
  rows.push(`${ok ? 'ok  ' : 'NG  '} ${n.padEnd(7)} ${(a.length / sr).toFixed(2)}s 最大${pk.toFixed(2)} 平均${rms.toFixed(3)} 明るさ${Math.round(zc / 2 / (a.length / sr))}Hz 始${start.toFixed(2)} 終${end.toFixed(3)} dc${(dc / a.length).toFixed(3)} ${ms.toFixed(0)}ms`); }
console.log(rows.join('\n')); console.log('全部で', Math.round(performance.now() - T0), 'ms', bad ? bad + '件NG' : 'すべて合格');
