// Base comum das cenas: câmera, sol, ambiente, composição, nave e jatos (nave e sombras são únicas no filme inteiro).
import { THREE, tremor, limita } from './nucleo.js';
import { materialComposicao, compoe, Ambiente, consultaNuvem } from './ceu.js';
import { Brilhos } from './particulas.js';
import { Sombras } from './sombra.js';
import { Nave } from './nave.js';
import { Jatos } from './fogo.js';
import { Cabine } from './cabine.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const GR = Math.PI / 180;
export const dirSol = (elev, azim) => V(Math.sin(azim * GR) * Math.cos(elev * GR), Math.sin(elev * GR), -Math.cos(azim * GR) * Math.cos(elev * GR));

export async function base(f, { fov = 45, near = .3, far = 120000, comp = {}, cubo = 256, enche = false } = {}) {
  const nuc = f.nuc; f.so ??= new Sombras(nuc); f.nave ??= await Nave.cria(nuc, f.so);
  const b = {
    nuc, f, camera: new THREE.PerspectiveCamera(fov, 16 / 9, near, far), cena: new THREE.Scene(), luz: new THREE.Scene(), so: f.so, nave: f.nave, sol: V(0, 1, 0), solE: V(20, 19, 18), imagem: {}, ladr: 9,
    m: comp ? materialComposicao(f.ceu, comp) : null, amb: new Ambiente(nuc, cubo), dl: new THREE.DirectionalLight(0xffffff, 1),
  };
  b.jatos = new Jatos(nuc, f.ceu, f.nave, b.luz); b.bri = new Brilhos(b.luz); b.cena.add(b.dl, b.dl.target); if (enche) b.cena.add(b.enche = new THREE.DirectionalLight(0xffffff, 1)); /* luz de preenchimento sem sombra (luar, chão claro) */ if (b.m) b.q = b.m.uniforms; b.chaveAmb = null;
  // sol: direção, intensidade no topo (vec3), turbidez; altitude em m para a transmitância aproximada
  b.poeSol = (dir, E = V(20, 20, 20), mie = 1, alt = 0) => {
    b.sol.copy(dir); f.ceu.uni.uSol.value.copy(dir); f.ceu.uni.uE.value.copy(E); f.ceu.mie(mie);
    const H = Math.exp(-alt / 8000), Hm = Math.exp(-alt / 1200) * mie, am = 1 / (Math.max(dir.y, 0) + .15 * Math.pow(Math.max(3.885 + Math.asin(Math.min(1, dir.y)) / GR, .3), -1.253));
    b.solE.set(E.x * Math.exp(-am * (.0464 * H + .0053 * Hm + .0098)), E.y * Math.exp(-am * (.108 * H + .0053 * Hm + .028)), E.z * Math.exp(-am * (.265 * H + .0053 * Hm + .0013)));
    b.dl.position.copy(dir); b.dl.color.setRGB(b.solE.x, b.solE.y, b.solE.z);
  };
  b.ambiente = (pos, chave, baixo = .4) => {
    if (b.chaveAmb === chave) return; b.chaveAmb = chave; const q = b.q;
    b.cena.environment = b.amb.faz(b.m, pos); q.uAmbCima.value.copy(b.amb.cima); q.uAmbBaixo.value.copy(b.amb.cima).multiplyScalar(baixo); b.cena.environment = b.amb.faz(b.m, pos); q.uAmbCima.value.copy(b.amb.cima); q.uAmbBaixo.value.copy(b.amb.cima).multiplyScalar(baixo);
  };
  b.comNave = () => { if (f.nave.grupo.parent !== b.cena) b.cena.add(f.nave.grupo); f.nave.grupo.visible = true; };
  // luz do céu refeita a cada quadro (dentro e fora de nuvem)
  b.ambienteVivo = (pos, baixo = .4) => { const q = b.q; b.cena.environment = b.amb.faz(b.m, pos); q.uAmbCima.value.lerp(b.amb.cima, b.vivo ? .5 : 1); q.uAmbBaixo.value.copy(q.uAmbCima.value).multiplyScalar(baixo); b.vivo = true; };
  // sol que chega num ponto depois de atravessar a nuvem; devolve a densidade local
  b.solNuvem = (pos) => { const [l, d] = consultaNuvem(nuc, b.m, pos, b.sol); b.solL = l; b.dl.color.setRGB(b.solE.x * l, b.solE.y * l, b.solE.z * l); return d; };
  // túnel aberto pela nave na nuvem, clarão dos motores e faróis acendendo a nuvem por dentro
  const _k = V(0, 0, 0), _p = V(0, 0, 0), _d = V(0, 0, 0), _x = V(0, 0, 0);
  b.nuvemNave = ({ esteira = 1, motor = 1, farol = 0 } = {}) => {
    const g = f.nave.grupo, q = b.q; _p.setFromMatrixPosition(g.matrixWorld); _p.y += (_p.x * _p.x + _p.z * _p.z) / 12742000; /* altitude com a curvatura, como na nuvem */ _d.set(0, 0, -1).transformDirection(g.matrixWorld); _x.set(1, 0, 0).transformDirection(g.matrixWorld);
    q.uEst.value.set(_p.x, _p.y, _p.z, 0).multiplyScalar(.001).setW(esteira); q.uEstD.value.copy(_d); q.uEstX.value.copy(_x);
    const P = q.uLzP.value, C = q.uLzC.value, j = f.nave.uni.uJatoC.value; P[0].set(_p.x - _d.x * 14, _p.y - _d.y * 14, _p.z - _d.z * 14, 0).multiplyScalar(.001).setW(14); C[0].copy(j).multiplyScalar(.011 * motor);
    P[2].set(_p.x + _d.x * 16, _p.y + _d.y * 16, _p.z + _d.z * 16, 0).multiplyScalar(.001).setW(20); C[2].set(1, .95, .85).multiplyScalar(.004 * farol);
  };
  // halos das luzes da nave
  b.luzesNave = (tam = 1) => { const c = b.camera.position; b.bri.limpa(); for (const m of f.nave.domos) { const k = _k.copy(m.userData.k).multiplyScalar(b.vis ?? 1); if (k.x + k.y + k.z < .1) continue; _p.setFromMatrixPosition(m.matrixWorld); const d = _p.distanceTo(c), a = m.userData.c === 'f' ? Math.max(0, _d.set(0, 0, -1).transformDirection(f.nave.grupo.matrixWorld).dot(_x.copy(c).sub(_p).normalize())) ** 6 : 1; b.bri.poe(_p.x, _p.y, _p.z, Math.min(.5, tam * (m.userData.c === 'f' ? 5 : 1.6) / Math.pow(d, .7) * .55), k.x * a, k.y * a, k.z * a); } if (b.solVe > .01) { _p.copy(c).addScaledVector(b.sol, 40000); const k = b.solVe * .5; b.bri.poe(_p.x, _p.y, _p.z, b.solTam || .62, b.solE.x * k, b.solE.y * k * .86, b.solE.z * k * .66); } b.bri.pronto(nuc, b.camera); };
  // jatos de controle: gás frio que se abre no vácuo e some em décimos de segundo. rcs = [[instante, sentido, 1 = arfagem | 0 = rolagem]]
  const T = (h) => { const x = Math.sin(h * 127.1) * 43758.5453; return x - Math.floor(x); };
  b.sopro = (gas, t, rcs) => {
    gas.limpa(); if (!rcs) return; const m = f.nave.grupo.matrixWorld; for (const [t0, s, arf] of rcs) for (let k = 0; k < 260; k++) {
      const nasce = t0 + .22 * T(k * 3.1 + t0), id = t - nasce, vd = .22 + .4 * T(k * 1.7); if (id < 0 || id > vd) continue; const y = s * (k & 1 ? 1 : -1), x = arf ? 0 : (s > 0 ? k & 1 : 1 - (k & 1)) ? .62 : -.62, a = T(k * 7.3) * 6.283, r = Math.sqrt(T(k * 5.9)) * .42, v = 26 + 22 * T(k * 2.3);
      _p.set(x, (arf ? .5 : .35) * y, arf && k & 1 ? 8.4 : -9.4).applyMatrix4(m); _d.set(r * Math.cos(a) * .6 + Math.sign(x) * .35, y, r * Math.sin(a)).normalize().transformDirection(m); const d = v * id; gas.poe(_p.x + _d.x * d, _p.y + _d.y * d, _p.z + _d.z * d, .10 + d * .30, .016 * Math.pow(1 - id / vd, 1.2) * Math.exp(-d * .16), a, k % 16);
    } };
  // quanto da nave e do sol a câmera enxerga através da nuvem
  b.halo = (forca = 1) => { const v = consultaNuvem(nuc, b.m, _p.setFromMatrixPosition(f.nave.grupo.matrixWorld), b.sol, b.camera.position); b.solVe = forca * v[3]; b.vis = v[2]; b.jatos.uni.uFog.value = .04 + .96 * v[2]; };
  b.soNave = new THREE.Scene();
  b.sombraNave = (meia = 15) => { const g = f.nave.grupo, p = g.parent; b.soNave.add(g); g.updateMatrixWorld(true); f.so.faz(0, b.soNave, V(0, 0, 0).setFromMatrixPosition(g.matrixWorld), b.sol, meia, 60, { vies: .0006 }); if (p) p.add(g); };
  // ---- cabine em primeira pessoa. o = { pos(t) em m, rol(t), arf, olha(t) → [guinada, arfagem, rolagem], cab(t) → deslocamento da cabeça, fov, trem, est }
  b.prepCabine = async () => { f.cab ??= await Cabine.cria(nuc, f.so, f.nave); };
  b.sairCabine = () => { if (f.cab) { f.cab.grupo.removeFromParent(); f.cab.gLuz.removeFromParent(); } b.camera.near = near; };
  const voo = (t, o) => {
    const p = o.pos(t), v = o.pos(t + .05).sub(o.pos(t - .05)).multiplyScalar(10), a = o.pos(t + .25).add(o.pos(t - .25)).addScaledVector(p, -2).multiplyScalar(16), d = v.clone().normalize(), arf = Math.asin(limita(d.y, -1, 1)) + (o.arf || 0), pr = Math.atan2(d.x, -d.z);
    const dir = V(Math.sin(pr) * Math.cos(arf), Math.sin(arf), -Math.cos(pr) * Math.cos(arf)), rol = o.rol ? o.rol(t) : 0; return { p, v, a, d, dir, arf, traj: Math.asin(limita(d.y, -1, 1)), rol, pr };
  };
  b.telasCabine = (t, o) => { const k = voo(t, o), g = o.g ?? Math.max(-3, k.a.clone().add(V(0, 9.81, 0)).dot(V(0, 1, 0).applyAxisAngle(k.dir, -k.rol)) / 9.81); f.cab.desenha({ t, pot: 1, modo: 0, alt: k.p.y, vel: k.v.length(), g, arf: k.arf, traj: k.traj, rol: k.rol, prumo: k.pr / GR, ...(typeof o.est === 'function' ? o.est(t, k) : o.est || {}) }); };
  b.poeCabine = (t, i, o) => {
    const c = f.cab, g = c.grupo, k = voo(t, o), tr = o.trem ?? .15, e = typeof o.est === 'function' ? o.est(t, k) : o.est || {}; if (g.parent !== b.cena) b.cena.add(g); if (c.gLuz.parent !== b.luz) b.luz.add(c.gLuz); f.nave.grupo.visible = false; for (const j of b.jatos.l) j.visible = false; b.jatos.ativo = false;
    g.position.copy(k.p); aponta(g, k.dir, k.rol + tremor(t * 2.1, 5) * .004 * tr); g.rotateX(tremor(t * 3.7, 6) * .006 * tr); g.updateMatrixWorld(true);
    const sen = V(0, -9.81, 0).sub(k.a).applyQuaternion(g.quaternion.clone().invert()), ol = o.olha ? o.olha(t) : [0, -.12, 0], h = o.cabeca ? o.cabeca(t) : [0, 0, 0]; c.estado({ t, pot: 1, rol: k.rol, arf: k.arf, g: sen.length() > .5 ? sen.toArray() : [0, -1, 0], ...e });
    const cam = b.camera; cam.near = .03; cam.position.set(h[0] + tremor(t * 1.3, 8) * .003 * (1 + tr * 3), h[1] + tremor(t * 5.3, 9) * .0022 * tr, h[2]).applyQuaternion(g.quaternion).add(g.position); cam.quaternion.copy(g.quaternion).multiply(_q.setFromEuler(new THREE.Euler(ol[1] + tremor(t * .9, 3) * .004, ol[0] + tremor(t * .7, 4) * .006, ol[2] || 0, 'YXZ'))); cam.fov = o.fov || 60; cam.updateMatrixWorld(true);
    return k;
  };
  b.sombraCabine = () => { const g = f.cab.grupo, p = g.parent; f.cab.cena.add(g); g.updateMatrixWorld(true); f.so.faz(0, f.cab.cena, g.localToWorld(V(0, -.1, -.5)), b.sol, 1.25, 4, { vies: .0008 }); if (p) p.add(g); };
  b.ligaCabine = () => f.cab.liga(b.camera, f.cab.grupo, b.sol, V(b.dl.color.r, b.dl.color.g, b.dl.color.b), b.amb.cima || V(1, 1, 1), b.solVe ?? 1);
  b.verNave = () => { b.comNave(); b.sairCabine(); for (const j of b.jatos.l) j.visible = true; b.jatos.ativo = true; };
  b.preAmostra = (t, i, N, n) => { b.so.uni.uSJ.value.fromArray(n.jit); if (b.jatos.ativo !== false) b.jatos.liga(n, b.camera); };
  b.compoe = (n, t) => compoe(n, b.m, b.camera, t, b.ladr);
  return b;
}

// orientação da nave: frente (−Z) segundo dir, com inclinação lateral em rad
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
export function aponta(obj, dir, rola = 0, cima = V(0, 1, 0)) { _m.lookAt(V(0, 0, 0), dir, cima); obj.quaternion.setFromRotationMatrix(_m); _q.setFromAxisAngle(V(0, 0, 1), rola); obj.quaternion.multiply(_q); }
