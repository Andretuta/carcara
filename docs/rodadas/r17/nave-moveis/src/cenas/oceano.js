// Atlântico: mar aberto contra o sol, recife raso turquesa e o pouso do sol no fim.
import { THREE, curva, suave, mist, semente, tremor, limita } from '../nucleo.js';
import { base, V, GR, dirSol, aponta } from '../base.js';
import { Oceano } from '../oceano.js';
import { Tufos } from '../particulas.js';

const T = (h) => { const x = Math.sin(h * 127.1) * 43758.5453; return x - Math.floor(x); };

// planos: cada um devolve sol, névoa, trajetória da nave e câmera
export const PLANOS = {
  aberto: {   // rente ao mar, contra o sol
    raso: null, sol: dirSol(15, -9), E: V(20, 19, 17.5), mie: .9, imagem: { expo: .66, contraste: 1.24, satur: 1.16, risco: .06 }, nv: [[.8, 2.7, .3, 1], [6, 0, 3, 1.3], [.9, 0, 0, 1]], ob: 1 / 110,
    vel: 62, nave: (t) => ({ p: V(Math.sin(t * .5) * 3, 7.2 + Math.sin(t * .9) * .5, -62 * t), rol: Math.cos(t * .5) * -.1, arf: .035 }),
    cam: (t, n) => { const k = suave(0, 9, t); return { p: n.p.clone().add(V(mist(-15, 11, k), mist(-1.6, 3.4, k), mist(27, 31, k))), a: n.p.clone().add(V(mist(3, -1, k), .3, -16)), fov: 46 }; }, pot: 1,
  },
  recife: {   // passagem sobre o recife, visto do alto
    raso: [150, 620], sol: dirSol(56, 38), E: V(20, 20, 20), mie: .7, imagem: { expo: .6, contraste: 1.26, satur: 1.2 }, nv: [[.9, 2.4, .3, 1], [2, 0, 9, 1.4], [.9, 0, 0, 1]], ob: 1 / 110,
    vel: 55, nave: (t) => ({ p: V(26 - t * 6, 13 + Math.sin(t * .7) * .6, 260 - 55 * t), rol: .22 + .1 * Math.sin(t * .8), arf: .02 }),
    cam: (t, n) => { const k = suave(0, 8, t); return { p: n.p.clone().add(V(mist(24, -14, k), mist(27, 15, k), mist(30, 34, k))), a: n.p.clone().add(V(mist(-4, 2, k), mist(-7, 0, k), mist(-10, -34, k))), fov: 50 }; }, pot: .8,
  },
};

export async function cria(f) {
  const b = await base(f, { comp: { nuvens: true, passosNuv: 280 }, cubo: 512 }), { nuc, camera, cena, q, nave } = b;
  const mar = await Oceano.cria(nuc, f.ceu, b.so, { vento: 10.5, dir: 2.2, raso: true, espLim: [.93, .9, .84], espGan: [3, 2.2, 1.3] }); cena.add(mar.obj); q.uAO.value.x = 0; q.uChao.value.set(.006, .02, .035);
  const bor = new Tufos(nuc, f.ceu, b.luz, 5200, { tipo: 1 }), dn = V(0, 0, 0);
  b.PLANOS = PLANOS; b.plano = 'aberto'; b.mar = mar; b.bor = bor;
  b.preQuadro = (t) => {
    const P = b.P = PLANOS[b.plano]; b.imagem = P.imagem; nuc.obturador = P.ob; b.comNave(); b.poeSol(P.sol, P.E, P.mie);
    q.uNv.value.fromArray(P.nv[0]); q.uNv2.value.fromArray(P.nv[1]); q.uNv3.value.fromArray(P.nv[2]);
    if (b.chaveAmb !== b.plano) q.uAmbCima.value.set(1.2, 2, 4); b.ambiente(V(0, 30, 0), b.plano, .35);
    const u = mar.uni; u.uAmb.value = b.amb.cubo.texture; u.uAmbCima.value.copy(b.amb.cima); u.uSolE.value.copy(b.solE); u.uRasoA.value = P.raso ? P.raso[0] : -99999; u.uRasoB.value = P.raso ? P.raso[1] : -99998;
    const w = bor.uni; w.uSolE.value.copy(b.solE); w.uAmb.value.copy(b.amb.cima).multiplyScalar(1.1); w.uCor.value.set(.95, .98, 1); w.uSuave.value = 1.6; w.uFase.value = 1;
    mar.espuma(t + 20);
  };
  b.atualiza = (t) => {
    const P = b.P, n = P.nave(t), d = P.nave(t + .05).p.sub(n.p).normalize(); nave.grupo.position.copy(n.p); aponta(nave.grupo, V(d.x, d.y + n.arf, d.z).normalize(), n.rol); nave.estado({ t, empuxo: P.pot }); b.jatos.estado({ t, pot: P.pot, abertura: .55 }); nave.grupo.updateMatrixWorld(true);
    const c = P.cam(t, n); camera.position.copy(c.p); camera.position.y = Math.max(1.8, camera.position.y); camera.lookAt(c.a); camera.fov = c.fov; camera.rotateZ(tremor(t * .8, 1) * .006); camera.rotateX(tremor(t, 2) * .003); camera.updateMatrixWorld();
    b.n = n;
  };
  b.preAmostra2 = b.preAmostra;
  b.preAmostra = (t, i, N, n) => {
    b.preAmostra2(t, i, N, n); const P = b.P;
    if (i === 0) b.sombraNave(16);
    mar.ondas(t + 20); if (P.raso && i % 4 === 0) mar.causticas(b.sol); mar.mira(camera, n);
    const alt = limita(1 - (b.n.p.y - 5) / 14); mar.uni.uLava.value.set(b.n.p.x, b.n.p.z + 6, 7 + (1 - alt) * 5, alt * .85); mar.uni.uLavaDir.value.set(0, -1, 0, 0);
// borrifo levantado pelos jatos: nasce sob os motores, é arrastado pelo escape e cai; k par = névoa, k ímpar = gotas
    bor.limpa(); if (alt > .02) for (let k = 0; k < 5000; k++) {
      const gota = k & 1, vida = gota ? .5 + .7 * T(k * 3.7) : .9 + 1.1 * T(k * 3.7), fase = T(k * 1.3) * vida, x0 = t + 50 + fase, cic = Math.floor(x0 / vida), id = x0 - cic * vida, te = t - id, s = k * 17.13 + cic * 7.7, a = id / vida;
      const e = P.nave(te).p, la = T(s) < .5 ? -1 : 1, lat = la * (1.6 + T(s + 1) * 2.6), sobe = (gota ? 5 : 2.4) + (gota ? 7 : 5) * T(s + 2) ** 2, vx = la * (1.5 + (gota ? 9 : 6) * T(s + 3)), at = 2 + 13 * T(s + 4), arr = P.vel * .72 * (1 - Math.exp(-1.5 * id)) / 1.5;
      const y = .1 + sobe * id - (gota ? 4.9 : 2.2 + 1.6 * T(s + 6)) * id * id; if (y < -.5) continue; const vz = -P.vel * .72 * Math.exp(-1.5 * id);
      if (gota) bor.poe(e.x + lat + vx * id, y, e.z + at - arr, (.016 + .035 * T(s + 5) ** 2), .7 * alt * suave(1, .7, a), 0, k % 16, .05, vx, sobe - 9.8 * id, vz + P.vel * .5);
      else { const r = (.35 + 1.0 * T(s + 5) ** 1.5) * (1 + 3 * a); bor.poe(e.x + lat + vx * id, y + r * .25, e.z + at - arr, r, .2 * alt * Math.pow(1 - a, 1.2) * suave(0, .08, a), s % 6.28 + id * (T(s + 8) - .5) * 2, Math.floor(T(s + 9) * 16)); }
    }
    bor.pronto(n, camera, b.sol);
  };
  return b;
}
