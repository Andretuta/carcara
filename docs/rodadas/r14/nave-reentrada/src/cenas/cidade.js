// São Paulo no fim da tarde: do parque do Ibirapuera aos Jardins, a Avenida Paulista vista da cabine e a arrancada entre os prédios.
import { THREE, suave, mist, limita, tremor, u, semente, curva } from '../nucleo.js';
import { base, V, dirSol, aponta } from '../base.js';
import { Mata } from '../mata.js';
import { Cidade } from '../cidade.js';
import { NEB, VIS } from './floresta.js';

// eixo da avenida suavizado, por distância percorrida (m), do Paraíso à Consolação
function eixo(P) { const ac = [0]; for (let i = 1; i < P.length; i++) ac.push(ac[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2])); const L = ac[ac.length - 1], em = (s) => { s = limita(s, 0, L - .01); let i = 1; while (ac[i] < s) i++; const f = (s - ac[i - 1]) / (ac[i] - ac[i - 1]); return V(mist(P[i - 1][0], P[i][0], f), mist(P[i - 1][1], P[i][1], f), mist(P[i - 1][2], P[i][2], f)); }; return (s) => { const r = V(0, 0, 0); for (let k = -5; k <= 5; k++) r.addScaledVector(em(s + k * 26), 1 / 11); return r; }; }

const LUZ = { sol: dirSol(7.5, -62), E: V(20, 18.6, 16.6), mie: 2.4, nv: [[1.5, 3.4, .40, 1], [3, 0, 8, 1.05], [.9, 0, 0, 1]], ob: 1 / 100, imagem: { expo: .85, contraste: 1.22, satur: 1.14, bloom: .06 }, neb: [.00026, 95, .00007, 0] };
export const PLANOS = {
  chegada: { ...LUZ, sol: dirSol(9.5, -98), dur: 8, pot: .85, foco: 260, meia: 420,
    nave: (t) => V(-330 + 26 * t + 10 * Math.sin(t * .5), 176 - 2.5 * t, 2180 - 112 * t), rol: (t) => .16 * Math.sin(t * .5 + .4),
    cam: (t, n) => { const k = suave(0, 8, t); return { p: n.p.clone().add(V(mist(-26, 15, k), mist(13, 7, k), mist(44, 40, k))), a: n.p.clone().add(V(mist(12, 0, k), mist(-7, 1, k), -40)), fov: mist(46, 42, k) }; } },
  avenida: { ...LUZ, cabine: true, dur: 9, foco: 130, meia: 260, fov: 64, trem: .4,
    pos: (t, P) => { const s = P.s0 + 76 * t, p = P.eixo(s); return p.add(V(0, 44 - 5 * suave(0, 5, t) + 26 * suave(7, 10, t) ** 2, 0)); }, rol: (t, P) => { const s = P.s0 + 76 * t, a = P.eixo(s - 30), b = P.eixo(s), c = P.eixo(s + 30), d0 = b.clone().sub(a), d1 = c.sub(b); return limita(-(d0.x * d1.z - d0.z * d1.x) / 900 * 9, -.3, .3) + .02 * Math.sin(t * 1.3); },
    olha: (t) => [.03 * Math.sin(t * .6), -.115, 0], cabeca: () => [0, .075, -.2], est: (t, k) => ({ pot: .62, lugar: 'São Paulo', rota: { lon: -46.66, lat: -23.56, graus: 5, nlon: -46.65, nlat: -23.565 } }) },
  arranca: { ...LUZ, dur: 3, pot: 1, foco: 40, meia: 200,   // vem baixo pela avenida, passa por cima do MASP e empina
    nave: (t, P) => { const s = P.s1 + 20 + 74 * t - 7.5 * Math.max(0, t - 1.6) ** 2, p = P.eixo(s); p.y = P.y1 + 33 + 2 * t + 15 * Math.max(0, t - 1.35) ** 2.15; return p; }, rol: (t) => .10 * suave(1.2, 2.2, t) * Math.sin(t * 1.4),
    cam: (t, n, P) => { const p = P.eixo(P.s1 + 175); p.y = P.y1 + 7; const w = P.eixo(P.s1 + 176).sub(P.eixo(P.s1 + 174)).normalize(); p.add(V(-w.z * 9, 0, w.x * 9)); const d = p.distanceTo(n.p); return { p, a: n.p.clone().addScaledVector(n.d, -6 * suave(1.6, 3, t)), fov: limita(2 * Math.atan(mist(62, 30, suave(1.7, 3.2, t)) / d) / Math.PI * 180, 17, 58) }; } },
};

export async function cria(f) {
  const nuc = f.nuc; f.so ??= new (await import('../sombra.js')).Sombras(nuc);
  const b = await base(f, { comp: { nuvens: true, passosNuv: 170, neblina: NEB, sombraSol: VIS, passosNeb: 26, uniforms: { ...f.so.uni, uNebY: u(new THREE.Vector4(.0002, 90, .0001, 0)) } }, cubo: 512, far: 60000 }), { camera, cena, q, nave } = b;
  const cid = b.cid = await Cidade.cria(nuc, f.so, { perto: [230, 230] }); await b.prepCabine(); cid.uAceso.value = .17; { const m = eixo(cid.J.paulista)(1350); cid.povo(m.x, m.z, 820); console.log('pedestres', cid.nPovo, 'carros', cid.carros.length); } cena.add(cid.obj); q.uAO.value.set(.9, 3); q.uChao.value.set(.1, .1, .095); q.uNeb.value.set(0, 1, 14000, .74); q.uNebCor.value.set(1, .97, .93);
  // árvores nas posições do mapa
  const R = semente(3), A = cid.arv, n = A.length / 4, arv = new Float32Array(n * 8); for (let i = 0; i < n; i++) { const r = R(), pq = A[i * 4 + 3] > .5, e = r < (pq ? .03 : .05) ? 2 : r < (pq ? .42 : .34) ? 1 : 0; arv.set([A[i * 4], A[i * 4 + 1] - .7, A[i * 4 + 2], (e === 2 ? mist(.45, .8, R()) : e ? mist(.42, .72, R()) : mist(2.3, 3.6, R())) * (pq ? 1.3 : 1), R() * 6.2832, mist(.85, 1.2, R()), R(), e], i * 8); }
  const mata = b.mata = await Mata.cria(nuc, f.so, arv, { max: [130, 1600, 9000, 40000, 330000] }); cena.add(mata.obj); const somC = new THREE.Scene();
  const Ex = eixo(cid.J.paulista); for (const k in PLANOS) Object.assign(PLANOS[k], { eixo: Ex, s0: 1000, s1: 1500, y1: Ex(1650).y });
  b.PLANOS = PLANOS; b.plano = 'chegada'; const cs = new THREE.PerspectiveCamera(), oc = (P) => ({ ...P, pos: (t) => P.pos(t, P), rol: (t) => P.rol(t, P) });
  const poeNave = (t) => { const P = b.P, p = P.nave(t, P), d = P.nave(t + .04, P).sub(p).normalize(); nave.grupo.position.copy(p); aponta(nave.grupo, V(d.x, d.y + (P.arf || .02), d.z).normalize(), P.rol(t, P)); nave.grupo.updateMatrixWorld(true); return { p, d }; };
  b.preQuadro = (t) => {
    const P = b.P = PLANOS[b.plano]; b.imagem = P.imagem; nuc.obturador = P.ob; b.poeSol(P.sol, P.E, P.mie, 120); mata.uSolE.value.copy(b.solE); mata.uSolV.value.copy(b.sol); mata.tempo(t + 40);
    q.uNv.value.fromArray(P.nv[0]); q.uNv2.value.fromArray(P.nv[1]); q.uNv3.value.fromArray(P.nv[2]); q.uNebY.value.fromArray(P.neb); b.ambiente(V(0, 200, 0), b.plano, .4); cid.uJC.value.set(0, 0, 0);
    let k; if (P.cabine) { P.oc ??= oc(P); k = b.poeCabine(t, 0, P.oc); b.n = { p: k.p, d: k.d }; b.sombraCabine(); b.telasCabine(t, P.oc); } else { b.verNave(); b.n = poeNave(t); b.sombraNave(16); }
    q.uAO.value.set(P.cabine ? 1 : .9, P.cabine ? .1 : 3); const foco = b.n.p.clone().addScaledVector(b.n.d, P.foco); cs.position.copy(b.n.p); mata.uSopro.value.w = 0; const pred = cid.obj.children.filter((x) => x.material === cid.mP); for (const x of pred) somC.add(x);
    for (const [i, c, m, g, pr] of [[1, V(foco.x, 130, foco.z), P.meia, 1.4, 2600], [2, V(foco.x, 120, foco.z), 3000, 2.6, 9000]]) { f.so.faz(i, somC, c, b.sol, m, pr, { vies: i === 1 ? .0003 : .0004 }); mata.escolhe(cs, null, 0, { c, r: m * 1.5 }, g); f.so.faz(i, mata.somb, c, b.sol, m, pr, { simples: false, vies: i === 1 ? .0003 : .0004, limpa: false }); }
    for (const x of pred) cid.obj.add(x);
  };
  b.atualiza = (t, i) => {
    const P = b.P; if (P.cabine) { const k = b.poeCabine(t, i, P.oc); b.n = { p: k.p, d: k.d }; return; }
    const n = b.n = poeNave(t); nave.estado({ t, empuxo: P.pot, farol: P.farol || 0, luzes: 1 }); b.jatos.estado({ t, pot: P.pot, abertura: .55, pres: 1 });
    const c = P.cam(t, n, P); camera.position.copy(c.p); camera.up.set(0, 1, 0); camera.lookAt(c.a); camera.fov = c.fov; camera.rotateZ((c.rola || 0) + tremor(t * .8, 1) * .006); camera.rotateX(tremor(t, 2) * .003); camera.updateMatrixWorld();
  };
  const pre = b.preAmostra; b.preAmostra = (t, i, N, n) => {
    pre(t, i, N, n); b.solVe = 1; b.vis = 1; mata.tempo(t + 40); cid.uT.value = t; cid.vai(t, camera.position); cid.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / nuc.h; mata.escolhe(camera, mata.frustum(camera), i);
    if (b.P.cabine) { b.ligaCabine(); b.bri.limpa(); b.bri.pronto(n, camera); } else { b.solVe = 0; b.luzesNave(); cid.uJP.value.copy(b.n.p).addScaledVector(b.n.d, -16); cid.uJC.value.copy(nave.uni.uJatoC.value).multiplyScalar(220 * b.P.pot); }
  };
  return b;
}