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
  livre: { ...BASE, dur: 8, tau: () => 5000, o: () => sobre(290, 150, 60), olha: () => V(0, -3000, 0), fov: 45 },
};

export async function cria(f) {
  const lua = await Lua.cria(f), b = await base(f, { comp: await lua.opComp(), cubo: 256, far: 6e6, enche: true }), { nuc, camera, q, nave } = b;
  await b.prepCabine(); b.PLANOS = PLANOS; b.plano = 'livre'; b.lua = lua; const M = lua.uni, O = lua.org, Z = V(0, 0, 0); b.cena.add(lua.obj); lua.obj.renderOrder = 5;
  const pedras = b.pedras = new Pedras(b.luz, lua), tr = b.tracos = new Tracos(b.luz);
  const poe = (t) => {   // onde a nave está sobre a Lua e em que ponto do impacto estamos
    const P = b.P, tau = b.tau = P.tau ? P.tau(t) : 0; O.copy(P.o(t)); lua.cortina(P.semCortina ? 0 : tau); const s = cresce(tau);
    M.uImp.value.set(s, P.calor ?? 1, tau > 0 ? frente(tau) : 0, P.raios ?? 1); const mg = tau > 0 ? (P.magma ?? 1) * suave(0, 20, tau) : 0; M.uMag.value.set(9, 3.4, .75, 6.5).multiplyScalar(mg); q.uMagV.value.set(30, 11.5, 2.6).multiplyScalar(mg * mist(1, .5, suave(60, 400, tau)));
    const c = P.clarao ? P.clarao(t) : 0; M.uCla.value.set(60 * c, 52 * c, 44 * c, 9000); q.uClaV.value.set(9 * c, 7.6 * c, 6 * c, 0);
  };
  b.preQuadro = (t) => {
    const P = b.P = PLANOS[b.plano]; b.imagem = typeof P.imagem === 'function' ? P.imagem(t) : P.imagem; nuc.obturador = P.ob; lua.obj.material = P.globo ? lua.globo : lua.perto; if (!P.cabine) b.verNave();
    b.sol.copy(P.sol); f.ceu.uni.uSol.value.copy(P.sol); f.ceu.uni.uE.value.copy(P.E); b.solE.copy(P.E); b.dl.position.copy(P.sol); b.dl.color.setRGB(P.E.x, P.E.y, P.E.z); q.uEstrelas.value = P.estrelas ?? .035; q.uAO.value.set(P.cabine ? 1 : .9, P.cabine ? .1 : 2);
    const te = P.terra || [101.9, 11, -6, -52]; lua.poeTerra(rumo(te[0], te[1]), 1.0, te[2], te[3]); poe(t);
  };
  b.atualiza = (t, i) => {
    const P = b.P; poe(t); nave.grupo.visible = false; for (const j of b.jatos.l) j.visible = false; b.jatos.ativo = false;
    camera.position.set(0, 0, 0); camera.up.copy(zen(O)); camera.lookAt(P.olha(t).sub(O)); camera.fov = P.fov; camera.updateMatrixWorld(); lua.ajusta(camera, nuc.h);
  };
  const pre = b.preAmostra; b.preAmostra = (t, i, N, n) => { pre(t, i, N, n); M.uJit.value.fromArray(n.jit); lua.ajusta(camera, n.h); tr.limpa(); tr.pronto(n, camera); pedras.pronto(n, camera, b.P.semPedras ? 0 : b.tau); b.bri.limpa(); b.bri.pronto(n, camera); };
  return b;
}
