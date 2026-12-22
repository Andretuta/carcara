// Lua: aproximação, mira, canhão, disparo com a cratera de 120 km e o sobrevoo da rocha derretida. Origem flutuante: a nave fica em (0,0,0).
import { THREE, curva, suave, suave5, mist, tremor, limita, pulso, u } from '../nucleo.js';
import { base, V, GR, dirSol, aponta } from '../base.js';
import { Lua, Pedras, Tracos, RL, RT, TF, frente } from '../lua.js';
import { Tufos } from '../particulas.js';

// ponto sobre a Lua: distância (km) e azimute a partir do alvo, altitude (km) sobre a esfera média
export const sobre = (az, dist, alt) => { const b = dist * 1000 / RL, r = RL + alt * 1000, s = Math.sin(b); return V(s * Math.sin(az * GR) * r, Math.cos(b) * r - RL, -s * Math.cos(az * GR) * r); };
const zen = (o) => V(o.x, o.y + RL, o.z).normalize(), rumo = (az, el) => V(Math.sin(az * GR) * Math.cos(el * GR), Math.sin(el * GR), -Math.cos(az * GR) * Math.cos(el * GR));
const T0 = 1.9, ACEL = 60, BASE = { ob: 1 / 90, E: V(20, 19.4, 18.4), sol: dirSol(10, 262), imagem: { expo: 1.25, contraste: 1.24, satur: 1.08, bloom: .06, vinheta: .3 } };
const cresce = (tau) => tau <= 0 ? 0 : tau < TF ? RT / 60000 * Math.pow(tau / TF, .31) : mist(RT / 60000, 1, suave(TF, TF * 3.4, tau));

export const PLANOS = {
  // só para conferir o terreno: posição e olhar livres
  livre: { ...BASE, dur: 8, tau: () => 5000, o: () => sobre(290, 150, 60), olha: () => V(0, -3000, 0), fov: 45, livre: 1 },
  // disparo: 330 km a oeste do alvo, a 60 km de altura, com a Terra cheia no céu
  tiro: { ...BASE, dur: 10.5, o: () => sobre(298, 330, 58), tau: (t) => ACEL * (t - T0), imagem: (t) => { const d = t - T0; return { ...BASE.imagem, expo: d < 0 ? 1.25 : mist(.5, 1.2, suave(.25, 2, d)) * (d < .1 ? 1.6 : 1), branco: d >= 0 && d < .12 ? .85 * (1 - d / .12) : 0, bloom: .06 + .10 * Math.exp(-Math.max(0, d) / .5) * (d >= 0) }; },
    clarao: (t) => t < T0 ? 0 : 40 * Math.exp(-(t - T0) / .16) + 2.2 * Math.exp(-(t - T0) / 1.1), pot: (t) => .12 + .5 * pulso(1.35, 1.42, 1.6, 2.2, t), carga: (t) => suave(.1, 1.3, t) * (1 - suave(1.38, 1.7, t)), fogo: 1.38, rol: (t) => .10 - .05 * suave(1.4, 3, t),
    recuo: (t) => t < 1.38 ? 0 : 5.5 * (1 - Math.exp(-(t - 1.38) / .35)) * Math.exp(-(t - 1.38) / 5), cam: curva([[0, [10.5, 3.6, 20, 1.5, -.6, -40, 47]], [1.9, [10, 3.8, 21.5, 2.2, .2, -40, 46]], [5, [11.5, 4.4, 27, 5, 4.6, -60, 50]], [10.5, [14, 5, 33, 7, 9.5, -70, 54]]]) },
};

export async function cria(f) {
  const lua = await Lua.cria(f), b = await base(f, { comp: await lua.opComp(), cubo: 256, far: 6e6, enche: true }), { nuc, camera, q, nave } = b;
  await b.prepCabine(); b.PLANOS = PLANOS; b.plano = 'livre'; b.lua = lua; const M = lua.uni, O = lua.org, Z = V(0, 0, 0); b.cena.add(lua.obj); lua.obj.renderOrder = 5;
  const pedras = b.pedras = new Pedras(b.luz, lua), tr = b.tracos = new Tracos(b.luz);
  const poe = (t) => {   // onde a nave está sobre a Lua e em que ponto do impacto estamos
    const P = b.P, tau = b.tau = P.tau ? P.tau(t) : 0; O.copy(P.o(t)); lua.cortina(P.semCortina ? 0 : tau); const s = cresce(tau);
    M.uImp.value.set(s, P.calor ?? 1, tau > 0 ? frente(tau) : 0, P.raios ?? 1); const mg = tau > 0 ? (P.magma ?? 1) * suave(0, 20, tau) : 0; M.uMag.value.set(9, 3.4, .75, 6.5).multiplyScalar(mg); q.uMagV.value.set(30, 11.5, 2.6).multiplyScalar(mg * mist(1, .5, suave(60, 400, tau)));
    const c = P.clarao ? P.clarao(t) : 0; M.uCla.value.set(60 * c, 52 * c, 44 * c, 9000); q.uClaV.value.set(9 * c, 7.6 * c, 6 * c, 0); const dv = t - T0, kv = P.fogo && dv > 0 ? Math.exp(-dv / .13) : 0; q.uVap.value.x = kv > .004 ? 9000 + 620000 * dv : 0; q.uVaC.value.set(26 * kv, 20 * kv, 17 * kv, 0);
  };
  b.preQuadro = (t) => {
    const P = b.P = PLANOS[b.plano]; b.imagem = typeof P.imagem === 'function' ? P.imagem(t) : P.imagem; nuc.obturador = P.ob; lua.obj.material = P.globo ? lua.globo : lua.perto; if (!P.cabine) b.verNave();
    b.sol.copy(P.sol); f.ceu.uni.uSol.value.copy(P.sol); f.ceu.uni.uE.value.copy(P.E); b.solE.copy(P.E); b.dl.position.copy(P.sol); b.dl.color.setRGB(P.E.x, P.E.y, P.E.z); q.uEstrelas.value = P.estrelas ?? .035; q.uAO.value.set(P.cabine ? 1 : .9, P.cabine ? .1 : 2);
    const te = P.terra || [101.9, 11, -6, -52]; lua.poeTerra(rumo(te[0], te[1]), 1.0, te[2], te[3]); poe(t); if (P.livre) return;
    b.vivo = false; b.ambienteVivo(Z, .5); b.cena.environmentIntensity = P.env || 1.6; poeNave(t); b.sombraNave(16); const c = P.clarao ? P.clarao(t) : 0, d = V(0, 0, 0).sub(O).normalize(); b.enche.position.copy(d); b.enche.color.setRGB(c * 5, c * 4.4, c * 3.6);
  };
  // nave apontada para o alvo; `rec` = recuo do disparo ao longo do casco (m)
  const _a = V(0, 0, 0), poeNave = (t) => { const P = b.P, g = nave.grupo, r = P.recuo ? P.recuo(t) : 0, z = zen(O); _a.copy(P.alvo ? P.alvo(t) : Z).sub(O).normalize(); aponta(g, _a, P.rol ? P.rol(t) : 0, z); g.rotateX(r * .004); g.position.copy(_a).multiplyScalar(-r); g.updateMatrixWorld(true); return g; };
  const eixos = (t) => { const P = b.P; _a.copy(P.alvo ? P.alvo(t) : Z).sub(O).normalize(); const m = new THREE.Object3D(); aponta(m, _a, 0, zen(O)); m.updateMatrixWorld(true); return m.matrixWorld; };
  b.atualiza = (t, i) => {
    const P = b.P; poe(t); b.vis = 1; b.solVe = P.solVe || 0;
    if (!P.livre) {
      const g = poeNave(t), pot = P.pot ? P.pot(t) : 0, m = eixos(t), c = P.cam(t), k = P.fogo && t > P.fogo ? Math.exp(-(t - P.fogo) / .12) : 0; nave.estado({ t, empuxo: pot, canhao: P.canhao ? P.canhao(t) : 1, carga: P.carga ? P.carga(t) : 0, calor: P.fogo ? suave(P.fogo, P.fogo + .1, t) * Math.exp(-Math.max(0, t - P.fogo) / 4) : 0, modo: 1 }); b.jatos.estado({ t, pot, pres: 0, modo: 1, abertura: 1 });
      camera.position.set(c[0], c[1], c[2]).applyMatrix4(m); camera.up.copy(zen(O)); camera.lookAt(_a.set(c[3], c[4], c[5]).applyMatrix4(m)); camera.fov = c[6]; camera.rotateZ(tremor(t * 9, 1) * .004 * k + tremor(t * .6, 4) * .0035); camera.rotateX(tremor(t * 10, 2) * .004 * k); camera.updateMatrixWorld(); lua.ajusta(camera, nuc.h); return; void g;
    }
    nave.grupo.visible = false; for (const j of b.jatos.l) j.visible = false; b.jatos.ativo = false;
    camera.position.set(0, 0, 0); camera.up.copy(zen(O)); camera.lookAt(P.olha(t).sub(O)); camera.fov = P.fov; camera.updateMatrixWorld(); lua.ajusta(camera, nuc.h);
  };
  const pre = b.preAmostra; b.preAmostra = (t, i, N, n) => { pre(t, i, N, n); M.uJit.value.fromArray(n.jit); lua.ajusta(camera, n.h); const P = b.P; tr.limpa(); if (P.livre) { b.bri.limpa(); b.bri.pronto(n, camera); } else { b.luzesNave(.7); disparo(t, n); } tr.pronto(n, camera); pedras.pronto(n, camera, P.semPedras ? 0 : b.tau); };
  // projétil de plasma: sai dos trilhos e chega ao alvo em meio segundo
  const _b = V(0, 0, 0), _c = V(0, 0, 0), _q = V(0, 0, 0), disparo = (t, n) => {
    const P = b.P; if (!P.fogo) return; const boca = _b.copy(nave.canhao.userData.boca); nave.canhao.updateWorldMatrix(true, false); nave.canhao.localToWorld(boca); const alvo = _c.set(0, -1800, 0).sub(O), dt = t - P.fogo, voo = T0 - P.fogo, cg = P.carga(t);
    if (cg > .02) b.bri.poe(boca.x, boca.y, boca.z, .10 + .16 * cg, 3 * cg * cg, 7 * cg * cg, 12 * cg * cg);
    if (dt >= 0 && dt < .5) { const k = Math.exp(-dt / .07); b.bri.poe(boca.x, boca.y, boca.z, .5, 60 * k, 110 * k, 160 * k); }
    if (dt >= 0 && dt < voo + .12) { const L = boca.distanceTo(alvo), s = Math.min(1, Math.pow(dt / voo, 2.2)), d0 = L * Math.pow(Math.max(0, dt - .10) / voo, 2.2), a = _q.copy(alvo).sub(boca).normalize(), p1 = boca.clone().addScaledVector(a, Math.max(6, L * s)), p0 = boca.clone().addScaledVector(a, Math.min(L * .999, d0)); tr.poe(p0, p1, .12, .10, [16, 34, 60], .03); b.bri.poe(p1.x, p1.y, p1.z, .05, 14, 26, 40); }
    const d = t - T0; if (d >= 0) { const k = Math.exp(-d / .22), h = 4000 + 26000 * d; _q.copy(alvo).addScaledVector(zen(O), h); b.bri.poe(_q.x, _q.y, _q.z, .5, 900 * k + 10 * Math.exp(-d / .9), 760 * k + 5 * Math.exp(-d / .9), 560 * k + 1.6 * Math.exp(-d / .9)); }
    void n;
  };
  return b;
}
