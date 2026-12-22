// Força g, arfagem, rolagem, altura e esforço da asa em cada voo do filme. Uso: node ferramentas/voos.mjs [plano]
import { atitudeEm, GRAU } from '../src/voo.js';
import { M } from './distancias.mjs';
const pega = (P) => (P.nave ? (t) => { const n = P.nave(t, P); return n.p ?? n; } : (t) => P.pos(t, P));
for (const c of ['nuvem', 'floresta', 'oceano', 'sonico', 'cidade']) for (const k in M[c].PLANOS) {
  const P = M[c].PLANOS[k]; let f; try { f = pega(P); f(0); } catch (e) { console.log(c, k, 'sem medida:', e.message.slice(0, 60)); continue; }
  const L = []; for (let t = .6; t <= (P.dur || 8) - .6; t += .1) { const o = P.voo || {}, a = atitudeEm(f, t, { suaviza: .2, nMax: 99, alfaMax: 60 }), r = atitudeEm(f, t, { solo: 0, ...o }); L.push([t, a.vel, a.n, Math.asin(r.dir.y) / GRAU, -r.rola / GRAU, r.folga, r.sobra]); }
  const mx = (i, g = Math.max) => g(...L.map((l) => l[i])), tx = (i) => Math.max(...L.slice(1).map((l, j) => Math.abs(l[i] - L[j][i]) * 10));
  console.log(`${c}/${k}`.padEnd(18), `vel ${mx(1, Math.min).toFixed(0)}–${mx(1).toFixed(0)} m/s | g ${mx(2, Math.min).toFixed(1)}..${mx(2).toFixed(1)} | arfagem ${mx(3, Math.min).toFixed(0)}..${mx(3).toFixed(0)}° (${tx(3).toFixed(0)}°/s) | rolagem ${mx(4, Math.min).toFixed(0)}..${mx(4).toFixed(0)}° (${tx(4).toFixed(0)}°/s) | acima de y=0: ${mx(5, Math.min).toFixed(1)} m | asa ${(mx(6) * 100).toFixed(0)}%`);
  if (process.argv[2] === k) for (const l of L.filter((_, i) => i % 2 === 0)) console.log(l.map((v) => v.toFixed(1)).join('\t'));
}
