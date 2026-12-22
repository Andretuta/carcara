// Carcará (PT-CRC): casco, motores, aletas e canhão feitos só com geometria do three.js e mapas de 8K pintados aqui.
import { THREE, passeMat, u, curva, limita, mist, suave, semente, textura } from './nucleo.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { remenda } from './sombra.js';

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
export function alt(x, z, cima) {
  const a = Math.abs(x), le = tab(tLE, a), te = Math.max(le + .01, tab(tTE, a)), c = limita((z - le) / (te - le));
  const esp = a < 1.7 ? .17 : mist(.27, .055, limita((a - 1.7) / 6.9));
  let y = esp * 2.5 * Math.pow(c, .72) * Math.pow(1 - c, .9); if (z > 10.2) y = .02;
  const w = wb(z), k = a / w; if (k < 1) { const b = cima ? hT(z) * Math.pow(1 - Math.pow(k, 2.3), .74) : hB(z) * Math.pow(1 - Math.pow(k, 3.4), .62); y = smax(y, b, .3); }
  if (z >= .8 && z <= 10.21) { const r = RN(z), d = a - XN; if (Math.abs(d) < r) y = smax(y, (cima ? YN : -YN) + Math.sqrt(r * r - d * d), .34); }
  if (cima) { const h = bolha(x, z); if (h > 0) y = y + h; y = y + .05 * Math.exp(-((x / .16) ** 2)) * suave(-4.4, -3.4, z) * (1 - suave(8, 10, z)); }
  return (cima ? y : -y) + yref(a);
}

function casco(cima, NZ = 760, NX = 520) {
  const zs = []; for (let i = 0; i <= NZ; i++) zs.push(-12 + 24.2 * i / NZ);
  zs.push(.785, .7999, .8001, 10.2, 10.215, 10.24); zs.sort((a, b) => a - b);
  const nz = zs.length, nx = NX + 1, P = new Float32Array(nz * nx * 3), N = new Float32Array(nz * nx * 3), U = new Float32Array(nz * nx * 2), I = new Uint32Array((nz - 1) * NX * 6);
  let p = 0, q = 0;
  for (let i = 0; i < nz; i++) {
    const z = zs[i], L = Math.max(.0005, X(z));
    for (let j = 0; j < nx; j++) {
      let s = j / NX * 2 - 1; s = Math.sign(s) * (1 - Math.pow(1 - Math.abs(s), 1.25)); const x = s * L;
      const y = alt(x, z, cima), e = .012, dx = (alt(Math.min(L, x + e), z, cima) - alt(Math.max(-L, x - e), z, cima)) / (Math.min(L, x + e) - Math.max(-L, x - e) + 1e-6);
      const dz = (alt(x, z + e, cima) - alt(x, z - e, cima)) / (2 * e), sg = cima ? 1 : -1, l = Math.hypot(dx, 1, dz);
      P.set([x, y, z], p); N.set([-dx / l * sg, sg / l, -dz / l * sg], p); p += 3;
      U[q++] = (z + 12.3) / 24.6; U[q++] = cima ? (x + 8.6) / 17.2 * VT : VT + Math.abs(x) / 8.6 * (1 - VT);
    }
  }
  let k = 0; for (let i = 0; i < nz - 1; i++) for (let j = 0; j < NX; j++) { const a = i * nx + j, b = a + nx; if (((zs[i + 1] > 10.2 && zs[i + 1] <= 10.24) || zs[i + 1] === .8001) && Math.abs(P[a * 3 + (zs[i + 1] === .8001 ? 3 * nx : 0)]) > 1.85) continue; if (cima) I.set([a, b, a + 1, b, b + 1, a + 1], k); else I.set([a, a + 1, b, b, a + 1, b + 1], k); k += 6; }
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

function entrada() {   // capô, duto e cone
  const capo = torno([[-1.98, .905], [-1.97, .93], [-1.9, .945], [-1.4, .965], [-.2, .985], [.95, .998]], 160);
  const duto = torno([[.5, .84], [-.2, .82], [-.9, .80], [-1.5, .845], [-1.9, .895], [-1.98, .905]], 128);
  const cone = torno([[-3.05, .001], [-3.0, .012], [-2.0, .36], [-1.75, .44], [-1.5, .49], [-1.15, .505], [-.6, .47], [.3, .36]], 128);
  return { capo, duto, cone };
}
function pas(n, r0, r1, z, corda, a0, a1, inc) {   // pás de ventoinha/estator
  const l = []; for (let i = 0; i < n; i++) { const t0 = i / n * 2 * PI; l.push(param(10, 6, (s, v) => { const r = mist(r0, r1, s), tw = mist(a0, a1, s), c = (v - .5) * corda * mist(1, 1.25, s), bow = Math.sin(v * PI) * .012, t = t0 + (c * Math.sin(tw) + bow) / r + inc * s; return [Math.cos(t) * r, Math.sin(t) * r, z + c * Math.cos(tw)]; })); } return junta(l);
}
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
  g.fillStyle = COR.branco; g.fillRect(0, 0, 8192, 8192); h.fillStyle = 'rgb(128,104,0)'; h.fillRect(0, 0, 8192, 8192);
  const esp = [1, -1];
  for (const parte of ['cima', 'baixo']) {
    const topo = parte === 'cima';
    const modo = (c) => { if (topo) c.setTransform(S, 0, 0, S, 12.3 * S, 8.6 * S); else c.setTransform(S, 0, 0, (8192 - 5728) / 8.6, 12.3 * S, 5728); };
    for (const c of [g, h]) { c.resetTransform(); c.save(); c.beginPath(); topo ? c.rect(0, 0, 8192, 5728) : c.rect(0, 5728, 8192, 8192 - 5728); c.clip(); modo(c); }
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
    const cel = (zs, xs, a) => { for (let i = 0; i < zs.length - 1; i++) for (let j = 0; j < xs.length - 1; j++) for (const s of esp) { const v = (R() - .5) * a; g.fillStyle = v > 0 ? `rgba(255,250,240,${v})` : `rgba(20,24,32,${-v})`; const x0 = xs[j] * s, x1 = xs[j + 1] * s; g.fillRect(zs[i], Math.min(x0, x1), zs[i + 1] - zs[i], Math.abs(x1 - x0)); h.fillStyle = `rgba(128,${R() < .5 ? 60 : 160},0,.13)`; h.fillRect(zs[i], Math.min(x0, x1), zs[i + 1] - zs[i], Math.abs(x1 - x0)); } };
    if (topo) { cel(zF, xF, .16); cel(zN, xN, .16); }
    const traco = (pts, w = .009, esc = 34) => { for (const s of esp) for (const [lw, al] of [[.13, .035], [.06, .06], [.02, .34]]) { g.strokeStyle = `rgba(24,21,18,${al * (w < .007 ? .5 : .85)})`; g.lineWidth = Math.max(lw, w * 1.6); g.lineJoin = 'round'; g.beginPath(); pts.forEach(([z, x], i) => (i ? g.lineTo(z, x * s) : g.moveTo(z, x * s))); g.stroke(); } for (const s of esp) { h.strokeStyle = `rgb(${esc},150,0)`; h.lineWidth = w; h.beginPath(); pts.forEach(([z, x], i) => (i ? h.lineTo(z, x * s) : h.moveTo(z, x * s))); h.stroke(); } };
    const reb = (z0, x0, z1, x1, d = .042) => { const L = Math.hypot(z1 - z0, x1 - x0), n = Math.floor(L / d); for (const s of esp) for (let i = 1; i < n; i++) { const k = i / n; const cz = z0 + (z1 - z0) * k, cx = (x0 + (x1 - x0) * k) * s; g.fillStyle = 'rgba(20,18,16,.3)'; g.beginPath(); g.arc(cz + .004, cx, .0125, 0, 7); g.fill(); h.fillStyle = 'rgb(70,120,0)'; h.beginPath(); h.arc(cz, cx, .0095, 0, 7); h.fill(); h.fillStyle = 'rgb(140,90,60)'; h.beginPath(); h.arc(cz, cx, .006, 0, 7); h.fill(); } };
    const lin = (z0, x0, z1, x1, w, e) => { traco([[z0, x0], [z1, x1]], w, e); const L = Math.hypot(z1 - z0, x1 - x0), nz = -(x1 - x0) / L * .028, nx = (z1 - z0) / L * .028; reb(z0 + nz, x0 + nx, z1 + nz, x1 + nx); reb(z0 - nz, x0 - nx, z1 - nz, x1 - nx); };
    for (const z of zF) lin(z, 0, z, Math.min(1.88, X(z) - .02), .008);
    for (let j = 1; j < xF.length - 1; j++) lin(j < 2 ? -4.35 : -9.1 + j * 1.6, Math.min(xF[j], 2), 9.4, xF[j] * .86);
    for (const z of zN) lin(z, 1.9, z, 4.0);
    for (const x of [2.35, 3.45]) lin(.86, x, 9.72, x);
    for (const x of [4.12, 5.05, 5.95, 6.85, 7.75]) lin(tab(tLE, x) + .3, x, tab(tTE, x) - .02, x);
    const long = (d) => { const p = []; for (let x = 4.05; x <= 8.4; x += .1) p.push([tab(tLE, x) + d, x]); traco(p, .009, 40); for (let i = 1; i < p.length; i++) reb(p[i - 1][0] + .03, p[i - 1][1], p[i][0] + .03, p[i][1]); };
    long(.3);
    for (const k of [.36, .62]) { const p = []; for (let x = 4.05; x <= 8.4; x += .1) p.push([mist(tab(tLE, x), tab(tTE, x), k), x]); traco(p, .008, 46); for (let i = 1; i < p.length; i++) reb(p[i - 1][0] + .03, p[i - 1][1], p[i][0] + .03, p[i][1]); }
    // subpainéis miúdos por divisão recursiva: cada chapa com tom, brilho e altura próprios
    const divide = (z0, z1, x0, x1, n) => {
      const a = z1 - z0, b = x1 - x0; if (n > 0 && (a > .34 || b > .26) && R() < .93) { if (a / 1.3 > b) { const m = mist(z0, z1, .32 + R() * .36); divide(z0, m, x0, x1, n - 1); divide(m, z1, x0, x1, n - 1); } else { const m = mist(x0, x1, .32 + R() * .36); divide(z0, z1, x0, m, n - 1); divide(z0, z1, m, x1, n - 1); } return; }
      const v = (R() - .5) * .2, alto = R(), br = R(); for (const s of esp) { const y0 = Math.min(x0 * s, x1 * s); g.fillStyle = v > 0 ? `rgba(255,248,236,${v})` : `rgba(18,20,26,${-v})`; g.fillRect(z0, y0, a, b); h.fillStyle = `rgba(${alto < .3 ? 96 : alto > .82 ? 158 : 128},${br < .5 ? 62 : 176},0,.22)`; h.fillRect(z0, y0, a, b); }
      if (R() < .55) { traco([[z0, x0], [z1, x0]], .006, 58); traco([[z0, x0], [z0, x1]], .006, 58); }
      if (R() < .22 && a > .2 && b > .16) for (const s of esp) { h.fillStyle = 'rgb(66,60,170)'; for (const [u_, v_] of [[.03, .03], [a - .03, .03], [.03, b - .03], [a - .03, b - .03]]) { h.beginPath(); h.arc(z0 + u_, (x0 + v_) * s, .011, 0, 7); h.fill(); g.fillStyle = 'rgba(16,15,14,.55)'; g.beginPath(); g.arc(z0 + u_, (x0 + v_) * s, .012, 0, 7); g.fill(); } }
    };
    if (topo) { for (let i = 0; i < zF.length - 1; i++) if (zF[i] < -8.7 || zF[i] >= -4.4) divide(zF[i], zF[i + 1], .1, Math.min(1.82, X((zF[i] + zF[i + 1]) / 2) - .05), 4); for (let i = 0; i < zN.length - 1; i++) divide(zN[i], zN[i + 1], 1.95, 4.0, 5); for (let x = 4.15; x < 8.2; x += .8) { const za = tab(tLE, x + .4) + .75, zb = tab(tTE, x + .4) - 1.3; if (zb > za + .3) divide(za, zb, x, x + .8, 4); } }
    // elevons: frestas fundas
    const el = []; for (let x = 4.2; x <= 8.2; x += .1) el.push([tab(tTE, x) - 1.05 + (x - 4.2) * .09, x]); traco(el, .035, 0); for (const x of [4.2, 6.05, 6.09, 8.2]) traco([[tab(tTE, x) - 1.05 + (x - 4.2) * .09, x], [tab(tTE, x) + .1, x]], .03, 0);
    g.globalAlpha = .75; g.strokeStyle = '#0b0c0d'; for (const s of esp) { g.lineWidth = .03; g.beginPath(); el.forEach(([z, x], i) => (i ? g.lineTo(z, x * s) : g.moveTo(z, x * s))); g.stroke(); } g.globalAlpha = 1;
    // portas de inspeção
    const porta = (z, x, w, l, r = .03, cor) => { for (const s of esp) { const x0 = x * s - l / 2; if (cor) { g.fillStyle = cor; arred(g, z - w / 2, x0, w, l, r); g.fill(); } h.strokeStyle = 'rgb(30,150,0)'; h.lineWidth = .009; arred(h, z - w / 2, x0, w, l, r); h.stroke(); const n = Math.max(2, Math.round(w / .07)), m = Math.max(2, Math.round(l / .07)); h.fillStyle = 'rgb(70,60,160)'; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) if (!i || !j || i === n || j === m) { h.beginPath(); h.arc(z - w / 2 + .022 + (w - .044) * i / n, x0 + .022 + (l - .044) * j / m, .0085, 0, 7); h.fill(); } } };
    for (let i = 0; i < 46; i++) { const z = -4 + R() * 13, x = R() < .5 ? .2 + R() * 1.0 : 2.2 + R() * 1.4; porta(z, x, .16 + R() * .34, .12 + R() * .22, .02 + R() * .05, R() < .3 ? 'rgba(90,92,94,.22)' : R() < .2 ? 'rgba(255,255,255,.12)' : null); }
    for (let i = 0; i < 12; i++) { const x = [4.58, 5.5, 6.4, 7.3][i % 4], z = mist(tab(tLE, x) + .7, tab(tTE, x) - 1.5, R()); porta(z, x, .15 + R() * .3, .12 + R() * .2); }
    for (let i = 0; i < 34; i++) { const z = -10 + R() * 19, x = R() * (z < -4 ? .4 : 1.3); for (const s of esp) { h.strokeStyle = 'rgb(40,120,120)'; h.lineWidth = .007; h.beginPath(); h.arc(z, x * s, .025 + R() * .03, 0, 7); h.stroke(); } }
    if (topo) {
      // grelhas de ventilação e manta escura entre os motores
      for (const [z, x, w, l] of [[5.4, .72, 1.1, .5], [3.2, .72, .7, .42], [6.9, .66, .8, .46], [7.2, 2.9, .9, .7]]) for (const s of esp) { g.fillStyle = '#17181a'; arred(g, z - w / 2, x * s - l / 2, w, l, .05); g.fill(); h.fillStyle = 'rgb(60,170,40)'; arred(h, z - w / 2, x * s - l / 2, w, l, .05); h.fill(); const n = Math.round(w / .055); for (let i = 0; i < n; i++) { h.fillStyle = 'rgb(170,110,150)'; h.fillRect(z - w / 2 + .03 + i * .055, x * s - l / 2 + .03, .026, l - .06); g.fillStyle = '#3a3c3f'; g.fillRect(z - w / 2 + .03 + i * .055, x * s - l / 2 + .03, .022, l - .06); } }
      // faixa antiderrapante e contornos
      for (const s of esp) { g.strokeStyle = 'rgba(20,20,22,.85)'; g.lineWidth = .02; g.strokeRect(-3.4, s > 0 ? .5 : -.5 - .42, 3.2, .42); }
      // desgaste: manchas de sol, escorridos no sentido do vento, óleo e lascas de tinta com metal à mostra
      for (let i = 0; i < 260; i++) { const z = -11 + R() * 22, x = (R() - .5) * 2 * X(z), r = .3 + R() * 1.3, gr = g.createRadialGradient(z, x, 0, z, x, r), cl = R() < .5; gr.addColorStop(0, cl ? 'rgba(214,204,188,.035)' : 'rgba(40,36,34,.075)'); gr.addColorStop(1, 'rgba(120,115,110,0)'); g.fillStyle = gr; g.fillRect(z - r, x - r, 2 * r, 2 * r); }
      const TOM = ['34,28,24', '34,28,24', '34,28,24', '58,42,28', '206,200,190', '84,58,34'];
      for (let i = 0; i < 4200; i++) { const asa = R() < .42, x = (asa ? 4.1 + R() * 4.3 : R() * 4.0) * (R() < .5 ? -1 : 1), ax = Math.abs(x), z0 = asa ? mist(tab(tLE, ax) + .2, tab(tTE, ax) - .1, R()) : (ax > 1.9 ? .9 + R() * 8.8 : -10.5 + R() * 20), L = .15 + 2.2 * R() ** 2.4, w = .004 + .03 * R() ** 3, a = .1 + .3 * R() ** 2, c = TOM[Math.floor(R() * TOM.length)], gr = g.createLinearGradient(z0, 0, z0 + L, 0); gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(.12, `rgba(${c},${a * .8})`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(z0, x - w / 2, L, w); if (R() < .3) { h.fillStyle = 'rgba(128,40,0,.35)'; h.fillRect(z0, x - w / 2, L * .5, w); } }
      const lasca = (z, x, r) => { const n = 5 + Math.floor(R() * 5), p = Array.from({ length: n }, (_, i) => { const a = i / n * 6.283, q = r * (.45 + R() * .8); return [z + Math.cos(a) * q * 1.5, x + Math.sin(a) * q]; }), des = (c, e) => { c.beginPath(); p.forEach(([a, b], i) => { const u_ = z + (a - z) * e, v_ = x + (b - x) * e; i ? c.lineTo(u_, v_) : c.moveTo(u_, v_); }); c.closePath(); c.fill(); }; g.fillStyle = R() < .4 ? 'rgba(122,128,74,.9)' : 'rgba(60,58,55,.85)'; des(g, 1.35); g.fillStyle = '#a9aaab'; des(g, 1); h.fillStyle = 'rgb(84,88,235)'; des(h, 1.05); };
      for (const s of esp) {
        for (let i = 0; i < 900; i++) { const x = 4.05 + R() * 4.5; lasca(tab(tLE, x) + Math.abs(R() + R() - 1) * .11 + .015, x * s, .003 + .014 * R() ** 3); }        // bordo de ataque
        for (let i = 0; i < 420; i++) lasca(.83 + .16 * R() ** 2, s * (1.95 + R() * 2.05), .003 + .014 * R() ** 3);                                                       // lábio da nacele
        for (let i = 0; i < 120; i++) { const z = -11.6 + 2.4 * R(); lasca(z, s * X(z) * (.1 + .5 * R()), .003 + .011 * R() ** 3); }                                       // quina do nariz
        for (let i = 0; i < 520; i++) { const a = zF[1 + Math.floor(R() * (zF.length - 2))]; lasca(a + (R() - .5) * .03, s * R() * 1.7, .002 + .009 * R() ** 3); }          // juntas da fuselagem
        for (let i = 0; i < 420; i++) { const a = zN[Math.floor(R() * zN.length)]; lasca(a + (R() - .5) * .03, s * (1.95 + R() * 2), .002 + .009 * R() ** 3); }
        for (let i = 0; i < 360; i++) lasca(-3.4 + 3.2 * R(), s * (.5 + .42 * R()), .002 + .01 * R() ** 3);                                                                // onde a equipe pisa
        for (let i = 0; i < 520; i++) { const x = 4.2 + R() * 4; lasca(tab(tTE, x) - 1.05 + (x - 4.2) * .09 + (R() - .5) * .05, x * s, .002 + .01 * R() ** 3); }
      }
      // vidro da cabine: película dourada, moldura fina
      const el2 = (c, k, cor) => { c.fillStyle = cor; c.beginPath(); for (let i = 0; i <= 160; i++) { const a = i / 160 * 2 * PI, q = Math.cos(a), z = CAN.z + CAN.a * k * (q < 0 ? q : q / .92), w = CAN.b * k * Math.pow(Math.max(0, 1 - q * q), .42) * Math.sign(Math.sin(a)); c.lineTo(z, w); } c.fill(); };
      el2(g, 1.1, '#26282a'); el2(h, 1.1, 'rgb(150,90,120)'); el2(h, 1.03, 'rgb(20,120,0)'); el2(g, 1.0, '#6e5526'); el2(h, 1.0, 'rgb(128,9,255)');
      for (const [z0, w] of [[-7.62, .075], [-5.6, .1]]) { g.fillStyle = '#26282a'; g.fillRect(z0, -.7, w, 1.4); h.fillStyle = 'rgb(168,95,120)'; h.fillRect(z0, -.7, w, 1.4); }
      g.fillStyle = '#26282a'; g.fillRect(-5.6, -.03, 1.0, .06); h.fillStyle = 'rgb(168,95,120)'; h.fillRect(-5.6, -.03, 1.0, .06);
      // textos (visto de cima o eixo x sobe na tela, por isso o espelho)
      const txt = (z, x, s, tam, cor, rot = 0, f = '600', al = 'center') => { g.save(); g.translate(z, x); g.scale(1, -1); g.rotate(rot); g.scale(.01, .01); g.font = `${f} ${tam * 100}px "Barlow Condensed"`; g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = cor; g.fillText(s, 0, 0); g.restore(); };
      txt(6.35, 5.35, 'PT-CRC', .95, COR.branco, -PI / 2, '700'); txt(6.35, -5.35, 'PT-CRC', .95, COR.branco, -PI / 2, '700');
      txt(4.6, 3.42, 'CARCARÁ', .62, COR.preto, PI, '700'); txt(4.6, -3.42, 'CARCARÁ', .62, COR.preto, 0, '700'); txt(-2.5, 1.2, 'PT-CRC', .26, COR.preto, PI, '700'); txt(-2.5, -1.2, 'PT-CRC', .26, COR.preto, 0, '700');
      for (const s of esp) { for (const z of [1.9, 5.2, 8.0]) txt(z, s * 4.42, 'NÃO PISE', .085, '#d9d5cb', 0); txt(-3.15, s * .71, 'PISE AQUI', .1, '#1b1b1c', 0); txt(-8.75, s * .92, 'PERIGO  TOMADA ESTÁTICA', .05, '#f4efe6', 0); txt(-4.95, s * 1.12, 'RESGATE', .085, '#c8280e', 0, '700'); txt(9.45, s * 2.9, 'PERIGO  JATO', .12, '#c8280e', PI / 2, '700'); txt(1.12, s * 2.9, 'PERIGO  ENTRADA DE AR', .1, '#c8280e', PI / 2, '700'); }
      for (let i = 0; i < 40; i++) txt(-3 + R() * 12, (R() < .5 ? 1 : -1) * (R() * 1.3 + (R() < .5 ? 0 : 1.7)), ['ATERRAMENTO', 'LOX', 'CH4  LÍQUIDO', 'N2  300 BAR', 'IÇAMENTO', 'TORQUE 42 Nm', 'INSPEÇÃO 50 H', 'BAT 2'][Math.floor(R() * 8)], .042, 'rgba(25,26,28,.85)', 0);
      // setas e triângulos
      for (const s of esp) { g.fillStyle = '#c8280e'; g.beginPath(); g.moveTo(-4.62, s * 1.12); g.lineTo(-4.5, s * 1.07); g.lineTo(-4.5, s * 1.17); g.fill(); for (const z of [.95, 9.62]) { g.fillRect(z, s > 0 ? XN - 1 : -XN - 1, .045, 2); } }
      // bandeira
      for (const s of esp) { const z = 7.95, x = s * 1.12; g.fillStyle = '#0a7a3b'; g.fillRect(z - .3, x - .21, .6, .42); g.fillStyle = '#f3c614'; g.beginPath(); g.moveTo(z - .24, x); g.lineTo(z, x - .16); g.lineTo(z + .24, x); g.lineTo(z, x + .16); g.fill(); g.fillStyle = '#17357f'; g.beginPath(); g.arc(z, x, .1, 0, 7); g.fill(); }
    }
    g.restore(); h.restore();
  }
  return [c1, c2];
}
function pintaAleta(esp) {
  const [c1, g] = tela(4096, 2503), [c2, h] = tela(4096, 2503), k = 4096 / 5.4, R = semente(3);
  for (const c of [g, h]) c.setTransform(k, 0, 0, -k, -5.2 * k, 2503 + .6 * k);   // z → x, y → cima (textura com flipY)
  g.fillStyle = COR.branco; g.fillRect(5, 0, 6, 5); h.fillStyle = 'rgb(128,104,0)'; h.fillRect(5, 0, 6, 5);
  g.fillStyle = COR.preto; g.beginPath(); g.moveTo(5, 2.55); g.lineTo(11, 3.1); g.lineTo(11, 5); g.lineTo(5, 5); g.fill();
  g.fillStyle = COR.laranja; g.beginPath(); g.moveTo(5, 2.3); g.lineTo(11, 2.85); g.lineTo(11, 3.05); g.lineTo(5, 2.5); g.fill();
  for (let i = 0; i < 4; i++) { g.fillStyle = COR.preto; g.beginPath(); const y = 1.0 + i * .3; g.moveTo(8.9, y); g.lineTo(11, y + .19); g.lineTo(11, y + .32); g.lineTo(9.05, y + .13); g.fill(); }
  const l = (z0, y0, z1, y1, w = .009, e = 34) => { h.strokeStyle = `rgb(${e},150,0)`; h.lineWidth = w; h.beginPath(); h.moveTo(z0, y0); h.lineTo(z1, y1); h.stroke(); const L = Math.hypot(z1 - z0, y1 - y0), n = Math.floor(L / .042); for (let i = 1; i < n; i++) for (const s of [-1, 1]) { h.fillStyle = 'rgb(86,120,0)'; h.beginPath(); h.arc(z0 + (z1 - z0) * i / n - (y1 - y0) / L * .028 * s, y0 + (y1 - y0) * i / n + (z1 - z0) / L * .028 * s, .0075, 0, 7); h.fill(); } };
  for (const y of [1.1, 1.65, 2.2, 2.85, 3.35]) l(5.2, y, 9.35, y + .06); l(5.75, .7, 8.5, 3.6); l(7.0, .7, 9.05, 3.6); l(8.2, .7, 9.5, 3.6); l(9.2, .95, 9.75, 3.35, .03, 0); l(9.2, .95, 10.4, .95, .03, 0); l(9.75, 3.35, 10.6, 3.35, .03, 0);
  for (let i = 0; i < 14; i++) { const z = 6.6 + R() * 2.2, y = 1 + R() * 2; h.strokeStyle = 'rgb(30,150,0)'; h.lineWidth = .009; h.beginPath(); h.roundRect(z, y, .15 + R() * .25, .1 + R() * .14, .03); h.stroke(); }
  g.save(); g.translate(7.95, 1.62); g.scale(esp ? -.01 : .01, -.01); g.font = '700 62px "Barlow Condensed"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = COR.preto; g.fillText('CRC', 0, 0); g.font = '600 9px "Barlow Condensed"'; g.fillText('FORÇA DE EXPLORAÇÃO', 0, 36); g.restore();
  return [c1, c2];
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
  float junta=0.,tom=0.; if(baixo){ vec2 q=m/.2; q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q); junta=1.-smoothstep(.012,.03,min(min(f.x,1.-f.x),min(f.y,1.-f.y))); tom=n21(floor(q)); }
  if(modo<.5){
    float oc=clamp((.5-textureLod(tH,vUv,2.5).r)*2.4,0.,1.)*.55+clamp((.5-textureLod(tH,vUv,5.).r)*3.,0.,1.)*.3;
    float ris=0.; for(int i=1;i<=28;i++){ float k=float(i); ris+=clamp(.42-texture(tH,vUv-vec2(k*k*px.x*1.1,0.)).r,0.,1.)*exp(-k*.09); } ris*=.35*smoothstep(.35,.85,vn(vec2(m.x*.8,m.y*38.))*.6+vn(vec2(m.x*2.6,m.y*95.))*.4);
    vec3 a=pow(c.rgb,vec3(2.2)); float l=dot(a,vec3(.33));
    a*=1.-oc*.8; a=mix(a,a*vec3(.42,.36,.3),clamp(ris*1.5+smoothstep(.55,.95,imp2)*.16+vn(vec2(m.x*.5,m.y*7.))*.1,0.,.75));
    float fuligem=smoothstep(8.4,12.2,m.x-12.3)*smoothstep(1.9,.5,abs(abs(m.y-8.6)-2.9))*(baixo?.0:1.); a*=1.-fuligem*.62*(.6+.4*vn(vec2(m.x*2.,m.y*20.)));
    a=mix(a,mix(a,vec3(.25),.35),smoothstep(.62,.8,arr)*.35);
    if(baixo){ a=mix(vec3(.026,.026,.029),vec3(.105,.10,.095),tom*tom)*(1.-junta*.85)+step(.955,tom)*vec3(.09); a*=.72+.6*imp2; a+=.055*smoothstep(.35,.9,vn(vec2(m.x*.6,m.y*14.)))*vec3(1.,.93,.85); }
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
    const [imp, arr, mAlb, mNor, mRug] = await Promise.all([
      textura('assets/acg/SurfaceImperfections003/SurfaceImperfections003_4K-JPG_Color.jpg', nuc), textura('assets/acg/Scratches004/Scratches004_4K-JPG_Color.jpg', nuc),
      textura('assets/tex/metal_plate/diffuse.jpg', nuc, { srgb: true }), textura('assets/tex/metal_plate/nor_gl.jpg', nuc), textura('assets/tex/metal_plate/rough.jpg', nuc)]);
    n.det = { imp, arr, mAlb, mNor, mRug };
    const coze = ([c1, c2], vt, forca) => {
      const mk = (c) => { const t = new THREE.CanvasTexture(c); t.flipY = vt > 1; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t; };
      const a = mk(c1), b = mk(c2), w = c1.width, h = c1.height, rs = [];
      for (const modo of [0, 1]) {
        const rt = nuc.rt(w, h, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, colorSpace: modo ? THREE.NoColorSpace : THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.ClampToEdgeWrapping });
        rt.texture.anisotropy = nuc.anis;
        const m = passeMat(F_COZE, { tC: u(a), tH: u(b), tI: u(imp), tA: u(arr), px: u(new THREE.Vector2(1 / w, 1 / h)), modo: u(modo), forca: u(forca), vt: u(vt) }); nuc.passe(m, rt); m.dispose(); rs.push(rt.texture);
      }
      a.dispose(); b.dispose(); return rs;
    };
    const casc = coze(pintaCasco(), VT, 4.4), alet = [coze(pintaAleta(false), 2, 4), coze(pintaAleta(true), 2, 4)];
    n.monta(casc, alet);
    return n;
  }

  monta([cC, cN], [[aC, aN], [bC, bN]]) {
    const g = this.grupo = new THREE.Group(), so = this.sombras, d = this.det, add = (geo, mat, pai = g) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; pai.add(m); return m; };
    this.uni = { uJatoC: u(new THREE.Vector3(1, .42, .14)), uLamp: u(0), uGlow: u(0), uAb: u(.3), uCarga: u(0), uCalor: u(0), uTn: u(0) };
    const PACOTE = `uniform sampler2D tN; uniform float uCalor,uGlow; uniform vec3 uJatoC;
      vec3 luzJato(vec3 p,vec3 n){ vec3 s=vec3(0); for(int i=0;i<2;i++) for(int k=0;k<3;k++){ vec3 l=vec3(i==0?-2.9:2.9,.02,12.2+float(k)*1.6)-p; float d2=dot(l,l); s+=max(dot(n,l)/sqrt(d2)*.85+.15,0.)/(d2+.6)*(1.-.28*float(k)); } return s*uJatoC*uGlow; }`;
    const pele = (map, nor, cimaV) => remenda(new THREE.MeshPhysicalMaterial({ map, roughness: 1, metalness: 1, clearcoat: .35, clearcoatRoughness: .22, side: THREE.DoubleSide }), so, {
      chave: 'pele' + cimaV, uniforms: { tN: u(nor), ...this.uni }, cab: PACOTE,
      rug: `vec4 pk=texture(tN,vMapUv); roughnessFactor=pk.z; float metalnessFactor2=pk.w; metalnessFactor=pk.w;`,
      norm: `{ vec2 nn=pk.xy*2.-1.; vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec2 s0=dFdx(vMapUv),s1=dFdy(vMapUv); vec3 T=normalize(q0*s1.y-q1*s0.y),B=normalize(-q0*s1.x+q1*s0.x); float dt=s0.x*s1.y-s0.y*s1.x; if(dt<0.){ T=-T; B=-B; } if(abs(dt)>1e-14) normal=normalize(normal+T*nn.x+B*nn.y); }`,
      depois: `outgoingLight+=diffuseColor.rgb*luzJato(vPO,normalize(vNO)*(gl_FrontFacing?1.:-1.))*9.; outgoingLight+=vec3(1.,.28,.07)*uCalor*uCalor*3.*smoothstep(.2,-1.,vNO.y*.8+vNO.z*.9);`,
    });
    const mTop = pele(cC, cN, 't'), mAl = pele(aC, aN, 'a'), mAl2 = pele(bC, bN, 'a');
    add(casco(true), mTop); add(casco(false), mTop);
    // metal com chapa 4K em projeção pelo eixo dominante
    const metal = (cor, rug, met, o = {}) => remenda(new THREE.MeshStandardMaterial({ color: cor, roughness: rug, metalness: met, side: THREE.DoubleSide, ...(o.mat || {}) }), so, {
      chave: 'mt' + (o.chave || ''), uniforms: { tA: u(d.mAlb), tR: u(d.mRug), tM: u(d.mNor), tI: u(d.imp), ...this.uni }, cab: `uniform sampler2D tA,tR,tM,tI; uniform float uGlow,uAb,uCarga,uTn; uniform vec3 uJatoC; ${o.cab || ''}${o.painel ? ' float hP(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); }' : ''}`,
      cor: `vec3 aN=abs(vNO); vec2 uvT=(aN.x>aN.y&&aN.x>aN.z)?vPO.zy:(aN.y>aN.z?vPO.zx:vPO.xy); { float l=dot(texture(tA,uvT*1.1).rgb,vec3(.33)); diffuseColor.rgb*=mix(.62,1.35,smoothstep(.08,.6,l)); } ${o.painel ? `float gP=0.; { float r=length(vPO.xy), a=atan(vPO.y,vPO.x)/6.2831853+.5, qz=vPO.z/${o.painel}, an=floor(qz), na=5.+floor(hP(vec2(an,3.))*5.), qa=a*na+hP(vec2(an,7.)), dz=min(fract(qz),1.-fract(qz))*${o.painel}, da=min(fract(qa),1.-fract(qa))/na*6.2831853*r, dm=min(dz,da); gP=1.-smoothstep(.0025,.006,dm); float suj=1.-smoothstep(0.,.07,dm), sR=dz<da?a*6.2831853*r:vPO.z, rb=length(vec2(dm-.02,(fract(sR/.04)-.5)*.04)); float tom=hP(vec2(an,floor(qa))); diffuseColor.rgb*=(.78+.4*tom)*(1.-.3*suj)*(1.-.85*gP); diffuseColor.rgb*=mix(1.,.45,smoothstep(.0075,.0045,rb)); float es=hP(vec2(floor(a*r*620.),an)); diffuseColor.rgb*=1.-.22*step(.86,es)*fract(qz); }` : ''}${o.cor || ''}`,
      rug: `roughnessFactor=clamp(roughnessFactor*mix(.7,1.35,texture(tR,uvT*1.1).g)+(texture(tI,uvT*.7).r-.5)*.2,.05,1.);`, emi: o.emi || '',
    });
    this.metal = metal;
    const escuro = metal('#4b4d50', .42, 1), claro = metal('#a9abad', .3, 1), preto = metal('#111214', .55, .2), laranja = metal('#d23c12', .38, 0), branco = metal('#cfcbc2', .42, 0);
    // bocal: metal azulado pelo calor
    const bocal = metal('#8d8a86', .36, 1, { chave: 'bocal', cor: `{ float z=(vPO.z-10.1)/1.57, r=length(vPO.xy); vec3 c=mix(vec3(.30,.29,.30),vec3(.42,.31,.20),smoothstep(.1,.45,z)); c=mix(c,vec3(.20,.20,.36),smoothstep(.45,.8,z)); c=mix(c,vec3(.12,.11,.11),smoothstep(.85,1.,z)); diffuseColor.rgb*=c*1.7; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.07,.06,.05),smoothstep(.2,.5,-dot(vNO.xy,vPO.xy)/r)); }`, emi: `{ float dentro=gl_FrontFacing?smoothstep(-.6,.5,-dot(vNO.xy,vPO.xy)/length(vPO.xy)):0., z=clamp((vPO.z-10.1)/1.57,0.,1.), ap=atan(vPO.y,vPO.x)*3.1831+.5, m=abs(fract(ap)-.5)*2., tom=fract(sin(floor(ap)*12.9898)*43758.5453);
      vec3 e=vec3(7.,2.2,.34)*exp(-z*5.)+vec3(1.1,.23,.02)*exp(-z*2.5); e*=(.65+.6*tom)*mix(1.,.4,smoothstep(.82,.98,m))*(1.-.22*smoothstep(.75,1.,sin(vPO.z*62.)*sin(m*9.+1.)));
      totalEmissiveRadiance+=dentro*dentro*e*uGlow*vec3(1.,.6+.4*uGlow,.35+.65*uGlow)*(1.+uJatoC.b/max(uJatoC.r,uJatoC.b)*vec3(-.35,.35,3.5)); }` });
    const { capo, duto, cone } = entrada();
    this.rotores = []; this.bocais = [];
    for (const s of [-1, 1]) {
      const n = new THREE.Group(); n.position.set(s * XN, YN, 0); g.add(n);
      add(capo, this.mCapo ??= metal('#b4aea4', .27, 1, { chave: 'capo', painel: '.52' }), n); add(duto, preto, n); add(cone, escuro, n);
      const r = new THREE.Group(); n.add(r); this.rotores.push(r); r.userData.s = s;
      add(this.gPas ??= pas(26, .34, .815, .42, .2, .55, 1.05, .12), claro, r);
      add(this.gEst ??= pas(17, .3, .83, .05, .16, .1, .1, 0), escuro, n);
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
      { const [fa, fb, ft, fx] = aleta(s); add(fa, mAl2); add(fb, mAl); add(ft, mAl); add(fx, this.mFaixa ??= new THREE.MeshBasicMaterial({ color: 0, side: THREE.DoubleSide }));
        // faixas luminosas de formação no nariz e na traseira
        for (const [z0, z1, k] of [[-9.0, -7.9, .8], [-3.9, -2.9, .86], [8.1, 9.3, .42]]) add(param(24, 1, (a, b) => { const z = mist(z0, z1, a), x = s * (k * Math.min(X(z), 1.9) + (b - .5) * .055); return [x, alt(x, z, true) + .008, z]; }), this.mFaixa); }
      add(cil(.05, .035, 7.7, 10.5, s * (XN + .06 + 1.02), .72 + 2.98), escuro); add(cil(.001, .05, 7.35, 7.7, s * (XN + .06 + 1.02), .72 + 2.98), laranja);
      // trilho de ponta de asa com bocais de controle
      const yp = alt(8.55, 7, true) - .03; add(junta([cil(.001, .115, 5.2, 5.75, s * 8.66, yp), cil(.115, .115, 5.75, 8.05, s * 8.66, yp), cil(.115, .06, 8.05, 8.45, s * 8.66, yp)]), branco);
      add(junta([...[5.95, 7.9].flatMap((z) => [0, 1, 2].map((i) => { const b = torno([[0, .02], [.05, .036], [.05, .042], [-.02, .042]], 24); b.rotateY(s * PI / 2 + 0); if (i) b.rotateZ(s * (i === 1 ? PI / 2 : -PI / 2)); b.translate(s * 8.66 + (i ? 0 : s * .1), yp + (i === 1 ? .1 : i === 2 ? -.1 : 0), z); return b; }))]), escuro);
      // atuadores dos elevons, sob a asa
      add(junta([4.9, 6.7].map((x) => { const b = torno([[-.75, .001], [-.5, .06], [0, .095], [.5, .06], [.8, .001]], 28); b.scale(1, .9, 1); b.translate(s * x, alt(x, tab(tTE, x) - 1, false) - .02, tab(tTE, x) - 1.0); return b; })), branco);
      // descarregadores de estática
      add(junta([5, 5.8, 6.6, 7.4].map((x) => cil(.006, .002, tab(tTE, x) - .05, tab(tTE, x) + .3, s * x, yref(x), 6))), preto);
      // bocais de controle no nariz
      add(junta([-9.9, -9.68].flatMap((z) => [0, 1].map((i) => { const x = .6, b = torno([[-.05, .02], [.02, .045], [.02, .054], [-.06, .054]], 28); b.rotateX(-PI / 2 + (i ? .15 : -.1)); b.rotateZ(-s * (i ? .55 : 1.05)); b.translate(s * (i ? .42 : .62), alt(i ? .42 : .62, z, true) + .005, z); return b; }))), escuro);
    }
    // sonda do nariz, antenas e luzes
    add(junta([cil(.028, .02, -12.55, -11.7, 0, 0), cil(.012, .008, -13.2, -12.55, 0, 0)]), escuro);
    const lam = (z, h, c, y0, sg = 1) => param(8, 4, (s, v) => { const cc = c * (1 - v * .55); return [(1 - (2 * s - 1) ** 2) * .012 * (1 - v), y0 + sg * v * h, z + v * h * .45 + (s - .5) * cc]; });
    add(junta([lam(-2.35, .34, .3, 1.12), lam(2.6, .26, .26, 1.12), lam(-3.6, .3, .28, -.82, -1), lam(4.4, .26, .24, -.86, -1)]), preto);
    add(junta([param(24, 12, (a, b) => { const t = a * 2 * PI, p = b * PI / 2; return [Math.cos(t) * Math.cos(p) * .16, 1.13 + Math.sin(p) * .1, .6 + Math.sin(t) * Math.cos(p) * .3]; }, true), param(24, 12, (a, b) => { const t = a * 2 * PI, p = b * PI / 2; return [Math.cos(t) * Math.cos(p) * .2, 1.02 + Math.sin(p) * .14, 7.9 + Math.sin(t) * Math.cos(p) * .5]; }, true)]), branco);
    this.canhao = this.fazCanhao(claro, escuro, preto, laranja, metal, add, g);
    // pontos de fogo e de luz, em coordenadas locais
    this.bocaL = new THREE.Vector3(-XN, YN, 11.6); this.bocaR = new THREE.Vector3(XN, YN, 11.6);
    this.luzes = [[-8.78, yref(8.6), 6.7, 'v'], [8.78, yref(8.6), 6.7, 'g'], [0, .32, 12.15, 'b'], [0, 1.27, .6, 'e'], [-4.32, alt(4.32, tab(tLE, 4.32) + .12, true) - .03, tab(tLE, 4.32) + .05, 'f'], [4.32, alt(4.32, tab(tLE, 4.32) + .12, true) - .03, tab(tLE, 4.32) + .05, 'f']];
    this.domos = this.luzes.map(([x, y, z, c]) => { const m = add(new THREE.SphereGeometry(1, 32, 20), new THREE.MeshBasicMaterial({ color: 0 })); m.position.set(x, y, z); m.scale.set(...(c === 'f' ? [.11, .075, .06] : c === 'e' ? [.07, .05, .1] : [.055, .055, .12])); m.userData.c = c; m.userData.k = new THREE.Vector3(); return m; });
  }

  fazCanhao(claro, escuro, preto, laranja, metal, add, g) {
    const c = new THREE.Group(); g.add(c);
    const tr = metal('#8f9296', .26, 1, { chave: 'trilho', emi: `{ float z=(vPO.z+10.6)/5.6; float dentro=smoothstep(.075,.05,abs(vPO.x))*step(abs(vPO.y),.06); totalEmissiveRadiance+=vec3(.35,.75,1.)*14.*uCarga*dentro*smoothstep(1.02-uCarga*1.1,1.1-uCarga*1.1,1.-z+.0)*(.75+.25*sin(vPO.z*46.)); }` });
    const l = [], e = [], p = [], a = [];
    for (const s of [-1, 1]) { l.push(caixa(.085, .15, 5.6, s * .105, 0, -7.8, .012)); l.push(caixa(.03, .05, 5.5, s * .165, .045, -7.75, .006)); }
    for (let i = 0; i < 9; i++) { const z = -10.2 + i * .56; e.push(caixa(.42, .035, .15, 0, .1, z, .01), caixa(.42, .035, .15, 0, -.1, z, .01), caixa(.05, .23, .15, -.19, 0, z, .01), caixa(.05, .23, .15, .19, 0, z, .01)); a.push(caixa(.012, .012, .1, .22, .06, z), caixa(.012, .012, .1, -.22, .06, z)); }
    e.push(caixa(.62, .5, 1.5, 0, .03, -4.4, .05), caixa(.44, .3, .7, 0, .02, -3.35, .04)); p.push(caixa(.5, .06, 1.2, 0, .3, -4.4, .01));
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) p.push(caixa(.03, .34, .09, s * .325, .03, -4.95 + i * .27, .008));
    for (const s of [-1, 1]) { const b = cil(.045, .045, 0, 1.05, 0, 0, 20); b.rotateX(-PI / 2 - .25); b.translate(s * .2, .1, -4.75); e.push(b); const q = cil(.03, .03, 0, 1.1, 0, 0, 20); q.rotateX(-PI / 2 + .3); q.translate(s * .2, .1, -3.95); l.push(q); }
    add(junta(l), tr, c); add(junta(e), escuro, c); add(junta(p), preto, c); add(junta(a), laranja, c);
    c.userData.boca = new THREE.Vector3(0, 0, -10.65);
    // portas do compartimento
    this.portas = [-1, 1].map((s) => { const pv = new THREE.Group(); pv.position.set(s * .42, -.72, -5.6); g.add(pv); const m = add(param(20, 6, (u_, v) => [-s * v * .42, -.012 - .06 * Math.sin(v * PI / 2), (u_ - .5) * 6.2], s > 0), preto, pv); m.visible = true; pv.userData.s = s; return pv; });
    return c;
  }

  // estado: empuxo 0..1.3, abertura do bocal 0..1, canhao 0..1, carga 0..1, calor 0..1
  estado({ t = 0, empuxo = .5, abertura = null, canhao = 0, carga = 0, calor = 0, luzes = 1, farol = 0, faixa = 1, modo = 0 }) {
    this.uni.uJatoC.value.set(mist(1, .55, modo), mist(.42, .62, modo), mist(.14, 1, modo)); this.mFaixa.color.setRGB(.75 * faixa, 1.5 * faixa, .62 * faixa);
    const ts = ((t % 1.25) + 1.25) % 1.25, pisca = (ts < .045 || (ts > .16 && ts < .2)) ? 1 : 0;
    for (const m of this.domos) { const c = m.userData.c, k = m.userData.k; c === 'v' ? k.set(26, 1.2, .7) : c === 'g' ? k.set(.8, 24, 5) : c === 'b' ? k.set(16, 15, 13) : c === 'e' ? k.set(46, 44, 42).multiplyScalar(pisca * 3) : k.set(60, 56, 48).multiplyScalar(farol * 2); k.multiplyScalar(luzes); m.material.color.setRGB(k.x + .02, k.y + .02, k.z + .02); }
    this.uni.uGlow.value = empuxo; this.uni.uAb.value = abertura ?? limita(.25 + empuxo * .6); this.uni.uCarga.value = carga; this.uni.uCalor.value = calor;
    for (const r of this.rotores) r.rotation.z = r.userData.s * t * 47;
    const k = suave(.25, 1, canhao); this.canhao.visible = canhao > .02; this.canhao.position.set(0, mist(-.35, -1.32, k), mist(1.6, 0, k));
    for (const p of this.portas) { p.visible = canhao > .001; p.rotation.z = p.userData.s * suave(0, .35, canhao) * 1.75; }
  }
}
