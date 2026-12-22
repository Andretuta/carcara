// Mar de nuvens ao amanhecer.
import { THREE, curva } from '../nucleo.js';
import { materialComposicao, compoe, Ambiente } from '../ceu.js';

export async function cria(f) {
  const nuc = f.nuc, camera = new THREE.PerspectiveCamera(50, 16 / 9, .5, 300000);
  const m = materialComposicao(f.ceu, { nuvens: true, passosNuv: 96 }), q = m.uniforms;
  const sol = new THREE.Vector3(.55, .16, -.82).normalize();
  q.uNv.value.set(1.2, 3.4, .52, 1); q.uNv2.value.set(3, 0, 8, 1); q.uNv3.value.set(.5, 0, 0, .8); q.uAO.value.set(0, 1);
  const amb = new Ambiente(nuc);
  const cena = new THREE.Scene();
  let feito = false;
  return {
    camera, cena, m, amb,
    imagem: { expo: 1 },
    preQuadro() {
      q.uSol.value.copy(sol); f.ceu.mie(1.2);
      if (!feito) { feito = true; amb.faz(m, new THREE.Vector3(0, 3800, 0)); q.uAmbCima.value.copy(amb.cima); q.uAmbBaixo.value.copy(amb.cima).multiplyScalar(.45); console.log('amb', amb.cima.toArray().map((x) => x.toFixed(3)), amb.baixo.toArray().map((x) => x.toFixed(3))); }
    },
    atualiza(t) { camera.position.set(0, 3300, -t * 120); camera.lookAt(camera.position.x + 1.5, 3300 - .55, camera.position.z - 10); },
    compoe(n, t) { compoe(n, m, camera, t, 9); },
  };
}
