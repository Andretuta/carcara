// Barreira do som sobre o mar: um avião de acompanhamento filma de teleobjetiva enquanto a nave acelera de Mach 0,90 a 1,07. O cone nasce, o choque risca a água e passa pela câmera.
import { THREE, suave, mist, tremor, limita } from '../nucleo.js';
import { base, V, dirSol, aponta } from '../base.js';
import { Oceano } from '../oceano.js';
import { Tufos } from '../particulas.js';
import { Sonico } from '../sonico.js';
import { ar, atitudeEm, estrondo } from '../voo.js';
import { piloto } from '../superficies.js';

const T = (h) => { const x = Math.sin(h * 127.1) * 43758.5453; return x - Math.floor(x); }, SOM = ar(20).som;
// Mach(t) em rampa suave e o caminho percorrido (integral exata da rampa): qualquer quadro sai igual fora de ordem
const M0 = .9, DM = .165, TR = 5.4, rampa = (t) => limita(t / TR), machEm = (t) => M0 + DM * rampa(t) ** 2 * (3 - 2 * rampa(t)), anda = (t) => SOM * (M0 * t + DM * TR * (rampa(t) ** 3 - rampa(t) ** 4 / 2) + DM * Math.max(0, t - TR));
const beta = (t) => Math.sqrt(Math.max(0, machEm(t) ** 2 - 1)), RC = 1211, WC = 265 / RC;

export const PLANOS = {
  passagem: {
    dur: 6, sol: dirSol(27, -27) /* a -52 a câmera terminava o plano dentro do reflexo e mais de metade do quadro estourava */, E: V(20, 19.2, 17.8), mie: .8, ob: 1 / 220, ur: .87, imagem: { expo: .6, contraste: 1.2, satur: 1.12 }, nv: [[1.1, 2.7, .33, 1], [3, 0, 5, 1.2], [.9, 0, 0, 1]],
    nave: (t) => V(.8 * Math.sin(t * .8), 14.5 + .4 * Math.sin(t * 1.1), -anda(t)), pot: (t) => mist(.8, 1, suave(-1, 1, t)), camera: (t) => V(97 + 1.2 * tremor(t * .5, 41), mist(46, 27, suave(2.2, 6, t)) + 1.1 * tremor(t * .6, 42), -60 - 310 * t),
    cam: (t, p) => { const s = b_choque(t), q = PLANOS.passagem.camera(t), k = suave(0, 6, t); return { p: q, a: p.clone().add(V(0, mist(.6, 0, k), mist(-1, 3, k)).add(V(0, tremor(t * 1.7, 43) * .45, tremor(t * 1.3, 44) * .8))), fov: mist(11.5, 16, suave(1.2, 3.4, t)), s }; },
  },
  curva: {   // curva de 6 g a Mach 0,78: vapor no extradorso e vórtices nas pontas
    dur: 4, sol: dirSol(30, 70), E: V(20, 19.2, 17.8), mie: .8, ob: 1 / 160, ur: .87, imagem: { expo: .6, contraste: 1.2, satur: 1.12 }, nv: [[1.1, 2.7, .33, 1], [3, 0, 5, 1.2], [.9, 0, 0, 1]],
    nave: (t) => V(RC - RC * Math.cos(WC * t), 70, -RC * Math.sin(WC * t)), pot: () => 1,
    cam: (t, p) => { const a = WC * t, d = V(Math.sin(a), 0, -Math.cos(a)), l = V(Math.cos(a), 0, Math.sin(a)); return { p: p.clone().addScaledVector(d, mist(-34, -16, t / 4)).addScaledVector(l, 24).add(V(0, 9, 0)), a: p.clone().addScaledVector(d, -4), fov: 42, s: 0 }; },
  },
};

// instantes em que o choque do nariz e o da cauda passam por um ponto que anda em c(t); cone preso à nave com meio-ângulo asin(1/M)
const zero = (f, a, b) => { for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (f(m) > 0) a = m; else b = m; } return b; }, T0 = zero((t) => 1 - machEm(t), 0, TR);
const passa = (c, dz) => zero((t) => { const n = PLANOS.passagem.nave(t), q = c(t); return n.z + dz + Math.hypot(q.x - n.x, q.y - n.y) * beta(t) - q.z; }, T0, 9);
const cam0 = PLANOS.passagem.camera, T1 = passa(cam0, -12), T2 = passa(cam0, 11.6);
// números para sintetizar o som: na câmera, que voa junto a 310 m/s, os dois estampidos chegam bem mais separados do que para quem está parado
export const SONS = (() => { const n = PLANOS.passagem.nave(T1), c = cam0(T1), d = Math.hypot(c.x - n.x, c.y - n.y), M = machEm(T1), o = { M, d, alt: c.y, altNave: n.y }, noAr = estrondo({ ...o, kr: 1 }), agua = estrondo({ M, d: n.y, alt: 0, altNave: n.y });
  return { mach1: +T0.toFixed(3), traves: +zero((t) => PLANOS.passagem.nave(t).z - cam0(t).z, 0, 6).toFixed(3), choqueNariz: +T1.toFixed(3), choqueCauda: +T2.toFixed(3), intervaloCamera: +(T2 - T1).toFixed(3), intervaloParado: +noAr.intervalo.toFixed(4), distancia: +d.toFixed(1), mach: +M.toFixed(3), picoCamera: Math.round(noAr.pico), dBCamera: +noAr.dB.toFixed(1), picoAgua: Math.round(Math.min(agua.pico, 6900)),   // ponytail: a 14 m a fórmula de campo distante dá 17 kPa; fica no maior valor já medido (144 lb/pé², passagem a ~30 m)
    meioAngulo: +(noAr.mu * 180 / Math.PI).toFixed(1), subida: +noAr.subida.toFixed(5) }; })();
const b_choque = (t) => [T1, T2].reduce((s, k, i) => { const x = t - k; return x <= 0 ? s : s + (i ? .75 : 1) * Math.exp(-x / .17) * Math.sin(x * 88 + i) * Math.min(1, x / .006); }, 0);

export async function cria(f) {
  const b = await base(f, { near: 1, comp: { nuvens: true, passosNuv: 160 }, cubo: 512 }), { nuc, camera, cena, q, nave } = b;
  const mar = await Oceano.cria(nuc, f.ceu, b.so, { vento: 9, dir: 2.4, espLim: [.93, .9, .84], espGan: [3, 2.2, 1.3] }); cena.add(mar.obj); q.uAO.value.x = 0; q.uChao.value.set(.006, .02, .035);
  const bor = new Tufos(nuc, f.ceu, b.luz, 5200, { tipo: 1 }), son = new Sonico(nuc, f.ceu, nave, b.so, b.luz); b.PLANOS = PLANOS; b.plano = 'passagem'; Object.assign(b, { mar, bor, son, SONS });
  b.preQuadro = (t) => {
    const P = b.P = PLANOS[b.plano]; b.imagem = P.imagem; nuc.obturador = P.ob; b.verNave(); b.poeSol(P.sol, P.E, P.mie);
    q.uNv.value.fromArray(P.nv[0]); q.uNv2.value.fromArray(P.nv[1]); q.uNv3.value.fromArray(P.nv[2]); if (b.chaveAmb !== b.plano) q.uAmbCima.value.set(1.2, 2, 4); b.ambiente(V(0, 30, 0), b.plano, .35);
    const u = mar.uni; u.uAmb.value = b.amb.cubo.texture; u.uAmbCima.value.copy(b.amb.cima); u.uSolE.value.copy(b.solE); const w = bor.uni; w.uSolE.value.copy(b.solE); w.uAmb.value.copy(b.amb.cima).multiplyScalar(1.1); w.uCor.value.set(.95, .98, 1); w.uSuave.value = 1.6; w.uFase.value = 1; mar.espuma(t + 20);
  };
  b.atualiza = (t) => {
    const P = b.P, p = P.nave(t), a = b.n = atitudeEm(P.nave, t, { solo: 0 }); nave.grupo.position.copy(p); aponta(nave.grupo, V(a.dir.x, a.dir.y, a.dir.z), a.rola); nave.estado({ t, sup: piloto(P), empuxo: P.pot, mach: machEm }); nave.solo(b, { tipo: 'mar', altura: p.y, t }); b.jatos.estado({ t, pot: P.pot(t), abertura: .6 }); nave.grupo.updateMatrixWorld(true); b.vel = a.vel;
    son.estado({ t, b, mach: a.mach, n: a.n, ur: P.ur, alt: p.y, vel: a.vel, a: a.a });
    const c = P.cam(t, p); camera.position.copy(c.p); camera.lookAt(c.a); camera.fov = c.fov; const e = camera.fov / 45; camera.rotateX((tremor(t * 2.3, 2) * .0022 + c.s * .011) * e * 1.6); camera.rotateY(c.s * .006 * e); camera.rotateZ(tremor(t * .8, 1) * .004 + c.s * .006); camera.updateMatrixWorld();
  };
  const antes = b.preAmostra;
  b.preAmostra = (t, i, N, n) => {
    antes(t, i, N, n); son.liga(n, camera); b.chama(mar.uni); mar.uni.uPasso.value.set(0, -b.vel * b.P.ob / N); mar.ondas(t + 20); mar.mira(camera, n);
    const p = nave.grupo.position; mar.uni.uLava.value.set(p.x, p.z + 14, 7, .22); mar.uni.uLavaDir.value.set(0, -1, 0, 0);
    // o choque bate na água e levanta uma linha de borrifo: cada gota nasce onde a hipérbole do cone cruza o mar e fica parada enquanto a frente segue
    bor.limpa(); if (b.plano === 'passagem') for (let k = 0; k < 5200; k++) {
      const gota = k & 1, linha = k % 8 === 2, vida = linha ? .02 + .02 * T(k * 3.7) : .05 + (gota ? .15 : .28) * T(k * 3.7) ** 1.5, x0 = t + 50 + T(k * 1.3) * vida, cic = Math.floor(x0 / vida), id = x0 - cic * vida, te = t - id, M = machEm(te); if (M < 1.001) continue; const s = k * 17.13 + cic * 7.7, e = P0(te), x = 3 - 78 * T(s + 1) ** 1.3, r = Math.hypot(x, e.y), falha = .35 + .65 * suave(.25, .7, .5 + .5 * Math.sin(x * .31 + 2 * Math.sin(e.z * .011 + x * .05))), F = suave(1.001, 1.02, M) * Math.pow(e.y / r, .45) * falha, z = e.z - 12 + r * beta(te) + (T(s + 2) - .5) * (.3 + r * .012) + (T(s + 6) < .3 ? 23.6 : 0), a = id / vida;
      const v0 = (gota ? 24 : 9) * F * (.2 + T(s + 3) ** 2), y = .05 + v0 * (1 - Math.exp(-5 * id)) / 5 - (gota ? 4.9 : 1.6) * id * id; if (y < -.4) continue; const ta = gota ? .022 + .05 * T(s + 5) ** 3 : linha ? .16 + .2 * T(s + 5) : (.45 + .8 * T(s + 5) ** 2) * (.5 + 1.6 * a);
      const est = b.P.ob / N / ta;   // a câmera anda a 310 m/s: tudo vira risco entre uma amostra e a outra
      bor.poe(e.x + x, y + ta * .2, z, ta, (gota ? .75 : linha ? .3 : .075) * F * (1 - a) ** 1.3 / (1 + est * 310), s % 6.28, k % 16, est, 0, v0, 310);
    }
    bor.pronto(n, camera, b.sol);
  };
  const P0 = PLANOS.passagem.nave;
  return b;
}
