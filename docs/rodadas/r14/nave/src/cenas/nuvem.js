// Nave e nuvens volumétricas: abertura no mar de nuvens, travessia por dentro e subida na tempestade.
import { THREE, curva, suave, suave5, mist, semente, tremor, limita, pulso } from '../nucleo.js';
import { base, V, GR, dirSol, aponta } from '../base.js';
import { perfilNuvem } from '../ceu.js';

const T = (h) => { const x = Math.sin(h * 127.1) * 43758.5453; return x - Math.floor(x); };
// rota rasante sobre as nuvens: ponto inicial (km), azimute, velocidade (m/s). `sup` acompanha o topo de perto, `liso` só o relevo largo
function rota(b, x, z, azim, vel, dur) {
  const s = Math.sin(azim * GR), c = -Math.cos(azim * GR), L = vel * (dur + 3) / 1000, n = 512, a = [x, z], h = perfilNuvem(b.nuc, b.m, a, [x + s * L, z + c * L], n);
  let u0 = h.find((v) => v > 0) || 2; const g = h.map((v) => (u0 = v > 0 ? v : u0 - .0008));
  const borra = (sig) => { const m = L * 1000 / n, r = Math.ceil(sig * 2.6 / m); return g.map((_, i) => { let q = 0, w = 0; for (let j = -r; j <= r; j++) { const k = Math.exp(-((j * m / sig) ** 2) / 2), v = g[limita(i + j, 0, n - 1)]; q += k * v; w += k; } return q / w * 1000; }); };
  const ler = (k) => (t) => { const u = limita(vel * t / 1000 / L * (n - 1), 0, n - 1.001), i = Math.floor(u); return mist(k[i], k[i + 1], u - i); }, sup = ler(borra(38)), liso = ler(borra(170));
  return { dir: V(s, 0, c), lado: V(-c, 0, s), sup, liso, chao: (t) => V(x * 1000 + s * vel * t, 0, z * 1000 + c * vel * t), vel };
}

export const PLANOS = {
  // rasante no mar de nuvens; a nave rompe o topo na frente da câmera e segue raspando, abrindo um sulco
  abre: {
    dur: 10, sol: dirSol(7, -24), E: V(20, 19, 17.5), mie: 4, imagem: { expo: .8, contraste: 1.26, satur: 1.18, risco: .05 }, nv: [[1, 5, .62, 1], [3, 0, 8, 1], [.95, 0, 0, .7]], ob: 1 / 90, farol: 1, pot: 1, rompe: 2.7,
    prep: (b, P) => { P.r = rota(b, 1.5, 2.0, -24, 140, 10); P.y = curva([[0, -96], [1.5, -84], [2.7, -34], [3.8, 20], [5, 8], [6.2, -4], [8.4, -6], [10, 16]]); P.l = curva([[0, -14], [2.7, -5], [5, 1], [10, -3]]); P.rolo = curva([[0, .1], [2.2, .4], [3.4, -.42], [5, .2], [7, -.12], [8.6, .05], [10, .4]]); P.cy = curva([[0, 13], [3, 12], [5, 7], [7, 8.5], [10, 3]]); P.cl = curva([[0, 2], [3, 9], [6, 15], [8.4, 2], [10, -8]]); P.ct = curva([[0, -165], [1.6, -120], [3.4, -56], [5, -42], [8, -38], [10, -46]]); },
    ny: (t, P) => { const a = t + .8; return mist(P.r.liso(a), P.r.sup(a), .55) + P.y(t); },
    nave: (t, P) => { const p = P.r.chao(t + .8); p.y = P.ny(t, P); return p.addScaledVector(P.r.lado, P.l(t)); }, rol: (t, P) => P.rolo(t),
    cam: (t, n, P) => {
      const tc = t + .8 + P.ct(t) / P.r.vel, c = P.r.chao(tc), k = suave(1.8, 3.6, t); let m = 0; for (let i = -4; i <= 4; i++) m += P.ny(Math.max(0, t - .3 + i * .12), P) / 9;
      c.y = mist(P.r.liso(tc) + 17, m + P.cy(t), suave(2.2, 4, t)); c.addScaledVector(P.r.lado, P.cl(t)); const fr = c.clone().addScaledVector(P.r.dir, 90).add(V(0, -15, 0));
      return { p: c, a: fr.lerp(n.p.clone().addScaledVector(P.r.dir, 34).add(V(0, 3.5, 0)), .85 * k), fov: mist(50, 43, suave(2, 8, t)) };
    },  },
};
// voo na cabine por cima e por dentro das nuvens
PLANOS.cabine = {
  dur: 8, cabine: true, sol: dirSol(9, -24), E: V(20, 19, 17.5), mie: 4, imagem: { expo: .85, contraste: 1.22, satur: 1.14, bloom: .06 }, nv: [[1, 5, .62, 1], [3, 0, 8, 1], [.95, 0, 0, .7]], ob: 1 / 70,
  prep: (b, P) => { P.r = rota(b, 1.5, 2.0, -24, 170, 10); }, pos: (t, P) => { const a = Math.max(t + 1, .05), p = P.r.chao(a); p.y = P.r.liso(a) + 26 - 19 * pulso(1.4, 4.9, 5.1, 8.6, t); return p; }, rol: (t) => .16 * Math.sin(t * .8), olha: (t) => [Math.sin(t * .5) * .06, -.13, 0], fov: 60,
  est: (t) => ({ lugar: 'Amazônia', rota: { lon: -56, lat: -9, graus: 26, nlon: -60, nlat: -3.2 } }),
};

// subida pela tempestade: escuro por dentro, relâmpagos na nuvem, e o rompimento do topo para a luz
PLANOS.subida = {
  dur: 8, sol: dirSol(9, -98), E: V(20, 19, 17.5), mie: 3, imagem: (t) => ({ expo: mist(.92, .82, suave(3.2, 4.2, t)), contraste: 1.24, satur: mist(.74, 1.12, suave(2.6, 3.8, t)), risco: 0 }), nv: [[1.1, 9.6, .60, 1], [11, 0, 5, .7], [.95, 0, 0, 1]], ob: 1 / 70, farol: .1, pot: 1.15, luz: .007, esteira: .8, miolo: [.9, 1],
  prep: (b, P) => { let m = 0; for (let i = 0; i < 30; i++) { const z = -14 + i, h = perfilNuvem(b.nuc, b.m, [-16, z], [16, z], 128); h.forEach((v, k) => { if (v > m) { m = v; P.x0 = -16 + k * .25; P.z0 = z; } }); } P.topo = m * 1000; P.x0 -= .75; P.z0 += .22; console.log('torre', P.x0, P.z0, Math.round(P.topo)); },   // procura a torre mais alta
  alt: (t, P) => P.topo - 1330 + 225 * t + 5 * t * t, nave: (t, P) => V(P.x0 * 1000 + 178 * t + 6 * Math.sin(t * .8), P.alt(t, P), P.z0 * 1000 - 52 * t), rol: (t) => .5 * Math.sin(t * .62 + .5),
  cam: (t, n, P) => { const d = n.d, e = V(-d.z, 0, d.x).normalize(), c = e.clone().cross(d), k = suave5(2.2, 5.2, t); return { p: n.p.clone().addScaledVector(d, mist(-33, -14, k)).addScaledVector(e, mist(9, 30, k) + 2 * Math.sin(t * .7)).addScaledVector(V(0, 1, 0), mist(3.5, 21, k)), a: n.p.clone().addScaledVector(d, mist(8, 3, k)), fov: mist(50, 45, k), rola: mist(.12, 0, k) }; },
  raio: (t) => [[.55, 1], [.68, .6], [1.9, 1.3], [2.0, .5], [2.12, .9], [3.35, .8], [3.44, 1]].reduce((s, [a, f]) => s + (t >= a ? f * Math.exp(-(t - a) * 18) : 0), 0) * 1.7, raioPos: (t, P) => { const i = t < 1.4 ? 0 : t < 3 ? 1 : 2, o = [[130, 190, 20], [90, 160, -110], [110, 150, 60]][i], p = P.nave([.6, 2, 3.4][i], P); return [(p.x + o[0]) / 1000, (p.y + o[1] + (p.x * p.x + p.z * p.z) / 12742000) / 1000, (p.z + o[2]) / 1000]; },
};

export async function cria(f) {
  const b = await base(f, { comp: { nuvens: true, passosNuv: 340, sigmaNuv: '95.' }, cubo: 128 }), { nuc, camera, q, nave } = b;
  await b.prepCabine(); b.PLANOS = PLANOS; b.plano = 'abre'; q.uAO.value.set(.8, .6); q.uChao.value.set(.03, .06, .08);
  const poeNave = (t) => { const P = b.P, p = P.nave(t, P), d = P.nave(t + .04, P).sub(p).normalize(); nave.grupo.position.copy(p); aponta(nave.grupo, d, P.rol ? P.rol(t, P) : 0); nave.grupo.updateMatrixWorld(true); return { p, d }; };
  b.preQuadro = (t) => {
    const P = b.P = PLANOS[b.plano]; b.imagem = typeof P.imagem === 'function' ? P.imagem(t) : P.imagem; nuc.obturador = P.ob; if (!P.cabine) b.verNave(); b.poeSol(P.sol, P.E, P.mie, 3000);
    q.uNv.value.fromArray(P.nv[0]); q.uNv2.value.fromArray(P.nv[1]); q.uNv3.value.fromArray(P.nv[2]); q.uEstrelas.value = P.estrelas || 0; q.uMiolo.value.fromArray(P.miolo || [0, 0]);
    if (P.prep && !P.ok) { P.ok = true; P.prep(b, P); }
    if (b.planoAnt !== b.plano) { b.planoAnt = b.plano; b.vivo = false; }
    if (P.cabine) {
      P.oc ??= { ...P, pos: (x) => P.pos(x, P) }; q.uEst.value.w = 0; for (const c of q.uLzC.value) c.set(0, 0, 0); q.uAO.value.set(1, .1); b.poeCabine(t, 0, P.oc); const p = f.cab.grupo.position; b.ambienteVivo(p); b.den = b.solNuvem(p); b.sombraCabine(); b.telasCabine(t, P.oc); return;
    }
    q.uAO.value.set(.8, .6); const n = poeNave(t); q.uEst.value.w = 0; for (const c of q.uLzC.value) c.set(0, 0, 0); b.ambienteVivo(n.p); b.den = b.solNuvem(n.p); b.sombraNave(16);
    const r = P.raio?.(t) || 0; if (r) { q.uLzP.value[1].fromArray(typeof P.raioPos === 'function' ? P.raioPos(t, P) : P.raioPos).setW(5); q.uLzC.value[1].set(.7, .8, 1).multiplyScalar(r); }
  };
  b.atualiza = (t, i) => { b.iAm = i;
    if (b.P.cabine) { b.poeCabine(t, i, b.P.oc); if (i === 0) b.halo(1); return; }
    const P = b.P, n = b.n = poeNave(t), pot = typeof P.pot === 'function' ? P.pot(t) : P.pot; nave.estado({ t, empuxo: pot, farol: P.farol || 0 }); b.jatos.estado({ t, pot, abertura: .55, pres: P.pres ? P.pres(t) : .8 });
    const c = P.cam(t, n, P); camera.position.copy(c.p); camera.up.set(0, 1, 0); camera.lookAt(c.a); camera.fov = c.fov; camera.rotateZ((c.rola || 0) + tremor(t * .8, 1) * .006); camera.rotateX(tremor(t, 2) * .004); camera.updateMatrixWorld();
    if (b.iAm === 0) b.halo(1); b.nuvemNave({ esteira: P.esteira ?? 1, motor: pot * (P.luz ?? 1), farol: P.farol || 0 });
  };
  const pre = b.preAmostra; b.preAmostra = (t, i, N, n) => { pre(t, i, N, n); if (b.P.cabine) { b.ligaCabine(); b.bri.limpa(); b.bri.pronto(n, camera); } else b.luzesNave(); };
  return b;
}