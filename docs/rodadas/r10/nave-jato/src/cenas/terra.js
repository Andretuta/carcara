// Saída do planeta: estratosfera, linha de Kármán e órbita. A nave fica perto da origem e o planeta é que se afasta (origem flutuante).
import { THREE, curva, suave, suave5, mist, tremor, limita, pulso, u } from '../nucleo.js';
import { base, V, GR, dirSol, aponta } from '../base.js';
import { opTerra } from '../planeta.js';
import { Tufos } from '../particulas.js';

const T = (h) => { const x = Math.sin(h * 127.1) * 43758.5453; return x - Math.floor(x); };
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
};

export async function cria(f) {
  const op = await opTerra(f, -23.56, -46.656, { uniforms: { uCentro: u(V(0, -6371000, 0)) } }), b = await base(f, { comp: op, cubo: 256, far: 60000, enche: true }), { nuc, camera, q, nave } = b;
  await b.prepCabine(); b.PLANOS = PLANOS; b.plano = 'estrato'; q.uNv.value.set(1.4, 6.5, 0, 1); q.uNv2.value.set(0, 0, 0, 1); q.uNv3.value.set(.95, 0, 0, .85);
  const gas = b.gas = new Tufos(nuc, f.ceu, b.luz, 900, { liso: true }), O = V(0, 0, 0), _p = V(0, 0, 0), _d = V(0, 0, 0);
  const planeta = (t) => { const P = b.P, km = P.alt(t), c = P.sobre ? P.sobre(t) : [0, 0]; q.uCentro.value.set(-c[0] * 1000, -6371000 - km * 1000, -c[1] * 1000); return km; };
  const poeNave = (t) => { const P = b.P; nave.grupo.position.copy(O); aponta(nave.grupo, P.dir(t).normalize(), P.rol ? P.rol(t) : 0); nave.grupo.updateMatrixWorld(true); };
  b.preQuadro = (t) => {
    const P = b.P = PLANOS[b.plano], km = planeta(t); b.imagem = typeof P.imagem === 'function' ? P.imagem(t) : P.imagem; nuc.obturador = P.ob; if (!P.cabine) b.verNave(); b.poeSol(P.sol, P.E, P.mie, km * 1000); if (P.sol.y < 0) { const v = suave(-Math.acos(6371 / (6371 + km)) / GR - .25, -Math.acos(6371 / (6371 + km)) / GR + 1.6, Math.asin(P.sol.y) / GR); b.solE.set(P.E.x * v, P.E.y * v * .93, P.E.z * v * .82); b.dl.color.setRGB(b.solE.x, b.solE.y, b.solE.z); }
    q.uEstrelas.value = P.estrelas ? P.estrelas(t) : 0; q.uPixN.value = 2 * Math.tan(23 * GR) / nuc.h; q.uTer.value.y = P.luzes || .6; b.vivo = false; b.ambienteVivo(O, .5); if (P.cabine) { P.oc ??= { ...P, trem: 0 }; P.oc.trem = P.trem * (1 - suave(1.9, 2.3, t)); P.oc.g = 2.4 * (1 - suave(1.9, 2.15, t)); q.uAO.value.set(1, .1); b.solVe = 1; b.poeCabine(t, 0, P.oc); b.sombraCabine(); b.telasCabine(t, P.oc); b.enche.color.setRGB(0, 0, 0); return; } q.uAO.value.set(.9, 2); b.cena.environmentIntensity = P.env || 1; poeNave(t); b.sombraNave(16); b.solTam = .34; const l = P.luar || [0, 0, 0, 0]; b.enche.color.setRGB(l[0] * l[3], l[1] * l[3], l[2] * l[3]); b.enche.position.set(-.55, .62, .56); if (P.luar) q.uAmbCima.value.add(V(.045, .062, .11));
  };
  b.atualiza = (t, i) => {
    const P = b.P, km = planeta(t), pres = Math.exp(-km / 8); if (P.cabine) { b.poeCabine(t, i, P.oc); return; } poeNave(t); nave.estado({ t, empuxo: P.pot, luzes: 1 }); b.jatos.estado({ t, pot: P.pot, pres, modo: P.modo(t), abertura: mist(.55, 1, 1 - pres) });
    const c = P.cam(t); _p.set(c[0], c[1], c[2]); _d.set(c[3], c[4], c[5]); camera.up.copy(q.uCentro.value).negate().normalize();
    const tr = mist(1, .15, suave(12, 90, km)) * P.pot; camera.position.copy(_p); camera.lookAt(_d); camera.fov = c[6]; camera.rotateZ(tremor(t * 6, 1) * .0016 * tr); camera.rotateX(tremor(t * 7, 2) * .0016 * tr); camera.updateMatrixWorld(); b.vis = 1; b.solVe = P.sol.y < 0 ? Math.min(1, b.solE.x / P.E.x) : 0;
  };
  // jatos de controle: gás frio que se abre no vácuo e some em décimos de segundo
  const BOCAS = [[-.62, .35, -9.4, -1, .15, 0], [.62, .35, -9.4, 1, .15, 0]], sopro = (t) => {
    const P = b.P; gas.limpa(); if (!P.rcs) return; const m = nave.grupo.matrixWorld; for (const [t0, s] of P.rcs) for (let k = 0; k < 260; k++) {
      const nasce = t0 + .22 * T(k * 3.1 + t0), id = t - nasce, vd = .22 + .4 * T(k * 1.7); if (id < 0 || id > vd) continue; const B = BOCAS[s > 0 ? k & 1 : 1 - (k & 1)], a = T(k * 7.3) * 6.283, r = Math.sqrt(T(k * 5.9)) * .42, v = 26 + 22 * T(k * 2.3);
      _p.set(B[0], B[1] * s * (k & 1 ? 1 : -1), B[2]).applyMatrix4(m); _d.set(r * Math.cos(a) * .6 + B[3] * .35, s * (k & 1 ? 1 : -1), r * Math.sin(a)).normalize().transformDirection(m); const d = v * id; gas.poe(_p.x + _d.x * d, _p.y + _d.y * d, _p.z + _d.z * d, .10 + d * .30, .016 * Math.pow(1 - id / vd, 1.2) * Math.exp(-d * .16), a, k % 16);
    } };
  const pre = b.preAmostra; b.preAmostra = (t, i, N, n) => { pre(t, i, N, n); if (b.P.cabine) { gas.limpa(); gas.pronto(n, camera, b.sol); b.ligaCabine(); b.bri.limpa(); b.bri.pronto(n, camera); return; } const w = gas.uni; w.uSolE.value.copy(b.solE).multiplyScalar(1.4); w.uAmb.value.copy(b.amb.cima).multiplyScalar(.5); w.uSuave.value = .3; w.uFase.value = 0; sopro(t); gas.pronto(n, camera, b.sol); b.luzesNave(); };
  return b;
}
