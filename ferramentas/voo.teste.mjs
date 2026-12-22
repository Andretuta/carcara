// Confere a física de src/voo.js. Uso: node ferramentas/voo.teste.mjs
import assert from 'node:assert/strict';
import { ar, mach, atitude, atitudeEm, estrondo, claDe, CARC, G0, GRAU } from '../src/voo.js';
const perto = (a, b, tol, que) => assert.ok(Math.abs(a - b) <= tol, `${que}: deu ${a}, esperado ${b} ± ${tol}`), v = (x, y, z) => ({ x, y, z });

// atmosfera padrão de 1976 (valores da tabela)
for (const [alt, T, p, rho, som] of [[0, 288.15, 101325, 1.225, 340.29], [5000, 255.68, 54048, .73643, 320.55], [11000, 216.77, 22700, .3648, 295.15], [20000, 216.65, 5529.3, .08891, 295.07], [50000, 270.65, 79.779, 1.0269e-3, 329.8]]) {
  const a = ar(alt); perto(a.T, T, .05, 'T ' + alt); perto(a.p / p, 1, .002, 'p ' + alt); perto(a.rho / rho, 1, .002, 'rho ' + alt); perto(a.som, som, .1, 'som ' + alt);
}
perto(mach(340.29, 0), 1, 1e-3, 'Mach ao nível do mar'); assert.ok(mach(300, 11000) > mach(300, 0), 'no ar frio a mesma velocidade dá mais Mach');

// voo reto: 1 g, asas niveladas, sustentação = peso
const reto = atitude({ p: v(0, 500, 0), v: v(0, 0, -160) }); perto(reto.n, 1, 1e-9, 'n reto'); perto(reto.rola, 0, 1e-9, 'rola reto');
perto(reto.alfa * claDe(reto.mach, CARC.b ** 2 / CARC.S) * reto.q * CARC.S / (CARC.m * G0), 1, 1e-6, 'sustentação = peso'); assert.ok(reto.dir.y > 0 && reto.dir.z < -.99, 'nariz um pouco acima da trajetória');

// curva coordenada para a direita (+x voando para −z): tan φ = V²/(gR), n = 1/cos φ e a asa direita desce (rola < 0 em aponta)
const V = 120, R = 1400, curva = (t) => v(R - R * Math.cos(V / R * t), 300, -R * Math.sin(V / R * t)), fi = Math.atan(V * V / (G0 * R)), c = atitudeEm(curva, 0, { suaviza: 0 });
perto(-c.rola, fi, .02, 'inclinação da curva'); perto(c.n, 1 / Math.cos(fi), .01, 'fator de carga'); perto(-atitudeEm(curva, 3).rola, fi, .02, 'inclinação suavizada'); assert.ok(c.alfa > atitude({ p: v(0, 300, 0), v: v(0, 0, -V) }).alfa, 'curva pede mais ângulo de ataque');
perto(atitudeEm((t) => v(-curva(t).x, 300, curva(t).z), 0).rola, fi, .02, 'curva para a esquerda');

// limites: lento demais trava no máximo e avisa; no vácuo a asa não manda; mergulho a 0 g não vira a nave
const lento = atitude({ p: v(0, 20, 0), v: v(0, 0, -45) }, { solo: 0 }); perto(lento.alfa, 17 * GRAU, 1e-9, 'limite de alfa'); assert.ok(lento.sobra > 1, 'avisa que falta velocidade');
perto(atitude({ p: v(0, 200000, 0), v: v(0, 0, -7600) }).alfa, 0, 1e-3, 'sem ar não há ângulo de ataque'); const zero = atitude({ p: v(0, 3000, 0), v: v(0, 0, -200), a: v(.3, -G0, 0) }); assert.ok(Math.abs(zero.rola) < .3 && Math.abs(zero.alfa) < .01, '0 g calmo');

// rasante: a folga desconta o ponto mais baixo da nave inclinada e o efeito solo reduz o ângulo de ataque
const ras = atitude({ p: v(0, 8, 0), v: v(0, 0, -100) }, { solo: 0 }), alto = atitude({ p: v(0, 80, 0), v: v(0, 0, -100) }, { solo: 0 }); assert.ok(ras.alfa < alto.alfa, 'efeito solo'); assert.ok(ras.folga > 5 && ras.folga < 7, 'folga ' + ras.folga);
assert.ok(atitude({ p: v(0, 8, 0), v: v(0, 0, -100), a: v(9, 0, 0) }, { solo: 0 }).folga < ras.folga - 3, 'ponta da asa desce na curva');

// contínua numa manobra em S de 1,6 g: rolagem abaixo de 170°/s, e a taxa também não dá tranco entre quadros; e pura: mesma entrada, mesma saída
const S = (t) => v(20 * Math.sin(t * .9), 40 + 8 * Math.sin(t * .6), -110 * t), q = Array.from({ length: 300 }, (_, i) => atitudeEm(S, i / 30, { solo: 0 }));
for (let i = 2; i < q.length; i++) for (const [k, max, tranco] of [['rola', .1, .012], ['alfa', .01, .002]]) { const d = q[i][k] - q[i - 1][k], d0 = q[i - 1][k] - q[i - 2][k]; assert.ok(Math.abs(d) < max && Math.abs(d - d0) < tranco, `${k} salta no quadro ${i}: ${d}`); }
assert.deepEqual(atitudeEm(S, 4.2), atitudeEm(S, 4.2));

// estrondo: em altitude cai na faixa de 1 a 10 lb/pé² (48 a 480 Pa) da ficha da Força Aérea dos EUA; abaixo de 30 m a NASA registrou de 20 a 144 lb/pé²; decai com d^(−3/4); cone asin(1/M)
const alto14 = estrondo({ M: 1.93, d: 14630 }), baixo30 = estrondo({ M: 1.05, d: 60 }); assert.ok(alto14.pico > 48 && alto14.pico < 480, 'pico em altitude ' + alto14.pico); assert.ok(baixo30.pico > 20 * 47.88 && baixo30.pico < 144 * 47.88, 'pico em rasante ' + baixo30.pico);
perto(estrondo({ M: 1.2, d: 100, altNave: 0 }).pico / estrondo({ M: 1.2, d: 1600, altNave: 0 }).pico, 8, .001, 'queda com a distância'); perto(estrondo({ M: 2, d: 100 }).mu, 30 * GRAU, 1e-9, 'cone de Mach 2');
console.log('voo.js: tudo certo');
