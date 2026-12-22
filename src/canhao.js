// Canhão de bobinas da Carcará: pende de um berço de trilhos, desce do compartimento em quatro braços de joelho e recua no próprio trilho ao disparar.
// Eixo do cano em (0,0), frente em −z, metros. Boca em z = −10,65; culatra termina em −2,80. Recolhido, o cano fecha em telescópio: as bobinas se juntam e tudo cabe no vão (baia.js).
// Os braços têm dois elos de comprimento fixo que dobram, os macacos são corpo e haste, e as mangueiras têm sempre o mesmo comprimento.
import { THREE, u, mist, suave, suave5, limita } from './nucleo.js';
import { torno, junta, caixa, caixaChanfro } from './nave.js';
import { pinta, tubo } from './superficies.js';
import { fazBaia, K, YR, YE, BOCAL, MANG, G_VAO, VTX_VAO, AO_VAO, naNave, ocluiVox } from './baia.js';

const PI = Math.PI, NB = 13, Z0 = -10.28, PASSO = .52, zB = (i) => Z0 + i * PASSO;   // centro de cada bobina, da boca para a culatra
export const BOCA = -10.65;
const ZC = -3.46, REC = .69, tele = (z, e) => ZC + (z - ZC) * mist(REC, 1, e);   // posição z com o cano estendido em e (0..1)
export const BRACO = { L: .636, x: .356, y: .30, xm: .394, ym: .16, l: [[-6.55, 1], [-3.70, -1]] };   // elo; pino no berço (x, y); pé do macaco na nave (x, y); por par, z do pino e lado para onde o joelho dobra
const v3 = (x, y, z) => new THREE.Vector3(x, y, z), chato = (g) => { const h = g.index ? g.toNonIndexed() : g; h.computeVertexNormals(); return h; };
const curvo = (pts, r, seg = 10, n = 24) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => v3(...p)), false, 'centripetal'), n, r, seg);
const barra = (r, z0, z1, x, y, seg = 20) => { const g = torno([[z0, .0001], [z0, r], [z1, r], [z1, .0001]], seg).toNonIndexed(); g.computeVertexNormals(); g.translate(x, y, 0); return g; };
const porca = (r, h, x, y, z) => chato(new THREE.CylinderGeometry(r, r, h, 6).rotateX(PI / 2).translate(x, y, z));
const anel = (z0, z1, r0, r1, seg = 96, b = .006) => torno([[z0, r0], [z0, r1 - b], [z0 + b, r1], [z1 - b, r1], [z1, r1 - b], [z1, r0], [z0, r0]], seg);

export function fazCanhao(nave, mats, add) {
  const g = new THREE.Group(), carro = new THREE.Group(), berco = new THREE.Group(); g.add(berco, carro); nave.uni.uTiro ??= u(-1);
  const baia = g.userData.baia = fazBaia(nave, add), CAB = `uniform float uTiro; ${G_VAO}`, M = (l, mat, pai) => nave.sup.liga3(add(l.isBufferGeometry ? l : junta(l), mat, pai));
  const m = (cor, rug, met, o) => naNave(nave, nave.metal(cor, rug, met, { ...o, vtxCab: VTX_VAO, cab: CAB, depois: AO_VAO })), T = (l) => (geo, tipo, ao = 1) => { l.push(pinta(geo, 300 + K[tipo], ao)); };
  // carga: a luz corre da culatra para a boca; depois do tiro as bobinas ficam em brasa e esfriam
  const ESTAGIO = `float zi=(vPO.z-(${Z0.toFixed(3)}))/${PASSO.toFixed(3)}, ch=1.-(zi+.5)/${NB}., on=smoothstep(ch-.02,ch+.10,uCarga*1.12), qd=uTiro>=0.?exp(-uTiro/.55):0.;`;
  const cobre = m('#c48a68', .27, 1, { chave: 'cobre', cor: `{ float s=fract(vPO.z/.0125), v=abs(s-.5)*2.; diffuseColor.rgb*=mix(1.12,.22,smoothstep(.62,.98,v)); diffuseColor.rgb*=.8+.35*texture(tI,uvT*1.7).r; }`, emi: `{ ${ESTAGIO} totalEmissiveRadiance+=vec3(1.,.20,.03)*(.55*qd*qd+.03*on)*smoothstep(1.,.35,abs(fract(vPO.z/.0125)-.5)*2.); }` });
  // entre as bobinas: a luz sai por anéis finos da cerâmica escura e só toma o cano todo com a carga cheia
  const cano = m('#23252a', .4, .5, { chave: 'canoB', emi: `{ ${ESTAGIO} float fi=abs(fract(zi+.5)-.5)*${PASSO.toFixed(3)}, fr=smoothstep(.135,.165,fi)*step(zi,12.3)*step(-.3,zi), q=on*uCarga, an=smoothstep(.55,.95,.5+.5*cos((fi-.26)*261.8)), bo=mix(.4,1.,smoothstep(.25,.16,fi)); totalEmissiveRadiance+=vec3(.30,.66,1.)*fr*(q*bo*(7.*an+.12+2.6*q*q)+11.*qd*qd*qd*mix(1.,.10+.95*an,smoothstep(.02,.22,uTiro)))+vec3(1.,.34,.07)*fr*1.3*qd; }` });
  const dentro = m('#0b0c0e', .5, .2, { chave: 'alma', emi: '{ float qd=uTiro>=0.?exp(-uTiro/.4):0., z=smoothstep(-10.7,-9.,vPO.z); totalEmissiveRadiance+=vec3(.38,.72,1.)*(5.*uCarga*uCarga+40.*qd*qd)*mix(.35,1.,z)+vec3(1.,.3,.05)*2.*qd; }' });
  const selo = m('#c9c5bb', .5, 0, { chave: 'selo', cor: 'diffuseColor.rgb=mix(vec3(.75,.42,.03),vec3(.02),step(.5,fract((uvT.x+uvT.y)/.05)));' });
  const led = m('#0c0c0d', .3, 0, { chave: 'led', emi: `{ ${ESTAGIO} totalEmissiveRadiance+=uCarga>.01||uTiro>=0.?mix(vec3(1.,.30,.03)*1.2,vec3(.25,.85,1.)*8.,on*step(uTiro,0.)):vec3(1.,.30,.03)*1.2; }` });

  // ---- carro: cano, bobinas, tirantes, cabos. Sem o cobre, as bobinas se repetem de três em três: uma malha para cada variação, com oclusão própria
  const bob = [], longo = new THREE.Group(), boca = new THREE.Group(); carro.add(longo, boca);
  const casca = [0, 1, 2].map((c) => {
    const l = [], p = T(l);
    for (const s of [-1, 1]) { p(anel(s * .131 - .012, s * .131 + .012, .088, .212, 96, .004), 'alum'); p(anel(s * .062 - .011, s * .062 + .011, .180, .1862, 72, .001), 'aco'); for (let a = 0; a < 12; a++) { const q = (a + .5) / 12 * 2 * PI; p(porca(.0085, .012, Math.cos(q) * .196, Math.sin(q) * .196, s * .149), 'paraf'); } for (const [x, y] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) p(porca(.021, .016, x * .158, y * .158, s * .152), 'aco'); p(caixaChanfro(.030, .024, .030, .003).translate(.128 * s, -.146, .062 * s), 'aco'); p(barra(.0046, -.018, .018, .128 * s, -.158, 8).translate(0, 0, .062 * s), 'cromo'); }
    // sapata que corre no trilho, com pastilha de bronze; caixa de ligação e tomada de alta tensão
    p(caixaChanfro(.24, .046, .16, .006).translate(0, .222, 0), 'alum'); for (const s of [-1, 1]) p(caixaChanfro(.075, .010, .15, .002).translate(s * .115, .250, 0), 'ouro');
    p(caixaChanfro(.080, .042, .13, .006).translate(0, -.224, 0), 'preto'); p(caixaChanfro(.066, .004, .112, .001).translate(0, -.247, 0), 'alum'); for (const x of [-.026, .026]) for (const z of [-.048, .048]) p(tubo(v3(x, -.248, z), v3(x, -.253, z), .0046, .0042, 6, 0), 'paraf'); p(barra(.011, .065, .092, 0, -.226, 16), 'ouro'); p(curvo([[0, -.226, .088], [0, -.231, .125], [.03, -.232, .165], [.06, -.215, .20]], .0062, 8, 16), 'fio');
    for (const s of [-1, 1]) {
      p(caixaChanfro(.05, .07, .10, .006).translate(s * .222, .035, 0), 'preto'); p(caixaChanfro(.052, .010, .108, .002).translate(s * .222, .073, 0), 'alum'); p(barra(.009, -.075, -.05, s * .222, .075, 14), 'cobre');
      const x = s * (.262 + .034 * c), y = .02 + .03 * c; p(curvo([[x, y, .13], [x, y + .035, .05], [s * .245, .085, -.01], [s * .222, .078, -.05]], .0075, 10, 18), c === 1 ? 'laranja' : 'fio'); p(caixaChanfro(.03, .03, .05, .004).translate(x, y, .14), 'preto'); p(caixaChanfro(.032, .008, .042, .001).translate(x, y + .016, .14), 'alum');
      for (const [y0, dz] of [[-.075, -.03], [-.10, .03]]) p(curvo([[s * .225, y0, dz], [s * .213, y0 - .004, dz * 1.4], [s * .196, y0 * .98, dz * 1.7], [s * .176, y0 * .9, dz * 1.8]], .0048, 8, 10), 'cobre'); p(caixa(.022, .046, .016, s * .228, -.088, .10), 'alum');
    }
    return ocluiVox(junta(l), () => 0, .22, .010);
  });
  for (let i = 0; i < NB; i++) {
    const z = zB(i), b = new THREE.Group(); carro.add(b); b.userData.z = z; bob.push(b); M(torno([[z - .118, .092], [z - .118, .172], [z - .108, .182], [z + .108, .182], [z + .118, .172], [z + .118, .092]], 128), cobre, b); M(casca[i % 3], baia.mat, b).position.z = z;
    M([1, -1].map((s) => new THREE.CylinderGeometry(.0062, .0062, .004, 16).rotateZ(PI / 2).translate(s * .2485, .042, z + .028)).concat(new THREE.CylinderGeometry(.0075, .0075, .004, 16).translate(0, -.2505, z)), led, b);
  }
  M(torno([[-10.5, .088], [-3.1, .088]], 96), cano, longo); M(torno([[BOCA, .058], [-3.1, .058]], 64), dentro, longo);
  { const l = [], p = T(l); for (const [x, y] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) p(barra(.0125, -10.52, -3.05, x * .158, y * .158, 20), 'aco'); for (const s of [-1, 1]) { for (let c = 0; c < 3; c++) p(barra(.0135, -10.3 + c * .9, -3.2, s * (.262 + .034 * c), .02 + .03 * c, 16), c === 1 ? 'laranja' : 'preto'); p(barra(.008, -10.4, -3.1, s * .225, -.075, 14), 'cromo'); p(barra(.008, -10.4, -3.1, s * .225, -.10, 14), 'cromo'); } M(l, baia.mat, longo); }
  // freio de boca: colar com oito aberturas, coroa e quatro sensores
  { const l = [], p = T(l); p(anel(-10.56, -10.46, .085, .150, 96, .008), 'aco'); p(anel(-10.65, -10.60, .058, .128, 96, .012), 'aco'); for (let a = 0; a < 8; a++) p(caixaChanfro(.034, .052, .09, .004).translate(0, .1, -10.585).rotateZ((a + .5) / 8 * 2 * PI), 'aco'); p(anel(-10.50, -10.485, .1495, .1525, 96, .001), 'laranja'); for (let a = 0; a < 4; a++) { const q = (a + .5) / 4 * 2 * PI; p(barra(.014, -10.63, -10.45, Math.cos(q) * .165, Math.sin(q) * .165, 16), 'preto'); p(porca(.0165, .014, Math.cos(q) * .165, Math.sin(q) * .165, -10.462), 'ouro'); } for (let a = 0; a < 16; a++) { const q = a / 16 * 2 * PI; p(porca(.0062, .008, Math.cos(q) * .134, Math.sin(q) * .134, -10.455), 'paraf'); } M(ocluiVox(junta(l), () => 0, .22, .010), baia.mat, boca); }
  // culatra: bloco, capacitores, dissipador por baixo, tampa atrás, sapatas em cima
  { const l = [], p = T(l), zc = -3.11;
    p(caixaChanfro(.52, .38, .62, .03).translate(0, .03, zc), 'cinza'); p(anel(-3.46, -3.40, .09, .235, 96, .01), 'alum'); for (const [x, y] of [[-.21, .17], [.21, .17], [-.21, -.12], [.21, -.12], [-.21, .02], [.21, .02]]) p(porca(.016, .014, x, y, -3.432), 'paraf');
    for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) { const z = -3.342 + i * .116; p(torno([[-.13, .0001], [-.13, .046], [-.12, .054], [.10, .054], [.115, .044], [.13, .044], [.13, .0001]], 40).rotateX(PI / 2).translate(s * .306, .05, z), 'preto'); p(new THREE.CylinderGeometry(.0547, .0547, .012, 40).translate(s * .306, .13, z), 'laranja'); p(new THREE.CylinderGeometry(.0547, .0547, .020, 40).translate(s * .306, -.03, z), 'alum'); p(tubo(v3(s * .306, .178, z - .022), v3(s * .306, .194, z - .022), .009, .009, 12, 0), 'cobre'); p(tubo(v3(s * .306, .178, z + .022), v3(s * .306, .194, z + .022), .009, .009, 12, 0), 'cobre'); } p(caixaChanfro(.030, .007, .56, .001).translate(s * .306, .197, zc), 'cobre'); p(caixaChanfro(.012, .036, .58, .002).translate(s * .3645, .02, zc), 'aco'); p(caixaChanfro(.012, .036, .58, .002).translate(s * .3645, .10, zc), 'aco'); }
    p(caixaChanfro(.40, .030, .58, .006).translate(0, -.170, zc), 'alum'); for (let i = 0; i < 21; i++) p(caixaChanfro(.38, .070, .0065, .001).translate(0, -.218, zc + (i - 10) * .0268), 'aco'); for (const s of [-1, 1]) { p(barra(.012, -3.40, -2.82, s * .165, -.226, 16), 'cobre'); p(barra(.012, -3.40, -2.82, s * .055, -.226, 16), 'cobre'); p(caixaChanfro(.012, .085, .58, .002).translate(s * .198, -.212, zc), 'cinza'); }
    p(caixaChanfro(.46, .32, .016, .004).translate(0, .03, -2.793), 'alum'); for (let i = 0; i < 5; i++) for (const y of [-.115, .175]) p(porca(.0095, .010, -.20 + i * .10, y, -2.781), 'paraf'); p(torno([[0, .086], [.010, .086], [.012, .082], [.012, .0001]], 40).translate(0, .03, -2.786), 'aco'); for (let i = 0; i < 10; i++) p(porca(.0062, .008, Math.cos(i * PI / 5) * .074, .03 + Math.sin(i * PI / 5) * .074, -2.771), 'paraf'); p(curvo([[-.040, .03, -2.775], [-.036, .03, -2.750], [.036, .03, -2.750], [.040, .03, -2.775]], .0050, 8, 14), 'amarelo');
    for (const z of [-3.385]) for (const s of [-1, 1]) { p(caixaChanfro(.090, .040, .11, .005).translate(s * .115, .234, z), 'alum'); p(caixaChanfro(.075, .010, .10, .002).translate(s * .115, .256, z), 'ouro'); } for (const s of [-1, 1]) p(caixaChanfro(.075, .070, .050, .006).translate(s * .215, .238, -3.40), 'aco');
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) p(curvo([[s * (.262 + .034 * (i % 3)), .02 + .03 * (i % 3), -3.25], [s * .29, .15, -3.30 + i * .03], [s * .27, .222, -3.24 + i * .08], [s * .16, .222, -3.16 + i * .08]], .0070, 8, 18), i & 1 ? 'laranja' : 'fio');
    M(ocluiVox(junta(l), () => 0, .3, .012), baia.mat, carro); }

  // ---- berço, por cima das bobinas: trilhos em I, travessas, longarinas em tubo com diagonais e cilindros do freio de recuo
  { const l = [], p = T(l), q = [];
    for (const s of [-1, 1]) { p(caixaChanfro(.080, .012, 4.19, .002).translate(s * .115, .263, -4.955), 'aco'); p(caixaChanfro(.012, .060, 4.19, .002).translate(s * .115, .296, -4.955), 'cinza'); p(caixaChanfro(.080, .012, 4.19, .002).translate(s * .115, .329, -4.955), 'cinza'); for (let i = 0; i < 28; i++) for (const d of [-.028, .028]) p(tubo(v3(s * .115 + d, .258, -6.95 + i * .15), v3(s * .115 + d, .254, -6.95 + i * .15), .0055, .005, 6, 0), 'paraf'); q.push(caixa(.0805, .066, .16, s * .115, .296, -6.985)); p(barra(.017, -6.55, -3.70, s * .30, .300, 20), 'cinza'); }
    p(caixaChanfro(.43, .052, .056, .005).translate(0, BOCAL[0], BOCAL[1] - .046), 'alum'); for (const [x, r, , tp] of MANG) { p(porca(r * 1.7, .016, x, BOCAL[0], BOCAL[1] - .012), 'azul'); p(new THREE.SphereGeometry(r * 1.75, 22, 14).translate(x, BOCAL[0], BOCAL[1]), tp === 'malha' ? 'anod' : 'ouro'); } for (const x of [-.11, 0, .11]) p(porca(.009, .010, x, BOCAL[0], BOCAL[1] - .014), 'paraf');
    for (const [z] of BRACO.l) { p(caixaChanfro(.665, .042, .085, .006).translate(0, .300, z), 'cinza'); for (const s of [-1, 1]) { p(tubo(v3(s * .306, .300, z), v3(s * .332, .300, z), .042, .040, 32, 0), 'alum'); for (let k = 0; k < 6; k++) { const a = k * PI / 3; p(tubo(v3(s * .330, .300 + Math.cos(a) * .031, z + Math.sin(a) * .031), v3(s * .3345, .300 + Math.cos(a) * .031, z + Math.sin(a) * .031), .0055, .005, 6, 0), 'paraf'); } } }
    for (const z of [-5.95, -5.35, -4.80, -4.25]) p(caixaChanfro(.62, .026, .050, .004).translate(0, .302, z), 'cinza'); const zs = [-6.55, -5.95, -5.35, -4.80, -4.25, -3.70]; for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const a = i & 1 ? .30 : .16, b = i & 1 ? .16 : .30; p(tubo(v3(s * a, .302, zs[i]), v3(s * b, .302, zs[i + 1]), .0090, .0090, 12, 0), 'aco'); }
    for (const s of [-1, 1]) { p(torno([[-5.10, .0001], [-5.10, .034], [-5.08, .043], [-4.02, .043], [-4.00, .036], [-3.98, .036], [-3.98, .0125]], 40).translate(s * .215, .262, 0), 'preto'); for (const z of [-5.06, -4.06]) p(anel(z - .012, z + .012, .02, .0475, 40, .003).translate(s * .215, .262, 0), 'alum'); p(curvo([[s * .215, .300, -4.10], [s * .235, .325, -4.16], [s * .28, .325, -4.4], [s * .30, .322, -4.8]], .0052, 8, 20), 'malha'); p(caixaChanfro(.050, .052, .046, .004).translate(s * .215, .262, -5.12), 'aco'); }
    M(ocluiVox(junta(l), () => 0, .3, .012), baia.mat, berco); M(q, selo, berco); const h = [], w = T(h); for (const s of [-1, 1]) w(barra(.0125, -4.60, -3.40, s * .215, .262, 28), 'cromo'); M(h, baia.mat, carro); }

  // ---- braços em joelho: elo de cima preso à caverna, elo de baixo preso ao berço, trava no pino do meio e macaco que puxa o elo de cima
  const elo = (dx, tipo) => { const L = BRACO.L, s = new THREE.Shape(), l = [], p = T(l), r = .040, w = .029; s.absarc(0, 0, r, .75, PI - .75, false); s.lineTo(-w, -L * .5); s.absarc(0, -L, r, PI + .75, 2 * PI - .75, false); s.lineTo(w, -L * .5); s.closePath(); for (let i = 0; i < 5; i++) s.holes.push(new THREE.Path().absarc(0, -L * (.17 + .165 * i), .0165, 0, 2 * PI, true)); p(new THREE.ExtrudeGeometry(s, { depth: .012, bevelEnabled: true, bevelThickness: .002, bevelSize: .002, bevelSegments: 1, curveSegments: 14 }).translate(0, 0, -.006).rotateY(PI / 2).translate(dx, 0, 0), tipo); for (const y of [0, -L]) p(tubo(v3(dx - .011, y, 0), v3(dx + .011, y, 0), .030, .030, 28, 0), 'alum'); return l; };
  const pino = (p, y, a, b) => { p(tubo(v3(a, y, 0), v3(b, y, 0), .0145, .0145, 22, 0), 'cromo'); for (const x of [a, b]) p(tubo(v3(x - .004, y, 0), v3(x + .004, y, 0), .021, .021, 6, 0), 'aco'); };
  const br = []; for (const [z, d] of BRACO.l) for (const s of [-1, 1]) {
    const A = elo(s * .0125, 'cinza'), B = elo(-s * .0125, 'cinza'); pino(T(A), 0, -.024, .024); pino(T(A), -BRACO.L, -.024, .024); T(A)(caixaChanfro(.008, .034, .040, .002).translate(s * .0235, -.24, 0), 'aco'); T(A)(tubo(v3(s * .020, -.24, 0), v3(s * .049, -.24, 0), .0085, .0085, 14, 0), 'cromo');
    const G = () => { const q = new THREE.Group(); g.add(q); return q; }, ca = G(), cb = G(), tr = G(), mc = G(), mh = G(); M(ocluiVox(junta(A), () => 0, .2, .010), baia.mat, ca); M(ocluiVox(junta(B), () => 0, .2, .010), baia.mat, cb);
    { const l = [], p = T(l); p(caixaChanfro(.014, .062, .026, .003).translate(s * .032, .020, 0), 'laranja'); p(tubo(v3(s * .024, 0, 0), v3(s * .042, 0, 0), .0155, .0155, 20, 0), 'aco'); p(tubo(v3(s * .026, .044, 0), v3(s * .038, .044, 0), .0090, .0090, 14, 0), 'cromo'); M(l, baia.mat, tr); }
    { const l = [], p = T(l); p(torno([[-.012, .0001], [-.012, .0145], [0, .0165], [.262, .0165], [.268, .0180], [.290, .0180], [.294, .015], [.294, .0100]], 28), 'preto'); for (const q of [.030, .245]) p(anel(q - .007, q + .007, .012, .0180, 28, .0015), 'alum'); p(curvo([[0, .016, .045], [0, .028, .055], [0, .030, .15], [0, .028, .225], [0, .016, .236]], .0038, 8, 20), 'cromo'); p(new THREE.SphereGeometry(.0175, 18, 12), 'aco'); M(l, baia.mat, mc); }
    { const l = [], p = T(l); p(barra(.0095, -.285, 0, 0, 0, 24), 'cromo'); p(torno([[-.011, .0001], [-.011, .0165], [.011, .0165], [.011, .0001]], 20).rotateY(PI / 2), 'aco'); M(l, baia.mat, mh); }
    br.push({ z, d, s, ca, cb, tr, mc, mh });
  }
  // olhais fixos na nave: pino de cima dos braços e pé dos macacos, aparafusados nas cavernas
  { const l = [], p = (geo, tipo) => l.push(pinta(geo, 200 + K[tipo], .7)), yP = YR + BRACO.y; for (const [z, d] of BRACO.l) for (const s of [-1, 1]) { p(caixaChanfro(.070, .100, .100, .008).translate(s * .465, yP + .006, z), 'verde'); for (const q of [-.034, .034]) for (const y of [-.030, .042]) p(tubo(v3(s * .431, yP + y, z + q), v3(s * .426, yP + y, z + q), .0082, .0076, 6, 0), 'paraf'); p(tubo(v3(s * .3795, yP, z), v3(s * .431, yP, z), .022, .025, 28, 0), 'alum'); const zm = z - d * .30, ym = BRACO.ym; p(caixaChanfro(.070, .060, .070, .006).translate(s * .465, ym, zm), 'verde'); p(tubo(v3(s * .392, ym, zm), v3(s * .434, ym, zm), .010, .013, 18, 0), 'aco'); for (const q of [-.022, .022]) p(tubo(v3(s * .431, ym + q, zm + q), v3(s * .426, ym + q, zm + q), .0066, .006, 6, 0), 'paraf'); } M(l, baia.mat, baia.vao.grupo); }

  const a = v3(), b = v3(), d = v3(), ZM = v3(0, 0, 1), aponta = (q, p, e) => { q.position.copy(p); q.quaternion.setFromUnitVectors(ZM, e); };
  g.userData.boca = v3(0, 0, BOCA); g.userData.carro = carro; g.userData.meio = v3(0, 0, -7);
  // c: 0 recolhido, 1 em posição de tiro (fases() de baia.js); dt: segundos desde o tiro (−1 = ainda não atirou)
  g.userData.estado = (c, dt) => {
    const f = baia.estado(c, dt), { k, e } = f, y = mist(YR, YE, k) + f.y; g.visible = c > .02; g.position.set(0, y, 0); nave.uni.uTiro.value = dt; if (!g.visible) return;
    for (const q of bob) q.position.z = tele(q.userData.z, e) - q.userData.z; const r = mist(REC, 1, e); longo.scale.z = r; longo.position.z = ZC * (1 - r); boca.position.z = tele(BOCA, e) - BOCA; g.userData.boca.z = tele(BOCA, e);
    carro.position.z = dt < 0 ? .0022 * Math.exp(-Math.max(0, f.T - 2.22) / .06) * Math.sin(Math.max(0, f.T - 2.22) * 60) * (f.T < 2.399) : .44 * suave(0, .06, dt) * (1 - suave5(.28, 1.5, dt)) + .004 * Math.exp(-Math.max(0, dt - 1.5) / .1) * Math.sin(Math.max(0, dt - 1.5) * 50);
    const L = BRACO.L, D = YR + BRACO.y - (y + BRACO.y), q = Math.acos(limita(D / 2 / L, 0, 1)), yP = YR + BRACO.y - y;   // tudo no referencial do canhão: o pino de cima sobe enquanto ele desce
    for (const { z, d: lado, s, ca, cb, tr, mc, mh } of br) {
      const x = s * BRACO.x; ca.position.set(x, yP, z); ca.rotation.x = -lado * q; cb.position.set(x, yP - L * Math.cos(q), z + lado * L * Math.sin(q)); cb.rotation.x = lado * q; tr.position.copy(cb.position); tr.rotation.x = lado * (q + mist(1.9, 0, f.pino));
      a.set(s * BRACO.xm, BRACO.ym - y, z - lado * .30); b.set(s * BRACO.xm, yP - .24 * Math.cos(q), z + lado * .24 * Math.sin(q)); d.subVectors(b, a).normalize(); aponta(mc, a, d); aponta(mh, b, d);
    }
    baia.vao.mangueiras(y, k);
  };
  return g;
}
