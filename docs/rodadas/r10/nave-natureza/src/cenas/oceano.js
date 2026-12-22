// Atlântico: mar aberto contra o sol, recife raso turquesa e o pouso do sol no fim.
import { THREE, curva, suave, mist, semente, tremor, limita } from '../nucleo.js';
import { base, V, GR, dirSol, aponta } from '../base.js';
import { Oceano } from '../oceano.js';
import { Tufos } from '../particulas.js';
import { borrifo } from '../borrifo.js';

// planos: cada um devolve sol, névoa, trajetória da nave e câmera; prof = fundo médio (m) que entra na dispersão; quebra = quanto da cobertura de Monahan
export const PLANOS = {
  aberto: {   // rente ao mar, contra o sol
    raso: null, prof: 4000, quebra: 1, sol: dirSol(15, -9), E: V(20, 19, 17.5), mie: .9, imagem: { expo: .66, contraste: 1.24, satur: 1.16, risco: .012 }, nv: [[.8, 2.7, .3, 1], [6, 0, 3, 1.3], [.9, 0, 0, 1]], ob: 1 / 110,
    vel: 62, nave: (t) => ({ p: V(Math.sin(t * .5) * 3, 7.2 + Math.sin(t * .9) * .5, -62 * t), rol: Math.cos(t * .5) * -.1, arf: .035 }),
    cam: (t, n) => { const k = suave(0, 9, t); return { p: n.p.clone().add(V(mist(-15, 11, k), mist(-1.6, 3.4, k), mist(27, 31, k))), a: n.p.clone().add(V(mist(3, -1, k), .3, -16)), fov: 46 }; }, pot: 1,
  },
  recife: {   // passagem sobre o recife, visto do alto
    raso: [150, 620], prof: 5, quebra: .15, sol: dirSol(56, 38), E: V(20, 20, 20), mie: .7, imagem: { expo: .6, contraste: 1.26, satur: 1.2 }, nv: [[.9, 2.4, .3, 1], [2, 0, 9, 1.4], [.9, 0, 0, 1]], ob: 1 / 110,
    vel: 55, nave: (t) => ({ p: V(26 - t * 6, 13 + Math.sin(t * .7) * .6, 260 - 55 * t), rol: .22 + .1 * Math.sin(t * .8), arf: .02 }),
    cam: (t, n) => { const k = suave(0, 8, t); return { p: n.p.clone().add(V(mist(24, -14, k), mist(27, 15, k), mist(30, 34, k))), a: n.p.clone().add(V(mist(-4, 2, k), mist(-7, 0, k), mist(-10, -34, k))), fov: 50 }; }, pot: .8,
  },
};

export async function cria(f) {
  const b = await base(f, { comp: { nuvens: true, passosNuv: 280 }, cubo: 512 }), { nuc, camera, cena, q, nave } = b;
  const mar = await Oceano.cria(nuc, f.ceu, b.so, { vento: 10.5, dir: 2.2, raso: true }); cena.add(mar.obj); q.uAO.value.x = 0; q.uChao.value.set(.006, .02, .035);
  const bor = new Tufos(nuc, f.ceu, b.luz, 9000, { tipo: 1 }), dn = V(0, 0, 0);
  b.PLANOS = PLANOS; b.plano = 'aberto'; b.mar = mar; b.bor = bor;
  b.preQuadro = (t) => {
    const P = b.P = PLANOS[b.plano]; b.imagem = P.imagem; nuc.obturador = P.ob; b.comNave(); b.poeSol(P.sol, P.E, P.mie);
    q.uNv.value.fromArray(P.nv[0]); q.uNv2.value.fromArray(P.nv[1]); q.uNv3.value.fromArray(P.nv[2]);
    if (b.chaveAmb !== b.plano) { q.uTempo.value = 0; q.uAmbCima.value.set(1.2, 2, 4); q.uAmbBaixo.value.set(.4, .7, 1.4); } b.ambiente(V(0, 30, 0), b.plano, .35);
    const u = mar.uni; u.uAmb.value = b.amb.cubo.texture; u.uAmbCima.value.copy(b.amb.cima); u.uSolE.value.copy(b.solE); u.uRasoA.value = P.raso ? P.raso[0] : -99999; u.uRasoB.value = P.raso ? P.raso[1] : -99998;
    const w = bor.uni; w.uSolE.value.copy(b.solE); w.uAmb.value.copy(b.amb.cima).multiplyScalar(1.1); w.uCor.value.set(.95, .98, 1); w.uSuave.value = 1.6; w.uFase.value = 1;
    mar.o.prof = P.prof; mar.o.quebra = P.quebra; mar.espuma(t + 20);
  };
  b.atualiza = (t) => {
    const P = b.P, n = P.nave(t), d = P.nave(t + .05).p.sub(n.p).normalize(); nave.grupo.position.copy(n.p); aponta(nave.grupo, V(d.x, d.y + n.arf, d.z).normalize(), n.rol); nave.estado({ t, empuxo: P.pot }); b.jatos.estado({ t, pot: P.pot, abertura: .55 }); nave.grupo.updateMatrixWorld(true);
    const c = P.cam(t, n); camera.position.copy(c.p); camera.position.y = Math.max(1.8, camera.position.y); camera.lookAt(c.a); camera.fov = c.fov; camera.rotateZ(tremor(t * .8, 1) * .006); camera.rotateX(tremor(t, 2) * .003); camera.updateMatrixWorld();
    b.n = n; b.d = d;
  };
  b.preAmostra2 = b.preAmostra;
  b.preAmostra = (t, i, N, n) => {
    b.preAmostra2(t, i, N, n); const P = b.P;
    if (i === 0) b.sombraNave(16);
    mar.ondas(t + 20); if (P.raso && i % 4 === 0) mar.causticas(b.sol); mar.mira(camera, n);
    const alt = limita(1 - (b.n.p.y - 5) / 14), h = Math.hypot(b.d.x, b.d.z), dir = [b.d.x / h, b.d.z / h], v = mar.vento.uni.uVento.value; mar.uni.uNav.value.set(b.n.p.x, b.n.p.y, b.n.p.z, alt); mar.uni.uNavD.value.set(dir[0], dir[1], P.vel, 4.5 + (1 - alt) * 4); mar.uni.uPasso.value.set(...dir).multiplyScalar(P.vel * P.ob / N);
    borrifo(bor, t, { nave: (q) => P.nave(q).p, dir, vel: P.vel, forca: alt, ar: [v.x * 8, v.y * 8], passo: P.ob / N });
    bor.pronto(n, camera, b.sol);
  };
  return b;
}
