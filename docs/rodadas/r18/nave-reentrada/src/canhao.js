// Canhão de bobinas da Carcará: berço fixo na barriga e carro móvel (cano, 13 bobinas de cobre, tirantes, cabos, freio de boca) que recua ao disparar.
// Eixo do cano em (0,0), frente em −z, metros. Boca em z = −10,65; culatra em −2,9. Recolhido, o cano fecha em telescópio: as bobinas se juntam e tudo cabe no compartimento.
import { THREE, u, mist, suave, suave5 } from './nucleo.js';
import { torno, junta, caixa, caixaChanfro } from './nave.js';

const PI = Math.PI, NB = 13, Z0 = -10.28, PASSO = .52, zB = (i) => Z0 + i * PASSO;   // centro de cada bobina, da boca para a culatra
export const BOCA = -10.65;
const ZC = -3.46, REC = .70, tele = (z, e) => ZC + (z - ZC) * mist(REC, 1, e);   // posição z com o cano estendido em e (0..1)
const tubo = (pts, r, seg = 10, n = 24) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), n, r, seg);
const barra = (r, z0, z1, x, y, seg = 20) => { const g = torno([[z0, .0001], [z0, r], [z1, r], [z1, .0001]], seg).toNonIndexed(); g.computeVertexNormals(); g.translate(x, y, 0); return g; };
const chato = (g) => { const h = g.index ? g.toNonIndexed() : g; h.computeVertexNormals(); return h; };
const porca = (r, h, x, y, z) => { const g = new THREE.CylinderGeometry(r, r, h, 6); g.rotateX(PI / 2); g.translate(x, y, z); return chato(g); };
const eixo = (r, h, y) => { const g = new THREE.CylinderGeometry(r, r, h, 28); g.rotateZ(PI / 2); g.translate(0, y, 0); return g; };   // pino atravessado em x
const anel = (z0, z1, r0, r1, seg = 96, b = .006) => torno([[z0, r0], [z0, r1 - b], [z0 + b, r1], [z1 - b, r1], [z1, r1 - b], [z1, r0], [z0, r0]], seg);

export function fazCanhao(nave, { claro, escuro, preto, laranja }, add) {
  const g = new THREE.Group(), carro = new THREE.Group(), berco = new THREE.Group(); g.add(berco, carro); nave.uni.uTiro ??= u(-1);
  const m = nave.metal, CAB = 'uniform float uTiro;';
  // carga: a luz corre da culatra para a boca; depois do tiro as bobinas ficam em brasa e esfriam
  const ESTAGIO = `float zi=(vPO.z-(${Z0.toFixed(3)}))/${PASSO.toFixed(3)}, ch=1.-(zi+.5)/${NB}., on=smoothstep(ch-.02,ch+.10,uCarga*1.12), qd=uTiro>=0.?exp(-uTiro/.55):0.;`;
  const cobre = m('#c48a68', .27, 1, { chave: 'cobre', cab: CAB, cor: `{ float s=fract(vPO.z/.0125), v=abs(s-.5)*2.; diffuseColor.rgb*=mix(1.12,.22,smoothstep(.62,.98,v)); diffuseColor.rgb*=.8+.35*texture(tI,uvT*1.7).r; }`, emi: `{ ${ESTAGIO} totalEmissiveRadiance+=vec3(1.,.20,.03)*(.55*qd*qd+.03*on)*smoothstep(1.,.35,abs(fract(vPO.z/.0125)-.5)*2.); }` });
  // fresta entre bobinas: cano cerâmico aceso por dentro
  const cano = m('#23252a', .4, .5, { chave: 'canoB', cab: CAB, emi: `{ ${ESTAGIO} float fi=abs(fract(zi+.5)-.5)*${PASSO.toFixed(3)}, fr=smoothstep(.135,.165,fi)*step(zi,12.3)*step(-.3,zi), pu=.8+.2*sin(vPO.z*38.); totalEmissiveRadiance+=vec3(.30,.66,1.)*fr*(3.4*on*uCarga*pu+11.*qd*qd*qd)+vec3(1.,.34,.07)*fr*1.3*qd; }` });
  const dentro = m('#0b0c0e', .5, .2, { chave: 'alma', cab: CAB, emi: '{ float qd=uTiro>=0.?exp(-uTiro/.4):0., z=smoothstep(-10.7,-9.,vPO.z); totalEmissiveRadiance+=vec3(.38,.72,1.)*(5.*uCarga*uCarga+40.*qd*qd)*mix(.35,1.,z)+vec3(1.,.3,.05)*2.*qd; }' });
  const selo = m('#c9c5bb', .5, 0, { chave: 'selo', cor: 'diffuseColor.rgb=mix(vec3(.75,.42,.03),vec3(.02),step(.5,fract((uvT.x+uvT.y)/.05)));' });

  // ---- carro: cano, bobinas, tirantes, cabos
  const M = (l, mat, pai) => add(junta(l), mat, pai), bob = [], longo = new THREE.Group(), boca = new THREE.Group(); carro.add(longo, boca);
  let cu = [], fl = [], pq = [], ca = [], lj = []; const tb = [], cn = [], al = [], bl = [], sobe = (pai) => { for (const [l, mat] of [[cu, cobre], [fl, claro], [pq, escuro], [ca, preto], [lj, laranja]]) if (l.length) M(l, mat, pai); cu = []; fl = []; pq = []; ca = []; lj = []; };
  cn.push(torno([[-10.5, .088], [-3.1, .088]], 96)); al.push(torno([[BOCA, .058], [-3.1, .058]], 64));
  for (let i = 0; i < NB; i++) {
    const z = zB(i);
    cu.push(torno([[z - .118, .092], [z - .118, .172], [z - .108, .182], [z + .108, .182], [z + .118, .172], [z + .118, .092]], 128));
    for (const s of [-1, 1]) { fl.push(anel(z + s * .131 - .012, z + s * .131 + .012, .088, .212, 96, .004)); for (let a = 0; a < 12; a++) { const t = (a + .5) / 12 * 2 * PI; pq.push(porca(.0085, .012, Math.cos(t) * .196, Math.sin(t) * .196, z + s * .149)); } }
    // sapata de apoio, sensor e tomada de alta tensão
    fl.push(caixaChanfro(.10, .05, .25, .008).translate(0, -.225, z)); pq.push(caixaChanfro(.07, .045, .12, .006).translate(0, .226, z), caixa(.03, .02, .03, 0, .255, z - .02));
    for (const s of [-1, 1]) { ca.push(caixaChanfro(.05, .07, .10, .006).translate(s * .222, .035, z)); cu.push(barra(.009, z - .075, z - .05, s * .222, .075, 14)); }
    for (const [x, y] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) for (const s of [-1, 1]) pq.push(porca(.021, .016, x * .158, y * .158, z + s * .152));
    for (const s of [-1, 1]) { const c = i % 3, x = s * (.262 + .034 * c), y = .02 + .03 * c; ca.push(tubo([[x, y, z + .13], [x, y + .035, z + .05], [s * .245, .085, z - .01], [s * .222, .078, z - .05]], .0075, 10, 18), caixaChanfro(.03, .03, .05, .004).translate(x, y, z + .14)); }
    const b = new THREE.Group(); carro.add(b); b.userData.z = z; sobe(b); bob.push(b);
  }
  for (const [x, y] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) tb.push(barra(.0125, -10.52, -3.05, x * .158, y * .158, 20));
  // barramentos e cabos: três por lado, descendo em curva para cada bobina
  for (const s of [-1, 1]) {
    for (let c = 0; c < 3; c++) { const x = s * (.262 + .034 * c), y = .02 + .03 * c; tb.push(barra(.0135, -10.3 + c * .9, -3.2, x, y, 16)); }
    bl.push(barra(.008, -10.4, -3.1, s * .225, -.075, 14), barra(.008, -10.4, -3.1, s * .225, -.10, 14));
  }
  M(tb, escuro, longo); M(cn, cano, longo); M(al, dentro, longo); M(bl, claro, longo);
  // freio de boca: colar com quatro aberturas laterais, coroa e quatro sensores
  fl.push(anel(-10.56, -10.46, .085, .150, 96, .008), anel(-10.65, -10.60, .058, .128, 96, .012)); for (let a = 0; a < 8; a++) { const t = (a + .5) / 8 * 2 * PI, b = caixaChanfro(.034, .052, .09, .004); b.translate(0, .1, -10.585); b.rotateZ(t); fl.push(b); }
  lj.push(anel(-10.50, -10.485, .1495, .1525, 96, .001)); for (let a = 0; a < 4; a++) { const t = (a + .5) / 4 * 2 * PI; pq.push(barra(.014, -10.63, -10.45, Math.cos(t) * .165, Math.sin(t) * .165, 16)); }
  sobe(boca);
  // culatra: bloco, banco de capacitores, dissipador, válvulas
  fl.push(caixaChanfro(.52, .44, .95, .035).translate(0, .02, -2.95), anel(-3.46, -3.40, .09, .235, 96, .01), caixaChanfro(.34, .10, .78, .014).translate(0, .285, -2.95));
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const z = -3.30 + i * .14; const c = torno([[-.13, .0001], [-.13, .046], [-.12, .054], [.10, .054], [.115, .044], [.13, .044], [.13, .0001]], 40); c.rotateX(PI / 2); c.translate(s * .312, .05, z); ca.push(c); cu.push(barra(.006, z - .06, z + .06, s * .312, .195, 12)); lj.push(new THREE.CylinderGeometry(.0547, .0547, .012, 40).translate(s * .312, .13, z)); }
  for (let i = 0; i < 26; i++) pq.push(caixa(.30, .055, .006, 0, .352, -3.30 + i * .028));
  for (const [x, y] of [[-.21, .19], [.21, .19], [-.21, -.15], [.21, -.15], [-.21, .02], [.21, .02]]) pq.push(porca(.016, .014, x, y, -3.432));
  sobe(carro);

  // ---- berço: dois trilhos em I, travessas, braços articulados e os cilindros do freio de recuo
  const be = [], bp = [], bs = [];
  for (const s of [-1, 1]) { be.push(caixaChanfro(.085, .016, 4.2, .003).translate(s * .105, -.262, -4.9), caixaChanfro(.012, .07, 4.2, .002).translate(s * .105, -.300, -4.9), caixaChanfro(.085, .016, 4.2, .003).translate(s * .105, -.340, -4.9)); for (let i = 0; i < 11; i++) bp.push(porca(.008, .02, s * .135, -.248, -6.8 + i * .38)); bs.push(caixa(.086, .0165, .22, s * .105, -.3405, -6.88)); }
  for (let i = 0; i < 8; i++) be.push(caixaChanfro(.30, .03, .06, .005).translate(0, -.335, -6.7 + i * .52));
  for (const z of [-6.35, -5.85, -3.55, -3.05]) be.push(caixaChanfro(.83, .045, .09, .008).translate(0, -.335, z));
  for (const s of [-1, 1]) bp.push(barra(.05, -5.2, -3.75, s * .30, -.27, 40), anel(-5.23, -5.17, .02, .058, 40, .006).translate(s * .30, -.27, 0), anel(-3.78, -3.70, .0, .058, 40, .006).translate(s * .30, -.27, 0));
  M(be, escuro, berco); M(bp, preto, berco); M(bs, selo, berco);
  // hastes do freio de recuo: presas ao carro, entram nos cilindros
  const h = []; for (const s of [-1, 1]) h.push(barra(.024, -6.35, -5.0, s * .30, -.27, 32), caixaChanfro(.11, .07, .07, .008).translate(s * .27, -.25, -6.35)); M(h, claro, carro);
  // braços: do teto do compartimento ao berço, dois pares em V com pistão; giram com a abertura
  const br = []; for (const z of [-6.35, -3.55]) for (const s of [-1, 1]) {
    const p = new THREE.Group(); g.add(p); add(junta([caixaChanfro(.034, 1, .11, .006).translate(0, .5, 0), caixaChanfro(.05, .86, .045, .004).translate(0, .5, 0), eixo(.052, .046, 0), eixo(.052, .046, 1)]), escuro, p);
    const q = new THREE.Group(), r = new THREE.Group(); g.add(q, r); add(barra(.03, 0, .62, 0, 0, 28), preto, q); add(barra(.017, -.70, 0, 0, 0, 24), claro, r); br.push({ p, q, r, z, s });
  }
  const A = new THREE.Vector3(), B = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), ZM = new THREE.Vector3(0, 0, 1), d = new THREE.Vector3();
  g.userData.boca = new THREE.Vector3(0, 0, BOCA); g.userData.carro = carro; g.userData.meio = new THREE.Vector3(0, 0, -7);
  // k: posição do berço (0 recolhido, 1 fora); desce de yT acima; dt: segundos desde o tiro (−1 = ainda não atirou)
  // e: cano recolhido (0) ou estendido (1)
  g.userData.estado = (k, e, yBarriga, dt) => {
    for (const b of bob) b.position.z = tele(b.userData.z, e) - b.userData.z; const r = mist(REC, 1, e); longo.scale.z = r; longo.position.z = ZC * (1 - r); boca.position.z = tele(BOCA, e) - BOCA; g.userData.boca.z = tele(BOCA, e); nave.uni.uTiro.value = dt; carro.position.z = dt < 0 ? 0 : .52 * suave(0, .045, dt) * (1 - suave5(.28, 1.5, dt));
    for (const { p, q, r, z, s } of br) {   // ponta de cima presa na nave (yBarriga no referencial do canhão)
      A.set(s * .395, -.335, z); B.set(s * .395, Math.max(-.2, yBarriga + .12), z + mist(1.1, .30, k)); d.copy(B).sub(A); const L = d.length(); p.position.copy(A); p.scale.set(1, L, 1); p.quaternion.setFromUnitVectors(Y, d.normalize());
      A.set(s * .395, -.30, z + .5); B.set(s * .395, Math.max(-.16, yBarriga + .1), z + mist(1.75, .95, k)); d.copy(B).sub(A).normalize(); q.position.copy(B); q.quaternion.setFromUnitVectors(ZM, d.clone().negate()); r.position.copy(A); r.quaternion.setFromUnitVectors(ZM, d.clone().negate());
    }
  };
  return g;
}
