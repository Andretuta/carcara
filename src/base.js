// Base comum das cenas: câmera, sol, ambiente, composição, nave e jatos (nave e sombras são únicas no filme inteiro).
import { THREE, tremor, limita, suave } from './nucleo.js';
import { materialComposicao, compoe, Ambiente, consultaNuvem } from './ceu.js';
import { Brilhos, Tracos } from './particulas.js';
import { Sombras } from './sombra.js';
import { Nave } from './nave.js';
import { Jatos } from './fogo.js';
import { Cabine } from './cabine.js';
import { piloto } from './superficies.js';
import { atitudeEm } from './voo.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const GR = Math.PI / 180;
export const dirSol = (elev, azim) => V(Math.sin(azim * GR) * Math.cos(elev * GR), Math.sin(elev * GR), -Math.cos(azim * GR) * Math.cos(elev * GR));

export async function base(f, { fov = 45, near = .3, far = 120000, comp = {}, cubo = 256, enche = false } = {}) {
  const nuc = f.nuc; f.so ??= new Sombras(nuc); f.nave ??= await Nave.cria(nuc, f.so);
  const b = {
    nuc, f, camera: new THREE.PerspectiveCamera(fov, 16 / 9, near, far), cena: new THREE.Scene(), luz: new THREE.Scene(), so: f.so, nave: f.nave, sol: V(0, 1, 0), solE: V(20, 19, 18), imagem: {}, ladr: 9,
    m: comp ? materialComposicao(f.ceu, comp) : null, amb: new Ambiente(nuc, cubo), dl: new THREE.DirectionalLight(0xffffff, 1),
  };
  b.jatos = new Jatos(nuc, f.ceu, f.nave, b.luz); b.bri = new Brilhos(b.luz); b.tr = new Tracos(b.luz, 96); b.cena.add(b.dl, b.dl.target); if (enche) b.cena.add(b.enche = new THREE.DirectionalLight(0xffffff, 1)); /* luz de preenchimento sem sombra (luar, chão claro) */ if (b.m) b.q = b.m.uniforms; b.chaveAmb = null;
  // sol: direção, intensidade no topo (vec3), turbidez; altitude em m para a transmitância aproximada
  b.poeSol = (dir, E = V(20, 20, 20), mie = 1, alt = 0) => {
    b.sol.copy(dir); f.ceu.uni.uSol.value.copy(dir); f.ceu.uni.uE.value.copy(E); f.ceu.mie(mie);
    const H = Math.exp(-alt / 8000), Hm = Math.exp(-alt / 1200) * mie, am = 1 / (Math.max(dir.y, 0) + .15 * Math.pow(Math.max(3.885 + Math.asin(Math.min(1, dir.y)) / GR, .3), -1.253));
    b.solE.set(E.x * Math.exp(-am * (.0464 * H + .0053 * Hm + .0098)), E.y * Math.exp(-am * (.108 * H + .0053 * Hm + .028)), E.z * Math.exp(-am * (.265 * H + .0053 * Hm + .0013)));
    b.dl.position.copy(dir); b.dl.color.setRGB(b.solE.x, b.solE.y, b.solE.z);
  };
  // nave na trajetória do plano, com a inclinação e o ângulo de ataque que a aerodinâmica pede (os mesmos que movem as superfícies). P.voo = opções de atitudeEm
  b.voa = (P, t) => { const g = f.nave.grupo, p = P.nave(t, P), a = piloto(P)(t).at; g.position.copy(p); aponta(g, V(a.dir.x, a.dir.y, a.dir.z), a.rola); g.updateMatrixWorld(true); return { p, d: P.nave(t + .04, P).sub(p).normalize(), vel: a.vel }; };
  // luz do céu em duas passadas, partindo sempre da mesma cor: não depende do quadro que veio antes
  b.ambienteVivo = (pos, baixo = .4) => { const q = b.q; q.uAmbCima.value.set(.6, .9, 1.6); q.uAmbBaixo.value.set(.24, .36, .64); for (let i = 0; i < 2; i++) { b.cena.environment = b.amb.faz(b.m, pos); q.uAmbCima.value.copy(b.amb.cima); q.uAmbBaixo.value.copy(b.amb.cima).multiplyScalar(baixo); } };
  // o mesmo, uma vez por plano: relógio em zero e sem sombra, para dar no mesmo em qualquer quadro
  b.ambiente = (pos, chave, baixo = .4) => { if (b.chaveAmb === chave) return; b.chaveAmb = chave; const v = f.so.uni.uSV.value, w = v.clone(), t = b.q.uTempo.value; v.set(0, 0, 0); b.q.uTempo.value = 0; b.ambienteVivo(pos, baixo); v.copy(w); b.q.uTempo.value = t; };
  b.comNave = () => { if (f.nave.grupo.parent !== b.cena) b.cena.add(f.nave.grupo); if (f.nave.vidro.parent !== b.luz) b.luz.add(f.nave.vidro); f.nave.vidro.material.uniforms.uVis.value = 1; f.nave.grupo.visible = true; };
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
  // clarão dos jatos para a água (G_CHAMA em oceano.js)
  b.chama = (q) => { const m = f.nave.grupo.matrixWorld, n = f.nave.uni; q.uChP.value.set(0, -.05, 15.4, 1).applyMatrix4(m).setW(.62); q.uChL.value.setFromMatrixColumn(m, 0).multiplyScalar(2.9); q.uChE.value.setFromMatrixColumn(m, 2).multiplyScalar(3.4); q.uChC.value.copy(n.uJatoC.value).multiplyScalar(f.nave.grupo.visible ? 9 * n.uGlow.value : 0); };
  // halos das luzes da nave
  b.luzesNave = (tam = .75) => { const c = b.camera.position; b.bri.limpa(); for (const m of f.nave.domos) { const k = _k.copy(m.userData.k).multiplyScalar(b.vis ?? 1); if (k.x + k.y + k.z < .1) continue; _p.setFromMatrixPosition(m.matrixWorld); const d = _p.distanceTo(c), a = m.userData.c === 'f' ? Math.max(0, _d.set(0, 0, -1).transformDirection(f.nave.grupo.matrixWorld).dot(_x.copy(c).sub(_p).normalize())) ** 6 : 1; b.bri.poe(_p.x, _p.y, _p.z, Math.min(.5, tam * (m.userData.c === 'f' ? 5 : 1.6) / Math.pow(d, .7) * .55), k.x * a, k.y * a, k.z * a); } if (b.solVe > .01) { _p.copy(c).addScaledVector(b.sol, 40000); const k = b.solVe * .5; b.bri.poe(_p.x, _p.y, _p.z, b.solTam || .62, b.solE.x * k, b.solE.y * k * .86, b.solE.z * k * .66); } b.bri.pronto(nuc, b.camera); };
  // jatos de controle: gás frio que se abre em cone no vácuo. rcs = [[instante, sentido, 1 = arfagem | 0 = rolagem]]
  b.sopro = (t, rcs = []) => {
    const m = f.nave.grupo.matrixWorld; for (const [t0, s, arf] of rcs) { const d = t - t0, k = suave(0, .04, d) * (1 - suave(.22, .5, d)) * (.9 + .1 * tremor(t * 40, 2)); if (k <= 0) continue; for (const l of [-1, 1]) {
      const y = s * l, x = arf ? 0 : .62 * l; _p.set(x, .45 * y, arf && l > 0 ? 8.4 : -9.4).applyMatrix4(m); _d.set(arf ? 0 : .35 * l, y, 0).normalize().transformDirection(m); for (const [c, w, i] of [[.32, .04, .6], [.85, .13, .12], [1.7, .30, .016]]) b.tr.poe(_p, _x.copy(_p).addScaledVector(_d, c), .02, w, [.004 * i * k, .0043 * i * k, .005 * i * k], 250); } }
  };
  // quanto da nave e do sol a câmera enxerga através da nuvem
  b.halo = (forca = 1) => { const v = consultaNuvem(nuc, b.m, _p.setFromMatrixPosition(f.nave.grupo.matrixWorld), b.sol, b.camera.position); b.solVe = forca * v[3]; b.vis = v[2]; b.jatos.uni.uFog.value = .04 + .96 * v[2]; f.nave.vidro.material.uniforms.uVis.value = consultaNuvem(nuc, b.m, _p.set(0, 1.25, -6.6).applyMatrix4(f.nave.grupo.matrixWorld), b.sol, b.camera.position)[2]; /* o vidro é desenhado depois das nuvens */ };
  // a sombra curta é desenhada uma vez por quadro, com as peças já na pose. A cada amostra a matriz acompanha quem a projeta: sem isso o vulto escorrega no casco enquanto o obturador está aberto
  const sM = new THREE.Matrix4(), sG = new THREE.Matrix4(), sI = new THREE.Matrix4(); let dono = null; const prende = (g) => { dono = g; sM.copy(f.so.uni.uSM0.value); sG.copy(g.matrixWorld); };
  b.soNave = new THREE.Scene();
  b.sombraNave = (meia = 15) => { const g = f.nave.grupo, p = g.parent; b.soNave.add(g); g.updateMatrixWorld(true); f.so.faz(0, b.soNave, V(0, 0, 0).setFromMatrixPosition(g.matrixWorld), b.sol, meia, 60, { vies: .0006 }); prende(g); if (p) p.add(g); };
  // ---- cabine em primeira pessoa. o = { pos(t) em m, rol(t), arf, olha(t) → [guinada, arfagem, rolagem], cab(t) → deslocamento da cabeça, fov, trem, est }
  b.prepCabine = async () => { f.cab ??= await Cabine.cria(nuc, f.so, f.nave); };
  b.sairCabine = () => { if (f.cab) { f.cab.grupo.removeFromParent(); f.cab.gLuz.removeFromParent(); } b.camera.near = near; };
  const voo = (t, o) => {
    const p = o.pos(t), v = o.pos(t + .05).sub(o.pos(t - .05)).multiplyScalar(10), a = o.pos(t + .25).add(o.pos(t - .25)).addScaledVector(p, -2).multiplyScalar(16), d = v.clone().normalize(), arf = Math.asin(limita(d.y, -1, 1)) + (o.arf || 0), pr = Math.atan2(d.x, -d.z);
    const dir = V(Math.sin(pr) * Math.cos(arf), Math.sin(arf), -Math.cos(pr) * Math.cos(arf)), rol = o.rol ? o.rol(t) : atitudeEm(o.pos, t, o.voo).rola; return { p, v, a, d, dir, arf, traj: Math.asin(limita(d.y, -1, 1)), rol, pr };
  };
  // a bolha é estreita: a cabeça do piloto só anda o que cabe debaixo do vidro
  const cabeca = (t, o) => { const [x, y, z] = o.cabeca ? o.cabeca(t) : [0, 0, 0]; return [limita(x, -.05, .05), limita(y, -.05, .045), limita(z, -.03, .05)]; };
  const lido = (t, o) => { const k = voo(t, o); return { t, pot: 1, modo: 0, alt: k.p.y, vel: k.v.length(), g: o.g ?? Math.max(-3, k.a.clone().add(V(0, 9.81, 0)).dot(V(0, 1, 0).applyAxisAngle(k.dir, -k.rol)) / 9.81), arf: k.arf, traj: k.traj, rol: k.rol, prumo: k.pr / GR, ...(typeof o.est === 'function' ? o.est(t, k) : o.est || {}) }; };
  // ponteiros mecânicos: média dos últimos 0,6 s com peso que decai, sem guardar nada do quadro anterior
  b.telasCabine = (t, o) => { const e = lido(t, o), mec = { alt: 0, vel: 0, g: 0, arf: 0, rol: 0 }; let s = 0; for (let i = 0; i < 6; i++) { const q = i ? lido(Math.max(0, t - i * .12), o) : e, w = Math.exp(-i * .75); s += w; for (const k in mec) mec[k] += q[k] * w; } for (const k in mec) mec[k] /= s; mec.g += .04 * tremor(t * 5, 7) * (o.trem ?? .15); f.cab.desenha({ ...e, mec, olho: cabeca(t, o) }); b.sombraCabine(); f.cab.luz.faz(b, f.cab.cena, f.cab.grupo); };
  b.poeCabine = (t, i, o) => {
    const c = f.cab, g = c.grupo, k = voo(t, o), tr = o.trem ?? .15, e = typeof o.est === 'function' ? o.est(t, k) : o.est || {}; if (g.parent !== b.cena) b.cena.add(g); if (c.gLuz.parent !== b.luz) b.luz.add(c.gLuz); f.nave.grupo.visible = false; f.nave.vidro.removeFromParent(); for (const j of b.jatos.l) j.visible = false; b.jatos.ativo = false;
    g.position.copy(k.p); aponta(g, k.dir, k.rol + tremor(t * 2.1, 5) * .004 * tr); g.rotateX(tremor(t * 3.7, 6) * .006 * tr); g.updateMatrixWorld(true);
    const sen = V(0, -9.81, 0).sub(k.a).applyQuaternion(g.quaternion.clone().invert()), ol = o.olha ? o.olha(t) : [0, -.12, 0], h = cabeca(t, o); c.estado({ t, pot: 1, rol: k.rol, arf: k.arf, g: sen.length() > .5 ? sen.toArray() : [0, -1, 0], ...e });
    const cam = b.camera; cam.near = .03; cam.position.set(h[0] + tremor(t * 1.3, 8) * .003 * (1 + tr * 3), h[1] + tremor(t * 5.3, 9) * .0022 * tr, h[2]).applyQuaternion(g.quaternion).add(g.position); cam.quaternion.copy(g.quaternion).multiply(_q.setFromEuler(new THREE.Euler(ol[1] + tremor(t * .9, 3) * .004, ol[0] + tremor(t * .7, 4) * .006, ol[2] || 0, 'YXZ'))); cam.fov = o.fov || 60; cam.updateMatrixWorld(true);
    return k;
  };
  b.sombraCabine = () => { const g = f.cab.grupo, p = g.parent; f.cab.cena.add(g); g.updateMatrixWorld(true); f.so.faz(0, f.cab.cena, g.localToWorld(V(0, -.1, -.5)), b.sol, 1.25, 4, { vies: .0008 }); prende(g); if (p) p.add(g); };
  b.ligaCabine = () => f.cab.liga(b.camera, f.cab.grupo, b.sol, V(b.dl.color.r, b.dl.color.g, b.dl.color.b), b.amb.cima || V(1, 1, 1), b.solVe ?? 1);
  b.verNave = () => { b.comNave(); b.sairCabine(); for (const j of b.jatos.l) j.visible = true; b.jatos.ativo = true; };
  b.preAmostra = (t, i, N, n) => { b.so.uni.uSJ.value.fromArray(n.jit); if (!i && b.P && !b.P.cabine) b.sombraNave(16); if (dono) f.so.uni.uSM0.value.copy(sM).multiply(sG).multiply(sI.copy(dono.matrixWorld).invert()); if (b.jatos.ativo !== false) b.jatos.liga(n, b.camera); };
  b.compoe = (n, t) => compoe(n, b.m, b.camera, t, b.ladr);
  return b;
}

// orientação da nave: frente (−Z) segundo dir, com inclinação lateral em rad
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
export function aponta(obj, dir, rola = 0, cima = V(0, 1, 0)) { _m.lookAt(V(0, 0, 0), dir, cima); obj.quaternion.setFromRotationMatrix(_m); _q.setFromAxisAngle(V(0, 0, 1), rola); obj.quaternion.multiply(_q); }
