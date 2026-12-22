// Distância, ângulo e velocidade relativa entre câmera e nave ao longo do filme → tmp/distancias.json (usado por som.py). Uso: node distancias.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import esbuild from 'esbuild';
const RAIZ = 'E:/nave', cenas = ['nuvem', 'floresta', 'oceano', 'cidade', 'sonico'];
await esbuild.build({ stdin: { contents: cenas.map((c) => `export * as ${c} from './src/cenas/${c}.js';`).join('') + `export { LINHA, DUR } from './src/roteiro.js'; export { curva, limita, mist, suave } from './src/nucleo.js'; export { V } from './src/base.js';`, resolveDir: RAIZ }, bundle: true, format: 'esm', platform: 'node', outfile: RAIZ + '/tmp/planos.mjs', logLevel: 'error' });
globalThis.document ??= { createElement: () => ({ getContext: () => null }) }; globalThis.window ??= globalThis;
export const M = await import('file:///' + RAIZ + '/tmp/planos.mjs?' + Date.now()); const { V, limita, mist, curva } = M;
// avenida: mesmo eixo suavizado da cena
const J = JSON.parse(readFileSync(RAIZ + '/projeto/assets/sp/sp.json')), P = J.paulista, ac = [0]; for (let i = 1; i < P.length; i++) ac.push(ac[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2]));
const Lt = ac[ac.length - 1], em = (s) => { s = limita(s, 0, Lt - .01); let i = 1; while (ac[i] < s) i++; const f = (s - ac[i - 1]) / (ac[i] - ac[i - 1]); return V(mist(P[i - 1][0], P[i][0], f), mist(P[i - 1][1], P[i][1], f), mist(P[i - 1][2], P[i][2], f)); }, Ex = (s) => { const r = V(0, 0, 0); for (let k = -5; k <= 5; k++) r.addScaledVector(em(s + k * 26), 1 / 11); return r; };
for (const k in M.cidade.PLANOS) Object.assign(M.cidade.PLANOS[k], { eixo: Ex, s0: 1000, s1: 1500, y1: Ex(1650).y });
for (const [k, vel] of [['cabine', 170], ['abre', 140]]) { const p = M.nuvem.PLANOS[k], a = 24 * Math.PI / 180; p.r = { vel, dir: V(-Math.sin(a), 0, -Math.cos(a)), lado: V(Math.cos(a), 0, -Math.sin(a)), liso: curva([[0, 2265], [.7, 2235], [1.4, 2185], [2.1, 2140], [2.8, 2095], [3.6, 2045], [5, 2030], [8, 2020], [12, 2140]]), chao: (t) => V(-Math.sin(a) * vel * t, 0, -Math.cos(a) * vel * t) }; p.cy = curva([[0, 13], [3, 12], [5, 7], [7, 8.5], [10, 3]]); p.cl = curva([[0, 2], [3, 9], [6, 15], [8.4, 2], [10, -8]]); p.ct = curva([[0, -165], [1.6, -120], [3.4, -56], [5, -42], [8, -38], [10, -46]]); }
{ const p = M.nuvem.PLANOS.subida; Object.assign(p, { x0: 0, z0: 0, topo: 9000 }); }
{ const p = M.floresta.PLANOS.dossel; p.x = curva([[0, 250], [3, 200], [6, 120], [8, 66]]); p.z = (t) => 330 - 92 * t; p.y = () => 45; }
const saida = [];
for (let i = 0; i < M.LINHA.length; i++) {
  const p = M.LINHA[i], ini = p.ini ?? p[0], cena = p.cena ?? p[1], plano = p.plano ?? p[2], de = p.de ?? p[3] ?? 0, fim = i + 1 < M.LINHA.length ? (M.LINHA[i + 1].ini ?? M.LINHA[i + 1][0]) : M.DUR, Q = M[cena]?.PLANOS?.[plano]; if (!Q || !Q.cam || !Q.nave) continue;
  const em2 = (t) => { const n = Q.nave(t, Q), q = Q.nave(t + .04, Q), a = n.p ?? n, b = q.p ?? q, d = b.clone().sub(a).normalize(), arg = n.p ? { p: a, d } : (cena === 'sonico' ? a : { p: a, d }); return { a, d, c: Q.cam(t, arg, Q).p }; };
  const l = []; for (let T = ini; T < fim - 1e-6; T += .05) { const t = T - ini + de, x = em2(t), y = em2(t + .02), r = x.c.clone().sub(x.a), D = r.length(), D2 = y.c.clone().sub(y.a).length(), tras = -r.dot(x.d) / D; l.push([+T.toFixed(3), +D.toFixed(2), +((D2 - D) / .02).toFixed(1), +(Math.acos(Math.max(-1, Math.min(1, tras))) * 57.2958).toFixed(0)]); }
  saida.push({ cena, plano, ini, fim, l }); console.log(cena, plano, ini, fim, l.filter((_, k) => k % 20 === 0).map((v) => `${v[0]}:${v[1]}m ${v[2]}m/s ${v[3]}°`).join('  '));
}
writeFileSync(RAIZ + '/tmp/distancias.json', JSON.stringify(saida));
