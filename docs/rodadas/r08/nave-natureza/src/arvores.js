// Árvores geradas em metros: esqueleto pela regra dos canos (da Vinci), lobos de copa e folhagem assada na GPU em três escalas (folha → raminho → ramo → lobo),
// para a folha ter o tamanho certo em qualquer distância.
import { THREE, u, textura, semente, limita, mist, suave } from './nucleo.js';

const PI = Math.PI, OURO = 2.39996323, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), BASE = 'assets/natureza/';
const c = (x, y, w = 2, h = 2) => [x / 16 + 6e-4, y / 16 + 6e-4, (x + w) / 16 - 6e-4, (y + h) / 16 - 6e-4], q4 = (x, y) => [0, 1, 2, 3].map((i) => c(x + i * 2, y)), q2 = (x, y) => [c(x, y), c(x + 2, y)];
// células do atlas assado de 4096² (unidades de 256 px): raminho ~1 m, ramo ~2,6 m, lobo = copinha inteira vista de lado
export const CEL = {
  simples: q4(0, 0), miuda: q4(8, 0), palmada: q4(0, 2), bipinada: q4(8, 2), embauba: q2(0, 4), capim: q2(4, 4), seco: q2(8, 4), cipo: q2(12, 4), fronde: [c(0, 6, 2, 4), c(2, 6, 2, 4)], leque: q2(4, 6), flor: q2(4, 8),
  ramo: { simples: q2(8, 6), miuda: q2(12, 6), palmada: q2(8, 8), bipinada: q2(12, 8) },
  lobo: { simples: q2(0, 10), miuda: q2(4, 10), palmada: q2(8, 10), bipinada: q2(12, 10), embauba: [c(0, 12)], capim: [c(2, 12)], seco: [c(4, 12)], cipo: [c(6, 12)], fronde: [c(8, 12)], leque: [c(10, 12)] },
};
const pega = (R, l) => l[Math.floor(R() * l.length) % l.length];

// ---------- malhas para o forno: retalhos curvados com normal, tangente, uv e cor
class Retalhos {
  constructor() { this.P = []; this.N = []; this.T = []; this.U = []; this.C = []; this.I = []; }
  // b: base; d: da base à ponta; n: face de cima; f(s −1..1, t 0..1) = altura fora do plano, em m; uv = [u0,v0,u1,v1]; cor = [r,g,b, 1 se for cor lisa]
  poe(b, d, n, comp, larg, uv, cor, f = () => 0, nu = 2, nv = 3) {
    const D = d.clone().normalize(), L = D.clone().cross(n).normalize(), M = L.clone().cross(D), i0 = this.P.length / 3, p = (s, t) => b.clone().addScaledVector(D, t * comp).addScaledVector(L, s * larg / 2).addScaledVector(M, f(s, t));
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const s = i / nu * 2 - 1, t = j / nv, q = p(s, t), a = p(s + .05, t).sub(p(s - .05, t)).normalize(), e = p(s, t + .03).sub(p(s, t - .03)), k = a.clone().cross(e).normalize(); this.P.push(q.x, q.y, q.z); this.N.push(k.x, k.y, k.z); this.T.push(a.x, a.y, a.z); this.U.push(mist(uv[0], uv[2], i / nu), mist(uv[1], uv[3], t)); this.C.push(...cor); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = i0 + j * (nu + 1) + i, e = a + nu + 1; this.I.push(a, a + 1, e, e, a + 1, e + 1); }
  }
  galho(a, b, r, cor = [.075, .055, .033]) { const d = b.clone().sub(a), l = d.length(); if (l < 1e-4) return; this.poe(a, d, V(0, 0, 1), l, r * 2, [0, 0, 1, 1], [...cor, 1], (s) => r * (1 - s * s), 2, 1); }
  geo() { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.P, 3], ['normal', this.N, 3], ['aT', this.T, 3], ['uv', this.U, 2], ['aC', this.C, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(this.I); return g; }
}
const fol = (k) => [(k % 4) / 4 + .001, 1 - (Math.floor(k / 4) + 1) / 4 + .001, (k % 4 + 1) / 4 - .001, 1 - Math.floor(k / 4) / 4 - .001];   // célula da folha fotografada

const COR = { simples: [.44, .74, .95], miuda: [.40, .70, .95], cipo: [.34, .66, .80], palmada: [1, 1, 1], bipinada: [.44, .62, .50], fronde: [.80, .95, 1], capim: [1, 1, .9] };
// raminhos vistos de frente: x −.5..5, y 0..1 (m), +z para fora
function raminho(R, tipo, asp, v) {
  const G = new Retalhos(), g = () => R() + R() + R() - 1.5; let cresce;
  const cb = COR[tipo] || [1, 1, 1], tinta = (jov, k = 1) => { const r = R(); if (r < .016) return [1.15 * k, .60 * k, .25 * k, 0]; const a = k * mist(.70, 1.20, R()), y = jov * .5 + .35 * R() * R(); return [a * cb[0] * mist(.90, 1.45, y), a * cb[1] * mist(.95, 1.20, y), a * cb[2] * mist(1.02, .60, y), 0]; };
  const folha = (b, an, comp, jov, ks, tom = 1) => { const k = pega(R, ks), d = V(Math.sin(an), Math.cos(an), .10 + g() * .32), n = V(g() * .75, g() * .75 + .15, 1).normalize(); G.poe(b.clone().add(V(0, 0, R() * .05)), d, n, comp, comp * asp[k] * mist(.85, 1.15, R()), fol(k), tinta(jov, tom), (s, t) => comp * (.10 * Math.abs(s) * asp[k] * 2 - (.10 + .16 * R()) * t * t), 2, 3); };
  const palma = (b, an, diam, jov, ks, tom = 1) => { const k = pega(R, ks), d = V(Math.sin(an), Math.cos(an), g() * .25), n = V(g() * .7, g() * .7 + .1, 1).normalize(), D = d.clone().normalize(); G.poe(b.clone().addScaledVector(D, -diam / 2).add(V(0, 0, R() * .10)), d, n, diam, diam, fol(k), tinta(jov, tom), (s, t) => -diam * .16 * (s * s + (2 * t - 1) ** 2), 4, 4); };
  const vara = (b, an, comp, niv, fnFolha, passo, z = 0) => { let p = b.clone(), a = an; const n = Math.max(2, Math.round(comp / passo)); for (let i = 0; i < n; i++) { const q = p.clone().add(V(Math.sin(a), Math.cos(a), z).multiplyScalar(comp / n)); G.galho(p, q, .0065 / (niv + 1) + .0022); if (fnFolha) fnFolha(q, a, i, n, niv); p = q; a += g() * .09; } return p; };
  if (tipo === 'simples' || tipo === 'miuda' || tipo === 'flor') {
    const mi = tipo !== 'simples', c0 = tipo === 'flor' ? .062 : mi ? .082 : .158, ks = tipo === 'flor' ? [1, 3] : [0, 1, 2, 3, 4, 5, 6], tom = tipo === 'flor' ? 3.2 : 1;
    const fn = (q, a, i, n, niv) => { const jov = suave(.6, 1, i / n) * .8 + niv * .1; for (const s of mi ? [-1, 1] : [i & 1 ? 1 : -1]) folha(q, a + s * (.85 + g() * .5), c0 * mist(.72, 1.2, R()) * (1 - .25 * i / n), jov, ks, tom); if (i === n - 1) { folha(q, a, c0 * .9, 1, ks, tom); folha(q, a + .5, c0 * .8, 1, ks, tom); }
      if (niv < (mi ? 2 : 1) && i > 0 && i < n - 1 && (i % (mi ? 2 : 3) === 1 || R() < .35)) for (const s of niv ? [i & 1 ? 1 : -1] : [-1, 1]) vara(q, a + s * (.72 + .3 * R()), (niv ? .24 : .50) * mist(.7, 1.1, R()) * (1 - .5 * i / n), niv + 1, fn, mi ? .038 : .052, g() * .12); };
    vara(V(g() * .02, 0, 0), g() * .06, .90, 0, fn, mi ? .062 : .066);
  } else if (tipo === 'palmada') { const n = 11; for (let i = 0; i < n; i++) { const t = i / (n - 1), s = i & 1 ? 1 : -1, b = V(g() * .02, .12 + .62 * t, 0), e = b.clone().add(V(s * mist(.22, .10, t) * mist(.7, 1.25, R()), .10 + .08 * R(), .03 + .1 * R())); if (i === n - 1) e.set(0, .84, .06); G.galho(b, e, .004); palma(e, s * .8 + g() * .6, mist(.40, .30, t) * mist(.85, 1.12, R()), t * .8, [8, 9, 10, 11], 1.45); } G.galho(V(0, 0, 0), V(0, .8, 0), .009); }
  else if (tipo === 'bipinada') { const n = 13; for (let i = 0; i < n; i++) { const t = i / (n - 1), s = i & 1 ? 1 : -1, k = 12 + Math.floor(R() * 3) % 3, L = mist(.50, .40, t) * mist(.85, 1.1, R()), a = s * mist(1.25, .25, t) + g() * .22, b = V(0, .04 + .56 * t, 0), n3 = V(g() * .55, g() * .4 + .1, 1).normalize(); G.poe(b, V(Math.sin(a), Math.cos(a), .06 + g() * .25), n3, L, L * asp[k] * .95, fol(k), tinta(t * .7, .92), (x, y) => -L * (.22 * y * y + .10 * x * x), 4, 5); } G.galho(V(0, 0, 0), V(0, .62, 0), .008); }
  else if (tipo === 'embauba') { for (let i = 0; i < 11; i++) { const a = i * OURO, r = i < 8 ? mist(.24, .33, R()) : .10, e = V(.0 + Math.sin(a) * r, .5 + Math.cos(a) * r, i < 8 ? R() * .06 : .10); G.galho(V(0, .5, 0), e, .006, [.16, .13, .06]); palma(e, a, mist(.30, .40, R()), .3, [15], 1.05); } }
  else if (tipo === 'capim') { for (let i = 0; i < 74; i++) { const x = g() * .16, a = x * 1.5 + g() * .30, L = mist(.45, 1.02, R()), am = .25 + R() * .5, d = V(Math.sin(a), Math.cos(a), g() * .2); G.poe(V(x, -.01, g() * .08), d, V(g(), 0, 1).normalize(), L, mist(.016, .034, R()), fol(7), tinta(R() * .7, 1.05), (s, t) => 0, 1, 1); const top = V(x, 0, 0).addScaledVector(d.normalize(), L); if (R() < .3) G.poe(top, V(d.x * 2 + g(), -.6, 0), V(0, 0, 1), .22, .018, fol(7), tinta(.6, 1), undefined, 1, 1); } }
  else if (tipo === 'seco') { const f2 = (q, a, i, n, niv) => { if (niv < 2 && i > 0 && R() < .62) vara(q, a + (R() < .5 ? -1 : 1) * (.55 + .5 * R()), (niv ? .22 : .46) * mist(.6, 1.1, R()), niv + 1, f2, .08); if (R() < .10) { const k = pega(R, [0, 2, 4]); G.poe(q, V(g(), g(), .2), V(g() * .5, g() * .5, 1).normalize(), .13, .05, fol(k), [1.05, .55, .22, 0], (s, t) => .03 * Math.abs(s) - .05 * t * t); } }; vara(V(0, 0, 0), g() * .1, .92, 0, f2, .09); }
  else if (tipo === 'cipo') { for (let i = 0; i < 7; i++) { const x = mist(-.40, .40, (i + .5) / 7) + g() * .04, L = mist(.55, 1, R()); vara(V(x, 0, 0), 0, L, 1, (q, a, j) => { if (R() < .9) folha(q, a + (j & 1 ? 1 : -1) * (.9 + g() * .5), .085 * mist(.7, 1.3, R()), .25, [1, 3, 4, 5]); }, .036, 0); } }
  else if (tipo === 'fronde') { // 1,2 m de largura por 4 m: x em −.5..5 (×1,2 m) e y em 0..1 (×4 m)
    for (let i = 0; i < 58; i++) for (const s of [-1, 1]) { const t = (i + .8 * R()) / 58, y = mist(.10, .975, t), a = s * (mist(1.12, .45, t) + g() * .10), L = .60 * Math.pow(Math.sin(PI * mist(.17, .97, t)), .55) * mist(.88, 1.05, R()), d = V(Math.sin(a) * L / 1.2, Math.cos(a) * L / 4, 0), l = d.length(); G.poe(V(0, y, R() * .01), d, V(s * .55 + g() * .3, .1, 1).normalize(), l, mist(.040, .03, t) / 1.2 * .62 * Math.sqrt(Math.sin(a) ** 2 * .09 + Math.cos(a) ** 2 * 1) * 1.6, fol(7), tinta(.25 + .5 * R() * t, 1), (x, y) => 0, 2, 1); }
    G.poe(V(0, 0, .02), V(0, 1, 0), V(0, 0, 1), .98, .020, [0, 0, 1, 1], [.13, .15, .045, 1], (s) => .01 * (1 - s * s), 2, 1); }
  else if (tipo === 'leque') { const n = 46; for (let i = 0; i < n; i++) { const a = mist(-2.55, 2.55, (i + .5) / n), L = mist(.50, .40, Math.abs(a) / 2.6) * mist(.93, 1.04, R()); G.poe(V(0, .47, R() * .004), V(Math.sin(a), Math.cos(a), -.05 - .1 * R()), V((i & 1 ? .5 : -.5) * Math.cos(a), (i & 1 ? -.5 : .5) * Math.sin(a), 1).normalize(), L, .078, fol(7), tinta(.2, .95), (s, t) => -.10 * t * t, 2, 3); } G.galho(V(0, 0, 0), V(0, .5, 0), .012, [.15, .16, .05]); }
  return G.geo();
}

// ---------- cartões de folhagem da árvore
export class Cartoes {
  constructor() { this.P = []; this.N = []; this.T = []; this.U = []; this.X = []; this.R = []; this.I = []; this.n = 0; }
  // b: base; w: meia largura; v: base → ponta; n: normal do cartão; ns: normal de luz; x = [ao, flexão, fase, acaso]
  poe(b, w, v, n, ns, uv, x, seg = 1, arco = 0) {
    const i0 = this.n; for (let j = 0; j <= seg; j++) { const t = j / seg; for (const s of [-1, 1]) { this.P.push(b.x + v.x * t + w.x * s - n.x * arco * t * t, b.y + v.y * t + w.y * s - n.y * arco * t * t, b.z + v.z * t + w.z * s - n.z * arco * t * t); this.N.push(ns.x, ns.y, ns.z, x[3]); const l = 1 / w.length(); this.T.push(w.x * l, w.y * l, w.z * l, t); this.U.push(s < 0 ? uv[0] : uv[2], mist(uv[1], uv[3], t)); this.X.push(x[0], x[1], x[2], x[3]); this.n++; } }
    for (let j = 0; j < seg; j++) { const a = i0 + j * 2; this.I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  }
  // lobo que encara a câmera: centro e raio
  lobo(p, r, uv, x, esp = 0) { const i0 = this.n; for (let j = 0; j < 4; j++) { const s = j & 1 ? 1 : -1, t = j & 2 ? 1 : -1; this.P.push(p.x, p.y, p.z); this.N.push(s, t, esp ? -1 : 1, x[3]); this.T.push(0, 0, 0, 0); this.R.push(r); this.U.push((s < 0) !== !!esp ? uv[0] : uv[2], t < 0 ? uv[1] : uv[3]); this.X.push(...x); this.n++; } this.I.push(i0, i0 + 1, i0 + 2, i0 + 2, i0 + 1, i0 + 3); }
  geo() {
    const g = new THREE.InstancedBufferGeometry(), i8 = (a) => Int8Array.from(a, (x) => Math.round(limita(x, -1, 1) * 127)), u8 = (a) => Uint8Array.from(a, (x) => Math.round(limita(x) * 255)); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('aN', new THREE.BufferAttribute(i8(this.N), 4, true)); g.setAttribute('aT', new THREE.BufferAttribute(i8(this.T), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(Uint16Array.from(this.U, (x) => Math.round(x * 65535)), 2, true)); g.setAttribute('aX', new THREE.BufferAttribute(u8(this.X), 4, true));
    if (this.R.length) g.setAttribute('aR', new THREE.Float32BufferAttribute(this.R, 1)); g.setIndex(this.n > 65535 ? new THREE.Uint32BufferAttribute(this.I, 1) : new THREE.Uint16BufferAttribute(this.I, 1)); return g;
  }
}
// raminhos virados para fora num domo de raio r em volta de p
function domo(K, R, p, r, up, n, tam, cels, x, { seg = 2, achata = .82, dentro = .35, abre = 1 } = {}) {
  const g = () => R() + R() + R() - 1.5, f0 = R() * 7;
  for (let j = 0; j < n; j++) {
    const y = 1 - (j + .5) / n * 2, q = Math.sqrt(1 - y * y), a = j * OURO + f0, d = V(Math.cos(a) * q, y, Math.sin(a) * q); if (d.dot(up) < -.35 && R() < .8) continue;
    const ro = r * mist(dentro, 1, Math.pow(R(), .42)), t = tam * mist(.78, 1.2, R()), nn = d.clone().multiplyScalar(.62).add(V(g() * .38, .62 + g() * .25, g() * .38)).normalize(), v = d.clone().multiplyScalar(abre).add(V(g() * .4, .18 + g() * .3, g() * .4)); v.addScaledVector(nn, -v.dot(nn)).normalize();
    const w = v.clone().cross(nn).normalize().multiplyScalar(t * .5 * (R() < .5 ? -1 : 1)), c0 = p.clone().add(V(d.x * ro, d.y * ro * achata, d.z * ro)), b = c0.addScaledVector(v, -t * .55), ns = nn.clone().multiplyScalar(.55).addScaledVector(d, .55).normalize(); K.poe(b, w, v.multiplyScalar(t), nn, ns, pega(R, cels), x(b, d, ro / r), seg, t * .16);
  }
}

// ---------- forno
const F_FORNO = `precision highp float; in vec3 vN,vT; in vec2 vU; in vec4 vC; in vec3 vO; layout(location=0) out vec4 a; layout(location=1) out vec4 b; uniform sampler2D tC,tN; uniform float uAt; uniform vec4 uZ;
void main(){ vec4 c; vec3 m=vec3(0,0,1); float ao=1.; if(vC.w>.5) c=vec4(vC.rgb,1.); else if(uAt>.5){ c=texture(tC,vU); if(c.a<.42) discard; vec4 q=texture(tN,vU)/c.a; c.rgb/=c.a; m.xy=q.xy*2.-1.; m.z=sqrt(max(.08,1.-dot(m.xy,m.xy))); ao=q.z; c.rgb*=vC.rgb; } else { c=texture(tC,vU); if(c.a<.5) discard; m=texture(tN,vU).xyz*2.-1.; m.xy*=1.5; c.rgb*=vC.rgb; }
  vec3 N=normalize(vN),T=normalize(vT-N*dot(N,vT)),B=cross(N,T); vec3 n=normalize(T*m.x+B*m.y+N*m.z); if(n.z<0.){ n=-n; c.rgb=mix(c.rgb,vec3(dot(c.rgb,vec3(.3,.6,.1)))*vec3(1.05,1.12,.85),.35)*1.15; }
  float h=clamp((vO.z-uZ.x)*uZ.y,-1.,1.); ao*=mix(uZ.z,1.,smoothstep(-1.,.55,h)); a=vec4(c.rgb,1.); b=vec4(n.xy*.5+.5,ao,h*.5+.5); }`;
export async function assa(nuc) {
  const [tf, tn, J] = await Promise.all([textura(BASE + 'folhas.webp', nuc, { srgb: true, repete: false }), textura(BASE + 'folhas_n.jpg', nuc, { repete: false }), fetch(BASE + 'folhas.json').then((r) => r.json())]);
  const M = { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }, forno = nuc.rt(2048, 2048, { count: 2, depthBuffer: true, ...M }), cor = nuc.rt(4096, 4096, { type: THREE.UnsignedByteType, ...M }), nor = nuc.rt(4096, 4096, { type: THREE.UnsignedByteType, ...M }); cor.texture.colorSpace = THREE.SRGBColorSpace; cor.texture.anisotropy = nor.texture.anisotropy = 8;
  const mf = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { tC: u(tf), tN: u(tn), uAt: u(0), uZ: u(new THREE.Vector4(0, 4, .55, 0)) }, vertexShader: 'in vec3 aT; in vec4 aC; out vec3 vN,vT,vO; out vec2 vU; out vec4 vC; void main(){ vN=mat3(viewMatrix)*normal; vT=mat3(viewMatrix)*aT; vU=uv; vC=aC; vO=(viewMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: F_FORNO });
  const mc = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { t: u(null), uR: u(new THREE.Vector4()), l: u(2) }, vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'precision highp float; uniform sampler2D t; uniform vec4 uR; uniform float l; out vec4 o; void main(){ o=textureLod(t,(gl_FragCoord.xy-uR.xy)/uR.zw,l); }' });
  const cena = new THREE.Scene(), cam = new THREE.OrthographicCamera(-.5, .5, 1, 0, -20, 20), r = nuc.r; cam.position.set(0, 0, 0);
  const celula = (geo, rect, at, jan, z, mips) => { // jan = [x0,x1,y0,y1] da janela ortográfica
    const me = new THREE.Mesh(geo, mf); me.frustumCulled = false; cena.clear(); cena.add(me); mf.uniforms.uAt.value = at; if (at) { mf.uniforms.tC.value = cor.texture; mf.uniforms.tN.value = nor.texture; } mf.uniforms.uZ.value.set(...z); [cam.left, cam.right, cam.bottom, cam.top] = jan; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    r.setRenderTarget(forno); r.setClearColor(0, 0); r.clear(true, true, false); r.render(cena, cam); geo.dispose();
    const x = Math.round((rect[0] - 6e-4) * 4096), y = Math.round((rect[1] - 6e-4) * 4096), w = Math.round((rect[2] + 6e-4) * 4096) - x, h = Math.round((rect[3] + 6e-4) * 4096) - y; mc.uniforms.uR.value.set(x, y, w, h); mc.uniforms.l.value = w === h ? 2 : 1.4;
    [cor, nor].forEach((a, i) => { a.viewport.set(x, y, w, h); a.scissor.set(x, y, w, h); a.scissorTest = true; a.texture.generateMipmaps = mips; mc.uniforms.t.value = forno.textures[i]; nuc.malha.material = mc; r.setRenderTarget(a); r.render(nuc.palco, nuc.cam0); });
  };
  for (const a of [cor, nor]) { a.viewport.set(0, 0, 4096, 4096); r.setRenderTarget(a); r.setClearColor(0, 0); r.clear(true, false, false); }
  const T1 = ['simples', 'miuda', 'palmada', 'bipinada', 'embauba', 'capim', 'seco', 'cipo', 'fronde', 'leque', 'flor']; let s = 11; T1.forEach((t, a) => CEL[t].forEach((ce, i) => celula(raminho(semente(s++), t, J.asp, i), ce, 0, t === 'fronde' || t === 'leque' || t === 'embauba' || t === 'cipo' ? [-.5, .5, 0, 1] : [-.56, .56, -.04, 1.08], [0, 5, t === 'fronde' || t === 'leque' || t === 'capim' ? .8 : .5, 0], a === T1.length - 1 && i === CEL[t].length - 1)));
  // ramo e lobo montados com os raminhos já assados
  const comp = (K) => { const g = new THREE.BufferGeometry(), n = K.n, T3 = new Float32Array(n * 3), N3 = new Float32Array(n * 3), C4 = new Float32Array(n * 4); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { T3[i * 3 + k] = K.T[i * 4 + k]; N3[i * 3 + k] = K.N[i * 4 + k]; } const a = mist(.78, 1.16, K.X[i * 4 + 3]) * K.X[i * 4]; C4.set([a, a, a, 0], i * 4); } g.setAttribute('position', new THREE.Float32BufferAttribute(K.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N3, 3)); g.setAttribute('aT', new THREE.BufferAttribute(T3, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(K.U, 2)); g.setAttribute('aC', new THREE.BufferAttribute(C4, 4)); g.setIndex(K.I); return g; };
  for (const t of Object.keys(CEL.ramo)) CEL.ramo[t].forEach((ce, i) => { const R = semente(s++), K = new Cartoes(), g = () => R() + R() + R() - 1.5; for (let j = 0; j < 30; j++) { const an = j * OURO + i, q = Math.sqrt((j + .5) / 30) * mist(.72, 1.12, R()), x = Math.sin(an) * q * .86, y = 1.30 + Math.cos(an) * q * .88, b = V(x * .72, y * .74 - .08, -.25 + .5 * R()), a = Math.atan2(x, y - .35) + g() * .55, nn = V(g() * .7, g() * .6 + .2, 1).normalize(), v = V(Math.sin(a), Math.cos(a), g() * .4); v.addScaledVector(nn, -v.dot(nn)).normalize(); const m = mist(.72, 1, R()); K.poe(b, v.clone().cross(nn).normalize().multiplyScalar(m * .5), v.multiplyScalar(m), nn, nn, pega(R, CEL[t]), [1, 0, 0, R()], 1); } celula(comp(K), ce, 1, [-1.3, 1.3, 0, 2.6], [0, 1.8, .42, 0], false); });
  const L1 = Object.keys(CEL.lobo); L1.forEach((t, a) => CEL.lobo[t].forEach((ce, i) => { const R = semente(s++), K = new Cartoes(), xx = (b, d, q) => [mist(.35, 1, limita(q * .75 + d.y * .35)), 0, 0, R()];   // raio unitário = lobo de ~2,2 m
    if (t === 'fronde' || t === 'leque') palmeira(K, R, t, { escala: 1 / 4.6, tronco: false, centro: true });
    else if (t === 'cipo' || t === 'capim') for (let j = 0; j < 16; j++) { const a = j * OURO, q = Math.sqrt(R()) * .7, m = t === 'cipo' ? 1.5 : 1.3, w = V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(m * .5); K.poe(V(Math.sin(a) * q, t === 'cipo' ? .8 : -.8, Math.cos(a) * q), w, V(0, t === 'cipo' ? -m : m, 0), V(-w.z, 0, w.x).normalize(), V(Math.sin(a) * .6, .5, Math.cos(a) * .6 + .5).normalize(), pega(R, CEL[t]), [mist(.6, 1, R()), 0, 0, R()]); }
    else domo(K, R, V(0, -.08, 0), .84, V(0, 1, .3), t === 'embauba' ? 26 : 92, t === 'embauba' ? .62 : .46, CEL[t], xx, { seg: 1 });
    cam.rotation.set(-.22, 0, 0); celula(comp(K), ce, 1, [-1.12, 1.12, -1.12, 1.12], [0, 1, .5, 0], a === L1.length - 1); cam.rotation.set(0, 0, 0); }));
  for (const a of [cor, nor]) { a.viewport.set(0, 0, 4096, 4096); a.scissor.set(0, 0, 4096, 4096); a.scissorTest = false; } r.setRenderTarget(null); forno.dispose(); tf.dispose(); tn.dispose(); mf.dispose(); mc.dispose(); return { cor: cor.texture, nor: nor.texture, alvo: cor };
}

// ---------- madeira
class Madeira {
  constructor() { this.P = []; this.N = []; this.U = []; this.X = []; this.I = []; this.n = 0; }
  // tubo por uma lista de nós {p, r, fx, fa, ao}; lados pelo raio; raiz(ang, i) multiplica o raio (sapopemas)
  tubo(nos, lados, { raiz = null, ao = .8, tampa = false } = {}) {
    if (nos.length < 2) return; let N = V(1, 0, 0), comp = 0; const i0 = this.n, per = Math.max(1, Math.round(2 * PI * nos[0].r / 1.3));
    nos.forEach((q, i) => { const d = (nos[i + 1] || q).p.clone().sub((nos[i - 1] || q).p).normalize(); if (!i && Math.abs(d.x) > .9) N.set(0, 0, 1); N.addScaledVector(d, -N.dot(d)).normalize(); const B = d.clone().cross(N); if (i) comp += q.p.distanceTo(nos[i - 1].p);
      for (let k = 0; k <= lados; k++) { const a = k / lados * 2 * PI, m = raiz ? raiz(a, q.p.y) : 1, e = N.clone().multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a)); this.P.push(q.p.x + e.x * q.r * m, q.p.y + e.y * q.r * m, q.p.z + e.z * q.r * m); if (raiz) { const s = (raiz(a + .02, q.p.y) - raiz(a - .02, q.p.y)) / .04 / m; e.multiplyScalar(1).addScaledVector(N, Math.sin(a) * s).addScaledVector(B, -Math.cos(a) * s).add(V(0, .3 * (m - 1), 0)).normalize(); } this.N.push(e.x, e.y, e.z); this.U.push(k / lados * per, comp / 1.3); this.X.push(q.ao ?? ao, q.fx || 0, q.fa || 0, 0); this.n++; } });
    const L = lados + 1; for (let i = 0; i < nos.length - 1; i++) for (let k = 0; k < lados; k++) { const a = i0 + i * L + k, b = a + L; this.I.push(a, a + 1, b, b, a + 1, b + 1); }
    if (tampa) for (const i of [0, nos.length - 1]) { const a = i0 + i * L; for (let k = 1; k < lados - 1; k++) this.I.push(a, ...(i ? [a + k, a + k + 1] : [a + k + 1, a + k])); }
  }
  geo() { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('aN', new THREE.BufferAttribute(Int8Array.from(this.N.flatMap((x, i) => (i % 3 === 2 ? [x * 127, 0] : [x * 127]))), 4, true)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2)); g.setAttribute('aX', new THREE.BufferAttribute(Uint8Array.from(this.X, (x) => limita(x) * 255), 4, true)); g.setIndex(this.n > 65535 ? new THREE.Uint32BufferAttribute(this.I, 1) : new THREE.Uint16BufferAttribute(this.I, 1)); return g; }
}
const sapopema = (R, r0, alt, n, forca) => { const f = Array.from({ length: n }, (_, i) => [i / n * 2 * PI + (R() - .5) * .5, mist(.6, 1.25, R())]); return (a, y) => { let m = 0; for (const [b, k] of f) { let d = Math.abs(((a - b + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI); m = Math.max(m, k * Math.exp(-Math.pow(d / .17, 1.3))); } return 1 + forca * m * Math.pow(limita(1 - y / alt), 2.1); }; };

// luz do céu que chega a cada ponto da copa: Beer–Lambert (K = 0,5) por uma grade de densidade foliar
function ceuNaCopa(pts, area, H) {
  const g = new Map(), k = (x, y, z) => (Math.floor(x / 1.1) + 64) * 16384 + (Math.floor(y / 1.1) + 16) * 128 + Math.floor(z / 1.1) + 64; for (const p of pts) { const q = k(p.x, p.y, p.z); g.set(q, (g.get(q) || 0) + area / 1.331); }
  const D = []; for (let i = 0; i < 13; i++) { const y = mist(.12, .98, (i + .5) / 13), q = Math.sqrt(1 - y * y); D.push([Math.cos(i * OURO) * q, y, Math.sin(i * OURO) * q]); }
  return (p) => { let s = 0, w = 0; for (const d of D) { let od = 0; for (let t = .9; t < 11; t += 1.1) od += (g.get(k(p.x + d[0] * t, p.y + d[1] * t, p.z + d[2] * t)) || 0) * 1.1; if (d[1] < .5 && H > 10) od += 2.4 * (1 - suave(.45, .95, p.y / H)); s += d[1] * Math.exp(-.5 * od); w += d[1]; } return s / w; };
}

// ---------- palmeiras
function palmeira(K, R, tipo, { escala = 1, topo = V(), nf = 22, tronco = true, centro = false, seg = 6, meia = 1, fa = 0 } = {}) {
  const g = () => R() + R() + R() - 1.5; if (centro) topo = V(0, .1, 0);
  for (let f = 0; f < nf; f++) {
    const az = f * OURO + R() * .4, id = f / nf, el = mist(1.35, -.62, Math.pow(id, .75)) + g() * .12, dir = V(Math.cos(az), 0, Math.sin(az)), ao = mist(1, .45, id) * (id > .9 ? .8 : 1), x = [ao, .55, (fa + f * .618) % 1, R()];
    if (tipo === 'leque') { const Lp = mist(2.1, 1.5, R()) * escala, b = topo.clone(), p1 = b.clone().addScaledVector(dir, Math.cos(el) * Lp).add(V(0, Math.sin(el) * Lp, 0)), v = dir.clone().multiplyScalar(Math.cos(el - .5)).add(V(0, Math.sin(el - .55), 0)).normalize(), lado = V(-dir.z, 0, dir.x), n = lado.clone().cross(v).normalize(); if (n.y < 0) n.negate(); const t = 2.6 * escala * mist(.85, 1.1, R()); K.poe(p1.clone().addScaledVector(v, -t * .47), lado.clone().multiplyScalar(t / 2), v.clone().multiplyScalar(t), n, n.clone().add(V(0, .4, 0)).normalize(), pega(R, CEL.leque), x, meia > .5 ? 3 : 1, t * .22); continue; }
    const L = mist(3.7, 4.6, R()) * escala, uv = pega(R, CEL.fronde), pt = (s) => topo.clone().addScaledVector(dir, L * s * Math.cos(el * .75) * (1 - .10 * s)).add(V(0, L * (Math.sin(el) * s * .95 - (.62 + .35 * Math.cos(el)) * s * s), 0)), lado = V(-dir.z, 0, dir.x);
    for (const s of meia < 1 ? [0] : [-1, 1]) { const i0 = K.n; for (let j = 0; j <= seg; j++) { const t = j / seg, p = pt(t), tg = pt(t + .02).sub(pt(t - .02)).normalize(), nn = lado.clone().cross(tg).normalize(); if (nn.y < 0) nn.negate(); const wL = .62 * escala, o = lado.clone().multiplyScalar(s).addScaledVector(nn, s ? -.80 : 0), pr = s ? [[p, .5], [p.clone().addScaledVector(o, wL), s < 0 ? 0 : 1]] : [[p.clone().addScaledVector(lado, -wL), 0], [p.clone().addScaledVector(lado, wL), 1]], ns = nn.clone().addScaledVector(lado, s * .5).add(V(0, .3, 0)).normalize(); if (s < 0) pr.reverse();
        for (const [q, uu] of pr) { K.P.push(q.x, q.y, q.z); K.N.push(ns.x, ns.y, ns.z, x[3]); K.T.push(lado.x, lado.y, lado.z, t); K.U.push(mist(uv[0], uv[2], uu), mist(uv[1], uv[3], t)); K.X.push(x[0] * mist(.6, 1, t), .25 + .6 * t, x[2], x[3]); K.n++; } } for (let j = 0; j < seg; j++) { const a = i0 + j * 2; K.I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } }
  }
}

// ---------- espécies. H em metros; nat = altura por unidade de escala na planta (as espécies 0, 1 e 2 mantêm as medidas antigas)
const DEF = {
  dossel: { H: 26, nat: 3.4, copa: [17.4, 7.6, 6.6], forma: 'domo', tr: .36, lobos: 62, rl: [1.05, 1.85], tipo: 'simples' },
  couve: { H: 27, nat: 3.4, copa: [18.4, 8.0, 6.3], forma: 'couve', tr: .40, lobos: 76, rl: [.95, 1.65], tipo: 'miuda' },
  munguba: { H: 25, nat: 3.4, copa: [16.2, 6.8, 7.2], forma: 'domo', tr: .34, lobos: 56, rl: [1.05, 1.8], tipo: 'palmada' },
  parica: { H: 27, nat: 19.3, copa: [21.2, 8.8, 4.4], forma: 'camadas', tr: .38, lobos: 66, rl: [1.0, 1.75], tipo: 'bipinada' },
  coluna: { H: 28, nat: 19.3, copa: [17.0, 5.8, 9.8], forma: 'domo', tr: .33, lobos: 68, rl: [1.0, 1.7], tipo: 'miuda' },
  emergente: { H: 42, nat: 42, copa: [32.6, 11.8, 8.6], forma: 'guarda', tr: .85, lobos: 118, rl: [1.2, 2.2], tipo: 'miuda', sapo: [7, 4.2, 3.4], epif: 26, cipos: 9 },
  angelim: { H: 40, nat: 42, copa: [29.5, 10.2, 9.8], forma: 'domo', tr: .72, lobos: 104, rl: [1.2, 2.1], tipo: 'bipinada', sapo: [5, 2.6, 2.4], epif: 18, cipos: 7 },
  seca: { H: 24, nat: 24, copa: [17, 6.2, 6.0], forma: 'domo', tr: .34, lobos: 30, rl: [1.3, 2.0], tipo: 'seco', ralo: .30, cipos: 5 },
  arbusto: { H: 2.7, nat: 2.7, copa: [1.15, 1.9, 1.25], forma: 'moita', tr: .05, lobos: 13, rl: [.45, .80], tipo: 'simples', tam: .70 },
  moita: { H: 3.4, nat: 3.4, copa: [1.5, 1.8, 1.6], forma: 'moita', tr: .05, lobos: 13, rl: [.45, .85], tipo: 'palmada', tam: .76 },
};
export const ID = [['dossel', 'couve', 'munguba', 'couve'], ['parica', 'coluna'], ['acai', 'acai', 'buriti'], ['emergente', 'angelim', 'emergente'], ['embauba'], ['seca'], ['arbusto', 'moita'], ['capim'], ['tronco'], ['raizes'], ['cortina']];
export const ALT = [3.4, 19.3, 18.5, 42, 14, 24, 2.8, 1.9, 1.6, 2, 7];

function copaLobos(R, d) {
  const [cy, rx, ry] = d.copa, L = [], n = d.lobos, as = [R() * 6, R() * 6, R() * 6], irr = (a) => 1 + .17 * Math.sin(a * 2 + as[0]) + .13 * Math.sin(a * 3 + as[1]) + .09 * Math.sin(a * 5 + as[2]);
  const mete = (dx, dy, dz, k, r) => { const a = Math.atan2(dz, dx), m = irr(a); L.push({ c: V(dx * (rx * m - r * .7) * k, cy + dy * (ry - r * .6) * k, dz * (rx * m - r * .7) * k), r, n: V(dx, dy * .8 + .35, dz).normalize() }); };
  if (d.forma === 'camadas') { const c = [[0, 1, .52], [-.42, .92, .85], [-.95, .80, 1]]; for (let i = 0; i < n; i++) { const [y, , ra] = c[i % 5 < 1 ? 0 : i % 5 < 3 ? 1 : 2], a = i * OURO, q = Math.sqrt((i * .618) % 1) * ra, r = mist(...d.rl, R()); L.push({ c: V(Math.cos(a) * rx * q * irr(a), cy + (y + .55 + (R() - .5) * .22 + .25 * (1 - q)) * ry, Math.sin(a) * rx * q * irr(a)), r, n: V(Math.cos(a) * q * .6, 1, Math.sin(a) * q * .6).normalize(), ach: .55 }); } return L; }
  const lim = d.forma === 'guarda' ? -.30 : d.forma === 'moita' ? -.35 : -.55; for (let i = 0; i < n; i++) { const y = mist(1, lim, Math.pow((i + .5) / n, d.forma === 'couve' ? 1.15 : .95)), q = Math.sqrt(1 - y * y), a = i * OURO + R() * .5, r = mist(...d.rl, R()) * (y > .55 ? 1.05 : .95); mete(Math.cos(a) * q, y, Math.sin(a) * q, i % 5 === 4 ? mist(.45, .72, R()) : mist(.80, 1.12, R()), r); }
  return L;
}
// liga cada lobo ao galho mais próximo e calcula os raios de baixo para cima (Σ r^2,4 dos filhos)
function esqueleto(R, d, L) {
  const g = () => R() + R() + R() - 1.5, nos = [], y1 = d.copa[0] - d.copa[2] * (d.forma === 'guarda' ? .75 : .25), tor = [R() * 6, R() * 6], tx = (y) => V(Math.sin(y * .13 + tor[0]) * .35 * Math.min(1, y / 6), y, Math.cos(y * .11 + tor[1]) * .35 * Math.min(1, y / 6)), m = Math.max(4, Math.round(y1 / .9)); for (let i = 0; i <= m; i++) nos.push({ p: tx(y1 * i / m - (d.H > 6 ? .6 : 0)), pai: i - 1, r: 0, s: 0, fa: 0, tr: 1 });
  const od = L.map((l, i) => i).sort((a, b) => Math.hypot(L[a].c.x, L[a].c.z) + Math.abs(L[a].c.y - y1) * .6 - Math.hypot(L[b].c.x, L[b].c.z) - Math.abs(L[b].c.y - y1) * .6);
  for (const k of od) { const c = L[k].c; let me = 1e9, b = m; nos.forEach((q, i) => { if (i < m * .55) return; const dx = c.distanceTo(q.p), sob = (q.p.y - c.y + dx * .35) / dx, e = dx * (1 + 1.6 * Math.max(0, sob)) + (q.tr ? 0 : .5) + q.s * .10; if (e < me) { me = e; b = i; } });
    const p0 = nos[b].p, dd = c.distanceTo(p0), n = Math.max(2, Math.round(dd / .85)), jt = V(g(), g() * .5, g()).multiplyScalar(dd * .10), fa = nos[b].tr ? R() : nos[b].fa; let pai = b; for (let i = 1; i <= n; i++) { const t = i / n, p = p0.clone().lerp(c, t).addScaledVector(jt, Math.sin(PI * t)).add(V(g() * .05, -dd * .10 * Math.sin(PI * t), g() * .05)); nos.push({ p, pai, r: 0, s: nos[pai].s + dd / n, fa }); pai = nos.length - 1; } L[k].no = pai; L[k].fa = fa; }
  const e = 2.4, sm = new Float32Array(nos.length); for (let i = nos.length - 1; i >= 0; i--) { const q = nos[i]; q.r = Math.pow(sm[i] || Math.pow(.028 * Math.min(1, d.H / 12), e), 1 / e); if (q.pai >= 0) sm[q.pai] += Math.pow(q.r, e) * 1.012; } const k = d.tr / nos[1].r; for (const q of nos) q.r *= mist(k, 1, limita(q.s / 5)); const smax = Math.max(...nos.map((q) => q.s)); for (const q of nos) q.fx = limita(q.s / smax); return nos;
}
function cadeias(nos) { const f = nos.map(() => []); nos.forEach((q, i) => { if (q.pai >= 0) f[q.pai].push(i); }); const S = [], pil = [[0, null]]; while (pil.length) { const [i0, de] = pil.pop(), l = de === null ? [] : [{ ...nos[de], r: Math.min(nos[de].r, nos[i0].r * 1.25), fx: nos[de].fx, fa: nos[i0].fa }]; let i = i0; for (;;) { l.push(nos[i]); if (!f[i].length) break; const h = f[i].slice().sort((a, b) => nos[b].r - nos[a].r); for (const x of h.slice(1)) pil.push([x, i]); i = h[0]; } S.push(l); } return S; }

// devolve { H, nat, niveis: [{folhas, madeira}], raio }: 0 raminhos, 1 ramos, 2 lobos, 3 poucos lobos grandes
export function especie(nome, sem = 1) {
  const R = semente(sem * 97 + nome.length * 13), g = () => R() + R() + R() - 1.5, F = [0, 1, 2, 3].map(() => new Cartoes()), W = [0, 1, 2].map(() => new Madeira()), fim = (H, nat, raio, larg) => ({ nome, H, nat, raio, larg, niveis: [0, 1, 2, 3].map((l) => ({ folhas: F[l].n ? F[l].geo() : null, madeira: W[l]?.n ? W[l].geo() : null })) });
  if (nome === 'acai' || nome === 'buriti') {
    const bu = nome === 'buriti', H = bu ? 17 : 15.5, nt = bu ? 1 : 4; for (let k = 0; k < nt; k++) { const a = k * 1.7 + R(), inc = bu ? .4 : 1.5 + R() * 1.8, h = H * (k ? mist(.62, .92, R()) : 1) * .84, pt = (t) => V(Math.cos(a) * ((bu ? 0 : .35) + inc * t * t), h * t - .5, Math.sin(a) * ((bu ? 0 : .35) + inc * t * t)), r = bu ? .22 : .078, fa = R(); W.forEach((w, l) => { if (l === 2 && !bu) return; const s = [14, 6, 3][l]; w.tubo(Array.from({ length: s + 1 }, (_, i) => ({ p: pt(i / s), r: r * mist(1.12, .8, i / s) * (l < 1 && i % 2 ? 1.05 : 1), fx: 0, fa, ao: mist(.35, .8, i / s) })), [bu ? 12 : 8, 5, 3][l]); });
      const o = { topo: pt(1), nf: bu ? 24 : 13, fa }, t = bu ? 'leque' : 'fronde', S = [R() * 1e4, 1, 2]; for (const [l, q] of [[0, { seg: 7 }], [1, { seg: 3, meia: bu ? .9 : 1 }], [2, { seg: 2, meia: .4 }]]) palmeira(F[l], semente(S[0]), t, { ...o, ...q }); F[3].lobo(pt(1).add(V(0, -.4, 0)), bu ? 4.4 : 3.9, CEL.lobo[t][0], [.85, .5, fa, R()], k & 1); }
    return fim(H, 18.5, H * .5, 5);
  }
  if (nome === 'embauba') {
    const H = 14, nb = 8, tr = Array.from({ length: 12 }, (_, i) => ({ p: V(Math.sin(i * .4) * .12, i / 11 * 10.5 - .4, Math.cos(i * .5) * .12), r: mist(.17, .10, i / 11), ao: mist(.4, .8, i / 11) })); W[0].tubo(tr, 10); W[1].tubo(tr.filter((_, i) => i % 3 !== 1), 5); W[2].tubo([tr[0], tr[11]], 3);
    for (let k = 0; k < nb; k++) { const a = k * OURO, b = tr[7 + k % 5].p, al = mist(3.6, 2.0, R()), up = mist(1.8, 3.6, R()) * (k ? 1 : 1.2), pt = (t) => b.clone().add(V(Math.cos(a) * al * t * (k ? 1 : .1), up * t * t + .5 * t, Math.sin(a) * al * t * (k ? 1 : .1))), fa = R(), n = [0, .33, .66, 1].map((t) => ({ p: pt(t), r: mist(.075, .04, t), fx: t * .6, fa })); W[0].tubo(n, 6); W[1].tubo([n[0], n[2], n[3]], 4);
      const p = pt(1), x = (ao) => [ao, .6, fa, R()]; for (let j = 0; j < 9; j++) { const an = j * OURO, in_ = j ? mist(.35, 1.0, j / 9) : 0, n3 = V(Math.cos(an) * Math.sin(in_), Math.cos(in_), Math.sin(an) * Math.sin(in_)), v = V(-Math.sin(an), 0, Math.cos(an)).cross(n3).normalize(), t = mist(1.35, 1.9, R()), b0 = p.clone().addScaledVector(n3, .1).add(V(Math.cos(an) * .3 * in_, -.35 * in_, Math.sin(an) * .3 * in_)); K0(F[0], b0, v, n3, t, 2); if (j < 5) K0(F[1], b0, v, n3, t * 1.15, 1); function K0(K, c0, vv, nn, tt, sg) { K.poe(c0.clone().addScaledVector(vv, -tt / 2), vv.clone().cross(nn).multiplyScalar(tt / 2), vv.clone().multiplyScalar(tt), nn, nn.clone().add(V(0, .3, 0)).normalize(), pega(R, CEL.embauba), x(mist(1, .55, j / 9)), sg, 0); } }
      F[2].lobo(p.clone().add(V(0, -.1, 0)), 1.35, CEL.lobo.embauba[0], x(.9), k & 1); if (k < 5) F[3].lobo(p, 1.9, CEL.lobo.embauba[0], x(.8), k & 1); }
    return fim(H, H, 7, 4);
  }
  if (nome === 'capim') { for (let i = 0; i < 34; i++) { const a = i * OURO, q = Math.sqrt(R()) * 1.0, t = mist(1.1, 1.9, R()), b = V(Math.cos(a) * q, -.1, Math.sin(a) * q), an = R() * 6.28, w = V(Math.cos(an), 0, Math.sin(an)).multiplyScalar(t * .5), v = V(Math.cos(a) * q * .5 + g() * .2, 1, Math.sin(a) * q * .5 + g() * .2).normalize().multiplyScalar(t), n = w.clone().cross(v).normalize(), x = [mist(.55, 1, R()), .7, R(), R()], ns = V(Math.cos(a) * .4, .8, Math.sin(a) * .4).normalize(); F[0].poe(b, w, v, n, ns, pega(R, CEL.capim), x, 2, .22 * t); if (i < 14) F[1].poe(b, w.clone().multiplyScalar(1.4), v, n, ns, pega(R, CEL.capim), x, 1, 0); } F[2].lobo(V(0, .7, 0), 1.35, CEL.lobo.capim[0], [.8, .6, 0, .5]); F[3].lobo(V(0, .6, 0), 1.4, CEL.lobo.capim[0], [.75, .6, 0, .5]); return fim(1.9, 1.9, 1.2, 1.3); }
  if (nome === 'tronco') { // árvore caída: fuste com sapopemas quebradas, galhos secos e a galhada na água
    const n = Array.from({ length: 14 }, (_, i) => { const t = i / 13; return { p: V(mist(-6, 7, t), .55 - 1.1 * t + .22 * Math.sin(t * 5), .5 * Math.sin(t * 3.1)), r: mist(.44, .15, t), ao: .8 }; }); W[0].tubo(n, 14, { tampa: true }); W[1].tubo(n.filter((_, i) => i % 3 === 0 || i === 13), 7); W[2].tubo([n[0], n[7], n[13]], 4);
    for (let k = 0; k < 9; k++) { const b = n[k < 4 ? 0 : 5 + k], a = R() * 6.28, l = k < 4 ? mist(.8, 1.7, R()) : mist(1.6, 4.2, R()), d = V(k < 4 ? -.5 : .55, Math.sin(a), Math.cos(a)).normalize(), l0 = [0, .35, .7, 1].map((t) => ({ p: b.p.clone().addScaledVector(d, l * t).add(V(0, (k < 4 ? -.3 : .35) * t * t, g() * .3 * t)), r: mist(k < 4 ? .17 : .085, .015, t), ao: .8 })); W[0].tubo(l0, 6); if (k % 2) W[1].tubo([l0[0], l0[2], l0[3]], 4); if (k >= 4) domo(F[0], R, l0[3].p, .7, V(0, 1, 0), 5, .9, CEL.seco, () => [.8, .5, R(), R()]); }
    for (let i = 0; i < 9; i++) { const q = n[2 + i], e = V(g() * .3, q.r * .8, g() * .3); domo(F[0], R, q.p.clone().add(e), .22, V(0, 1, 0), 5, .42, R() < .5 ? CEL.palmada : CEL.capim, () => [.9, .5, R(), R()]); } return fim(1.6, 1.6, 7.5, 7.5); }
  if (nome === 'raizes') { // raízes-escora e barranco exposto na beira
    for (let k = 0; k < 15; k++) { const a = mist(-1.35, 1.35, k / 14) + g() * .1, l = mist(1.4, 3.6, R()), h = mist(.9, 1.9, R()), r = mist(.03, .10, R() ** 2), l0 = Array.from({ length: 7 }, (_, i) => { const t = i / 6; return { p: V(Math.cos(a) * l * t, h * (1 - t * t * 1.35) + .12 * Math.sin(t * 9 + k), Math.sin(a) * l * t * .9 + (k - 7) * .22 + g() * .06), r: r * mist(1.2, .45, t), ao: mist(.4, .9, t) }; }); W[0].tubo(l0, r > .06 ? 7 : 5); if (k % 2) W[1].tubo(l0.filter((_, i) => i % 3 === 0), 4); }
    for (let i = 0; i < 8; i++) domo(F[0], R, V(-.1 + g() * .4, mist(1.0, 1.9, R()), g() * 1.8), .5, V(.5, 1, 0), 9, .62, pega(R, [CEL.palmada, CEL.simples]), () => [mist(.6, 1, R()), .4, R(), R()]); return fim(2, 2, 3, 3.4); }
  if (nome === 'cortina') { // cipós com folhas, pendurados da borda da copa
    for (let i = 0; i < 26; i++) { const x0 = mist(-2.4, 2.4, R()), z = g() * .7, h = mist(3.6, 7, R()), t = mist(1.1, 1.7, R()); let y = h; const fa = R(); for (; y > .4;) { const an = g() * .8, w = V(Math.cos(an), 0, Math.sin(an)).multiplyScalar(t * .5), v = V(g() * .1, -t, g() * .1), n = V(-w.z, 0, w.x).normalize(); if (n.z < 0) n.negate(); F[0].poe(V(x0, y, z), w, v, n, V(n.x * .7, .45, n.z * .7).normalize(), pega(R, CEL.cipo), [mist(.45, 1, y / 7), 1 - y / 8, fa, R()], 1); if (i % 2) F[1].poe(V(x0, y, z), w.clone().multiplyScalar(1.5), v.clone().multiplyScalar(1.2), n, V(n.x * .7, .45, n.z * .7).normalize(), pega(R, CEL.cipo), [mist(.45, 1, y / 7), 1 - y / 8, fa, R()], 1); y -= t * .86; if (R() < .16) break; } } for (let i = 0; i < 4; i++) F[2].lobo(V(mist(-1.8, 1.8, i / 3), mist(5.4, 3.2, R()), 0), 1.9, CEL.lobo.cipo[0], [.8, .5, R(), R()], i & 1); F[3].lobo(V(0, 4, 0), 2.6, CEL.lobo.cipo[0], [.7, .5, 0, .4]); return fim(7, 7, 4, 3); }
  // árvore de copa
  const d = DEF[nome], L = copaLobos(R, d), nos = esqueleto(R, d, L), cs = cadeias(nos), tam = d.tam || 1.10, pts = [], sap = d.sapo ? sapopema(R, d.tr, d.sapo[1], d.sapo[0], d.sapo[2]) : d.H > 20 && d.tipo !== 'seco' ? sapopema(R, d.tr, 1.7, 5, 1.3) : null, raioL = L.reduce((s, l) => s + l.r, 0) / L.length;
  const nRam = (r) => Math.round(84 * (r / 2.1) ** 2 * (d.ralo || 1) * (1.10 / tam) ** 2 * (d.H < 6 ? .42 : 1)); { const K = new Cartoes(), Rc = semente(5); for (const l of L) { const a = K.n; domo(K, Rc, l.c, l.r, l.n, nRam(l.r), tam, CEL.simples, () => [1, 0, 0, 0], { seg: 1, achata: l.ach || .82 }); for (let i = a; i < K.n; i += 4) pts.push(V(K.P[i * 3], K.P[i * 3 + 1], K.P[i * 3 + 2])); } }
  const ceu = ceuNaCopa(pts, .46 * tam * tam, d.H), luz = (b) => limita(.10 + 1.05 * ceu(b)), H = d.H;
  for (const l of L) { const ce = CEL[d.tipo], lb = R(), xx = (b, dd, q) => [luz(b), .35 + .5 * nos[l.no].fx, l.fa, limita(lb * .6 + R() * .4)], o = { achata: l.ach || .82 }; l.lb = lb;
    domo(F[0], R, l.c, l.r, l.n, nRam(l.r), tam, ce, xx, o); if (d.tipo === 'seco') { domo(F[1], R, l.c, l.r, l.n, 9, 1.5, ce, xx, { ...o, seg: 1 }); F[2].lobo(l.c, l.r * 1.1, CEL.lobo.seco[0], xx(l.c, 0, 0), R() < .5); if (R() < .35) F[3].lobo(l.c, l.r * 1.7, CEL.lobo.seco[0], xx(l.c, 0, 0)); continue; }
    domo(F[1], R, l.c, l.r * .92, l.n, H < 6 ? 7 : Math.round(27 * (l.r / 2.1) ** 1.7), H < 6 ? tam * 1.4 : 1.72, CEL.ramo[d.tipo], xx, { ...o, seg: 1, dentro: .3 });
    const p = l.c.clone().addScaledVector(l.n, l.r * .12); F[2].lobo(p, l.r * 1.2, pega(R, CEL.lobo[d.tipo]), [limita(.12 + 1.15 * ceu(p.clone().addScaledVector(l.n, l.r * .7))), .5, l.fa, lb], R() < .5); }
  // longe: junta os lobos em grupos
  { const k = H < 6 ? 2 : d.forma === 'guarda' ? 15 : 11, ce = L.slice(0, k).map((l) => l.c.clone()); for (let it = 0; it < 8; it++) { const s = ce.map(() => [V(), 0]); for (const l of L) { let m = 0; ce.forEach((q, i) => { if (q.distanceTo(l.c) < ce[m].distanceTo(l.c)) m = i; }); s[m][0].add(l.c); s[m][1]++; l.gr = m; } s.forEach(([v, n], i) => { if (n) ce[i].copy(v).divideScalar(n); }); }
    if (d.tipo !== 'seco') ce.forEach((q, i) => { const m = L.filter((l) => l.gr === i); if (!m.length) return; const r = Math.max(...m.map((l) => l.c.distanceTo(q) * .72 + l.r)); F[3].lobo(q, r * 1.02, pega(R, CEL.lobo[d.tipo]), [limita(.15 + 1.1 * ceu(q.clone().add(V(0, r * .8, 0)))), .4, m[0].fa, R()], R() < .5); }); }
  // madeira: tronco e galhos; de longe só os grossos
  cs.forEach((l, i) => { const r = l[Math.min(1, l.length - 1)].r, q = l.map((n) => ({ ...n, ao: mist(.30, .75, limita(ceu(n.p) + .25)) })); if (!i && sap) { const b = [], y0 = q[0].p; for (const h of [0, .25, .55, .95, 1.5, 2.2, 3.2]) if (h < q[4].p.y - y0.y) b.push({ ...q[0], p: V(y0.x, y0.y + h, y0.z), r: q[1].r }); const res = q.filter((n) => n.p.y > b[b.length - 1].p.y + .2); W[0].tubo([...b, res[0]], 56, { raiz: sap }); W[0].tubo(res, 14); W[1].tubo([b[0], b[3], res[0]], 20, { raiz: sap }); W[1].tubo(res.filter((_, k) => k % 2 === 0 || k === res.length - 1), 8); } else { W[0].tubo(q, r > .2 ? 12 : r > .1 ? 8 : r > .05 ? 6 : 4); if (r > .045) W[1].tubo(q.filter((_, k) => k % 2 === 0 || k === q.length - 1), r > .12 ? 6 : 4); }
    if (H > 20 && r > (d.tipo === 'seco' ? .06 : .13)) W[2].tubo(q.filter((_, k) => k % 4 === 0 || k === q.length - 1), 3); });
  if (H > 6) for (const l of L) { const n = nos[l.no]; for (let i = 0; i < (d.tipo === 'seco' ? 7 : 4); i++) { const a = R() * 6.28, dv = V(Math.cos(a), .2 + R() * .7, Math.sin(a)).addScaledVector(l.n, .6).normalize(), m = l.r * mist(.6, .95, R()); W[0].tubo([0, .5, 1].map((t) => ({ p: n.p.clone().addScaledVector(dv, m * t).add(V(g() * .1, .08 * t, g() * .1)), r: mist(.03, .008, t), fx: n.fx, fa: n.fa, ao: .45 })), 3); } }
  // epífitas nos galhos grossos e cipós soltos até o chão
  if (d.epif) { const gr = nos.filter((n) => n.r > .16 && n.p.y > H * .45); for (let i = 0; i < d.epif; i++) { const n = pega(R, gr); domo(F[0], R, n.p.clone().add(V(g() * .1, n.r, g() * .1)), .28, V(0, 1, 0), 7, .62, R() < .6 ? CEL.capim : CEL.palmada, () => [luz(n.p) * .9, n.fx, n.fa, R()], { seg: 1 }); } }
  for (let i = 0; i < (d.cipos || (H > 20 && d.tipo !== 'miuda' ? 3 : 0)); i++) { const l = pega(R, L), y0 = l.c.y - l.r * .3, dx = g() * 1.6, dz = g() * 1.6, fa = l.fa; W[0].tubo(Array.from({ length: 9 }, (_, j) => { const t = j / 8; return { p: V(l.c.x + dx * t + .5 * Math.sin(t * 7 + i), y0 * (1 - t) - .3, l.c.z + dz * t + .4 * Math.cos(t * 6 + i)), r: .022, fx: Math.sin(PI * t) * .6 + .3 * (1 - t), fa, ao: mist(.6, .3, t) }; }), 4); for (let j = 0; j < 4; j++) { const t0 = l.c.clone().add(V(g() * l.r * .8, -l.r * .35, g() * l.r * .8)), s = mist(1.2, 2.4, R()), an = R() * 6.28, w = V(Math.cos(an), 0, Math.sin(an)).multiplyScalar(s * .4), n = V(-w.z, .2, w.x).normalize(); F[0].poe(t0, w, V(g() * .2, -s, g() * .2), n, V(n.x, .4, n.z).normalize(), pega(R, CEL.cipo), [luz(t0) * .9, .8, fa, R()], 2); } }
  return fim(H, d.nat, d.copa[2] + d.copa[0] * .1, d.copa[1] * 1.25 + raioL * .5);
}
