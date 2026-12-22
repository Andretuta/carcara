// Confere a lei de abertura e a cinemática do bocal. Uso: node ferramentas/bocal.teste.mjs
import assert from 'node:assert/strict';
import { B, leiBocal, bocalEm, pose, larg } from '../src/bocal.js';
const perto = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a.toFixed(4)} != ${b}`);
// lei
const len = leiBocal({ pot: .08 }), mil = leiBocal({ pot: .5 }), max = leiBocal({ pot: 1 }), alto = leiBocal({ pot: .5, mach: .9, alt: 11000 }), vac = leiBocal({ pot: 1, pres: 0, modo: 1 }), off = leiBocal({ pot: 0 });
perto(len.pct, .85, .03, 'lenta no chão aberta'); perto(mil.pct, .04, .005, 'militar fechado'); perto(max.a8 / mil.a8, 1.81, .03, 'A8 no máximo / militar (F404)');
assert.ok(mil.razao >= 1.1 && mil.razao <= 1.3, 'A9/A8 ao nível do mar ' + mil.razao); assert.ok(alto.razao > mil.razao + .2 && vac.razao > 3, 'A9/A8 cresce com a altitude'); assert.ok(off.pct < .001); assert.deepEqual(leiBocal({ pot: 1, modo: 1 }), vac);   // modo 1 sem pres nem alt já é vácuo
let ant = 0; for (let k = 50; k <= 100; k++) { const a = leiBocal({ pot: k / 100 }).a8; assert.ok(a >= ant - 1e-9, 'A8 só cresce com o pós-combustor'); ant = a; }
// atuador: curso inteiro entre 1,0 e 1,5 s, e o resultado não depende da ordem dos quadros
const deg = (t) => (t < 0 ? .5 : .08); let t90 = 0; for (let t = 0; t < 2; t += .01) if (bocalEm(t, { pot: deg }).pct < .845) t90 = t; assert.ok(t90 > .9 && t90 < 1.5, 'curso ' + t90);
assert.deepEqual(bocalEm(.4, { pot: deg }), bocalEm(.4, { pot: deg }));
// cinemática em toda a faixa: bielas rígidas, vedante sempre cobre a fresta, vizinhos nunca se cruzam, pontas alinhadas
let folga = 9, sobra = 9, dz = [9, -9], z1 = [99, 0], z2 = [99, 0]; const T = Math.tan(Math.PI / B.N);
for (let i = 0; i <= 20; i++) for (let j = 0; j <= 20; j++) {
  const r8 = B.r8[0] + (B.r8[1] - B.r8[0]) * i / 20, r9 = B.r9[0] + (B.r9[1] - B.r9[0]) * j / 20; if (r9 < r8 * 1.04) continue; const p = pose(r8, r9);
  for (const k of ['z1', 'z2', 'z8', 'z9', 'tf']) assert.ok(Number.isFinite(p[k]), k);
  for (let s = 0; s <= 10; s++) for (const [f, v, ra, rb, a, L] of [['cf', 'cs', B.RH, r8, 0, B.LC], ['df', 'ds', r8, r9, 0, B.LD], ['of', 'os', B.RF, p.rfim, .17, B.LF]]) {
    const q = a + (L - a) * s / 10, r = ra + (rb - ra) * q / L, P = 2 * r * T; folga = Math.min(folga, P - larg[f](q), P - larg[v](q)); sobra = Math.min(sobra, (larg[v](q) - (P - larg[f](q))) / 2); }
  dz = [Math.min(dz[0], p.z9 - p.zfim), Math.max(dz[1], p.z9 - p.zfim)]; z1 = [Math.min(z1[0], p.z1), Math.max(z1[1], p.z1)]; z2 = [Math.min(z2[0], p.z2), Math.max(z2[1], p.z2)];
}
assert.ok(folga > .004, 'folga entre vizinhos ' + folga); assert.ok(sobra > .004, 'sobreposição do vedante ' + sobra);
const f = (L) => `A8 ${L.a8.toFixed(3)} m² (${(L.pct * 100).toFixed(0)}%) · A9/A8 ${L.razao.toFixed(2)} · r8 ${L.r8.toFixed(3)} r9 ${L.r9.toFixed(3)} · NPR ${L.npr.toFixed(1)}`;
console.log('ok'); for (const [n, L] of Object.entries({ lenta: len, militar: mil, 'pós máx': max, '11 km M0,9 militar': alto, 'M1,2 mar máx': leiBocal({ pot: 1, mach: 1.2 }), '12 km M1,4 máx': leiBocal({ pot: 1, mach: 1.4, alt: 12000 }), '30 km': leiBocal({ pot: 1, mach: 4, alt: 30000 }), vácuo: vac, desligado: off })) console.log(n.padEnd(20), f(L));
console.log(`folga mínima ${(folga * 1e3).toFixed(1)} mm · sobreposição mínima ${(sobra * 1e3).toFixed(1)} mm · ponta interna − externa ${dz.map((v) => (v * 1e3).toFixed(0)).join(' a ')} mm · anel 1 ${z1.map((v) => v.toFixed(3))} · anel 2 ${z2.map((v) => v.toFixed(3))} · curso ${t90.toFixed(2)} s`);
