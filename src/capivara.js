// Capivara de crochê (amigurumi): corpo em carreiras de ponto baixo, pelinhos soltos, olhos de contas, focinho bordado, cachecol e etiqueta.
import { THREE, semente } from './nucleo.js';
import { param, junta } from './nave.js';
import { esc, cartao, V, PI } from './painel.js';

const pot = (k, e) => Math.sign(k) * Math.pow(Math.abs(k), e);
// gomo: superfície fechada em torno do eixo z local. r = [x, y, z], e = quadradice, [nu, nv] = pontos em volta e carreiras
const gomo = (c, r, e, nu, nv, giro = [0, 0, 0], forma = null) => {
  const E = new THREE.Euler(...giro), p = (u, v) => { const f = (v - .5) * PI, t = u * 2 * PI, k = pot(Math.cos(f), e), q = V(r[0] * k * pot(Math.cos(t), e), r[1] * k * pot(Math.sin(t), e), r[2] * pot(Math.sin(f), e)); if (forma) forma(q); return q.applyEuler(E).add(V(...c)); };
  return { p, nu, nv, area: (r[0] + r[1]) * r[2] };
};
const malha = (l) => junta(l.map(({ p, nu, nv }) => { const a = 72, b = 44, g = param(a, b, (u, v) => p(u, .012 + .976 * v).toArray()), U = g.attributes.uv, N = g.attributes.normal; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * nu, U.getY(i) * nv);
  for (let j = 0; j <= b; j++) { const i1 = a * (b + 1) + j, n = V(N.getX(j) + N.getX(i1), N.getY(j) + N.getY(i1), N.getZ(j) + N.getZ(i1)).normalize(); N.setXYZ(j, n.x, n.y, n.z); N.setXYZ(i1, n.x, n.y, n.z); } return g; }));
// pelinhos da lã: tiras finas curvadas, sorteadas sobre os gomos
const pelos = (l, n, s) => { const R = semente(s), P = [], N = [], U = [], tot = l.reduce((a, g) => a + g.area, 0); for (const g of l) for (let i = 0; i < n * g.area / tot; i++) {
  const u = R(), v = .04 + .92 * R(), o = g.p(u, v), a = g.p(u + .01, v).sub(o), b = g.p(u, v + .01).sub(o), nn = a.clone().cross(b).normalize(), t = a.normalize().multiplyScalar(R() - .5).addScaledVector(b.normalize(), R() - .5).normalize(), L = .0010 + .0015 * R() ** 2, w = V(R() - .5, R() - .5, R() - .5).cross(nn).normalize().multiplyScalar(.000042), q = (k) => o.clone().addScaledVector(nn, L * k * (1 - .45 * k)).addScaledVector(t, L * k * k * .9);
  for (let k = 0; k < 2; k++) { const A = q(k / 2), B = q((k + 1) / 2), c = [A.clone().sub(w), A.clone().add(w), B.clone().sub(w), A.clone().add(w), B.clone().add(w), B.clone().sub(w)]; for (const x of c) { P.push(x.x, x.y, x.z); N.push(nn.x, nn.y, nn.z); U.push(.5, .5); } } }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); m.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); m.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return m; };

// lã: cada ponto é um V de dois fios; altura, vão escuro e brilho de raspão saem da mesma função
export const G_LA = `in vec2 vLa; uniform mat3 normalMatrix;
float fioLa(vec2 q){ float l=length(q*vec2(1.,.46)); return sqrt(max(0.,1.-l*l*17.)); }
float pontoLa(vec2 u){ float r=0.; u.x+=.5*floor(u.y); for(int j=-1;j<=1;j++){ vec2 b=vec2(floor(u.x),floor(u.y)+float(j)), f=u-b-vec2(.5,.5); f.x=fract(u.x)-.5; for(int s=-1;s<=1;s+=2){ vec2 q=f-vec2(float(s)*.235,0.); float a=float(s)*.52; q=vec2(cos(a)*q.x-sin(a)*q.y,sin(a)*q.x+cos(a)*q.y); r=max(r,fioLa(q)); } } return r; }`;
export function fazCapivara(cap, add, la, M, folha) {
  const corpo = [gomo([0, 0, .007], [.0205, .0192, .0300], .82, 44, 23), gomo([0, .0165, -.0275], [.0125, .0128, .0185], .74, 28, 14, [.10, 0, 0]), ...[-1, 1].flatMap((s) => [gomo([s * .0118, -.0185, -.0100], [.0062, .0065, .0115], .8, 14, 8, [PI / 2, 0, 0]), gomo([s * .0118, -.0185, .0225], [.0068, .0070, .0110], .8, 15, 8, [PI / 2, 0, 0]), gomo([s * .0080, .0272, -.0192], [.0040, .0022, .0044], .9, 9, 4, [-PI / 2 + .3, 0, s * .35])])];
  const foc = [gomo([0, .0140, -.0432], [.0108, .0098, .0062], .70, 24, 6)], pes = [-1, 1].flatMap((s) => [gomo([s * .0118, -.0285, -.0106], [.0064, .0070, .0030], .8, 14, 3, [PI / 2, 0, 0]), gomo([s * .0118, -.0285, .0219], [.0069, .0074, .0030], .8, 15, 3, [PI / 2, 0, 0])]);
  const gola = (u, v) => { const t = u * 2 * PI, f = v * 2 * PI, r = .0036; return V((.0148 + r * Math.cos(f)) * Math.cos(t), (.0148 + r * Math.cos(f)) * Math.sin(t), r * 1.25 * Math.sin(f)).applyEuler(new THREE.Euler(.62, 0, 0)).add(V(0, .0075, -.0165)); }, cach = [{ p: gola, nu: 34, nv: 9, area: .0009 }, gomo([.0095, -.0065, -.0290], [.0042, .0014, .0120], .6, 8, 9, [PI / 2 - .25, .1, 0])];
  add(malha(corpo), la.castanho, cap); add(malha([...foc, ...pes]), la.escuro, cap); add(malha(cach), la.laranja, cap); add(pelos(corpo, 5200, 5), la.castanho, cap); add(pelos([...foc, ...pes], 900, 6), la.escuro, cap); add(pelos(cach, 1100, 8), la.laranja, cap);
  // olhos de conta com aro, narinas e boca bordadas
  const bola = (x, y, z, r, k = 1) => { const g = new THREE.SphereGeometry(r, 28, 20); g.scale(1, 1, k); g.translate(x, y, z); return g; }, fio = (pts, r = .00042) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), 14, r, 6);
  add(junta([-1, 1].map((s) => bola(s * .0112, .0222, -.0352, .00215))), M.conta, cap);
  add(junta([...[-1, 1].flatMap((s) => [bola(s * .0040, .0172, -.0488, .0013, .6), fio([[s * .0002, .0120, -.0494], [s * .0026, .0098, -.0492], [s * .0056, .0104, -.0480]]), fio([[s * .0124, .0252, -.0366], [s * .0122, .0262, -.0340], [s * .0118, .0252, -.0318]], .0003)]), fio([[0, .0152, -.0493], [0, .0138, -.0495], [0, .0120, -.0494]])]), M.linhaP, cap);
  // etiqueta de tecido costurada do lado
  const r = folha.poe(14, 9, 30, (q) => { q.fillStyle = '#4a2c1b'; q.fillRect(-8, -5, 16, 10); q.strokeStyle = '#b98f5c'; q.lineWidth = .35; q.setLineDash([.9, .6]); q.strokeRect(-7.3, -4.3, 14.6, 8.6); q.setLineDash([]); q.strokeStyle = 'rgba(20,10,5,.25)'; q.lineWidth = .06; for (let y = -5; y < 5; y += .22) { q.beginPath(); q.moveTo(-8, y); q.lineTo(8, y); q.stroke(); } esc(q, q, 'Feito à mão', 0, -1.1, 2.1, { cor: '#c9a878', luz: null, p: 700 }); esc(q, q, 'Carcará', 0, 2, 1.9, { cor: '#3b2a20', luz: null }); });
  for (const s of [1]) add(cartao(.0140, .0090, r).rotateY(PI / 2 * s).translate(s * .0212, .0015, .0165).rotateX(.05), M.folha, cap);
}
