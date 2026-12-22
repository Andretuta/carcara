// Bancada para avaliar a nave: céu real, chão simples, câmera por tempo (t = número do ângulo).
import { THREE } from '../nucleo.js';
import { materialComposicao, compoe, Ambiente } from '../ceu.js';
import { Sombras } from '../sombra.js';
import { Nave } from '../nave.js';
import { Jatos } from '../fogo.js';

const ANG = [[-15, 5, -19, 0, 0, -1, 38], [16, 9, 17, 0, 0, 2, 38], [0, 30, 1, 0, 0, 0, 48], [-22, 1.5, 0, 0, .6, 0, 40], [-6, 2.2, -13.5, 0, .2, -7, 42], [6, 1.2, 17.5, 2.4, .1, 9, 38], [-9, -6, -14, 0, -.4, -2, 42], [2.2, 4.4, -9.5, 0, .3, -4.5, 45], [-7.5, 3.4, 4, -2.5, .5, 7, 45], [-24, 4, 20, 0, 0, 10, 45], [9, 3, 27, 0, 0, 8, 42],
  /* por baixo: inteira, de lado, a 3 m, a 1 m e rasante */ [7, -9, -13, 0, -.4, 0, 42], [-15, -5, 6, 0, -.4, 0, 36], [1.8, -3.6, -3.4, .4, -.8, -1.2, 45], [.95, -1.95, -5.1, .4, -.8, -4.5, 42], [3.6, -1.75, 7.6, 1.4, -.9, 2.6, 40]];
export async function cria(f) {
  const nuc = f.nuc, camera = new THREE.PerspectiveCamera(40, 16 / 9, .2, 100000), cena = new THREE.Scene();
  const so = new Sombras(nuc, [4096, 0, 0]), nave = await Nave.cria(nuc, so);
  cena.add(nave.grupo); const luzes = new THREE.Scene(), jatos = new Jatos(nuc, f.ceu, nave, luzes); luzes.add(nave.vidro);
  const m = materialComposicao(f.ceu, {}), q = m.uniforms, amb = new Ambiente(nuc), sol = new THREE.Vector3(-.62, .5, -.6).normalize();
  const luz = new THREE.DirectionalLight(0xffffff, 1); cena.add(luz, luz.target);
  let ok = false;
  return {
    camera, cena, luz: luzes, m, nave, jatos, sol, est: { pot: 1 }, imagem: { expo: .75 },
    preQuadro(t) {
      q.uSol.value.copy(sol); f.ceu.mie(1); q.uChao.value.set(.12, .12, .11); q.uAO.value.set(.8, .6);
      if (!ok) { ok = true; cena.environment = amb.faz(m, new THREE.Vector3(0, 300, 0)); q.uAmbCima.value.copy(amb.cima); }
      luz.position.copy(sol); luz.color.setRGB(20 * .82, 20 * .78, 20 * .7);
      nave.grupo.position.set(0, 300, 0); nave.estado({ t: 0, empuxo: 1, canhao: t === 6 ? 1 : 0, carga: .6 }); nave.grupo.updateMatrixWorld(true);
      so.faz(0, cena, new THREE.Vector3(0, 300, 0), sol, 15, 40, { vies: .0009 });
    },
    atualiza(t) { jatos.estado({ t, ...this.est }); const a = ANG[Math.round(t) % ANG.length]; camera.position.set(a[0], 300 + a[1], a[2]); camera.lookAt(a[3], 300 + a[4], a[5]); camera.fov = a[6]; },
    preAmostra(t, i, N, n) { so.uni.uSJ.value.fromArray(n.jit); jatos.liga(n, camera); },
    compoe(n, t) { compoe(n, m, camera, t); },
  };
}
