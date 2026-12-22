// Saída do planeta: estratosfera, linha de Kármán e órbita. A nave fica perto da origem e o planeta é que se afasta (origem flutuante).
import { THREE, curva, suave, suave5, mist, tremor, limita, pulso, semente, u } from '../nucleo.js';
import { base, V, GR, dirSol, aponta } from '../base.js';
import { opTerra } from '../planeta.js';
import { Plasma } from '../plasma.js';

const rumo = (az, el) => V(Math.sin(az * GR) * Math.cos(el * GR), Math.sin(el * GR), -Math.cos(az * GR) * Math.cos(el * GR));
const FIM = { imagem: { expo: .85, contraste: 1.24, satur: 1.16, bloom: .06 }, ob: 1 / 90, mie: 1.2, E: V(20, 19.2, 18.2) };
export const PLANOS = {
  // sobe de 10 a 120 km em 8 s (tempo acelerado): o jato se abre, o céu apaga e o horizonte se curva
  estrato: { ...FIM, dur: 8, sol: dirSol(13, -98), alt: (t) => 10 * Math.exp(.311 * t), sobre: (t) => { const h = 10 * Math.exp(.311 * t) - 10; return [h * .62, -h * .3]; }, dir: (t) => V(.6, mist(.92, .72, suave(0, 8, t)), -.29), rol: (t) => mist(.10, -.28, suave5(0, 8, t)), pot: 1.1, modo: (t) => suave(1.6, 4.2, t),
    cam: curva([[0, [2.6, -6.6, 19.6, -3.6, -5.4, .6, 50]], [2.4, [2, -1, 25, -2.6, -2.6, 0, 47]], [5, [-10, 6, 29, -.6, -2.2, 0, 44]], [8, [-24, 11.5, 31, 1.6, -1.6, 0, 42]]]) },
  // corte do motor na linha de Kármán, visto da cabine
  karman: { ...FIM, cabine: true, dur: 8, sol: dirSol(11, -98), alt: (t) => 96.2 + 1.25 * t - .03 * t * t, sobre: (t) => [40 - 3 * t, -60 - 5 * t], estrelas: () => .05, imagem: { ...FIM.imagem, expo: .8 },
    pos: (t) => rumo(-36, mist(-1, -7.5, suave5(1.8, 7, t))).multiplyScalar(t + 1), rol: (t) => mist(.10, -.13, suave5(1.6, 8, t)), g: 1, trem: .9, fov: 62, olha: (t) => [.05 * Math.sin(t * .5) - .03, -.10 + .02 * Math.sin(t * .4), .012 * Math.sin(t * .6)], cabeca: (t) => [.012 * Math.sin(t * .7), .03 + .012 * suave(2, 4, t) * Math.sin(t * .9), 0],
    est: (t) => { const c = 1 - suave(1.9, 2.15, t); return { pot: c, modo: 1, alt: PLANOS.karman.alt(t) * 1000, vel: 7350 + 40 * Math.min(t, 2), solta: suave(1.95, 4.6, t), lugar: 'Linha de Kármán', rota: { lon: -46.9 - .03 * t, lat: -23 + .05 * t, graus: 26, nlon: -46.9, nlat: -23 }, lamp: .7 }; } },
  // 400 km, nascer do sol na borda do planeta e as luzes do Sudeste lá embaixo
  orbita: { ...FIM, dur: 7, sol: dirSol(-13.9, 32), alt: () => 400, sobre: (t) => [-430 + 7 * t, 190 - 3.2 * t], dir: () => V(.985, .1, .16), rol: (t) => mist(.62, -.12, suave5(.6, 5.4, t)), pot: 0, modo: () => 1, estrelas: () => .06, luzes: .9, env: 7, luar: [.5, .62, 1, 1.5], imagem: { ...FIM.imagem, expo: 1.2, contraste: 1.2 },
    cam: curva([[0, [-19, 8.6, 12.5, 3, -.2, -2.6, 46]], [7, [-22.5, 6.4, 9, 3.4, .5, -3, 43]]]), rcs: [[.6, 1], [2.6, -1], [4.7, -1]] },
  // volta à atmosfera a 11 km/s, de barriga: o ar à frente vira plasma. Voa para oeste mais rápido que a rotação da Terra e alcança o pôr do sol
  reentra: { ...FIM, dur: 8, ob: 1 / 90, sol: (t) => dirSol(-9.7 + .19 * t, 277), alt: (t) => 82 - 1.1 * t, sobre: (t) => [470 - 14 * t, -8 + 1.6 * t], ar: (t) => rumo(277, -4.5), atq: 38, rol: (t) => mist(-.16, .22, suave5(.5, 7, t)) + .012 * tremor(t * 2.2, 3), pot: 0, modo: () => 1, estrelas: () => .05, luzes: .4, env: .34, plasma: (t) => mist(.55, 1, suave(0, 2.6, t)) * (1 + .10 * tremor(t * 9, 7) + .06 * tremor(t * 23, 8)), treme: 1,
    imagem: { ...FIM.imagem, expo: 1.02, contraste: 1.2, bloom: .085 }, cam: curva([[0, [-31, -1.5, 14, 4, -1.6, -1, 42]], [3, [-21, -2, 26, 3.4, -1.6, 0, 44]], [5.6, [6, 0, 33, 1.5, -.6, 0, 46]], [8, [25, 7, 25, -3, -.6, -2, 48]]]) },
  // o mesmo minuto visto de dentro: vidro tomado pelo brilho e rádio mudo
  blecaute: { ...FIM, cabine: true, dur: 6, ob: 1 / 60, sol: dirSol(-8.4, 277), alt: (t) => 71 - 1.3 * t, sobre: (t) => [345 - 14 * t, 4], ar: () => rumo(277, -5), pos: (t) => rumo(277, 31).multiplyScalar(t + 1), rol: (t) => .10 * Math.sin(t * .7), g: 5, trem: 2.4, fov: 62, estrelas: () => .02, luzes: 1, dentro: (t) => mist(.75, 1.15, suave(0, 3, t)) * (1 + .22 * tremor(t * 11, 2) + .12 * tremor(t * 27, 5)), imagem: { ...FIM.imagem, expo: .78, bloom: .08, contraste: 1.2 },
    olha: (t) => [.04 * Math.sin(t * .8), -.12 + .02 * Math.sin(t * .6), .01 * Math.sin(t * .9)], cabeca: (t) => [.012 * Math.sin(t * .9), .02 - .006 * Math.sin(t * 1.3), .012], est: (t) => ({ pot: 0, modo: 1, alt: PLANOS.blecaute.alt(t) * 1000, vel: 9800 - 240 * t, arf: 33 * GR, traj: -5 * GR, lugar: 'Reentrada', alerta: 1, aviso: 'Sem sinal de rádio', rota: { lon: -43.3 - .14 * t, lat: -23.3, graus: 26, nlon: -43.3, nlat: -23.3 }, lamp: .7 }) },
};

export async function cria(f) {
  const plasma = new Plasma(f.nuc), op = await opTerra(f, -23.56, -46.656, { ...plasma.op, uniforms: { uCentro: u(V(0, -6371000, 0)), ...plasma.uni } }), b = await base(f, { comp: op, cubo: 256, far: 60000, enche: true }), { nuc, camera, q, nave } = b;
  await b.prepCabine(); b.PLANOS = PLANOS; b.plano = 'estrato'; q.uNv.value.set(1.4, 6.5, 0, 1); q.uNv2.value.set(0, 0, 0, 1); q.uNv3.value.set(.95, 0, 0, .85);
  const O = V(0, 0, 0), _p = V(0, 0, 0), _d = V(0, 0, 0);
  const planeta = (t) => { const P = b.P, km = P.alt(t), c = P.sobre ? P.sobre(t) : [0, 0]; q.uCentro.value.set(-c[0] * 1000, -6371000 - km * 1000, -c[1] * 1000); return km; };
  const poeNave = (t) => { const P = b.P; nave.grupo.position.copy(O); if (P.ar) { const a = P.ar(t); _d.copy(a); _p.crossVectors(a, V(0, 1, 0)).normalize(); _d.applyAxisAngle(_p, P.atq * GR); } aponta(nave.grupo, P.ar ? _d.normalize() : P.dir(t).normalize(), P.rol ? P.rol(t) : 0); nave.grupo.updateMatrixWorld(true); };
  b.preQuadro = (t) => {
    const P = b.P = PLANOS[b.plano], km = planeta(t); b.imagem = typeof P.imagem === 'function' ? P.imagem(t) : P.imagem; nuc.obturador = P.ob; if (!P.cabine) b.verNave(); const S = P.solT = typeof P.sol === 'function' ? P.sol(t) : P.sol; b.poeSol(S, P.E, P.mie, km * 1000); if (S.y < 0) { const v = suave(-Math.acos(6371 / (6371 + km)) / GR - .25, -Math.acos(6371 / (6371 + km)) / GR + 1.6, Math.asin(S.y) / GR); b.solE.set(P.E.x * v, P.E.y * v * .93, P.E.z * v * .82); b.dl.color.setRGB(b.solE.x, b.solE.y, b.solE.z); }
    q.uEstrelas.value = P.estrelas ? P.estrelas(t) : 0; q.uPixN.value = 2 * Math.tan(23 * GR) / nuc.h; q.uTer.value.y = P.luzes || .6; const pq = plasma.uni.uPl.value; pq.set(0, t, .34, 0); b.vivo = false; b.ambienteVivo(O, .5); if (P.plasma) { poeNave(t); nave.estado({ t, empuxo: 0, modo: 1, luzes: 1, calor: 1 }); plasma.mapa(b, P.ar(t)); pq.x = P.plasma(t); } if (P.dentro) { plasma.uni.uPlAr.value.copy(P.ar(t)); pq.w = P.dentro(t); } if (pq.x || pq.w) b.cena.environment = b.amb.faz(b.m, O); /* o plasma ilumina a nave, não as nuvens lá embaixo */ if (P.cabine) { P.oc ??= { ...P, trem: 0 }; P.oc.trem = P.trem * (1 - suave(1.9, 2.3, t)); P.oc.g = 2.4 * (1 - suave(1.9, 2.15, t)); q.uAO.value.set(1, .1); b.solVe = 1; b.poeCabine(t, 0, P.oc); b.sombraCabine(); b.telasCabine(t, P.oc); b.enche.color.setRGB(0, 0, 0); return; } q.uAO.value.set(.9, 2); b.cena.environmentIntensity = P.env || 1; poeNave(t); b.sombraNave(16); b.solTam = .34; const l = P.luar || [0, 0, 0, 0]; b.enche.color.setRGB(l[0] * l[3], l[1] * l[3], l[2] * l[3]); b.enche.position.set(-.55, .62, .56); if (P.luar) q.uAmbCima.value.add(V(.045, .062, .11));
  };
  b.atualiza = (t, i) => {
    const P = b.P, km = planeta(t), pres = Math.exp(-km / 8); if (P.cabine) { b.poeCabine(t, i, P.oc); return; } poeNave(t); nave.estado({ t, empuxo: P.pot, luzes: 1, calor: P.plasma ? 1 : 0 }); plasma.uni.uPl.value.y = t; b.jatos.estado({ t, pot: P.pot, pres, modo: P.modo(t), abertura: mist(.55, 1, 1 - pres) });
    const c = P.cam(t); _p.set(c[0], c[1], c[2]); _d.set(c[3], c[4], c[5]); camera.up.copy(q.uCentro.value).negate().normalize();
    const tr = P.treme ?? mist(1, .15, suave(12, 90, km)) * P.pot; camera.position.copy(_p); camera.lookAt(_d); camera.fov = c[6]; camera.rotateZ(tremor(t * 6, 1) * .0016 * tr); camera.rotateX(tremor(t * 7, 2) * .0016 * tr); camera.updateMatrixWorld(); b.vis = 1; b.solVe = P.solT.y < 0 ? Math.min(1, b.solE.x / P.E.x) : 0;
  };
  // lascas do escudo térmico: saem da barriga, somem na esteira e esfriam no caminho
  const FA = Array.from({ length: 90 }, (_, i) => { const r = semente(i * 71 + 5); return { t0: r() * 9 - .6, x: (r() - .5) * 9, z: -9 + 18 * r(), v: 90 + 190 * r(), d: .16 + .34 * r(), e: r(), l: [(r() - .5) * 16, (r() - .5) * 16] }; }), _f = V(0, 0, 0), _g = V(0, 0, 0);
  const faiscas = (t) => { const m = nave.grupo.matrixWorld, ar = b.P.ar(t); _d.set(1, 0, 0).transformDirection(m); for (const f of FA) { const s = t - f.t0; if (s < 0 || s > f.d) continue; _f.set(f.x, -1.1, f.z).applyMatrix4(m).addScaledVector(ar, 1 - f.v * s).addScaledVector(_d, f.l[0] * s); _f.y += f.l[1] * s; _g.copy(_f).addScaledVector(ar, f.v * .012 + .3); const k = (1 - s / f.d) * (.5 + f.e), q = s / f.d; b.tr.poe(_f, _g, .006, .011 + .012 * f.e, [9 * k, 5.4 * k * (1 - .6 * q), 2.4 * k * (1 - .9 * q)], .15); } };
  const pre = b.preAmostra; b.preAmostra = (t, i, N, n) => { pre(t, i, N, n); b.tr.limpa(); if (b.P.cabine) { plasma.uni.uPl.value.y = t; b.ligaCabine(); b.bri.limpa(); b.bri.pronto(n, camera); } else { b.sopro(t, b.P.rcs); b.luzesNave(); if (b.P.plasma) faiscas(t); } b.tr.pronto(n, camera); };
  return b;
}
