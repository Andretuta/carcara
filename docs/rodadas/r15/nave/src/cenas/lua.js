// Lua: aproximação, mira, canhão, disparo com a cratera de 120 km e o sobrevoo da rocha derretida. Origem flutuante: a nave fica em (0,0,0).
import { THREE, curva, suave, suave5, mist, tremor, limita, pulso, u } from '../nucleo.js';
import { base, V, GR, dirSol, aponta } from '../base.js';
import { Lua, Pedras, RL, RT, TF, frente } from '../lua.js';
import { Disparo } from '../tiro.js';

// ponto sobre a Lua: distância (km) e azimute a partir do alvo, altitude (km) sobre a esfera média
export const sobre = (az, dist, alt) => { const b = dist * 1000 / RL, r = RL + alt * 1000, s = Math.sin(b); return V(s * Math.sin(az * GR) * r, Math.cos(b) * r - RL, -s * Math.cos(az * GR) * r); };
const plano = (x, z, alt) => sobre(Math.atan2(x, -z) / GR, Math.hypot(x, z), alt);
const zen = (o) => V(o.x, o.y + RL, o.z).normalize(), rumo = (az, el) => V(Math.sin(az * GR) * Math.cos(el * GR), Math.sin(el * GR), -Math.cos(az * GR) * Math.cos(el * GR));
const T0 = .8, VOO = 1.25, ACEL = 60, BASE = { ob: 1 / 90, E: V(20, 19.4, 18.4), sol: dirSol(10, 262), imagem: { expo: 1.25, contraste: 1.24, satur: 1.08, bloom: .06, vinheta: .3 } };
const freio = (t) => { const x = limita((t - 3.9) / 3.3); return 6200 - 620 * t + 500 * (3.3 * (x * x * x - x * x * x * x / 2) + Math.max(0, t - 7.2)); };   // altitude (km) na chegada: queda livre e depois o freio
const cresce = (tau) => tau <= 0 ? 0 : tau < TF ? RT / 60000 * Math.pow(tau / TF, .31) : mist(RT / 60000, 1, suave(TF, TF * 3.4, tau));

export const PLANOS = {
  // só para conferir o terreno: posição e olhar livres
  livre: { ...BASE, dur: 8, tau: () => 5000, o: () => sobre(290, 150, 60), olha: () => V(0, -3000, 0), fov: 45, livre: 1 },
  // chegada: a nave cai em direção à Lua, gira 180 graus e queima contra o movimento para frear
  chega: { ...BASE, globo: 1, dur: 7.5, cima: V(0, 0, -1), alvo: () => V(0, -RL, 0), o: (t) => sobre(236, 760, freio(t)), giro: (t) => Math.PI * suave5(1.3, 3.5, t), rcs: [[1.25, 1, 1], [3.2, -1, 1]], pot: (t) => suave(3.85, 4.2, t) * (1 - suave(7.1, 7.4, t)), rol: () => -.25, estrelas: .05, canhao: () => 0,
    env: 2.4, cam: curva([[0, [-9, 4.6, 29, -1, -.6, -30, 42]], [2.4, [-15, 6.5, 24, 1, 0, -14, 44]], [4.2, [-23, 7, 16, 2.6, 0, -8, 46]], [7.5, [-26, 5.5, 13, 4, -.5, -10, 46]]]) },
  // visor travando o alvo, visto da cabine
  mira: { ...BASE, cabine: true, dur: 4.5, o: () => sobre(298, 330, 58), tau: () => -1, g: 0, trem: .1, fov: 44, imagem: { ...BASE.imagem, expo: 1.05 }, olha: (t) => [.03 * Math.sin(t * .6) - .02, -.05 + .012 * Math.sin(t * .5), 0], cabeca: (t) => [.01 * Math.sin(t * .7), .02 + .006 * Math.sin(t * .9), 0], rol: (t) => mist(.10, 0, suave5(0, 3, t)),
    est: (t) => { const k = suave(.7, 2.5, t), e = 1 - suave5(.5, 2.5, t); return { pot: 0, modo: 1, alt: 58000, vel: 1640, arf: -15.4 * GR, traj: -15.4 * GR, espaco: 1, viagem: 1, lugar: 'Órbita da Lua', solta: 1, lamp: .8, mira: [5.2 * e, 2.6 * e * Math.cos(t * 2), k], aviso: t < 2.6 ? 'Buscando alvo' : 'Alvo travado' }; } },
  // sobrevoo da cratera meio dia depois: sol rasante e o piso ainda derretido
  cratera: { ...BASE, dur: 8, sol: dirSol(4.4, 262), tau: () => 43200, calor: .5, magma: .3, canhao: () => 0, semCortina: 1, semPedras: 1, brasa: [1.6, .55, .12], env: 1.2, o: (t) => plano(mist(-25.4, -8.6, t / 8), mist(-37.1, 9, t / 8), 3.4), alvo: (t) => plano(mist(-25.4, -8.6, t / 8 + 1), mist(-37.1, 9, t / 8 + 1), 3.2), rol: (t) => .20 * Math.sin(t * .5 + .4), imagem: { ...BASE.imagem, expo: .95 },
    cam: curva([[0, [17, 6.5, 20, -11, -1.8, -30, 50]], [8, [13, 4.6, 24.5, -13, -2.3, -30, 50]]]) },
  // disparo: 330 km a oeste do alvo, a 60 km de altura, com a Terra cheia no céu
  tiro: { ...BASE, dur: 8.5, o: () => sobre(298, 330, 58), tau: (t) => ACEL * (t - T0), imagem: (t) => { const d = t - T0; return { ...BASE.imagem, expo: d < 0 ? 1.25 : mist(.5, 1.2, suave(.25, 2, d)) * (d < .1 ? 1.6 : 1), branco: d >= 0 && d < .1 ? .5 * (1 - d / .1) : 0, bloom: .06 + .10 * Math.exp(-Math.max(0, d) / .5) * (d >= 0) }; },
    clarao: (t) => t < T0 ? 0 : 40 * Math.exp(-(t - T0) / .14) + .4 * Math.exp(-(t - T0) / .55), carga: () => 0, fogo: T0 - VOO, rol: (t) => .10 - .05 * suave(.4, 3, t),
    recuo: (t) => 1.6 * (t + .45) * Math.exp(-(t + .45) / 6), cam: curva([[0, [13.5, -3.8, 25, 1.4, .2, -40, 47]], [1.2, [13.4, -3, 26, 2.2, 1.2, -40, 46]], [4.4, [12.5, 3.2, 29.5, 5, 5.2, -60, 50]], [10, [14, 5, 34, 7, 9.5, -70, 54]]]) },
  // canhão de bobinas saindo do ventre: a câmera passa por baixo dele e termina olhando pelo cano, com a Lua à frente
  canhao: { ...BASE, dur: 6.1, o: () => sobre(298, 330, 58), tau: () => -1, fogo: 5.0, canhao: (t) => limita((t - .7) / 2.3), carga: (t) => suave(2.7, 4.9, t) * (1 - suave(5, 5.06, t)), env: 2.2, recuo: (t) => t < 5 ? 0 : .5 * (1 - Math.exp(-(t - 5) / .3)),
    rol: (t) => .10 + .86 * (suave5(0, 1.15, t) - suave5(3, 4.35, t)), rcs: [[-.02, 1, 0], [.86, -1, 0], [3.0, -1, 0], [4.05, 1, 0]],
    imagem: (t) => { const d = t - 5; return { ...BASE.imagem, expo: d < 0 ? 1.25 : mist(.62, 1.25, suave(.03, .5, d)), bloom: .06 + (d >= 0 ? .10 * Math.exp(-d / .12) : 0) }; },
    cam: curva([[0, [6.6, -1.3, -11.4, .5, -.9, -6.6, 42]], [1.9, [5.3, -2.0, -9.4, .6, -1.05, -6.9, 42]], [3.4, [5.0, -2.7, -5.6, .5, -1.8, -10, 45]], [4.7, [4.3, -2.9, -4.1, 1.0, -2.1, -14, 48], 'para'], [6.1, [4.25, -2.9, -4.2, 1.0, -2.1, -14, 48]]]) },
};

export async function cria(f) {
  const lua = await Lua.cria(f), b = await base(f, { comp: await lua.opComp(), cubo: 256, far: 3e7, enche: true }), { nuc, camera, q, nave } = b;
  await b.prepCabine(); b.PLANOS = PLANOS; b.plano = 'livre'; b.lua = lua; const M = lua.uni, O = lua.org, Z = V(0, 0, 0); b.cena.add(lua.obj); lua.obj.renderOrder = 5;
  const pedras = b.pedras = new Pedras(b.luz, lua), tr = b.tr, raio = new Disparo(nuc, f.ceu, b.luz), foco = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffffff, 0, 0, 2); b.cena.add(l); return l; });
  const poe = (t) => {   // onde a nave está sobre a Lua e em que ponto do impacto estamos
    const P = b.P, tau = b.tau = P.tau ? P.tau(t) : 0; O.copy(P.o(t)); lua.cortina(P.semCortina ? 0 : tau); const s = cresce(tau);
    M.uImp.value.set(s, P.calor ?? 1, tau > 0 ? frente(tau) : 0, P.raios ?? 1); const mg = tau > 0 ? (P.magma ?? 1) * suave(0, 20, tau) : 0; M.uMag.value.set(9, 3.4, .75, 6.5).multiplyScalar(mg); q.uMagV.value.set(5.4, 1.75, .34).multiplyScalar(mg * mist(1, .45, suave(40, 300, tau)));
    const c = P.clarao ? P.clarao(t) : 0; M.uCla.value.set(60 * c, 52 * c, 44 * c, 9000); q.uClaV.value.set(1.7 * c, 1.15 * c, .65 * c, 0); const dv = t - T0, liga = P.clarao && dv > 0, e = (s) => Math.exp(-dv / s), some = 1 - suave(.85, 1.75, dv); q.uVap.value.x = liga && dv < 3 ? 7000 + 215000 * Math.pow(dv, .8) : 0; q.uVaC.value.set(26 * e(.09) + 11 * e(.25) + .5 * e(.55), 23 * e(.09) + 4.4 * e(.25) + .12 * e(.55), 20 * e(.09) + 1.4 * e(.25) + .03 * e(.55), 0).multiplyScalar(some);
    M.uOnda.value.set(204000 * dv, 15000, liga ? .085 * e(2.6) * suave(0, .15, dv) : 0, 7);   /* 3,4 km/s, a velocidade das ondas de superfície */
  };
  b.preQuadro = (t) => {
    const P = b.P = PLANOS[b.plano]; b.imagem = typeof P.imagem === 'function' ? P.imagem(t) : P.imagem; nuc.obturador = P.ob; lua.obj.material = P.globo ? lua.globo : lua.perto; if (!P.cabine) b.verNave();
    b.sol.copy(P.sol); f.ceu.uni.uSol.value.copy(P.sol); f.ceu.uni.uE.value.copy(P.E); b.solE.copy(P.E); b.dl.position.copy(P.sol); b.dl.color.setRGB(P.E.x, P.E.y, P.E.z); q.uEstrelas.value = P.estrelas ?? .035; q.uAO.value.set(P.cabine ? 1 : .9, P.cabine ? .1 : 2);
    const te = P.terra || [107, 14, -6, -52]; lua.poeTerra(rumo(te[0], te[1]), 1.0, te[2], te[3]); poe(t); if (P.livre) return;
    if (!P.fogo) for (const l of foco) l.intensity = 0; b.vivo = false; b.ambienteVivo(Z, .5); if (P.cabine) { const r = V(0, 0, 0).sub(O).normalize(); P.oc ??= { ...P, pos: (x) => r.clone().multiplyScalar(x + 1) }; b.solVe = 1; b.poeCabine(t, 0, P.oc); b.sombraCabine(); b.telasCabine(t, P.oc); b.enche.color.setRGB(0, 0, 0); return; } b.cena.environmentIntensity = P.env || 1.6; poeNave(t); b.sombraNave(16); const c = P.clarao ? P.clarao(t) : 0, d = V(0, 0, 0).sub(O).normalize(); b.enche.position.copy(d); b.enche.color.setRGB(c * 5, c * 4.4, c * 3.6); if (P.brasa) { b.enche.position.copy(zen(O)).negate(); b.enche.color.setRGB(...P.brasa); }
  };
  // nave apontada para o alvo; `rec` = recuo do disparo ao longo do casco (m)
  const _a = V(0, 0, 0), poeNave = (t) => { const P = b.P, g = nave.grupo, r = P.recuo ? P.recuo(t) : 0, z = P.cima || zen(O); _a.copy(P.alvo ? P.alvo(t) : Z).sub(O).normalize(); aponta(g, _a, P.rol ? P.rol(t) : 0, z); g.rotateX(r * .004 + (P.giro ? P.giro(t) : 0)); g.position.copy(_a).multiplyScalar(-r); g.updateMatrixWorld(true); return g; };
  const eixos = (t) => { const P = b.P; _a.copy(P.alvo ? P.alvo(t) : Z).sub(O).normalize(); const m = new THREE.Object3D(); aponta(m, _a, 0, P.cima || zen(O)); m.updateMatrixWorld(true); return m.matrixWorld; };
  b.atualiza = (t, i) => {
    const P = b.P; poe(t); b.vis = 1; b.solVe = P.solVe || 0; if (P.cabine) { b.solVe = 1; b.poeCabine(t, i, P.oc); lua.ajusta(camera, nuc.h); return; }
    if (!P.livre) {
      poeNave(t); const pot = P.pot ? P.pot(t) : 0, m = eixos(t), c = P.cam(t), k = P.fogo && t > P.fogo ? Math.exp(-(t - P.fogo) / .15) : 0; nave.estado({ t, empuxo: pot, canhao: P.canhao ? P.canhao(t) : 1, carga: P.carga ? P.carga(t) : 0, modo: 1, tiro: P.fogo ? t - P.fogo : -1 }); if (P.fogo) luzTiro(t - P.fogo, P.carga(t)); b.jatos.estado({ t, pot, pres: 0, modo: 1, abertura: 1 });
      camera.position.set(c[0], c[1], c[2]).applyMatrix4(m); camera.up.copy(P.cima || zen(O)); camera.lookAt(_a.set(c[3], c[4], c[5]).applyMatrix4(m)); camera.fov = c[6]; camera.rotateZ(tremor(t * 9, 1) * .004 * k + tremor(t * .6, 4) * .0035); camera.rotateX(tremor(t * 10, 2) * .004 * k); camera.updateMatrixWorld(); lua.ajusta(camera, nuc.h); return;
    }
    nave.grupo.visible = false; for (const j of b.jatos.l) j.visible = false; b.jatos.ativo = false;
    camera.position.set(0, 0, 0); camera.up.copy(zen(O)); camera.lookAt(P.olha(t).sub(O)); camera.fov = P.fov; camera.updateMatrixWorld(); lua.ajusta(camera, nuc.h);
  };
  const pre = b.preAmostra; b.preAmostra = (t, i, N, n) => { pre(t, i, N, n); M.uJit.value.fromArray(n.jit); lua.ajusta(camera, n.h); const P = b.P; tr.limpa(); if (P.livre || P.cabine) { b.bri.limpa(); b.bri.pronto(n, camera); if (P.cabine) b.ligaCabine(); } else { b.sopro(t, P.rcs); b.luzesNave(.7); } if (P.fogo) disparo(t, N, n); else raio.apaga(); tr.pronto(n, camera); pedras.pronto(n, camera, P.semPedras ? 0 : b.tau); };
  // luz que o canhão joga na barriga: bobinas carregando, clarão da boca e canal de plasma à frente dela
  const _b = V(0, 0, 0), _c = V(0, 0, 0), _q = V(0, 0, 0), luzTiro = (dt, cg) => {
    const c = nave.canhao, k = dt < 0 ? 0 : 3600 * Math.exp(-dt / .035) + 170 * Math.exp(-dt / .15) + 16 * Math.exp(-dt / .5); c.updateWorldMatrix(true, false);
    foco.forEach((l, i) => { if (dt < 0) { l.position.copy(c.localToWorld(_q.set(0, -.05, -9.4 + i * 2.4))); l.color.setRGB(.34, .68, 1); l.intensity = 1.5 * suave(1 - (i + 1) / 3.4, 1.05 - i / 3.4, cg) * cg; } else { l.position.copy(c.localToWorld(_q.set(0, -.1 * i, -10.9 - i * i * 3.2))); l.color.setRGB(.66 + .2 * suave(.1, .4, dt), .8 - .25 * suave(.1, .4, dt), 1); l.intensity = k * [1, .6, .5][i]; } });
  };
  // projétil: sai do cano, segue em linha reta a velocidade constante e chega ao alvo em VOO segundos de tela
  const disparo = (t, N, n) => {
    const P = b.P, dt = t - P.fogo; poeNave(Math.min(t, P.fogo)); nave.canhao.updateWorldMatrix(true, true); const ud = nave.canhao.userData, boca = ud.carro.parent.localToWorld(_b.copy(ud.boca)), alvo = _c.set(0, -1800, 0).sub(O), L = boca.distanceTo(alvo), dir = _q.copy(alvo).sub(boca).normalize(); poeNave(t);
    raio.pronto(n, camera, { boca, dir, dt, dA: P.ob / N }); const cg = P.carga(t); if (cg > .02) b.bri.poe(boca.x, boca.y, boca.z, .05 + .05 * cg, 1.2 * cg * cg, 3 * cg * cg, 5 * cg * cg);
    if (dt >= 0 && dt < VOO) { const s = L * dt / VOO, k = .35 + .65 * Math.exp(-dt / .2); _a.copy(boca).addScaledVector(dir, s); b.bri.poe(_a.x, _a.y, _a.z, .045, 26 * k, 32 * k, 40 * k); }
    const d = t - T0; if (d >= 0 && P.clarao) { const k = Math.exp(-d / .07); _a.copy(alvo).addScaledVector(zen(O), 5000); b.bri.poe(_a.x, _a.y, _a.z, .5, 120 * k, 105 * k, 90 * k); } b.bri.pronto(n, camera);
  };
  return b;
}
