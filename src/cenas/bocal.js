// Bancada do bocal: close traseiro 3/4 da nacele direita em 6 s. Marcha lenta → militar → pós-combustor em estágios → máximo → vácuo.
// cena.plano: 'ciclo' (animado), 'dia' (t = potência, ex.: .08 .5 .7 1) e 'vacuo' (modo foguete). cena.vista escolhe a câmera; cena.est sobrepõe parâmetros do bocal.
import { THREE, suave, mist, limita, curva } from '../nucleo.js';
import { materialComposicao, compoe, Ambiente } from '../ceu.js';
import { Sombras } from '../sombra.js';
import { Nave } from '../nave.js';
import { Jatos } from '../fogo.js';

// [posição, alvo, campo] no referencial da nave; o motor direito tem eixo em x = 2,9 e y = −0,05
export const VISTAS = {
  tq: [[5.15, .95, 13.65], [2.98, -.02, 10.98], 38], perfil: [[6.0, .75, 11.7], [2.95, .0, 10.85], 36], colar: [[4.75, 1.0, 11.15], [3.05, .42, 10.52], 34], tras: [[3.55, .35, 14.3], [2.9, -.05, 10.8], 34], dentro: [[3.35, .25, 12.75], [2.86, -.07, 10.3], 42], cima: [[3.6, 3.2, 12.9], [2.9, .1, 10.8], 36], longe: [[9.5, 2.6, 20], [1.2, 0, 7], 34],
};
export const potCiclo = curva([[0, .08], [.6, .08], [1.5, .5], [2.0, .5], [3.5, 1.0], [9, 1.0]]), altCiclo = (t) => 300 + 119700 * suave(4.3, 5.1, t);   // sobe de 300 m a 120 km (tempo acelerado)
export const DUR = 6;

export async function cria(f) {
  const nuc = f.nuc, camera = new THREE.PerspectiveCamera(38, 16 / 9, .05, 60000), cena = new THREE.Scene(); f.so ??= new Sombras(nuc); f.nave ??= await Nave.cria(nuc, f.so);
  const so = f.so, nave = f.nave, luzes = new THREE.Scene(), jatos = new Jatos(nuc, f.ceu, nave, luzes); cena.add(nave.grupo);
  const m = materialComposicao(f.ceu, {}), q = m.uniforms, amb = new Ambiente(nuc), sol = new THREE.Vector3(.50, .52, .62).normalize(), luz = new THREE.DirectionalLight(0xffffff, 1); cena.add(luz, luz.target);
  const O = new THREE.Vector3(0, 300, 0), soNave = new THREE.Scene(); let ka = null;
  const b = {
    camera, cena, luz: luzes, m, nave, jatos, sol, plano: 'ciclo', vista: null, est: {}, imagem: { expo: .75, bloom: .05 },
    // condições do bocal no instante t
    cond(t) {
      const c = b.plano === 'ciclo' ? { pot: potCiclo, pres: (k) => Math.exp(-(altCiclo(k) - 300) / 7600), modo: (k) => suave(4.5, 5.1, k) } : b.plano === 'vacuo' ? { pot: 1, pres: 0, modo: 1 } : { pot: t, pres: 1, modo: 0 };
      return { ...c, ...b.est };
    },
    preQuadro(t) {
      const c = b.cond(t), v = (x) => (typeof x === 'function' ? x(t) : x), p = v(c.pres), esc = b.plano === 'ciclo' ? suave(3e3, 1.15e5, altCiclo(t)) : b.plano === 'dia' ? 0 : 1 - suave(.001, .25, p);   // no ciclo o céu escurece com a altitude, para não piscar
      q.uSol.value.copy(sol); f.ceu.mie(mist(1, .02, esc)); q.uE.value.setScalar(20 * mist(1, .02, esc)); q.uChao.value.set(.12, .12, .11).multiplyScalar(1 - esc); q.uAO.value.set(.5, .25);
      const ch = Math.round(esc * 24); if (ka !== ch) { ka = ch; cena.environment = amb.faz(m, O); q.uAmbCima.value.copy(amb.cima); } b.esc = esc;
      luz.position.copy(sol); luz.color.setRGB(20 * mist(.82, 1, esc), 20 * mist(.78, .97, esc), 20 * mist(.7, .94, esc));
      nave.grupo.visible = true; nave.grupo.position.copy(O); nave.grupo.quaternion.identity(); b.estado(t); nave.grupo.updateMatrixWorld(true); const pai = nave.grupo.parent; soNave.add(nave.grupo); so.faz(0, soNave, new THREE.Vector3(2.9, 300, 9.5), sol, 4.2, 30, { vies: .0005 }); (pai && pai !== soNave ? pai : cena).add(nave.grupo);
    },
    estado(t) {
      const c = b.cond(t), v = (x) => (typeof x === 'function' ? x(t) : x), tt = b.plano === 'ciclo' ? t : 3 + t; nave.estado({ t: tt, empuxo: c.pot, pres: c.pres, modo: v(c.modo), mach: c.mach ?? 0, abertura: c.abertura ?? null });
      jatos.estado({ t: tt, pot: v(c.pot), pres: v(c.pres), modo: v(c.modo), brilho: mist(1, .4, b.esc || 0) });   // no vácuo a câmera está dentro da pluma: exposição menor para ver as pétalas
    },
    atualiza(t) {
      b.estado(t); const a = VISTAS[b.vista || 'tq'], g = b.plano === 'ciclo' && !b.vista ? t / DUR : 0, p = new THREE.Vector3(...a[0]), al = new THREE.Vector3(...a[1]); p.sub(al).applyAxisAngle(new THREE.Vector3(0, 1, 0), -.42 * suave(0, 1, g) + .12 * (g ? 1 : 0)).add(al);
      camera.position.copy(p).add(O); camera.lookAt(al.add(O)); camera.fov = a[2]; camera.updateMatrixWorld();
    },
    preAmostra(t, i, N, n) { so.uni.uSJ.value.fromArray(n.jit); jatos.liga(n, camera); },
    compoe(n, t) { compoe(n, m, camera, t); },
  };
  return b;
}
