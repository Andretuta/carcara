// Carcará (PT-CRC): casco, motores, aletas e canhão feitos só com geometria do three.js e mapas de 8K pintados aqui.
import { THREE, passeMat, u, curva, limita, mist, suave, suave5, semente, textura } from './nucleo.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { remenda } from './sombra.js';
import { TIPO, Tracos, cozeVetores, cozeMicro, cozeAux, G_PELE, G_SOLO } from './pele.js';
import { Turbina } from './turbina.js';
import { fazCanhao } from './canhao.js';

// refletância difusa do que passa por baixo; agua: fração coberta por água, que ainda espelha o sol (Fresnel) e projeta cáusticas
export const SOLO = { mar: { cor: [.012, .035, .045], agua: 1 }, recife: { cor: [.10, .26, .27], agua: 1 }, rio: { cor: [.035, .04, .022], agua: .7 }, mata: { cor: [.035, .06, .02] }, cidade: { cor: [.17, .16, .15] }, nuvem: { cor: [.74, .75, .77] } };
const PI = Math.PI, XN = 2.9, YN = -.05, S = 8192 / 24.6, VT = 5728 / 8192;
const linha = (ch, r = .14) => {
  const f = (z) => { if (z <= ch[0][0]) return ch[0][1]; for (let i = 1; i < ch.length; i++) if (z <= ch[i][0]) { const a = ch[i - 1], b = ch[i]; return a[1] + (b[1] - a[1]) * (z - a[0]) / (b[0] - a[0]); } return ch[ch.length - 1][1]; };
  return (z) => { let s = 0; for (let i = -4; i <= 4; i++) s += f(z + i / 4 * r); return s / 9; };
};
// ---------------- perfis do casco (m)
const planta = linha([[-12, .0], [-11.6, .2], [-11, .4], [-9.5, .8], [-8, 1.08], [-6.5, 1.3], [-5, 1.46], [-3, 1.62], [-1.2, 1.74], [.6, 1.8], [1, 3.95], [6.05, 8.45], [6.3, 8.6], [7.9, 8.6], [8.25, 8.25], [9.75, 4.05], [10.2, 3.95]], .16);
const X = (z) => (z > 10.22 ? 1.25 * Math.pow(Math.max(0, 1 - (z - 10.22) / 2), .55) : z < .8 ? Math.min(1.82, planta(z)) : Math.max(3.95, planta(z)));
const hT = curva([[-12, .0], [-11, .2], [-9.5, .4], [-8, .58], [-6.5, .8], [-5, .98], [-3.5, 1.08], [-1, 1.12], [2, 1.1], [6, .98], [9, .74], [11, .46], [12.2, .1]]);
const hB = curva([[-12, .0], [-11, .17], [-9.5, .36], [-8, .52], [-6, .7], [-3, .84], [1, .9], [6, .8], [9, .6], [11, .4], [12.2, .1]]);
const wb = curva([[-12, .03], [-11, .34], [-9.5, .66], [-8, .9], [-6.5, 1.08], [-5, 1.22], [-3, 1.42], [0, 1.6], [4, 1.6], [8, 1.36], [11, .95], [12.2, .5]]);
const RN = curva([[.8, .995], [1.8, 1.03], [4, 1.08], [7, 1.04], [9, .98], [10.2, .94]]);
const NT = 1200, tLE = new Float32Array(NT + 1), tTE = new Float32Array(NT + 1);
for (let i = 0; i <= NT; i++) { const a = i / NT * 8.6; let e = 0, d = 0; for (let z = -12; z <= 10.2; z += .01) if (X(z) >= a) { if (!e) e = z; d = z; } tLE[i] = e || -12; tTE[i] = d; }
const tab = (t, a) => { const k = limita(a / 8.6) * NT, i = Math.min(NT - 1, Math.floor(k)); return t[i] + (t[i + 1] - t[i]) * (k - i); };
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * .25; };
const yref = (a) => -.3 * Math.pow(limita((a - 3.6) / 5), 1.3);
export const CAN = { z: -6.75, a: 2.15, b: .64, h: .62 };          // bolha da cabine
export const bolha = (x, z) => { const k = (z - CAN.z) / CAN.a, q = k < 0 ? k * 1.0 : k * .92; const w = CAN.b * Math.pow(Math.max(0, 1 - q * q), .42); if (Math.abs(x) >= w) return 0; return CAN.h * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(q), 2.2)), .62) * Math.pow(1 - (x / w) ** 2, .55); };
export function alt(x, z, cima, vidro = true) {
  const a = Math.abs(x), le = tab(tLE, a), te = Math.max(le + .01, tab(tTE, a)), c = limita((z - le) / (te - le));
  const esp = a < 1.7 ? .17 : mist(.27, .055, limita((a - 1.7) / 6.9));
  let y = esp * 2.5 * Math.pow(c, .72) * Math.pow(1 - c, .9); if (z > 10.2) y = .02;
  const w = wb(z), k = a / w; if (k < 1) { const b = cima ? hT(z) * Math.pow(1 - Math.pow(k, 2.3), .74) : hB(z) * Math.pow(1 - Math.pow(k, 3.4), .62); y = smax(y, b, .3); }
  if (z >= .8 && z <= 10.21) { const r = RN(z), d = a - XN; if (Math.abs(d) < r) y = smax(y, (cima ? YN : -YN) + Math.sqrt(r * r - d * d), .34); }
  if (cima) { const h = vidro ? bolha(x, z) : 0; if (h > 0) y = y + h; y = y + .05 * Math.exp(-((x / .16) ** 2)) * suave(-4.4, -3.4, z) * (1 - suave(8, 10, z)); }
  return (cima ? y : -y) + yref(a);
}

// casco em três trechos: nariz, meio e cauda. As colunas seguem a largura do corpo e o ângulo do cilindro da nacele; com colunas soltas as paredes íngremes serrilhavam
function casco(cima) {
  const seq = (n, f) => Array.from({ length: n }, (_, i) => f((i + 1) / n)), corpo = (z, L) => { const w = Math.min(wb(z), L * .97); return [0, ...seq(96, (t) => w * Math.sin(t * PI / 2)), ...seq(34, (t) => w + (L - w) * t)]; };
  const meio = (z) => { const L = X(z), w = wb(z), r = RN(z), xi = XN - r, xo = Math.min(L, XN + r); return [0, ...seq(60, (t) => w * Math.sin(t * PI / 2)), ...seq(16, (t) => mist(w, xi, .5 - .5 * Math.cos(t * PI))), ...seq(92, (t) => Math.min(L, XN - r * Math.cos(t * PI))), ...seq(60, (t) => xo + (L - xo) * (1 - Math.pow(1 - t, 1.3)))]; };
  const zz = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => mist(a, b, i / n));
  return junta([trecho(cima, zz(-12, .7999, 380), (z) => corpo(z, Math.max(.0005, X(z)))), trecho(cima, [...zz(.8001, 1.2, 24), ...zz(1.23, 10.2, 270)], meio), trecho(cima, [10.2, 10.222, ...zz(10.24, 12.2, 70)], (z) => corpo(z, Math.max(.0005, Math.min(1.85, X(z)))))]);
}
function trecho(cima, zs, colunas) {
  const meia = zs.map(colunas), nh = meia[0].length, NX = 2 * nh - 2, nz = zs.length, nx = NX + 1, P = new Float32Array(nz * nx * 3), N = new Float32Array(nz * nx * 3), U = new Float32Array(nz * nx * 2), I = new Uint32Array((nz - 1) * NX * 6);
  let p = 0, q = 0;
  for (let i = 0; i < nz; i++) {
    const z = zs[i], m = meia[i], L = m[nh - 1];
    for (let j = 0; j < nx; j++) {
      const x = j < nh - 1 ? -m[nh - 1 - j] : m[j - nh + 1];
      const y = alt(x, z, cima, false), e = .008, dx = (alt(Math.min(L, x + e), z, cima, false) - alt(Math.max(-L, x - e), z, cima, false)) / (Math.min(L, x + e) - Math.max(-L, x - e) + 1e-6);
      const dz = (alt(x, z + e, cima, false) - alt(x, z - e, cima, false)) / (2 * e), sg = cima ? 1 : -1, l = Math.hypot(dx, 1, dz);
      P.set([x, y, z], p); N.set([-dx / l * sg, sg / l, -dz / l * sg], p); p += 3;
      U[q++] = (z + 12.3) / 24.6; U[q++] = cima ? (x + 8.6) / 17.2 * VT : VT + Math.abs(x) / 8.6 * (1 - VT);
    }
  }
  let k = 0; for (let i = 0; i < nz - 1; i++) for (let j = 0; j < NX; j++) { const a = i * nx + j, b = a + nx; if (cima) I.set([a, b, a + 1, b, b + 1, a + 1], k); else I.set([a, a + 1, b, b, a + 1, b + 1], k); k += 6; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(I, 1));
  return g;
}

// ---------------- peças
export function param(nu, nv, f, inv = false) {
  const P = [], U = [], I = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { P.push(...f(i / nu, j / nv)); U.push(i / nu, j / nv); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; inv ? I.push(a, a + 1, b, b, a + 1, b + 1) : I.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
export const torno = (pts, seg = 96) => { const g = new THREE.LatheGeometry(pts.map(([z, r]) => new THREE.Vector2(r, z)), seg); g.rotateX(PI / 2); return g; };
export const junta = (l) => { const m = mergeGeometries(l.map((g) => { const h = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(h.attributes)) if (!['position', 'normal', 'uv'].includes(k)) h.deleteAttribute(k); return h; })); return m; };
export const caixa = (w, h, d, x = 0, y = 0, z = 0, b = 0) => { const g = b ? caixaChanfro(w, h, d, b) : new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
export function caixaChanfro(w, h, d, b) {   // caixa com chanfro em todas as arestas
  const s = new THREE.Shape(), a = w / 2 - b, c = h / 2 - b; s.moveTo(-a, -c - b); s.lineTo(a, -c - b); s.lineTo(a + b, -c); s.lineTo(a + b, c); s.lineTo(a, c + b); s.lineTo(-a, c + b); s.lineTo(-a - b, c); s.lineTo(-a - b, -c); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: 0.0001, bevelSegments: 1, steps: 1 }); g.translate(0, 0, -(d - 2 * b) / 2); return g;
}
const cil = (r0, r1, z0, z1, x, y, seg = 32) => { const g = torno([[z0, 0.0001], [z0, r0], [z1, r1], [z1, 0.0001]], seg).toNonIndexed(); g.computeVertexNormals(); g.translate(x, y, 0); return g; };
// bolha da cabine em malha própria (a grade do casco serrilhava a base): vidro, moldura e arcos
function bolhaFora() {
  const ponto = (q, f, fora = 0) => { const w = CAN.b * Math.pow(Math.max(0, 1 - q * q), .42), z = CAN.z + CAN.a * (q < 0 ? q : q / .92), x = w * Math.sin(f), h = CAN.h * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(q), 2.2)), .62) * Math.pow(Math.max(0, Math.cos(f)), 1.1); return [x * (1 + fora / CAN.b), alt(x, z, true, false) + h * (1 + fora / CAN.h) - .004, z]; };
  const vidro = param(140, 72, (s, v) => ponto(-Math.cos(s * PI), (v - .5) * PI));
  const perfil = [[1.125, -.006], [1.12, .008], [1.105, .013], [1.05, .017], [1.03, .015], [1.022, .008], [.985, .012], [.965, .03]], l = [];
  l.push(param(220, perfil.length - 1, (s, v) => { const a = s * 2 * PI, [k, dy] = perfil[Math.round(v * (perfil.length - 1))], q = Math.cos(a), z = CAN.z + CAN.a * k * (q < 0 ? q : q / .92), x = CAN.b * k * Math.pow(Math.max(0, 1 - q * q), .42) * Math.sign(Math.sin(a) || 1); return [x, alt(x, z, true, false) + dy, z]; }));
  const arco = (z, larg) => { const p = [[-1, -.004], [-.96, .010], [-.8, .014], [.8, .014], [.96, .010], [1, -.004]]; return param(72, p.length - 1, (s, v) => { const [k, d] = p[Math.round(v * (p.length - 1))], zz = z + k * larg / 2, q = (zz - CAN.z) / CAN.a * (zz < CAN.z ? 1 : .92); return ponto(q, (s - .5) * PI, d); }); };
  l.push(arco(-7.58, .062), arco(-5.55, .085));
  return { vidro, moldura: junta(l) };
}
// peças de medição e dreno, assentadas na normal do casco (base em y=0, frente em −z)
const assenta = (g, x, z, cima) => {
  const e = .01, sg = cima ? 1 : -1, n = new THREE.Vector3(-(alt(x + e, z, cima, false) - alt(x - e, z, cima, false)) / (2 * e), 1, -(alt(x, z + e, cima, false) - alt(x, z - e, cima, false)) / (2 * e)).multiplyScalar(sg).normalize(), f = new THREE.Vector3(0, 0, 1).addScaledVector(n, -n.z).normalize();
  return g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(n, f), n, f).setPosition(x, alt(x, z, cima, false), z));
};
const disco = (r, h) => { const g = torno([[-.004, r], [h * .6, r], [h, r * .86], [h, .0001]], 32); g.rotateX(-PI / 2); return g; };
const haste = (alt_, c0, c1, e, recuo) => param(20, 8, (s, v) => { const a = s * 2 * PI, c = mist(c0, c1, v); return [Math.sin(a) * e * (1 - .3 * v) * (1 - .35 * Math.cos(a)), v * alt_, v * recuo - Math.cos(a) * c]; });
const pitot = () => junta([disco(.03, .004), haste(.1, .03, .02, .007, -.045), cil(.0085, .0085, -.3, -.01, 0, .1, 24), cil(.0045, .0085, -.325, -.3, 0, .1, 24)]);
const palheta = () => junta([disco(.032, .005), cil(.006, .006, -.012, .012, 0, .012, 16), haste(.05, .036, .022, .0045, .03).translate(0, .006, .03)]);
const dreno = () => junta([haste(.12, .034, .022, .008, .06), disco(.05, .003)]);

const capoNacele = () => torno([[-1.9, .945], [-1.65, .956], [-1.4, .965], [-.8, .977], [-.2, .985], [.4, .993], [.95, .998]], 192);   // o lábio, o duto e a turbina estão em turbina.js
function petalas(n, ab) {   // bocal: pétalas externas e internas para a abertura ab (0 fechado .. 1 aberto)
  const re = mist(.6, .955, ab), rg = mist(.5, .72, ab), l = [];
  const fora = curva([[0, .945], [.35, mist(.9, .965, ab)], [1, re + .02]]), dentro = curva([[0, .9], [.42, rg], [1, re - .015]]);
  for (let i = 0; i < n; i++) {
    const t0 = i / n * 2 * PI, dt = PI / n * .93;
    l.push(param(14, 8, (s, v) => { const r = fora(s) + .012 * (1 - (2 * v - 1) ** 2), t = t0 + (2 * v - 1) * dt; return [Math.cos(t) * r, Math.sin(t) * r, 10.12 + s * 1.55 - .05 * (2 * v - 1) ** 2 * s]; }, true));
    l.push(param(14, 6, (s, v) => { const r = dentro(s), t = t0 + (2 * v - 1) * dt; return [Math.cos(t) * r, Math.sin(t) * r, 10.12 + s * 1.55 - .05 * (2 * v - 1) ** 2 * s]; }));
    l.push(param(1, 6, (s, v) => { const r = mist(dentro(1), fora(1), s), t = t0 + (2 * v - 1) * dt; return [Math.cos(t) * r, Math.sin(t) * r, 11.67 - .05 * (2 * v - 1) ** 2]; }, true));
    const t1 = t0 + PI / n;   // vedação entre pétalas
    l.push(param(10, 4, (s, v) => { const r = fora(s * .97) - .02, t = t1 + (2 * v - 1) * dt * .22; return [Math.cos(t) * r, Math.sin(t) * r, 10.12 + s * 1.5]; }, true));
    l.push(param(10, 4, (s, v) => { const r = dentro(s * .97) + .012, t = t1 + (2 * v - 1) * dt * .22; return [Math.cos(t) * r, Math.sin(t) * r, 10.12 + s * 1.5]; }));
  }
  const g = junta(l); return g;
}
function aleta(lado) {   // aleta vertical: u ao longo da corda, v na envergadura
  const f = (s, v, sg) => {
    const z0 = mist(5.3, 8.15, v), z1 = mist(10.0, 10.35, v), c = 1 - Math.cos(s * PI / 2), z = mist(z0, z1, c), e = mist(.13, .035, v) * 2.5 * Math.pow(c, .7) * Math.pow(1 - c, .92);
    return [lado * (XN + .06 + v * 1.02) + sg * e, .72 + v * 2.95, z];
  };
  const a = param(60, 40, (s, v) => f(s, v, 1), false), b = param(60, 40, (s, v) => f(s, v, -1), true), t = param(60, 2, (s, v) => { const p = f(s, 1, v * 2 - 1); p[1] += .012 * (1 - (2 * v - 1) ** 2); return p; }, true);
  for (const g of [a, b, t]) { const P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, (P.getZ(i) - 5.2) / 5.4, (P.getY(i) - .6) / 3.3); }
  const fx = param(20, 1, (s, v) => { const p = f(mist(.34, .6, s), mist(.405, .45, v), lado); p[0] += lado * .008; return p; });
  return [a, b, t, fx];
}

// ---------------- pintura do casco: C1 cor, C2 (R altura, G rugosidade, B metal)
const tela = (w, h) => { const c = new OffscreenCanvas(w, h); return [c, c.getContext('2d')]; };
const arred = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const COR = { branco: '#cfcbc2', preto: '#141517', laranja: '#e8461a', bico: '#b9c3ca', asa: '#2a2c2f', cinza: '#6f7274' };

function pintaCasco() {
  const [c1, g] = tela(8192, 8192), [c2, h] = tela(8192, 8192), R = semente(7);
  // para pele.js — c3: uma cor aleatória por chapa; c4: desgaste (R), fuligem (G) e calor (B); tr: traços vetoriais em metros
  const [c3, ch] = tela(4096, 4096), [c4, dg] = tela(2048, 2048), Q = semente(71), tr = { cima: new Tracos(), baixo: new Tracos() };
  ch.fillStyle = 'rgb(90,140,60)'; ch.fillRect(0, 0, 4096, 4096); dg.fillStyle = 'rgb(8,0,0)'; dg.fillRect(0, 0, 2048, 2048); dg.globalCompositeOperation = 'lighter'; dg.lineCap = dg.lineJoin = 'round';
  g.fillStyle = COR.branco; g.fillRect(0, 0, 8192, 8192); h.fillStyle = 'rgb(128,104,0)'; h.fillRect(0, 0, 8192, 8192);
  const esp = [1, -1];
  for (const parte of ['cima', 'baixo']) {
    const topo = parte === 'cima';
    const modo = (c) => { if (topo) c.setTransform(S, 0, 0, S, 12.3 * S, 8.6 * S); else c.setTransform(S, 0, 0, (8192 - 5728) / 8.6, 12.3 * S, 5728); };
    for (const c of [g, h]) { c.resetTransform(); c.save(); c.beginPath(); topo ? c.rect(0, 0, 8192, 5728) : c.rect(0, 5728, 8192, 8192 - 5728); c.clip(); modo(c); }
    dg.save(); dg.beginPath(); topo ? dg.rect(0, 0, 2048, 1432) : dg.rect(0, 1432, 2048, 616); dg.clip(); topo ? dg.setTransform(S / 4, 0, 0, S / 4, 12.3 * S / 4, 8.6 * S / 4) : dg.setTransform(S / 4, 0, 0, 616 / 8.6, 12.3 * S / 4, 1432);
    const V = tr[parte], P = new Tracos(), lados = topo ? esp : [1], portas = [], evita = [];   // P: contornos das próprias tampas; V: chapas, recortadas sob as tampas
    const pz = (z) => Math.round((z + 12.3) / 24.6 * 4096), py = (x) => Math.round((topo ? (x + 8.6) / 17.2 * VT : VT + Math.abs(x) / 8.6 * (1 - VT)) * 4096), sorte = () => `rgb(${Q() * 256 | 0},${Q() * 256 | 0},${Q() * 256 | 0})`;
    const chapa = (z0, z1, x0, x1) => { for (const s of lados) { const a = py(x0 * s), b = py(x1 * s); ch.fillStyle = sorte(); ch.fillRect(pz(z0), Math.min(a, b), pz(z1) - pz(z0), Math.abs(b - a)); } };
    const gasta = (pts, lw, cor) => { dg.strokeStyle = cor; dg.lineWidth = lw; for (const s of esp) { dg.beginPath(); pts.forEach(([z, x], i) => (i ? dg.lineTo(z, x * s) : dg.moveTo(z, x * s))); dg.stroke(); } };
    const av = (s, z, x, a, cor = '#1c1c1e', o = {}) => { for (const q of lados) V.aviso(s, z, x * q, a, o.giro ?? (topo && q > 0 ? 2 : 0), cor, o); };
    const poli = (c, pts, cor) => { for (const s of esp) { c.beginPath(); pts.forEach(([z, x], i) => (i ? c.lineTo(z, x * s) : c.moveTo(z, x * s))); c.closePath(); c.fillStyle = cor; c.fill(); } };
    // --- blocos de cor
    if (topo) {
      poli(g, [[1.4, 4.34], [6.6, 9], [9, 9], [8.3, 8.1], [9.9, 4.34]], COR.asa);
      for (let i = 0; i < 5; i++) { const x = 6.35 + i * .42; poli(g, [[tab(tLE, x) + .32, x], [tab(tTE, x) - 1.32, x], [tab(tTE, x + .2) - 1.32, x + .2], [tab(tLE, x + .2) + .32, x + .2]], COR.branco); }
      for (const s of esp) { g.beginPath(); g.moveTo(1.2, 4.2 * s); g.lineTo(6.05, 8.5 * s); g.lineTo(6.35, 8.65 * s); g.lineTo(6.62, 8.65 * s); g.lineTo(1.5, 4.16 * s); g.closePath(); g.fillStyle = COR.laranja; g.fill(); }
      // bico, face laranja e coroa preta, como no carcará
      g.fillStyle = COR.laranja; g.beginPath(); g.moveTo(-12.3, -1); g.lineTo(-9.35, -1.2); g.quadraticCurveTo(-8.6, -.7, -7.2, -1.35); g.lineTo(-5.9, -1.5); g.quadraticCurveTo(-8.6, 0, -5.9, 1.5); g.lineTo(-7.2, 1.35); g.quadraticCurveTo(-8.6, .7, -9.35, 1.2); g.lineTo(-12.3, 1); g.fill();
      g.fillStyle = COR.preto; g.beginPath(); g.moveTo(-10.2, 0); g.quadraticCurveTo(-9.6, -.5, -8.4, -.78); g.quadraticCurveTo(-6.4, -1.02, -4.6, -.92); g.lineTo(-1.2, -.42); g.lineTo(1.9, -.12); g.lineTo(1.9, .12); g.lineTo(-1.2, .42); g.lineTo(-4.6, .92); g.quadraticCurveTo(-6.4, 1.02, -8.4, .78); g.quadraticCurveTo(-9.6, .5, -10.2, 0); g.fill();
      g.fillStyle = COR.bico; g.beginPath(); g.moveTo(-12.3, -1); g.lineTo(-10.9, -1); g.quadraticCurveTo(-10.55, 0, -10.9, 1); g.lineTo(-12.3, 1); g.fill();
      for (const s of esp) { g.fillStyle = COR.laranja; g.fillRect(2.5, s > 0 ? XN - 1.25 : -XN - 1.25, .16, 2.5); g.fillRect(2.76, s > 0 ? XN - 1.25 : -XN - 1.25, .05, 2.5); }
      g.fillStyle = COR.cinza; g.fillRect(9.72, -4.4, .5, 8.8); h.fillStyle = 'rgb(128,96,210)'; h.fillRect(9.72, -4.4, .5, 8.8);
    } else { g.fillStyle = '#1b1c1e'; g.fillRect(-12.3, 0, 24.6, 8.6); h.fillStyle = 'rgb(128,205,0)'; h.fillRect(-12.3, 0, 24.6, 8.6); }

    // --- divisões de painel
    const zF = [-11.3, -10.55, -9.75, -9.1, -4.35, -3.62, -2.7, -1.95, -1.1, -.2, .72, 1.5, 2.42, 3.3, 4.25, 5.1, 6.05, 6.9, 7.72, 8.6, 9.4], xF = [0, .42, .98, 1.42, 1.9];
    const zN = [.86, 1.3, 2.35, 3.4, 4.5, 5.55, 6.5, 7.4, 8.35, 9.2, 9.72], xN = [1.9, 2.35, 2.9, 3.45, 4.02];
    const cel = (zs, xs, a) => { for (let i = 0; i < zs.length - 1; i++) for (let j = 0; j < xs.length - 1; j++) { chapa(zs[i], zs[i + 1], xs[j], xs[j + 1]); for (const s of esp) { const v = (R() - .5) * a; g.fillStyle = v > 0 ? `rgba(255,250,240,${v})` : `rgba(20,24,32,${-v})`; const x0 = xs[j] * s, x1 = xs[j + 1] * s; g.fillRect(zs[i], Math.min(x0, x1), zs[i + 1] - zs[i], Math.abs(x1 - x0)); h.fillStyle = `rgba(128,${R() < .5 ? 60 : 160},0,.07)`; h.fillRect(zs[i], Math.min(x0, x1), zs[i + 1] - zs[i], Math.abs(x1 - x0)); } } };
    if (topo) { cel(zF, xF, .06); cel(zN, xN, .06); }
    // no mapa de 3 mm fica só a sujeira macia e um sulco raso; a junta de verdade (1,3 a 10 mm) é vetorial
    const traco = (pts, w = .009, esc = 34) => { const risca = (c) => { for (const s of esp) { c.beginPath(); pts.forEach(([z, x], i) => (i ? c.lineTo(z, x * s) : c.moveTo(z, x * s))); c.stroke(); } }; g.lineJoin = 'round'; for (const [lw, al] of [[.09, .02], [.034, .04], [.012, .1]]) { g.strokeStyle = `rgba(24,21,18,${al * (w < .007 ? .5 : .85)})`; g.lineWidth = lw; risca(g); } h.strokeStyle = `rgba(${esc},150,0,.28)`; h.lineWidth = Math.min(w, .012); risca(h); for (const s of lados) V.poli(pts.map(([z, x]) => [z, x * s]), w > .02 ? .010 : w < .007 ? .0013 : .0021, w > .02 ? TIPO.fresta : TIPO.junta); gasta(pts, .05, 'rgb(5,0,0)'); gasta(pts, .018, 'rgb(8,0,0)'); };
    const reb = (z0, x0, z1, x1, d = .026) => { if (!topo) return; for (const s of esp) { V.fila(z0, x0 * s, z1, x1 * s, d, .0024, TIPO.rebite); g.strokeStyle = 'rgba(24,21,18,.045)'; g.lineWidth = .012; g.beginPath(); g.moveTo(z0, x0 * s); g.lineTo(z1, x1 * s); g.stroke(); } };
    const lin = (z0, x0, z1, x1, w, e) => { if (!topo) return; traco([[z0, x0], [z1, x1]], w, e); const L = Math.hypot(z1 - z0, x1 - x0), nz = -(x1 - x0) / L, nx = (z1 - z0) / L; for (const o of w === .008 ? [-.034, -.014, .014] : [-.014, .014]) reb(z0 + nz * o, x0 + nx * o, z1 + nz * o, x1 + nx * o); };
    for (const z of zF) lin(z, 0, z, Math.min(1.88, X(z) - .02), .008);
    for (let j = 1; j < xF.length - 1; j++) lin(j < 2 ? -4.35 : -9.1 + j * 1.6, Math.min(xF[j], 2), 9.4, xF[j] * .86);
    for (const z of zN) lin(z, 1.9, z, 4.0);
    for (const x of [2.35, 3.45]) lin(.86, x, 9.72, x);
    for (const x of [4.12, 5.05, 5.95, 6.85, 7.75]) lin(tab(tLE, x) + .3, x, tab(tTE, x) - .02, x);
    const corrida = (p, w, e) => { if (!topo) return; traco(p, w, e); for (let i = 1; i < p.length; i++) for (const o of [-.021, .021]) reb(p[i - 1][0] + o, p[i - 1][1], p[i][0] + o, p[i][1]); };
    const corda = (k) => { const p = []; for (let x = 4.05; x <= 8.4; x += .1) p.push([k < 0 ? tab(tLE, x) - k : mist(tab(tLE, x), tab(tTE, x), k), x]); return p; };
    if (topo) { const ks = [-.3, .36, .62, .95], xs = [4.05, 4.12, 5.05, 5.95, 6.85, 7.75, 8.5]; for (let i = 0; i < ks.length - 1; i++) for (let j = 1; j < xs.length; j++) for (const s of esp) { const f = (k, x) => [pz(k < 0 ? tab(tLE, x) - k : mist(tab(tLE, x), tab(tTE, x), k)), py(x * s)]; ch.fillStyle = sorte(); ch.beginPath(); for (const [k, x] of [[ks[i], xs[j - 1]], [ks[i], xs[j]], [ks[i + 1], xs[j]], [ks[i + 1], xs[j - 1]]]) ch.lineTo(...f(k, x)); ch.fill(); } }
    corrida(corda(-.3), .009, 40); for (const k of [.36, .62]) corrida(corda(k), .008, 46);
    // subpainéis miúdos por divisão recursiva: cada chapa com tom, brilho e altura próprios
    const divide = (z0, z1, x0, x1, n) => {
      const a = z1 - z0, b = x1 - x0; if (n > 0 && (a > .34 || b > .26) && R() < .93) { if (a / 1.3 > b) { const m = mist(z0, z1, .32 + R() * .36); divide(z0, m, x0, x1, n - 1); divide(m, z1, x0, x1, n - 1); } else { const m = mist(x0, x1, .32 + R() * .36); divide(z0, z1, x0, m, n - 1); divide(z0, z1, m, x1, n - 1); } return; }
      const v = (R() - .5) * .07, alto = R(), br = R(); chapa(z0, z1, x0, x1); for (const s of esp) { const y0 = Math.min(x0 * s, x1 * s); g.fillStyle = v > 0 ? `rgba(255,248,236,${v})` : `rgba(18,20,26,${-v})`; g.fillRect(z0, y0, a, b); h.fillStyle = `rgba(128,${br < .5 ? 62 : 176},0,.10)`; h.fillRect(z0, y0, a, b); }
      if (alto < .82) { traco([[z0, x0], [z1, x0]], .006, 58); traco([[z0, x0], [z0, x1]], .006, 58); reb(z0 + .012, x0 + .012, z1 - .012, x0 + .012, .031); reb(z0 + .012, x0 + .012, z0 + .012, x1 - .012, .031); }
    };
    if (topo) { for (let i = 0; i < zF.length - 1; i++) if (zF[i] < -8.7 || zF[i] >= -4.4) divide(zF[i], zF[i + 1], .1, Math.min(1.82, X((zF[i] + zF[i + 1]) / 2) - .05), 4); for (let i = 0; i < zN.length - 1; i++) divide(zN[i], zN[i + 1], 1.95, 4.0, 5); for (let x = 4.15; x < 8.2; x += .8) { const za = tab(tLE, x + .4) + .75, zb = tab(tTE, x + .4) - 1.3; if (zb > za + .3) divide(za, zb, x, x + .8, 4); } }
    // elevons: frestas fundas
    const el = []; for (let x = 4.2; x <= 8.2; x += .1) el.push([tab(tTE, x) - 1.05 + (x - 4.2) * .09, x]); traco(el, .035, 0); for (const x of [4.2, 6.07, 8.2]) traco([[tab(tTE, x) - 1.05 + (x - 4.2) * .09, x], [tab(tTE, x) + .1, x]], .03, 0);
    g.globalAlpha = .85; g.strokeStyle = '#0b0c0d'; for (const s of esp) { g.lineWidth = .011; g.beginPath(); el.forEach(([z, x], i) => (i ? g.lineTo(z, x * s) : g.moveTo(z, x * s))); g.stroke(); } g.globalAlpha = 1;
    // tampas de inspeção: contorno e parafusos vetoriais, com aviso técnico; nenhuma se sobrepõe a outra
    const livre = (z, x, w, l) => ![...portas, ...evita].some(([a, b, c, d]) => Math.abs(a - z) < (c + w) / 2 + .06 && Math.abs(b - x) < (d + l) / 2 + .06);
    const porta = (z, x, w, l, r = .03, cor, rot) => {
      if (!livre(z, x, w, l)) return; portas.push([z, x, w, l]); const red = r >= w / 2, gr = w * l > .045; chapa(z - w / 2, z + w / 2, x - l / 2, x + l / 2);
      for (const s of esp) { const x0 = x * s - l / 2; if (cor) { g.fillStyle = cor; arred(g, z - w / 2, x0, w, l, r); g.fill(); } g.strokeStyle = 'rgba(24,21,18,.1)'; g.lineWidth = .012; arred(g, z - w / 2, x0, w, l, r); g.stroke(); dg.strokeStyle = 'rgb(30,0,0)'; dg.lineWidth = .03; dg.beginPath(); dg.roundRect(z - w / 2, x0, w, l, r); dg.stroke(); }
      for (const s of lados) {
        P.ret(z, x * s, w, l, r, .0019, TIPO.junta); const q = gr ? .0062 : .0042, tp = gr ? TIPO.fecho : TIPO.parafuso, a = w - .036, b = l - .036, n = Math.max(1, Math.round(a / (gr ? .092 : .056))), m = Math.max(1, Math.round(b / (gr ? .092 : .056)));
        if (red) for (let i = 0; i < 6; i++) P.ponto(z + Math.cos(i * 1.0472 + .3) * (w / 2 - .013), x * s + Math.sin(i * 1.0472 + .3) * (w / 2 - .013), .0036, TIPO.parafuso);
        else for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) if (!i || !j || i === n || j === m) P.ponto(z - a / 2 + a * i / n, x * s - b / 2 + b * j / m, q, tp);
      }
      if (rot) av(rot, z, x, Math.min(.017, w * .055), '#1c1c1e');
    };
    const ROT = ['INSPEÇÃO 50 H', 'FILTRO\nHIDRÁULICO', 'ATERRAMENTO', 'BATERIA 2\n28 V CC', 'ÓLEO DO MOTOR\nVERIFIQUE O NÍVEL', 'NITROGÊNIO\n300 BAR', 'TORQUE 42 N·m', 'DRENO', 'EXTINTOR', 'ATUADOR DO ELEVON', 'FONTE EXTERNA\n115 V  400 Hz', 'APOIO DE MACACO', 'FLUIDO HIDRÁULICO\n210 BAR', 'SENSOR DE FOGO', 'OXIGÊNIO LÍQUIDO\nNÃO USE GRAXA', 'IÇAMENTO  M20'];
    if (topo) {
      portas.push([5.4, .72, 1.1, .5], [3.2, .72, .7, .42], [6.9, .66, .8, .46], [7.2, 2.9, .9, .7]); evita.push([7.95, 1.12, .66, .48], [-1.8, .71, 3.3, .5], [4.6, 3.42, 2.4, .62], [-2.5, 1.2, .9, .26], [2.65, 2.9, .4, 2.5], [6.35, 5.35, .8, 2.6]);
      for (let i = 0, k = 0; i < 90 && k < 30; i++) { const z = -4 + R() * 13, x = R() < .5 ? .2 + R() * 1.0 : 2.2 + R() * 1.4, w = .14 + R() * .3, l = .1 + R() * .18, n = portas.length; porta(z, x, w, l, .02 + R() * .04, R() < .3 ? 'rgba(90,92,94,.16)' : R() < .2 ? 'rgba(255,255,255,.1)' : null, w > .2 ? ROT[k % ROT.length] : null); k += portas.length > n; }
      for (let i = 0; i < 16; i++) { const x = [4.58, 5.5, 6.4, 7.3][i % 4], z = mist(tab(tLE, x) + .7, tab(tTE, x) - 1.5, R()), w = .15 + R() * .22; porta(z, x, w, .12 + R() * .12, .03, null); }
      for (let i = 0; i < 40; i++) { const z = -10 + R() * 19, x = .12 + R() * (z < -4 ? .4 : 1.2), r = .025 + R() * .025; porta(z, x, 2 * r, 2 * r, r); }
      for (const [z, x, s] of [[2.05, 1.55, 'METANO LÍQUIDO\n−162 °C'], [2.05, 1.28, 'OXIGÊNIO LÍQUIDO\nNÃO USE GRAXA']]) { porta(z, x, .19, .19, .095, 'rgba(200,60,20,.5)'); av(s, z + .24, x, .016); }
    } else {
      // barriga: portas do trem e do compartimento do canhão, com vedação de 8 mm
      const vao = (z0, z1, x0, x1) => { const p = x0 > 0 ? [[z0, x0], [z1, x0], [z1, x1], [z0, x1], [z0, x0]] : [[z0, 0], [z0, x1], [z1, x1], [z1, 0]]; P.poli(p, .008, TIPO.fresta); P.poli(x0 > 0 ? [[z0, (x0 + x1) / 2], [z1, (x0 + x1) / 2]] : [[z0, 0], [z1, 0]], .006, TIPO.fresta); gasta(p, .05, 'rgb(40,0,0)'); g.strokeStyle = '#050505'; g.lineWidth = .01; for (const s of [1]) { g.beginPath(); p.forEach(([z, x], i) => (i ? g.lineTo(z, x * s) : g.moveTo(z, x * s))); g.stroke(); } };
      vao(2.0, 4.7, .4, 1.5); vao(-8.7, -2.5, 0, .43); vao(-2.1, -.75, 0, .3);
      for (const [z, x] of [[-9.4, .2], [-.3, .55], [1.2, .3], [5.3, .5], [6.6, 1.0], [7.6, 2.9], [3.1, 2.9], [5.4, 5.1], [6.8, 6.3]]) { P.ret(z, x, .2, .16, .03, .003, TIPO.fresta); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) P.ponto(z + a * .083, x + b * .063, .005, TIPO.parafuso); }
      const cl = '#c9c6bd'; av('TREM PRINCIPAL\nNÃO EMPURRE', 3.35, .68, .03, cl); av('COMPARTIMENTO DO CANHÃO\nDESARME ANTES DE ABRIR', -5.6, .24, .026, '#d8492a'); av('PONTO DE IÇAMENTO', 5.3, .66, .022, cl); av('DRENO DE COMBUSTÍVEL', 6.6, 1.15, .02, cl); av('APOIO DE MACACO', 1.2, .46, .022, cl); av('PERIGO  JATO', 9.2, 2.9, .07, '#d8492a', { giro: 1 }); av('CRC-0417', -9.4, .34, .03, cl);
    }
    if (topo) {
      // grelhas de ventilação e manta escura entre os motores
      for (const [z, x, w, l] of portas.slice(0, 4)) {
        const n = Math.round((w - .06) / .032), zs = Array.from({ length: n }, (_, i) => z - w / 2 + .03 + (i + .5) * (w - .06) / n);
        for (const s of esp) { g.fillStyle = '#2c2e31'; arred(g, z - w / 2, x * s - l / 2, w, l, .05); g.fill(); h.fillStyle = 'rgb(118,112,130)'; arred(h, z - w / 2, x * s - l / 2, w, l, .05); h.fill(); for (const zc of zs) { g.fillStyle = '#08090a'; g.fillRect(zc - .0075, x * s - l / 2 + .035, .015, l - .07); h.fillStyle = 'rgb(60,205,0)'; h.fillRect(zc - .0075, x * s - l / 2 + .035, .015, l - .07); }
          P.ret(z, x * s, w, l, .05, .0024, TIPO.junta); for (const zc of zs) P.poli([[zc, x * s - l / 2 + .035], [zc, x * s + l / 2 - .035]], .0148, TIPO.fresta); for (let i = 0; i <= Math.round(w / .09); i++) for (const t of [-1, 1]) P.ponto(z - w / 2 + .02 + (w - .04) * i / Math.round(w / .09), x * s + t * (l / 2 - .015), .0042, TIPO.parafuso);
          const gr = dg.createLinearGradient(z + w * .3, 0, z + w / 2 + 1.1, 0); gr.addColorStop(0, 'rgb(0,90,0)'); gr.addColorStop(1, 'rgb(0,0,0)'); dg.fillStyle = gr; dg.fillRect(z + w * .3, x * s - l * .46, w * .2 + 1.1, l * .92); }
      }
      // tomadas de ar NACA, com a largura crescendo da ponta para o lábio
      const NACA = [.083, .158, .236, .312, .388, .466, .614, .766, .916, .996, 1];
      for (const [z, x, c, b] of [[1.75, 2.42, .34, .14], [1.75, 3.4, .34, .14], [-.75, .24, .3, .12], [5.9, 3.55, .4, .16], [8.2, .5, .34, .13]]) for (const s of esp) {
        const p = [...NACA.map((k, i) => [z + (i / 10 - .5) * c, x * s + k * b / 2]), ...NACA.map((k, i) => [z + (.5 - i / 10) * c, x * s - NACA[10 - i] * b / 2])], gr = g.createLinearGradient(z - c / 2, 0, z + c / 2, 0); gr.addColorStop(0, 'rgba(10,10,12,.05)'); gr.addColorStop(.55, 'rgba(8,8,10,.6)'); gr.addColorStop(1, 'rgba(3,3,4,.99)');
        g.fillStyle = gr; g.beginPath(); p.forEach(([a, d], i) => (i ? g.lineTo(a, d) : g.moveTo(a, d))); g.closePath(); g.fill(); P.poli([...p, p[0]], .0032, TIPO.junta, true); P.poli([[z + c / 2 + .004, x * s - b / 2], [z + c / 2 + .004, x * s + b / 2]], .006, TIPO.vedante); portas.push([z, x, c, b]);
      }
      // passadiço antiderrapante e contornos
      for (const s of esp) { const y0 = s > 0 ? .5 : -.5 - .42; g.fillStyle = 'rgba(58,59,61,.5)'; g.fillRect(-3.4, y0, 3.2, .42); h.fillStyle = 'rgba(128,226,0,.9)'; h.fillRect(-3.4, y0, 3.2, .42); g.strokeStyle = 'rgba(20,20,22,.85)'; g.lineWidth = .02; g.strokeRect(-3.4, y0, 3.2, .42); }
      // desgaste: manchas de sol, escorridos no sentido do vento, óleo e lascas de tinta com metal à mostra
      for (let i = 0; i < 260; i++) { const z = -11 + R() * 22, x = (R() - .5) * 2 * X(z), r = .3 + R() * 1.3, gr = g.createRadialGradient(z, x, 0, z, x, r), cl = R() < .5; gr.addColorStop(0, cl ? 'rgba(214,204,188,.03)' : 'rgba(40,36,34,.06)'); gr.addColorStop(1, 'rgba(120,115,110,0)'); g.fillStyle = gr; g.fillRect(z - r, x - r, 2 * r, 2 * r); }
      // escorridos: nascem numa junta e afinam no sentido do vento
      const TOM = ['34,28,24', '34,28,24', '34,28,24', '58,42,28', '206,200,190', '84,58,34'];
      for (let i = 0; i < 3000; i++) { const asa = R() < .4, x = (asa ? 4.1 + R() * 4.3 : R() * 4.0) * (R() < .5 ? -1 : 1), ax = Math.abs(x), z0 = asa ? mist(tab(tLE, ax) + .2, tab(tTE, ax) - .1, R() < .5 ? [.02, .36, .62][Math.floor(R() * 3)] : R()) : (ax > 1.9 ? zN[Math.floor(R() * 10)] : zF[Math.floor(R() * 20)]) + (R() < .4 ? R() * .5 : 0), L = .12 + 1.9 * R() ** 2.6, w = .003 + .02 * R() ** 3, a = .05 + .2 * R() ** 2, c = TOM[Math.floor(R() * TOM.length)], d = (R() - .5) * w * 1.5; for (const [k, q] of [[1, 1], [2.4, .35]]) { const gr = g.createLinearGradient(z0, 0, z0 + L, 0); gr.addColorStop(0, `rgba(${c},0)`); gr.addColorStop(.05, `rgba(${c},${a * q})`); gr.addColorStop(.3, `rgba(${c},${a * q * .6})`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.beginPath(); g.moveTo(z0, x - w * k / 2); g.quadraticCurveTo(z0 + L * .4, x - w * k * .4, z0 + L, x + d); g.quadraticCurveTo(z0 + L * .4, x + w * k * .4, z0, x + w * k / 2); g.fill(); } }
      // desgaste: onde o vento e a equipe raspam, a tinta lasca (o recorte da lasca é feito no fragmento)
      const bq = [], bf = [], nz_ = []; for (let x = 4.0; x <= 8.56; x += .08) { bq.push([tab(tLE, x) + .012, x]); bf.push([tab(tTE, x) - .01, x]); } for (let z = -11.95; z < -8.6; z += .1) nz_.push([z, X(z) * .985]);
      for (const [lw, c] of [[.30, 9], [.15, 20], [.07, 40], [.03, 66]]) { const k = `rgb(${c},0,0)`; gasta(bq, lw, k); gasta([[.81, 1.95], [.81, 3.98]], lw * .9, k); gasta(nz_, lw * .6, k); if (lw < .1) { gasta(bf, lw, `rgb(${c * .55 | 0},0,0)`); gasta(el, lw, `rgb(${c * .5 | 0},0,0)`); } }
      dg.fillStyle = 'rgb(9,0,0)'; for (const s of esp) dg.fillRect(-3.4, s > 0 ? .5 : -.92, 3.2, .42); for (let i = 0; i < 60; i++) { const z = -3.4 + 3.2 * R(), x = (.5 + .42 * R()) * (R() < .5 ? -1 : 1), r = .06 + .16 * R(), gr = dg.createRadialGradient(z, x, 0, z, x, r); gr.addColorStop(0, 'rgb(16,14,0)'); gr.addColorStop(1, 'rgb(0,0,0)'); dg.fillStyle = gr; dg.fillRect(z - r, x - r, 2 * r, 2 * r); }
      // fuligem dos jatos de manobra no nariz e do fim das naceles; calor perto dos bocais
      for (const s of esp) { for (const z of [-9.9, -9.66]) for (const x of [.34, .52]) { const gr = dg.createRadialGradient(z + .05, x * s, .02, z + .1, x * s, .3); gr.addColorStop(0, 'rgb(10,120,50)'); gr.addColorStop(1, 'rgb(0,0,0)'); dg.fillStyle = gr; dg.fillRect(z - .3, x * s - .4, .8, .8); }
        for (const [z0, z1, c] of [[8.5, 10.25, 'rgb(0,95,0)'], [9.15, 10.3, 'rgb(0,0,215)']]) { const gr = dg.createLinearGradient(z0, 0, z1, 0); gr.addColorStop(0, 'rgb(0,0,0)'); gr.addColorStop(1, c); dg.fillStyle = gr; dg.fillRect(z0, s > 0 ? 1.85 : -4.1, z1 - z0, 2.25); } }
      // berço escuro em volta da bolha, com parafusos
      const borda = (k, n) => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * 2 * PI, q = Math.cos(a); return [CAN.z + CAN.a * k * (q < 0 ? q : q / .92), CAN.b * k * Math.pow(Math.max(0, 1 - q * q), .42) * Math.sign(Math.sin(a) || 1)]; });
      const cheio = (c, k, cor) => { c.fillStyle = cor; c.beginPath(); for (const p of borda(k, 160)) c.lineTo(...p); c.fill(); }; cheio(g, 1.19, '#26282a'); cheio(h, 1.19, 'rgb(128,118,0)');
      { const p = borda(1.19, 160); P.poli(p, .0021, TIPO.junta, true); const q = borda(1.155, 900); let ac = 0; for (let i = 1; i < q.length; i++) { ac += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); if (ac > .06) { ac = 0; P.ponto(q[i][0], q[i][1], .0042, TIPO.parafuso); } } }
      // marcas e avisos: vetoriais, legíveis de perto (cada lado tem o texto virado para quem está em pé ao lado da nave)
      av('PT-CRC', 6.35, 5.35, .665, COR.branco, { giro: 1, peso: 700 }); av('CARCARÁ', 4.6, 3.42, .434, COR.preto, { peso: 700 }); av('PT-CRC', -2.5, 1.2, .18, COR.preto, { peso: 700 });
      for (const z of [1.9, 5.2, 8.0]) av('NÃO PISE', z, 4.42, .055, '#d9d5cb'); av('PISE AQUI', -3.0, .71, .06, '#d9d5cb'); av('NÃO PISE', 9.3, 5.6, .04, '#d9d5cb');
      av('PERIGO  JATO', 9.45, 2.9, .08, '#c8280e', { giro: 1, peso: 700 }); av('PERIGO  ENTRADA DE AR', 1.12, 2.9, .07, '#c8280e', { giro: 1, peso: 700 });
      const tri = (g) => { g.fillStyle = '#c8280e'; g.beginPath(); g.moveTo(.5, .06); g.lineTo(.97, .92); g.lineTo(.03, .92); g.fill(); g.fillStyle = '#efeae0'; g.beginPath(); g.moveTo(.5, .24); g.lineTo(.83, .84); g.lineTo(.17, .84); g.fill(); g.fillStyle = '#1b1b1c'; g.fillRect(.465, .42, .07, .22); g.beginPath(); g.ellipse(.5, .73, .045, .045, 0, 0, 7); g.fill(); };
      for (const x of [2.25, 3.55]) av('', 1.12, x, .1, '#000', { giro: 1, fig: tri, w: .13, h: .115 });
      // resgate: seta, quadro e instrução; tomada estática com os quatro furos
      av('RESGATE', -4.95, 1.02, .06, '#c8280e', { peso: 700 }); av('ABRA A TAMPA E PUXE\nA ALÇA 2 m PARA EJETAR A BOLHA', -4.95, 1.145, .016, '#c8280e'); av('', -5.28, 1.02, .1, '#000', { w: .13, h: .1, fig: (g) => { g.fillStyle = '#c8280e'; g.beginPath(); g.moveTo(.98, .5); g.lineTo(.45, .05); g.lineTo(.45, .34); g.lineTo(.02, .34); g.lineTo(.02, .66); g.lineTo(.45, .66); g.lineTo(.45, .95); g.fill(); } });
      av('TOMADA ESTÁTICA\nNÃO OBSTRUA', -8.6, .86, .018, '#f4efe6'); for (const s of esp) { P.ret(-8.82, s * .86, .09, .09, .045, .0012, TIPO.junta); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) P.ponto(-8.82 + a * .012, s * .86 + b * .012, .0022, TIPO.furo); }
      av('ATERRE A AERONAVE\nANTES DE ABASTECER', 2.3, 1.05, .016); av('PERIGO\nJATO DE MANOBRA', -9.35, .52, .018, '#1c1c1e');
      for (const s of esp) { g.fillStyle = '#c8280e'; for (const z of [.95, 9.62]) { g.fillRect(z, s > 0 ? XN - 1 : -XN - 1, .045, 2); } }
      // bandeira
      av('', 7.95, 1.12, .42, '#000', { w: .6, h: .42, fig: (g) => { g.fillStyle = '#0a7a3b'; g.fillRect(0, 0, 1, 1); g.fillStyle = '#f3c614'; g.beginPath(); g.moveTo(.085, .5); g.lineTo(.5, .12); g.lineTo(.915, .5); g.lineTo(.5, .88); g.fill(); g.fillStyle = '#17357f'; g.beginPath(); g.ellipse(.5, .5, .175, .25, 0, 0, 7); g.fill(); g.strokeStyle = '#eef0ee'; g.lineWidth = .035; g.save(); g.clip(); g.beginPath(); g.ellipse(.42, .86, .36, .46, 0, 3.6, 6.0); g.stroke(); g.restore(); } });
    }
    // some com chapas e rebites que passariam por baixo das tampas
    const dentro = (z, x, m) => portas.some(([a, b, c, d]) => Math.abs(z - a) < c / 2 + m && Math.abs(Math.abs(x) - b) < d / 2 + m);
    for (const [a, b, c, d] of portas) for (const s of lados) V.lin = V.lin.flatMap((l) => { const [z0, x0, z1, x1] = l, dz = z1 - z0, dx = x1 - x0; let t0 = 0, t1 = 1; for (const [p, q] of [[-dz, z0 - (a - c / 2)], [dz, a + c / 2 - z0], [-dx, x0 - (b * s - d / 2)], [dx, b * s + d / 2 - x0]]) { if (Math.abs(p) < 1e-9) { if (q < 0) return [l]; } else if (p < 0) t0 = Math.max(t0, q / p); else t1 = Math.min(t1, q / p); } if (t0 >= t1) return [l]; const o = []; if (t0 > .001) o.push([z0, x0, z0 + dz * t0, x0 + dx * t0, ...l.slice(4)]); if (t1 < .999) o.push([z0 + dz * t1, x0 + dx * t1, z1, x1, ...l.slice(4)]); return o; });
    V.reb = V.reb.filter(([z, x]) => !dentro(z, x, .005)); for (const k of ['lin', 'reb', 'dec']) V[k].push(...P[k]);
    g.restore(); h.restore(); dg.restore();
  }
  return [c1, c2, c3, c4, tr];
}
function pintaAleta() {
  const [c1, g] = tela(4096, 2503), [c2, h] = tela(4096, 2503), [c3, ch] = tela(2048, 2048), [c4, dg] = tela(1024, 1024), k = 4096 / 5.4, R = semente(3), Q = semente(72), T = new Tracos();
  ch.setTransform(2048 / 5.4, 0, 0, -2048 / 3.3, -5.2 * 2048 / 5.4, 2048 + .6 * 2048 / 3.3); dg.setTransform(1024 / 5.4, 0, 0, -1024 / 3.3, -5.2 * 1024 / 5.4, 1024 + .6 * 1024 / 3.3); dg.fillStyle = 'rgb(8,0,0)'; dg.fillRect(5, 0, 6, 5); dg.globalCompositeOperation = 'lighter'; dg.lineCap = 'round';
  for (const c of [g, h]) c.setTransform(k, 0, 0, -k, -5.2 * k, 2503 + .6 * k);   // z → x, y → cima (textura com flipY)
  g.fillStyle = COR.branco; g.fillRect(5, 0, 6, 5); h.fillStyle = 'rgb(128,104,0)'; h.fillRect(5, 0, 6, 5);
  g.fillStyle = COR.preto; g.beginPath(); g.moveTo(5, 2.55); g.lineTo(11, 3.1); g.lineTo(11, 5); g.lineTo(5, 5); g.fill();
  g.fillStyle = COR.laranja; g.beginPath(); g.moveTo(5, 2.3); g.lineTo(11, 2.85); g.lineTo(11, 3.05); g.lineTo(5, 2.5); g.fill();
  for (let i = 0; i < 4; i++) { g.fillStyle = COR.preto; g.beginPath(); const y = 1.0 + i * .3; g.moveTo(8.9, y); g.lineTo(11, y + .19); g.lineTo(11, y + .32); g.lineTo(9.05, y + .13); g.fill(); }
  // colunas (nervuras inclinadas) e fileiras de chapas; a junta e os rebites são vetoriais
  const NV = [[5.0, 7.85], [5.75, 8.5], [7.0, 9.05], [8.2, 9.5], [9.2, 9.75]], YS = [.7, 1.1, 1.65, 2.2, 2.85, 3.35, 3.7], em = ([a, b], y) => a + (b - a) * (y - .7) / 2.9;
  for (let i = 0; i < NV.length - 1; i++) for (let j = 0; j < YS.length - 1; j++) { ch.fillStyle = `rgb(${Q() * 256 | 0},${Q() * 256 | 0},${Q() * 256 | 0})`; ch.beginPath(); for (const [a, b] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]) ch.lineTo(em(NV[a], YS[b]), YS[b]); ch.fill(); }
  const l = (z0, y0, z1, y1, w = .009, e = 34) => { const L = Math.hypot(z1 - z0, y1 - y0), nz = -(y1 - y0) / L * .014, ny = (z1 - z0) / L * .014; g.strokeStyle = 'rgba(24,21,18,.05)'; g.lineWidth = .03; g.beginPath(); g.moveTo(z0, y0); g.lineTo(z1, y1); g.stroke(); h.strokeStyle = `rgba(${e},150,0,.28)`; h.lineWidth = Math.min(w, .012); h.beginPath(); h.moveTo(z0, y0); h.lineTo(z1, y1); h.stroke(); T.poli([[z0, y0], [z1, y1]], w > .02 ? .009 : .0021, w > .02 ? TIPO.fresta : TIPO.junta); if (w < .02) for (const s of [-1, 1]) T.fila(z0 + nz * s, y0 + ny * s, z1 + nz * s, y1 + ny * s, .026, .0024); dg.strokeStyle = 'rgb(10,0,0)'; dg.lineWidth = .03; dg.beginPath(); dg.moveTo(z0, y0); dg.lineTo(z1, y1); dg.stroke(); };
  for (const y of YS.slice(1, 6)) l(em([5.3, 8.15], y) + .02, y, 9.35, y); for (const n of NV.slice(1, 4)) l(em(n, .7), .7, em(n, 3.6), 3.6); l(9.2, .95, 9.75, 3.35, .03, 0); l(9.2, .95, 10.4, .95, .03, 0); l(9.75, 3.35, 10.6, 3.35, .03, 0);
  for (const [z, y, w, a, s] of [[7.35, 1.36, .3, .2, 'SERVO DO LEME'], [8.55, 1.9, .26, .18, 'INSPEÇÃO 50 H'], [8.05, 2.5, .24, .16, ''], [8.85, 1.36, .22, .16, 'DRENO'], [8.9, 3.08, .3, .14, 'LUZ DE POSIÇÃO']]) { T.lin = T.lin.filter(([p, q, r, t]) => !(Math.abs((p + r) / 2 - z) < w / 2 && Math.abs((q + t) / 2 - y) < a / 2)); T.reb = T.reb.filter(([p, q]) => Math.abs(p - z) > w / 2 + .006 || Math.abs(q - y) > a / 2 + .006); T.ret(z, y, w, a, .03, .0019); const n = Math.round(w / .06), m = Math.round(a / .06); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) if (!i || !j || i === n || j === m) T.ponto(z - w / 2 + .018 + (w - .036) * i / n, y - a / 2 + .018 + (a - .036) * j / m, .0042, TIPO.parafuso); if (s) T.aviso(s, z, y, .015); }
  for (const [lw, c] of [[.24, 9], [.12, 20], [.06, 40], [.028, 66]]) { dg.strokeStyle = `rgb(${c},0,0)`; dg.lineWidth = lw; dg.beginPath(); dg.moveTo(5.2, .62); dg.lineTo(8.15, 3.67); dg.lineTo(10.35, 3.67); dg.stroke(); } for (let i = 0; i < 60; i++) { const z = 6 + R() * 3.6, y = .8 + R() * 2.7, L = .2 + R(), gr = g.createLinearGradient(z, 0, z + L, 0), w = .004 + .012 * R(); gr.addColorStop(0, 'rgba(34,28,24,0)'); gr.addColorStop(.07, `rgba(34,28,24,${.04 + .1 * R()})`); gr.addColorStop(1, 'rgba(34,28,24,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(z, y - w); g.lineTo(z + L, y); g.lineTo(z, y + w); g.fill(); }
  T.aviso('CRC', 7.95, 1.62 + .1, .434, 0, COR.preto, { peso: 700 }); T.aviso('FORÇA DE EXPLORAÇÃO', 7.95, 1.24, .064, 0, COR.preto); T.aviso('NÃO EMPURRE', 9.95, 1.25, .03, 0, COR.preto);
  return [c1, c2, c3, c4, T];
}

// ---------------- cozimento na GPU: cor final com sujeira + normal/rugosidade/metal empacotados
const F_COZE = `precision highp float; uniform sampler2D tC,tH,tI,tA; uniform vec2 px; uniform float modo,forca,vt; in vec2 vUv; out vec4 o;
float H(vec2 p){ return texture(tH,p).r; }
float n21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(n21(i),n21(i+vec2(1,0)),f.x),mix(n21(i+vec2(0,1)),n21(i+vec2(1,1)),f.x),f.y); }
void main(){
  vec4 c=texture(tC,vUv), h=texture(tH,vUv); bool baixo=vUv.y>vt; vec2 m=vec2(vUv.x*24.6,baixo?(vUv.y-vt)/(1.-vt)*8.6:vUv.y/vt*17.2);
  float imp=texture(tI,m*.23).r, imp2=texture(tI,m*.071+.37).r, arr=texture(tA,m*.31).r;
  // telhas térmicas na barriga
    // telhas térmicas: preto quase uniforme, com algumas trocadas (mais claras) e folga fina
    float junta=0.,tom=0.; if(baixo){ vec2 q=m/.2; q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q); junta=1.-smoothstep(.006,.02,min(min(f.x,1.-f.x),min(f.y,1.-f.y))); tom=n21(floor(q)); }
  if(modo<.5){
    float oc=clamp((.5-textureLod(tH,vUv,2.5).r)*2.4,0.,1.)*.55+clamp((.5-textureLod(tH,vUv,5.).r)*3.,0.,1.)*.3;
    float ris=0.; for(int i=1;i<=28;i++){ float k=float(i); ris+=clamp(.42-texture(tH,vUv-vec2(k*k*px.x*1.1,0.)).r,0.,1.)*exp(-k*.09); } ris*=.35*smoothstep(.35,.85,vn(vec2(m.x*.8,m.y*38.))*.6+vn(vec2(m.x*2.6,m.y*95.))*.4);
    vec3 a=pow(c.rgb,vec3(2.2)); float l=dot(a,vec3(.33));
    a*=1.-oc*.8; a=mix(a,a*vec3(.42,.36,.3),clamp(ris*1.5+smoothstep(.55,.95,imp2)*.16+vn(vec2(m.x*.5,m.y*7.))*.1,0.,.75));
    float fuligem=smoothstep(8.4,12.2,m.x-12.3)*smoothstep(1.9,.5,abs(abs(m.y-8.6)-2.9))*(baixo?.0:1.); a*=1.-fuligem*.62*(.6+.4*vn(vec2(m.x*2.,m.y*20.)));
    a=mix(a,mix(a,vec3(.25),.35),smoothstep(.62,.8,arr)*.35);
    if(baixo){ a=(mix(vec3(.030,.030,.033),vec3(.066,.064,.062),tom*tom)+step(.965,tom)*vec3(.05))*(1.-junta*.45)+a*step(.35,max(c.r,max(c.g,c.b)))*.0; a*=.78+.5*imp2; a+=.04*smoothstep(.35,.9,vn(vec2(m.x*.6,m.y*14.)))*vec3(1.,.93,.85); }
    o=vec4(a,1.);
  } else {
    vec2 e=px*1.; float dx=(H(vUv+vec2(e.x,0))-H(vUv-vec2(e.x,0))), dy=(H(vUv+vec2(0,e.y))-H(vUv-vec2(0,e.y)));
    if(baixo){ vec2 q=(m)/.2; q.x+=.5*mod(floor(q.y),2.); vec2 t=vec2(n21(floor(q)+3.),n21(floor(q)+9.))-.5; dx+=t.x*.02; dy+=t.y*.02; }
    vec3 n=normalize(vec3(-dx*forca,-dy*forca,1.)); float r=h.g; if(baixo) r=.46+.36*tom; else if(r>.06) r=clamp(r+(imp-.5)*.34+(imp2-.5)*.2-smoothstep(.6,.8,arr)*.12,.16,1.);
    o=vec4(n.xy*.5+.5,r,h.b*(baixo?0.:1.)); }
}`;
export class Nave {
  // sombras: instância de Sombras; ambiente vem da cena
  static async cria(nuc, sombras) {
    const n = new Nave(); n.nuc = nuc; n.sombras = sombras;
    for (const [p, a] of [['600', 'SemiBold'], ['700', 'Bold']]) { const f = new FontFace('Barlow Condensed', `url(assets/fontes/BarlowCondensed-${a}.ttf)`, { weight: p }); await f.load(); (self.document?.fonts || self.fonts).add(f); }
    const [imp, arr, mAlb, mRug] = await Promise.all([
      textura('assets/acg/SurfaceImperfections003/SurfaceImperfections003_4K-JPG_Color.jpg', nuc), textura('assets/acg/Scratches004/Scratches004_4K-JPG_Color.jpg', nuc),
      textura('assets/acg/Metal046A/Metal046A_4K-JPG_Color.jpg', nuc, { srgb: true }), textura('assets/acg/Metal046A/Metal046A_4K-JPG_Roughness.jpg', nuc)]);
    n.det = { imp, arr, mAlb, mRug, micro: cozeMicro(nuc) };
    const coze = ([c1, c2], vt, forca) => {
      const mk = (c) => { const t = new THREE.CanvasTexture(c); t.flipY = vt > 1; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t; };
      const a = mk(c1), b = mk(c2), w = c1.width, h = c1.height, rs = [];
      for (const modo of [0, 1]) {
        const e = modo ? 2 : 1, rt = nuc.rt(w / e | 0, h / e | 0, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, colorSpace: modo ? THREE.NoColorSpace : THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.ClampToEdgeWrapping });   // relevo em metade do lado: o detalhe fino é vetorial
        rt.texture.anisotropy = nuc.anis;
        const m = passeMat(F_COZE, { tC: u(a), tH: u(b), tI: u(imp), tA: u(arr), px: u(new THREE.Vector2(e / w, e / h)), modo: u(modo), forca: u(forca), vt: u(vt) }); nuc.passe(m, rt); m.dispose(); rs.push(rt.texture);
      }
      a.dispose(); b.dispose(); return rs;
    };
    const pc = pintaCasco(), pa = pintaAleta(), casc = coze(pc, VT, 2.2), alet = coze(pa, 2, 2);
    const capo = capoNacele(), desl = (g, x) => g.clone().translate(x, YN, 0), malhas = n.gCasco = [casco(true), casco(false)];
    n.vet = [cozeVetores(nuc, [{ tr: pc[4].cima, at: [1 / 24.6, VT / 17.2, .5, VT / 2], fx: [0, VT] }, { tr: pc[4].baixo, at: [1 / 24.6, (1 - VT) / 8.6, .5, VT], fx: [VT, 1] }], pc[2]), cozeVetores(nuc, [{ tr: pa[4], at: [1 / 5.4, 1 / 3.3, -5.2 / 5.4, -.6 / 3.3], fx: [0, 1] }], pa[2], true, 2048)];
    n.aux = [cozeAux(nuc, [...malhas, ...[-1, 1].flatMap((s) => [desl(capo, s * XN), ...aleta(s).slice(0, 3)])], pc[3], VT), cozeAux(nuc, null, pa[3])];
    n.monta(casc, alet);
    return n;
  }

  monta([cC, cN], [aC, aN]) {
    const g = this.grupo = new THREE.Group(), so = this.sombras, d = this.det, add = (geo, mat, pai = g) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; pai.add(m); return m; };
    this.uni = { uJatoC: u(new THREE.Vector3(1, .42, .14)), uLamp: u(0), uGlow: u(0), uAb: u(.3), uCarga: u(0), uCalor: u(0), tCal: u(null), uPlM: u(new THREE.Matrix4()), uTn: u(0), uSoloD: u(new THREE.Vector3()), uSoloA: u(new THREE.Vector4()) };
    // Aquecimento de reentrada (38 graus de ataque): fluxo de calor de placa plana, q ∝ seno do ângulo com o ar / √(caminho já corrido), temperatura ∝ q^¼ e brilho pela lei de Planck
    const BRASA = `uniform sampler2D tCal; uniform mat4 uPlM; float rB(vec2 p){ vec2 i=floor(p),f=fract(p); f*=f*(3.-2.*f); vec4 h=fract(sin(vec4(dot(i,vec2(41.3,289.1)),dot(i+vec2(1,0),vec2(41.3,289.1)),dot(i+vec2(0,1),vec2(41.3,289.1)),dot(i+1.,vec2(41.3,289.1))))*43758.5453); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); }
      vec3 brasa(vec3 luz,vec3 n,float telha){ if(uCalor<=0.) return luz; vec3 m=(uPlM*vec4(vPW,1.)).xyz; vec4 k=texture(tCal,m.xy*.5+.5); float s=dot(n,vec3(0.,-.616,-.788)), L=k.r, abr=smoothstep(1.1,.3,k.b-(m.z*2.-1.)*24.);
        vec2 al=vec2(vPO.y*.616+vPO.z*.788,vPO.y*.788-vPO.z*.616); float ris=rB(vec2(al.x*.55,al.y*9.+vPO.x*3.))*.6+rB(vec2(al.x*1.7+3.,al.y*31.+vPO.x*11.))*.4;   // riscos de fuligem no rumo do ar
        luz*=1.-.80*(1.-telha)*clamp(max(smoothstep(-.45,.25,s),exp(-L*.9)*.9)*(.55+.9*ris),0.,1.);
        float q=.31*pow(max(s,0.)/.616,1.5)/sqrt(L+.09)*abr, T=0.;
        if(telha>.5){ vec2 t=vec2(vPO.z+12.3,abs(vPO.x))/.2; t.x+=.5*mod(floor(t.y),2.); vec2 id=floor(t)+step(0.,vPO.x)*57., f=.1-abs(fract(t)-.5)*.2; float h=fract(sin(dot(id,vec2(12.9898,78.233)))*43758.5453), h2=fract(h*91.7), ed=min(f.x,f.y);
          float cu=smoothstep(8.,13.,L+3.*rB(vec2(vPO.x*1.3,vPO.z*.25))); for(int i=0;i<3;i++){ vec3 w=i==0?vec3(-.7,-7.4,.13):i==1?vec3(1.05,-3.1,.12):vec3(3.2,1.9,.10); float dz=vPO.z-w.y; if(dz>0.) cu=max(cu,smoothstep(.12,-.05,abs(vPO.x-w.x)-dz*w.z*(.85+.3*rB(vec2(dz*2.,w.x*9.))))*.8); }   // escoamento vira turbulento atrás de uma telha saltada: cunhas mais quentes
          q*=1.+1.1*cu; T=(h-.5)*34.+(h2>.975?-60.:0.)+15.*exp(-ed*110.)+(rB(vec2(vPO.x*14.,vPO.z*.8))-.5)*44.; }
        T+=2450.*pow(min(q,1.15)+.0015,.25); luz+=uCalor*105.*exp(vec3(7.486)-14388./(vec3(.62,.54,.46)*T))*vec3(1.,1.995,4.448); return luz; }`;
    const PACOTE = `uniform sampler2D tN; uniform float uCalor,uGlow; ${BRASA} uniform vec3 uJatoC;
      vec3 luzJato(vec3 p,vec3 n){ vec3 s=vec3(0); for(int i=0;i<2;i++) for(int k=0;k<3;k++){ vec3 l=vec3(i==0?-2.9:2.9,.02,12.2+float(k)*1.6)-p; float d2=dot(l,l); s+=max(dot(n,l)/sqrt(d2)*.85+.15,0.)/(d2+.6)*(1.-.28*float(k)); } return s*uJatoC*uGlow; }`;
    // pele: cor e relevo de 3 mm/px cozidos + detalhe em milímetro (pele.js), verniz próprio e luz devolvida pelo solo
    const pele = (map, nor, i, espelho, pre) => {
      const v = this.vet[i], m = remenda(new THREE.MeshPhysicalMaterial({ map, roughness: 1, metalness: 1, clearcoat: .6, clearcoatRoughness: .13, side: THREE.DoubleSide }), so, {
        chave: 'pele' + i, uniforms: { tN: u(nor), tVet: u(v.tVet), tAv: u(v.tAv), uDa: u(v.uDa), uDb: u(v.uDb), tMic: u(d.micro), tAux: u(this.aux[i]), tRis: u(d.arr), tSuj: u(d.imp), ...this.uni },
        cab: `#define ND ${v.ND}\n#define LADO ${v.LADO}.\n#define ESPELHO ${espelho}\n${G_PELE}${G_SOLO}${PACOTE}`,
        cor: `vec4 pk=texture(tN,vMapUv); float pR=pk.z,pM=pk.w; { vec3 nO=normalize(vNO); bool telha=false; ${pre} vec2 px=fwidth(vMapUv)*uEsc.xy; vec3 pC=nitido(map,vMapUv,diffuseColor.rgb,.003/max(max(px.x,px.y),1e-5)); detalhe(vMapUv,nO,telha,pC,pR,pM); diffuseColor.rgb=pC; }`,
        rug: 'roughnessFactor=clamp(pR,.05,1.); metalnessFactor=clamp(pM,0.,1.);',
        norm: '{ vec2 nn=pk.xy*2.-1.+pInc; normal=normalize(normal+pT*nn.x+pB*nn.y); }',
        emi: 'clearcoatNormal=normalize(clearcoatNormal+pT*(pIncV.x+pk.x-.5)+pB*(pIncV.y+pk.y-.5));',
        ao: 'reflectedLight.indirectDiffuse*=pAO; clearcoatSpecularIndirect*=computeSpecularOcclusion(saturate(dot(geometryClearcoatNormal,geometryViewDir)),pAO,material.clearcoatRoughness); reflectedLight.indirectSpecular*=computeSpecularOcclusion(saturate(dot(geometryNormal,geometryViewDir)),pAO,material.roughness);',
        depois: `outgoingLight+=diffuseColor.rgb*luzJato(vPO,normalize(vNO)*(gl_FrontFacing?1.:-1.))*9.; outgoingLight+=diffuseColor.rgb*(1.-metalnessFactor)*luzSolo(inverseTransformDirection(normal,viewMatrix),vPW)*pAO*.3183; outgoingLight=brasa(outgoingLight,normalize(vNO)*(gl_FrontFacing?1.:-1.),${i ? '0.' : `step(${VT},vMapUv.y)`});`,
      }), ob = m.onBeforeCompile; m.onBeforeCompile = (s) => { ob(s); s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=saturate(pVer);'); }; return m;
    };
    const mTop = pele(cC, cN, 0, 'vec2(1.,telha&&vPO.x>0.?-1.:1.)', `telha=vMapUv.y>${VT}; float sV=telha&&vPO.x<0.?-1.:1.; pH=clamp(vec2(-nO.z,-nO.x*sV)/((nO.y<0.?-1.:1.)*max(abs(nO.y),.22)),-4.,4.); uEsc=telha?vec4(24.6,${8.6 / (1 - VT)},12.3,${VT * 8.6 / (1 - VT)}):vec4(24.6,${17.2 / VT},12.3,8.6); pT=normalize(normalMatrix*vec3(0.,pH.x,1.)); pB=normalize(normalMatrix*vec3(sV,pH.y,0.));`);
    const mAl = pele(aC, aN, 1, 'vec2((vNO.x>0.)==gl_FrontFacing?-1.:1.,1.)', 'pH=clamp(-vec2(nO.z,nO.y)/((nO.x<0.?-1.:1.)*max(abs(nO.x),.22)),-4.,4.); uEsc=vec4(5.4,3.3,-5.2,-.6); pT=normalize(normalMatrix*vec3(pH.x,0.,1.)); pB=normalize(normalMatrix*vec3(pH.y,1.,0.));');
    for (const c of this.gCasco) add(c, mTop);
    // metal com textura 4K em projeção pelo eixo dominante (o fator médio .62 é o que a chapa antiga dava, para não mudar os tons já acertados)
    const metal = (cor, rug, met, o = {}) => remenda(new THREE.MeshStandardMaterial({ color: cor, roughness: rug, metalness: met, side: THREE.DoubleSide, ...(o.mat || {}) }), so, {
      chave: 'mt' + (o.chave || ''), uniforms: { tA: u(d.mAlb), tR: u(d.mRug), tM: u(d.micro), tI: u(d.imp), ...this.uni }, cab: `uniform sampler2D tA,tR,tM,tI; uniform float uGlow,uAb,uCarga,uTn,uCalor; uniform vec3 uJatoC; ${BRASA}${G_SOLO}${o.cab || ''}${o.painel ? ' float hP(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); } float cob(float s,float w,float f){ return clamp((min(s+f*.5,w)-max(s-f*.5,-w))/f,0.,1.); }' : ''}`,
      cor: `vec3 aN=abs(vNO); vec2 uvT=(aN.x>aN.y&&aN.x>aN.z)?vPO.zy:(aN.y>aN.z?vPO.zx:vPO.xy); { float l=dot(texture(tA,uvT*1.1).rgb,vec3(.33)); diffuseColor.rgb*=.62*mix(.86,1.14,smoothstep(.085,.13,l)); } ${o.painel ? `float gP=0.; { float r=length(vPO.xy), a=atan(vPO.y,vPO.x)/6.2831853+.5, qz=vPO.z/${o.painel}, an=floor(qz), na=4.+floor(hP(vec2(an,3.))*4.), qa=a*na+hP(vec2(an,7.)), lz=min(fract(qz),1.-fract(qz))*${o.painel}, la=min(fract(qa),1.-fract(qa))/na*6.2831853*r, f=max(max(length(dFdx(vPO)),length(dFdy(vPO))),1e-5), dm=min(lz,la), tom=hP(vec2(an,floor(qa))); gP=cob(dm,.0011,f); vec2 pa=vec2(lz-.015,(fract(a*6.2831853*r/.026)-.5)*.026), pb=vec2(la-.015,(fract(vPO.z/.026)-.5)*.026); float dr=min(la<.024?9.:length(pa),lz<.024?9.:length(pb)), pt=1.-smoothstep(.0022,.0055,f); diffuseColor.rgb*=(.90+.16*tom)*(1.-.24*exp(-dm*70.)*(.4+.6*texture(tI,uvT*.9).r))*(1.-.88*gP)*(1.-.5*cob(dr-.0024,.00022,f)*pt)*(1.+.12*(tom-.5)*clamp((.0024-dr)/f+.5,0.,1.)*pt); }` : ''}${o.cor || ''}`,
      rug: `roughnessFactor=clamp(roughnessFactor*(.65+2.13*texture(tR,uvT*1.1).g)+(texture(tI,uvT*.7).r-.5)*.2+texture(tM,uvT/.35).b*.10,.05,1.);`, emi: o.emi || '', depois: `outgoingLight+=diffuseColor.rgb*(1.-metalnessFactor)*luzSolo(inverseTransformDirection(normal,viewMatrix),vPW)*.25; outgoingLight=brasa(outgoingLight,normalize(vNO)*(gl_FrontFacing?1.:-1.),0.); ${o.depois || ''}`,
    });
    this.metal = metal;
    const escuro = metal('#4b4d50', .42, 1), claro = metal('#a9abad', .3, 1), preto = metal('#111214', .55, .2), laranja = metal('#d23c12', .38, 0), branco = metal('#cfcbc2', .42, 0);
    // bocal: metal azulado pelo calor
    const bocal = metal('#8d8a86', .36, 1, { chave: 'bocal', cor: `{ float z=(vPO.z-10.1)/1.57, r=length(vPO.xy); vec3 c=mix(vec3(.30,.29,.30),vec3(.42,.31,.20),smoothstep(.1,.45,z)); c=mix(c,vec3(.20,.20,.36),smoothstep(.45,.8,z)); c=mix(c,vec3(.12,.11,.11),smoothstep(.85,1.,z)); diffuseColor.rgb*=c*1.7; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.07,.06,.05),smoothstep(.2,.5,-dot(vNO.xy,vPO.xy)/r)); }`, emi: `{ float dentro=gl_FrontFacing?smoothstep(-.6,.5,-dot(vNO.xy,vPO.xy)/length(vPO.xy)):0., z=clamp((vPO.z-10.1)/1.57,0.,1.), ap=atan(vPO.y,vPO.x)*3.1831+.5, m=abs(fract(ap)-.5)*2., tom=fract(sin(floor(ap)*12.9898)*43758.5453);
      vec3 e=vec3(7.,2.2,.34)*exp(-z*5.)+vec3(1.1,.23,.02)*exp(-z*2.5); e*=(.65+.6*tom)*mix(1.,.4,smoothstep(.82,.98,m))*(1.-.22*smoothstep(.75,1.,sin(vPO.z*62.)*sin(m*9.+1.)));
      totalEmissiveRadiance+=dentro*dentro*e*uGlow*vec3(1.,.6+.4*uGlow,.35+.65*uGlow)*(1.+uJatoC.b/max(uJatoC.r,uJatoC.b)*vec3(-.35,.35,3.5)); }` });
    const capo = capoNacele(), turb = this.turbina = new Turbina(this.nuc, so, d);
    this.bocais = [];
    for (const s of [-1, 1]) {
      const n = new THREE.Group(); n.position.set(s * XN, YN, 0); g.add(n);
      add(capo, this.mCapo ??= metal('#dcd6cb', .36, 1, { chave: 'capo', painel: '.52' }), n); turb.monta(n);
      add(this.gFundo ??= torno([[.75, .0], [.75, .84]], 64), preto, n);
      add(junta([caixa(.34, .62, 2.1, -s * 1.02, .02, -.05, .04), caixa(.2, .3, .7, -s * 1.02, .02, -1.35, .06)]), preto, n);
      add(this.gRing ??= junta([torno([[-1.72, .952], [-1.72, .9615], [-1.5, .9695], [-1.5, .955]], 128)]), laranja, n);
      // bocal com abertura variável: duas malhas misturadas no vértice
      const g0 = this.gP0 ??= petalas(20, 0), g1 = this.gP1 ??= petalas(20, 1);
      if (!g0.attributes.aP1) { g0.setAttribute('aP1', g1.attributes.position); g0.setAttribute('aN1', g1.attributes.normal); }
      const ob = bocal.onBeforeCompile;
      if (!this.bocOk) { this.bocOk = 1; bocal.onBeforeCompile = (sh) => { ob(sh); sh.uniforms.uAb = this.uni.uAb; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aP1; attribute vec3 aN1; uniform float uAb;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=normalize(mix(objectNormal,aN1,uAb));').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=mix(transformed,aP1,uAb);'); }; }
      add(g0, bocal, n);
      // câmara: anéis do pós-combustor
      const bri = this.mBri ??= remenda(new THREE.MeshStandardMaterial({ color: '#1a1614', roughness: .7, metalness: .6, side: THREE.DoubleSide }), so, { chave: 'bri', uniforms: this.uni, cab: 'uniform float uGlow; uniform vec3 uJatoC;', emi: `{ float r=length(vPO.xy), a=atan(vPO.y,vPO.x), an=step(9.88,vPO.z)*step(r,.8), ha=min(abs(r-.24),min(abs(r-.5),abs(r-.72))), g=a*1.90986+.5, tom=fract(sin(floor(g-.5)*12.9898+floor(r*4.)*78.233)*43758.5453);
        vec3 e=r>.865?vec3(2.2,.56,.06)*(.55+.45*sin(vPO.z*80.))*step(dot(vNO.xy,vPO.xy)*(gl_FrontFacing?1.:-1.),0.):vec3(1.7,.38,.035)*(.25+.75*smoothstep(-.2,.7,sin(a*42.)))*(.4+.6*smoothstep(.2,.8,r));   // tubo e palhetas da turbina
        e=mix(e,mix(vec3(6.,2.1,.36)*(.45+.65*tom)*(.7+.3*sin(a*11.+r*30.)*sin(a*17.+2.))*mix(.18,1.,smoothstep(.02,.06,abs(fract(g)-.5)*r*.5236*2.)),vec3(1.1,.2,.02),smoothstep(.03,.055,ha)),an);   // anéis em brasa; hastes frias do combustível
        totalEmissiveRadiance+=e*uGlow*vec3(1.,.6+.4*uGlow,.35+.65*uGlow)*(1.+uJatoC.b/max(uJatoC.r,uJatoC.b)*vec3(-.35,.35,3.5)); }` });
      add(this.gCam ??= junta([torno([[9.7, .0], [9.7, .88]], 96), torno([[9.7, .19], [9.8, .16], [9.85, .1], [9.858, .0]], 48), torno([[9.96, .2], [9.9, .24], [9.96, .28]], 96), torno([[9.96, .455], [9.9, .5], [9.96, .545]], 96), torno([[9.96, .675], [9.9, .72], [9.96, .765]], 96), torno([[10.3, .88], [9.7, .89]], 96), ...Array.from({ length: 12 }, (_, i) => { const b = caixa(.028, .5, .05, 0, .48, 9.93); b.rotateZ(i / 12 * 2 * PI); return b; })]), bri, n);
      add(this.gAro ??= torno([[10.19, .87], [10.19, .95]], 96), escuro, n);
      // aletas
      { const [fa, fb, ft, fx] = aleta(s); add(fa, mAl); add(fb, mAl); add(ft, mAl); add(fx, this.mFaixa ??= remenda(new THREE.MeshStandardMaterial({ color: '#9aa277', roughness: .38, side: THREE.DoubleSide }), so, { chave: 'faixa' }));   // tira eletroluminescente: plástico claro de dia, luz própria no escuro
        // faixas luminosas de formação no nariz e na traseira
        for (const [z0, z1, k] of [[-9.0, -7.9, .8], [-3.9, -2.9, .86], [8.1, 9.3, .42]]) add(param(24, 1, (a, b) => { const z = mist(z0, z1, a), x = s * (k * Math.min(X(z), 1.9) + (b - .5) * .055); return [x, alt(x, z, true) + .004, z]; }), this.mFaixa); }
      add(cil(.05, .035, 7.7, 10.5, s * (XN + .06 + 1.02), .72 + 2.98), escuro); add(cil(.001, .05, 7.35, 7.7, s * (XN + .06 + 1.02), .72 + 2.98), laranja);
      // trilho de ponta de asa com bocais de controle
      const yp = alt(8.55, 7, true) - .03; add(junta([cil(.001, .115, 5.2, 5.75, s * 8.66, yp), cil(.115, .115, 5.75, 8.05, s * 8.66, yp), cil(.115, .06, 8.05, 8.45, s * 8.66, yp)]), branco);
      add(junta([...[5.95, 7.9].flatMap((z) => [0, 1, 2].map((i) => { const b = torno([[0, .02], [.05, .036], [.05, .042], [-.02, .042]], 24); b.rotateY(s * PI / 2 + 0); if (i) b.rotateZ(s * (i === 1 ? PI / 2 : -PI / 2)); b.translate(s * 8.66 + (i ? 0 : s * .1), yp + (i === 1 ? .1 : i === 2 ? -.1 : 0), z); return b; }))]), escuro);
      // atuadores dos elevons, sob a asa
      add(junta([4.9, 6.7].map((x) => { const b = torno([[-.75, .001], [-.5, .06], [0, .095], [.5, .06], [.8, .001]], 28); b.scale(1, .9, 1); b.translate(s * x, alt(x, tab(tTE, x) - 1, false) - .02, tab(tTE, x) - 1.0); return b; })), branco);
      // descarregadores de estática
      add(junta([5, 5.8, 6.6, 7.4].map((x) => cil(.006, .002, tab(tTE, x) - .05, tab(tTE, x) + .3, s * x, yref(x), 6))), preto);
      // bocais de controle no nariz
      const rcs = [-9.9, -9.66].flatMap((z) => [.34, .52].map((x) => [z, x])), anel = (z, x, r0, r1, h0, h1, n = 4) => param(40, n, (a, v) => { const t = a * 2 * PI, r = mist(r0, r1, v), px = x + Math.cos(t) * r, pz = z + Math.sin(t) * r; return [s * px, alt(px, pz, true) + .0015 + mist(h0, h1, v) + (n > 4 ? Math.sin(v * PI) * .005 : 0), pz]; }, s > 0);
      add(junta(rcs.map(([z, x]) => anel(z, x, .0005, .046, 0, 0))), this.mFuro ??= metal('#040404', .95, 0)); add(junta(rcs.map(([z, x]) => anel(z, x, .044, .056, 0, 0, 8))), escuro);
      // sondas e drenos
      add(junta([assenta(pitot(), s * .34, -10.55, true), assenta(palheta(), s * .74, -9.35, true), assenta(dreno(), s * .9, 5.2, false), assenta(dreno(), s * 2.9, 6.7, false)]), claro);
    }
    // sonda do nariz, antenas e luzes
    { const { vidro, moldura } = bolhaFora(); add(moldura, metal('#2c2e31', .5, 0));
      // película dourada: espelha o céu e deixa o interior escuro
      add(vidro, remenda(new THREE.MeshPhysicalMaterial({ color: '#8f6c33', metalness: 1, roughness: .035, clearcoat: 1, clearcoatRoughness: .015, side: THREE.DoubleSide }), so, { chave: 'vidro', uniforms: { tI: u(d.imp), ...this.uni }, cab: `uniform sampler2D tI; ${G_SOLO}`, cor: 'float sV=texture(tI,vPO.zx*.9).r; diffuseColor.rgb*=mix(.55,1.,smoothstep(0.,.35,vPO.y-.75));', rug: 'roughnessFactor=.03+.09*smoothstep(.5,.9,sV);' })); }
    add(junta([cil(.028, .02, -12.55, -11.7, 0, 0), cil(.012, .008, -13.2, -12.55, 0, 0)]), escuro);
    const lam = (z, h, c, y0, sg = 1) => param(8, 4, (s, v) => { const cc = c * (1 - v * .55); return [(1 - (2 * s - 1) ** 2) * .012 * (1 - v), y0 + sg * v * h, z + v * h * .45 + (s - .5) * cc]; });
    add(junta([lam(-2.35, .34, .3, 1.12), lam(2.6, .26, .26, 1.12), lam(-3.6, .3, .28, -.82, -1), lam(4.4, .26, .24, -.86, -1)]), preto);
    add(junta([param(24, 12, (a, b) => { const t = a * 2 * PI, p = b * PI / 2; return [Math.cos(t) * Math.cos(p) * .16, 1.13 + Math.sin(p) * .1, .6 + Math.sin(t) * Math.cos(p) * .3]; }, true), param(24, 12, (a, b) => { const t = a * 2 * PI, p = b * PI / 2; return [Math.cos(t) * Math.cos(p) * .2, 1.02 + Math.sin(p) * .14, 7.9 + Math.sin(t) * Math.cos(p) * .5]; }, true)]), branco);
    g.add(this.canhao = fazCanhao(this, { claro, escuro, preto, laranja }, add)); this.fazPortas(preto, add, g);
    // pontos de fogo e de luz, em coordenadas locais
    this.bocaL = new THREE.Vector3(-XN, YN, 11.6); this.bocaR = new THREE.Vector3(XN, YN, 11.6);
    this.luzes = [[-8.78, yref(8.6), 6.7, 'v'], [8.78, yref(8.6), 6.7, 'g'], [0, .32, 12.15, 'b'], [0, 1.27, .6, 'e'], [-4.32, alt(4.32, tab(tLE, 4.32) + .12, true) - .03, tab(tLE, 4.32) + .05, 'f'], [4.32, alt(4.32, tab(tLE, 4.32) + .12, true) - .03, tab(tLE, 4.32) + .05, 'f']];
    this.domos = this.luzes.map(([x, y, z, c]) => { const m = add(new THREE.SphereGeometry(1, 32, 20), new THREE.MeshBasicMaterial({ color: 0 })); m.position.set(x, y, z); m.scale.set(...(c === 'f' ? [.11, .075, .06] : c === 'e' ? [.07, .05, .1] : [.055, .055, .12])); m.userData.c = c; m.userData.k = new THREE.Vector3(); return m; });
  }

  fazPortas(preto, add, g) {
    // portas do compartimento
    this.portas = [-1, 1].map((s) => { const pv = new THREE.Group(); pv.position.set(s * .42, -.72, -5.6); g.add(pv); const m = add(param(20, 6, (u_, v) => [-s * v * .42, -.012 - .06 * Math.sin(v * PI / 2), (u_ - .5) * 6.2], s > 0), preto, pv); m.visible = true; pv.userData.s = s; return pv; });
  }

  // estado: empuxo 0..1.3 (ou função do tempo: aí a ventoinha ganha inércia), giro em rad/s para forçar a rotação (0 = parada), abertura do bocal 0..1, canhao 0..1, carga 0..1, calor 0..1
  // Luz que volta do solo para a barriga, por quadro. b: base da cena; tipo: chave de SOLO ou { cor, agua }; altura: m acima do solo
  // L = [ρ·(E·sen(elev) + π·céu) + espelho da água]/π, descontadas a sombra da própria nave e a luz de baixo que o ambiente já entrega
  solo(b, { tipo = 'mar', altura = 1e4, t = 0, forca = 1 } = {}) {
    const { cor, agua = 0 } = SOLO[tipo] || tipo, q = this.uni, el = Math.max(0, b.sol.y), F = 49 / (49 + altura * altura), E = b.dl.color.toArray(), ceu = b.amb.cima.toArray(), baixo = b.amb.baixo.toArray(), esp = agua * (.02 + .98 * (1 - el) ** 5), k = forca * Math.exp(-altura / 2500);
    q.uSoloD.value.fromArray(cor.map((c, i) => k * Math.max(-.7 * PI * baixo[i], (c * (1 - F * el ** 4) + esp) * E[i] * el + c * PI * ceu[i] * (1 - F) - PI * baixo[i]))); q.uSoloA.value.set(agua * Math.exp(-altura / 14), .55, t, 0);
  }
  estado({ t = 0, empuxo: comando = .5, giro = null, abertura = null, canhao = 0, carga = 0, calor = 0, luzes = 1, farol = 0, faixa = 1, modo = 0, tiro = -1 }) {
    const empuxo = typeof comando === 'function' ? comando(t) : comando;
    this.uni.uJatoC.value.set(mist(1, .55, modo), mist(.42, .62, modo), mist(.14, 1, modo)); this.mFaixa.emissive.setRGB(.24 * faixa, .48 * faixa, .2 * faixa);
    const ts = ((t % 1.25) + 1.25) % 1.25, pisca = (ts < .045 || (ts > .16 && ts < .2)) ? 1 : 0;
    for (const m of this.domos) { const c = m.userData.c, k = m.userData.k; c === 'v' ? k.set(26, 1.2, .7) : c === 'g' ? k.set(.8, 24, 5) : c === 'b' ? k.set(16, 15, 13) : c === 'e' ? k.set(46, 44, 42).multiplyScalar(pisca * 3) : k.set(60, 56, 48).multiplyScalar(farol * 2); k.multiplyScalar(luzes); m.material.color.setRGB(k.x + .02, k.y + .02, k.z + .02); }
    this.uni.uGlow.value = empuxo; this.uni.uAb.value = abertura ?? limita(.25 + empuxo * .6); this.uni.uCarga.value = carga; this.uni.uCalor.value = calor;
    this.turbina.estado(t, comando, giro);
    const k = suave(.22, .62, canhao); this.canhao.visible = canhao > .02; this.canhao.position.set(0, mist(-.05, -1.32, k), 0); this.canhao.userData.estado(k, suave5(.6, 1, canhao), -hB(-5) - this.canhao.position.y, tiro);
    for (const p of this.portas) { p.visible = canhao > .001; p.rotation.z = p.userData.s * suave(0, .35, canhao) * 1.75; }
  }
}
