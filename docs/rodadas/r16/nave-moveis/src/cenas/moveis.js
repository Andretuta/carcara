// Bancada das superfícies móveis: voo de 6 s com a câmera presa perto da asa direita (curva, puxada, nivelamento e freio) e closes parados.
import { THREE, suave, mist, tremor, limita, curva } from '../nucleo.js';
import { base, V, dirSol, aponta } from '../base.js';
import { atitudeEm } from '../voo.js';
import { comandos } from '../superficies.js';

// trajetória: rumo e subida integrados uma vez a 240 Hz; daí em diante pos(t) só lê a tabela (qualquer quadro sai igual fora de ordem)
const H = 1 / 240, T0 = -4, FREIO = 3.75, rumo = (t) => .185 * (suave(.55, 1.7, t) - suave(2.75, 3.9, t)), subida = (t) => .062 * (suave(1.2, 2.2, t) - suave(2.6, 3.4, t)) - .055 * (suave(3.3, 3.9, t) - suave(4.3, 5.2, t));
const TAB = (() => { const l = [[0, 3400, 0]]; let a = 0, s = 0, v = 172; for (let i = 0; i < 3000; i++) { const t = T0 + i * H, [x, y, z] = l[i]; a += rumo(t) * H; s += subida(t) * H; v -= 7 * suave(FREIO, FREIO + 2.4, t) * H; l.push([x + v * Math.sin(a) * Math.cos(s) * H, y + v * Math.sin(s) * H, z - v * Math.cos(a) * Math.cos(s) * H]); } return l; })();
export const pos = (t) => { const k = limita((t - T0) / H, 0, 2999), i = Math.floor(k), a = TAB[i], b = TAB[i + 1], f = k - i; return V(mist(a[0], b[0], f), mist(a[1], b[1], f), mist(a[2], b[2], f)); };
const freio = (t) => (t > FREIO ? 1 : 0);

// closes: câmera, alvo (coordenadas da nave) e abertura
const ANG = [[6.9, 1.25, 11.3, 5.7, -.1, 8.3, 38], [5.45, .62, 9.25, 5.05, -.02, 8.35, 34], [6.3, -1.55, 10.4, 5.15, -.2, 8.2, 38], [7.6, .75, 1.7, 5.9, -.1, 4.0, 38], [6.6, .75, 5.2, 5.9, -.03, 3.9, 34], [6.9, 2.5, 11.6, 3.5, 2.1, 9.4, 34], [2.7, 2.5, 1.7, 0, 1.35, 4.35, 40], [1.9, -1.9, 13.6, 0, -.35, 11.0, 34], [2.7, -2.3, -8.6, 0, -.75, -5.9, 44], [.95, .95, -10.75, .42, .22, -9.78, 30], [10.1, .55, 5.0, 8.66, -.3, 6.0, 30], [8.6, .5, 9.6, 6.07, -.12, 8.35, 24], [4.9, -.75, 9.35, 4.93, -.2, 8.42, 34], [1.35, 1.75, 3.0, .1, 1.05, 3.75, 44], [6.35, .75, 8.75, 6.05, -.05, 8.0, 34], [6.35, -.95, 8.75, 6.1, -.15, 8.05, 34], [7.0, .55, 4.1, 6.3, -.05, 4.2, 36], [-1.6, 2.6, 6.2, 0, 1.5, 4.1, 46], [1.7, -1.35, 12.6, .1, -.35, 10.9, 34], [4.6, -.62, 9.1, 4.92, -.2, 8.44, 40]];
const POSE = { elevDirInt: 18, elevDirExt: -15, elevEsqInt: 12, elevEsqExt: -10, bordo: 18, leme: 22, freio: 56, corpo: 21, rcsDir: 1, rcsEsq: .4 };
const SOL = dirSol(33, 128), E = V(20, 19.2, 17.8);
export const PLANOS = {
  voo: {
    dur: 6, ob: 1 / 110, imagem: { expo: .62, contraste: 1.16, satur: 1.08 },
    c: [curva([[0, 8.1], [1.8, 8.2], [3.2, 6.6], [4.2, 3.8], [5.1, 1.8], [6, 1.2]]), curva([[0, 1.28], [1.8, 1.55], [3.2, 2.9], [4.2, 3.7], [5.1, 3.5], [6, 3.05]]), curva([[0, 11.7], [1.8, 11.6], [3.2, 12.6], [4.2, 12.4], [5.1, 10.5], [6, 8.6]])],
    a: [curva([[0, 5.75], [1.8, 5.4], [3.2, 4.0], [4.2, 1.8], [5.1, .4], [6, .05]]), curva([[0, -.12], [1.8, .1], [3.2, .9], [4.2, 1.6], [5.1, 1.6], [6, 1.5]]), curva([[0, 8.2], [1.8, 8.0], [3.2, 7.6], [4.2, 6.4], [5.1, 4.9], [6, 4.25]])],
    fov: curva([[0, 40], [1.8, 42], [3.2, 45], [4.2, 45], [5.1, 43], [6, 41]]),
  },
  fixo: { dur: 6, ob: 0, imagem: { expo: .62, contraste: 1.16, satur: 1.08 } },
};

export async function cria(f) {
  const b = await base(f, { near: .1, comp: { nuvens: true, passosNuv: 140 }, cubo: 256 }), { nuc, camera, q, nave, so } = b; Object.assign(b, { PLANOS, plano: 'voo', pose: POSE, canhao: 1, ANG });
  b.preQuadro = (t) => {
    const P = b.P = PLANOS[b.plano]; b.imagem = P.imagem; nuc.obturador = P.ob; b.verNave(); b.poeSol(b.solD || SOL, E, .8, 3400); q.uAO.value.set(0, .6); q.uChao.value.set(.006, .02, .035);
    q.uNv.value.set(1.1, 2.7, .42, 1); q.uNv2.value.set(3, 0, 5, 1.2); q.uNv3.value.set(.9, 0, 0, 1); if (b.chaveAmb !== 'moveis') q.uAmbCima.value.set(1.2, 2, 4); b.ambiente(V(0, 3400, 0), 'moveis', .5);
  };
  b.atualiza = (t) => {
    const P = b.P, g = nave.grupo, voo = b.plano === 'voo', p = voo ? pos(t) : V(0, 3400, 0), at = voo ? atitudeEm(pos, t) : { dir: V(0, 0, -1), rola: 0 }; g.position.copy(p); aponta(g, V(at.dir.x, at.dir.y, at.dir.z), at.rola);
    b.sup = voo ? comandos(pos, t, { freio }) : b.pose; const empuxo = voo ? mist(.85, .35, suave(FREIO, FREIO + 1, t)) : .5; nave.estado({ t, empuxo, canhao: voo ? 0 : b.canhao, sup: b.sup }); nave.solo(b, { tipo: 'nuvem', altura: 1200, t }); b.jatos.estado({ t, pot: voo ? empuxo : .3 }); g.updateMatrixWorld(true);
    // câmera presa à nave, com o tremor pequeno do suporte
    const a = ANG[Math.round(t) % ANG.length], c = voo ? [...P.c.map((h) => h(t)), ...P.a.map((h) => h(t)), P.fov(t)] : a, tr = voo ? 1 : 0; camera.position.set(c[0] + tremor(t * 3.1, 11) * .006 * tr, c[1] + tremor(t * 3.7, 12) * .006 * tr, c[2]).applyMatrix4(g.matrixWorld); camera.up.set(0, 1, 0).transformDirection(g.matrixWorld); camera.lookAt(b.alvo = V(c[3], c[4], c[5]).applyMatrix4(g.matrixWorld)); camera.fov = c[6]; camera.updateMatrixWorld();
  };
  const antes = b.preAmostra;
  b.preAmostra = (t, i, N, n) => {
    antes(t, i, N, n); if (i) return; b.sombraNave(16);
    const g = nave.grupo; b.soNave.add(g); g.updateMatrixWorld(true); so.faz(1, b.soNave, b.alvo, b.sol, 3.4, 24, { vies: .0005 }); b.cena.add(g);   // cascata de perto: 1,7 mm por texel em volta do que a câmera olha
  };
  return b;
}
