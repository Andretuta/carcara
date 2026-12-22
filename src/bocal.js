// Bocal convergente-divergente variável e câmara do pós-combustor da Carcará.
// Dois anéis de sincronismo, como na patente da GE US4994660: o anel 1 fecha a garganta (A8) por bielas e alavancas nas pétalas convergentes;
// o anel 2 dá a saída (A9) por forquilhas nas pétalas divergentes e leva as pétalas externas. Tudo é peça rígida que gira em dobradiça.
// Referencial da nacele: eixo em +z, metros, z igual ao da nave. Peça: x tangencial, y para fora, z ao longo da peça.
// Conferência: node ferramentas/bocal.teste.mjs
import { THREE, u, limita, mist, suave, tremor } from './nucleo.js';
import { mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { remenda } from './sombra.js';
import { G_SOLO } from './pele.js';
import { ar } from './voo.js';

const PI = Math.PI, N = 18, AL = PI / N, TA = Math.tan(AL), CA = Math.cos(AL);
// dobradiça fixa (ZH, RH), comprimentos das pétalas, alavanca, biela, forquilha e pétala externa
export const B = { N, ZH: 10.43, RH: .795, LC: .44, LD: .86, HA: .11, LK: .10, R1: .872, D1: .03, LR: .66, R2: .895, D2: .04, SL: .52, HL: .055, LF: .95, RF: .915, r8: [.48, .75], r9: [.526, .915] };
const area = (r) => PI * r * r, raio = (a) => Math.sqrt(a / PI), A0 = area(B.r8[0]), A1 = area(B.r8[1]);

// ---------------- lei de abertura
// pot: 0 desligado · .08 marcha lenta · .5 militar (seco no máximo) · .5 a 1 pós-combustor em 5 estágios
export const MIL = .5;
const razaoIdeal = (npr) => { const k = Math.max(1.9, npr) ** (.3 / 1.3), M = Math.sqrt((k - 1) / .15); return ((k / 1.15) ** (2.3 / .6)) / M; };   // A9/A8 que expande até a pressão de fora, gás com γ = 1,3
export const chamaDe = (pot, modo = 0) => pot * mist(suave(.50, .58, pot), 1, modo);   // sem pós-combustor não há chama; o modo foguete acende em qualquer potência
export function leiBocal({ pot = MIL, mach = 0, alt = null, pres = null, modo = 0 } = {}) {
  const p = pres ?? (alt == null ? 1 - modo : ar(alt).p / 101325), q = limita((pot - MIL) / (1 - MIL)), liga = suave(.02, .06, pot), seco = suave(.1, .4, pot);
  let est = 0; for (let k = 0; k < 5; k++) est += suave(k * .2, k * .2 + .11, q) / 5;
  // temperatura total antes e depois da queima; a garganta cresce com a raiz dela, mais a massa do combustível e a perda de pressão: 1,81× medido no F404
  const T7 = mist(620, 950, seco), T8 = T7 + est * 1100 * (1 - modo) + modo * 1500 * suave(0, .3, pot), solo = 1 - suave(.25, .45, mach), pc = (k) => A0 + k * (A1 - A0);
  const a8seco = pc(mist(mist(.10, .85, solo), .04, seco) * liga), a8 = mist(a8seco * Math.sqrt(1 + est * 1100 / T7) * (1 + .23 * est), pc(.04), modo);
  const rp = mist(1.25, 3.3, suave(.05, MIL, pot)), npr = Math.max(rp * (1 + .2 * mach * mach) ** 3.5, .4 * rp / Math.max(p, 1e-7));   // no ar rarefeito a câmara vive do oxigênio de bordo
  const razao = liga > 0 ? mist(1.2, limita(razaoIdeal(npr), 1.12, 3.6), liga) : 1.2, r8 = raio(a8), r9 = limita(raio(a8 * razao), ...B.r9);
  const ch = chamaDe(pot, modo), quente = Math.max(est, modo * suave(0, .5, pot));
  return { a8, a9: area(r9), r8, r9, razao: (r9 / r8) ** 2, pct: (a8 - A0) / (A1 - A0), npr, estagio: est, chama: ch, temp: { T7, T8, anel: mist(mist(300, 880, liga), 1480, quente), forro: mist(mist(300, 720, liga), 1210, quente), petala: mist(mist(300, 640, liga), 1330, quente) } };
}
const em = (v, t) => (typeof v === 'function' ? v(t) : v);
// a mesma lei com o tempo dos atuadores (curso inteiro em `curso` s) e a inércia do metal: refaz os últimos 4 s, então é função só de t
export function bocalEm(t, c, { curso = 1.2, janela = 4 } = {}) {
  const f = (k) => leiBocal({ pot: em(c.pot, k), mach: em(c.mach ?? 0, k), alt: em(c.alt ?? null, k), pres: em(c.pres ?? null, k), modo: em(c.modo ?? 0, k) });
  const h = 1 / 30, w = [area(B.r8[1]) - A0, B.r9[1] - B.r9[0]], tau = { anel: .22, forro: .6, petala: 1.1 }; let x = null, L = null;
  for (let k = Math.floor((t - janela) / h); ; k++) {
    const d = Math.min(t, (k + 1) * h) - k * h; if (d <= 1e-9) break; L = f(k * h + d); x ??= { a8: L.a8, r9: L.r9, temp: { ...L.temp } };
    x.a8 += limita((L.a8 - x.a8) / .07, -w[0] / curso, w[0] / curso) * d; x.r9 += limita((L.r9 - x.r9) / .07, -w[1] / curso, w[1] / curso) * d;
    for (const i in tau) x.temp[i] += (L.temp[i] - x.temp[i]) * (1 - Math.exp(-d / (tau[i] * (L.temp[i] < x.temp[i] ? 1.6 : 1))));   // esfria mais devagar do que esquenta
  }
  const r8 = raio(x.a8); return { ...L, a8: x.a8, r8, r9: x.r9, a9: area(x.r9), razao: (x.r9 / r8) ** 2, pct: (x.a8 - A0) / (A1 - A0), temp: { ...L.temp, ...x.temp } };
}

// ---------------- cinemática: de (r8, r9) para a pose de cada peça [z, r, giro]. Vedantes: tocam as duas pétalas vizinhas pelas bordas
export const larg = { cf: (s) => mist(.262, .150, s / B.LC), cs: (s) => mist(.074, .140, s / B.LC), df: (s) => mist(.150, .172, s / B.LD), ds: (s) => mist(.140, .176, s / B.LD), of: (s) => (s < .17 ? mist(.11, .285, suave(.045, .17, s)) : mist(.285, .190, (s - .17) / (B.LF - .17))), os: (s) => mist(.10, .176, limita((s - .17) / (B.LF - .17))) };
export function pose(r8, r9) {
  const { ZH, RH, LC, LD, HA, LK, R1, D1, LR, R2, D2, SL, HL, LF, RF } = B, sc = (RH - r8) / LC, tc = Math.asin(sc), cc = Math.cos(tc), z8 = ZH + LC * cc;
  const td = Math.asin((r9 - r8) / LD), cd = Math.cos(td), sd = Math.sin(td), z9 = z8 + LD * cd;
  const za = ZH + HA * sc, ra = RH + HA * cc, zp1 = za - Math.sqrt(LK * LK - (ra - R1) ** 2);          // ponta da alavanca → pino do anel 1
  const zl = z8 + SL * cd - HL * sd, rl = r8 + SL * sd + HL * cd, zp2 = zl - Math.sqrt(LR * LR - (rl - R2) ** 2);   // orelha da pétala divergente → pino do anel 2
  const zf = zp2 - D2 + .045, zc = z9 - .05 * cd - .05 * sd, rc = r9 - .05 * sd + .05 * cd, tf = Math.atan2(RF - rc, zc - zf);
  const ved = (r, w) => r / CA - w / 2 * TA, rs8 = ved(r8, .140), g = (l, r0, r1, z0, z1) => { const s0 = l(0), s1 = l(1); return Math.atan2(ved(r0, s0) - ved(r1, s1), z1 - z0); };
  const rfim = RF - LF * Math.sin(tf), zfim = zf + LF * Math.cos(tf), r17 = RF - .17 * Math.sin(tf), z17 = zf + .17 * Math.cos(tf);
  return {
    r8, r9, z8, z9, zf, tf, zfim, rfim, z1: zp1 - D1, z2: zp2 - D2,
    cf: [ZH, RH, tc], cs: [z8, rs8, g((k) => larg.cs(k * LC), RH, r8, ZH, z8)], df: [z8, r8, -td], ds: [z8, rs8, g((k) => larg.ds(k * LD), r8, r9, z8, z9)],
    of: [zf, RF, tf], os: [z17, ved(r17, larg.os(.17)), g((k) => larg.os(mist(.17, LF, k)), r17, rfim, z17, zfim)],
    biela: [zp1, R1, Math.atan2(R1 - ra, za - zp1)], forq: [zp2, R2, Math.atan2(R2 - rl, zl - zp2)],
  };
}

// ---------------- geometria: triângulos soltos com o tipo de material em cada vértice
const TP = { estr: 0, cf: 1, cs: 2, df: 3, ds: 4, of: 5, os: 6, cromo: 7, corpo: 8, tubo: 9, paraf: 10, forro: 11, anel: 12, barra: 13, fundo: 14, casca: 15, aco: 16, rolete: 17 };
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), _v = V3(0, 0, 0);
class Malha {
  constructor() { this.P = []; this.T = []; this.t = 0; this.M = null; }
  em(tipo) { this.t = TP[tipo]; return this; }
  com(M, f) { const a = this.M; this.M = a ? a.clone().multiply(M) : M; f(); this.M = a; return this; }
  gira(ang, f) { return this.com(new THREE.Matrix4().makeRotationZ(ang), f); }
  tri(...l) { for (const p of l) { _v.set(p[0], p[1], p[2]); if (this.M) _v.applyMatrix4(this.M); this.P.push(_v.x, _v.y, _v.z); this.T.push(this.t); } }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  loft(S, tampas = true) {   // seções em ordem anti-horária vistas da ponta final
    const n = S[0].length; for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; this.quad(S[i][j], S[i][k], S[i + 1][k], S[i + 1][j]); }
    if (tampas) for (let j = 1; j < n - 1; j++) { const a = S[0], b = S[S.length - 1]; this.tri(a[0], a[j + 1], a[j]); this.tri(b[0], b[j], b[j + 1]); } return this;
  }
  rev(perfil, seg, a0 = 0, a1 = 2 * PI) {   // perfil [z, r]; o lado de fora fica à esquerda do caminho
    for (let i = 0; i < perfil.length - 1; i++) for (let j = 0; j < seg; j++) { const p = (k, l) => { const a = a0 + (a1 - a0) * l / seg, [z, r] = perfil[k]; return [Math.cos(a) * r, Math.sin(a) * r, z]; }; this.quad(p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j)); } return this;
  }
  // chapa ao longo de z: est = [{ s, w, hi, he, c, ci }], chanfro b, nx divisões; c e ci = abaulado de fora e de dentro
  placa(est, b, nx = 1) {
    return this.loft(est.map(({ s, w, hi, he, c = 0, ci = 0 }) => { const m = w / 2 - b, f = (x, k) => k * (1 - (x / m) ** 2), P = []; for (let i = 0; i <= nx; i++) { const x = -m + 2 * m * i / nx; P.push([x, hi + f(x, c - ci), s]); } P.push([w / 2, hi + b, s], [w / 2, he - b, s]); for (let i = 0; i <= nx; i++) { const x = m - 2 * m * i / nx; P.push([x, he + f(x, c), s]); } P.push([-w / 2, he - b, s], [-w / 2, hi + b, s]); return P; }));
  }
  caixa(x, y, z, w, h, d, b = .0015) { const o = (k, zz) => { const a = w / 2 - k, c = h / 2 - k, e = b; return [[-a + e, -c], [a - e, -c], [a, -c + e], [a, c - e], [a - e, c], [-a + e, c], [-a, c - e], [-a, -c + e]].map(([p, q]) => [x + p, y + q, z + zz]); }; return this.loft([o(b, -d / 2), o(0, -d / 2 + b), o(0, d / 2 - b), o(b, d / 2)]); }
  // chapa recortada no plano (z, y), com espessura em x
  recorte(pol, x0, x1, b = .0012) { if (pol.reduce((a, p, i) => { const q = pol[(i + 1) % pol.length]; return a + p[1] * q[0] - q[1] * p[0]; }, 0) < 0) pol = [...pol].reverse(); const cz = pol.reduce((a, p) => a + p[0], 0) / pol.length, cy = pol.reduce((a, p) => a + p[1], 0) / pol.length, s = (x, k) => pol.map(([z, y]) => { const l = Math.hypot(z - cz, y - cy) || 1; return [x, y - (y - cy) / l * k, z - (z - cz) / l * k]; }); return this.loft([s(x0, b), s(x0 + b, 0), s(x1 - b, 0), s(x1, b)]); }
  tubo(a, b, r, seg = 14, r1 = r, ch = 0) {
    const A = V3(...a), d = V3(...b).sub(A), L = d.length(); d.normalize(); const e = Math.abs(d.x) < .9 ? V3(1, 0, 0) : V3(0, 1, 0), X = e.addScaledVector(d, -e.dot(d)).normalize(), Y = V3(0, 0, 0).crossVectors(d, X);
    const o = (s, q) => Array.from({ length: seg }, (_, i) => { const t = i / seg * 2 * PI, c = Math.cos(t) * q, n = Math.sin(t) * q; return [A.x + d.x * s + X.x * c + Y.x * n, A.y + d.y * s + X.y * c + Y.y * n, A.z + d.z * s + X.z * c + Y.z * n]; });
    return this.loft(ch ? [o(0, r - ch), o(ch, r), o(L - ch, r1), o(L, r1 - ch)] : [o(0, r), o(L, r1)]);
  }
  cano(pts, r, seg = 8, n = 20) { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V3(...p)), false, 'catmullrom', .35), n, r, seg).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i += 3) this.tri(...[0, 1, 2].map((k) => [p.getX(i + k), p.getY(i + k), p.getZ(i + k)])); return this; }
  paraf(p, eixo, r = .005, h = .0045) {   // arruela e cabeça sextavada
    const t = this.t, q = (k) => p.map((v, i) => v + eixo[i] * k); this.em('paraf').tubo(q(-.001), q(.0012), r * 1.65, 14, r * 1.65, .0004).tubo(q(.0012), q(.0012 + h), r, 6, r, .0008); this.t = t; return this;
  }
  geo(vinco = 32) {
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(this.T, 1));
    g = mergeVertices(toCreasedNormals(g, vinco * PI / 180), 1e-5); return g;
  }
}
const M4 = (z, r, a) => new THREE.Matrix4().makeTranslation(0, r, z).multiply(new THREE.Matrix4().makeRotationX(a));
const pol = (a, r, z) => [Math.sin(a) * r, Math.cos(a) * r, z];   // ângulo medido a partir do topo da peça (y)

function pecas() {
  const { LC, LD, HA, LK, D1, R1, LR, R2, D2, SL, HL, LF, RF, ZH, RH } = B, G = {}, telhas = (a, b, n, w, he, d) => Array.from({ length: n }, (_, k) => [mist(a, b, k / n) + (k ? .0002 : 0), mist(a, b, (k + 1) / n)]).flatMap(([p, q]) => [{ s: p, w: w(p), hi: 0, he }, { s: q, w: w(q), hi: -d, he }]);
  { // pétala convergente: chapa em 3 telhas, nervuras, alavanca dupla e dobradiças
    const m = new Malha().em('cf').placa(telhas(.004, LC - .008, 3, larg.cf, .010, .0022), .0018, 2);
    for (const x of [-.05, .05]) m.loft([[.035, .001], [.075, .024], [LC - .11, .024], [LC - .035, .001]].map(([s, h]) => { const e = .0036, k = x * mist(1, .82, s / LC); return [[k - e, .009, s], [k + e, .009, s], [k + e, .010 + h, s], [k - e, .010 + h, s]]; }));
    for (const s of [.13, .23, .33]) m.caixa(0, .016, s, larg.cf(s) - .03, .013, .007);
    m.em('aco'); for (const x of [-.0195, .0105]) m.recorte([[-.018, .004], [.11, .008], [.085, .026], [.02, HA + .004], [.012, HA + .013], [0, HA + .017], [-.012, HA + .013], [-.017, HA], [-.021, .05]], x, x + .009);
    m.em('paraf').tubo([-.024, HA, 0], [.024, HA, 0], .0075, 16, .0075, .001).tubo([-.027, HA, 0], [-.0205, HA, 0], .011, 6, .011, .001);
    m.em('aco'); for (const [a, b] of [[-.118, -.050], [.050, .118]]) m.tubo([a, .008, 0], [b, .008, 0], .0105, 18, .0105, .0012); for (const [a, b] of [[-.071, -.0245], [.0245, .071]]) m.tubo([a, .010, LC], [b, .010, LC], .010, 18, .010, .001);
    G.cf = m.geo();
  }
  { // vedante convergente, preso à garganta (z = 0) e solto na frente, debaixo do beiço do forro
    const m = new Malha().em('cs'), e = [-LC + .006, -LC * .75, -LC / 2, -LC / 4, -.004]; m.placa(e.map((s) => ({ s, w: larg.cs(s + LC), hi: -.007, he: -.0006, ci: .0028 })), .0016, 6).caixa(0, .008, -LC / 2, .006, .018, LC - .09); G.cs = m.geo(24);
  }
  { // pétala divergente: 6 telhas do lado do gás, espinha em caixa, travessas e orelha da forquilha
    const m = new Malha().em('df').placa(telhas(.008, LD, 6, larg.df, .009, .0026), .0016, 2);
    m.loft([[.05, .05, .001], [.09, .05, .026], [.70, .044, .026], [.80, .038, .001]].map(([s, w, h]) => [[-w / 2, .008, s], [w / 2, .008, s], [w / 2 - .006, .009 + h, s], [-w / 2 + .006, .009 + h, s]]));
    for (const s of [.14, .27, .40, .64, .76]) m.caixa(0, .015, s, larg.df(s) - .022, .013, .008); for (const x of [-1, 1]) m.loft([[.04, .001], [.08, .012], [.78, .012], [.82, .001]].map(([s, h]) => { const k = x * (larg.df(s) / 2 - .012), e = .003; return [[k - e, .008, s], [k + e, .008, s], [k + e, .009 + h, s], [k - e, .009 + h, s]]; }));
    m.em('aco'); for (const x of [-.030, .021]) m.recorte([[SL - .04, .009], [SL + .04, .009], [SL + .016, HL + .008], [SL + .008, HL + .015], [SL - .008, HL + .015], [SL - .016, HL + .008]], x, x + .009);
    m.em('paraf').tubo([-.036, HL, SL], [.036, HL, SL], .0075, 16, .0075, .001).tubo([-.039, HL, SL], [-.031, HL, SL], .011, 6, .011, .001); m.em('aco').tubo([-.0225, .010, 0], [.0225, .010, 0], .010, 18, .010, .001); G.df = m.geo();
  }
  { const m = new Malha().em('ds'), w = larg.ds, e = [[.003, 0], [.2, 0], [.4, 0], [.6, 0], [LD - .035, 0], [LD - .012, .012], [LD - .004, .034]]; m.placa(e.map(([s, k]) => ({ s, w: w(s) - k, hi: -.007, he: -.0006, ci: .003 })), .0016, 6).caixa(0, .009, LD * .47, .006, .020, LD * .84); G.ds = m.geo(24); }
  { // pétala externa: lingueta na dobradiça, abre em leque e afina até a ponta; patim que corre nas costas da divergente
    const m = new Malha().em('of'), S = [0, .02, .045, .06, .08, .10, .12, .14, .16, .18, .26, .36, .46, .56, .66, .76, .84, .885, LF - .006, LF], c = (s) => mist(0, .010, suave(.03, .17, s)) * mist(1, .6, s / LF);
    m.placa(S.map((s, i) => ({ s, w: larg.of(s) - (i === S.length - 1 ? .010 : 0), hi: 0, he: s < .05 ? .006 : .0045, c: c(s) })), .0011, 8);
    m.em('aco').tubo([-.054, .003, 0], [.054, .003, 0], .0105, 20, .0105, .0012); for (const x of [-.028, .028]) { const y = (q) => .0045 + c(q) * (1 - (x / (larg.of(q) / 2)) ** 2); m.em('aco').loft([[.014, .0005], [.024, .0032], [.112, .0032], [.128, .0002]].map(([q, h], i) => { const e = i % 3 ? .0085 : .0055; return [[x - e, y(q) - .003, q], [x + e, y(q) - .003, q], [x + e - .001, y(q) + h, q], [x - e + .001, y(q) + h, q]]; })); for (const q of [.036, .066, .096]) m.paraf([x, y(q) + .0032, q], [0, 1, 0], .0040, .0028); }
    m.em('aco').loft([[LF - .13, .002], [LF - .09, .030], [LF - .05, .036], [LF - .025, .030], [LF - .012, .002]].map(([s, h]) => [[-.03, -h, s], [.03, -h, s], [.03, .001, s], [-.03, .001, s]])); G.of = m.geo(24);
  }
  { const m = new Malha().em('os'), L = LF - .17; m.placa([.015, .08, .2, .35, .5, L - .03, L - .008].map((s, i) => ({ s, w: larg.os(s + .17) - (i === 6 ? .02 : 0), hi: -.0045, he: -.0008 })), .001, 4).caixa(0, -.010, L / 2, .03, .012, L - .1); G.os = m.geo(24); }
  { const m = new Malha().em('aco').tubo([0, 0, .012], [0, 0, LK - .012], .0065, 14); for (const z of [0, LK]) m.tubo([-.008, 0, z], [.008, 0, z], .0125, 20, .0125, .001); m.em('paraf').tubo([0, 0, .03], [0, 0, .045], .0095, 6, .0095, .001); G.biela = m.geo(); }
  { // forquilha: dois tubos do anel 2 até a orelha da pétala
    const m = new Malha(); for (const x of [-1, 1]) { m.em('aco').tubo([x * .083, 0, .010], [x * .013, 0, LR - .05], .0088, 16); m.tubo([x * .074, 0, 0], [x * .092, 0, 0], .0145, 20, .0145, .0012); const p = (k) => [x * mist(.083, .013, k), 0, mist(.010, LR - .05, k)]; m.em('paraf').tubo(p(.06), p(.10), .0128, 6, .0128, .001).tubo(p(.115), p(.13), .0115, 6, .0115, .001); }
    m.em('aco').tubo([-.034, 0, .40], [.034, 0, .40], .005, 10).recorte([[LR - .07, -.009], [LR - .012, -.0145], [LR + .01, -.010], [LR + .015, 0], [LR + .01, .010], [LR - .012, .0145], [LR - .07, .009]], -.019, .019, .0015); G.forq = m.geo();
  }
  // setores de 60°: três pétalas; nos três vãos entre elas ficam o trilho (−20°+10°), o atuador da garganta (+10°) e o da saída (+30°)
  const G1 = PI / 18, tri = [-2, 0, 2], vT = -G1, v8 = G1, v9 = 3 * G1, arco = [PI / 2 - G1 * 3, PI / 2 + G1 * 3];
  { // anel 1 (garganta): z = 0 no meio do anel
    const m = new Malha().em('estr').rev([[-.022, .858], [-.022, .881], [-.019, .884], [.019, .884], [.022, .881], [.022, .858], [.019, .855], [-.019, .855], [-.022, .858]], 36, ...arco);
    for (const k of tri) m.gira(-k * G1, () => { m.em('estr'); for (const x of [-.0165, .0090]) m.recorte([[.018, .857], [D1 + .004, R1 - .013], [D1 + .012, R1 - .006], [D1 + .013, R1 + .003], [D1 + .006, R1 + .011], [.018, .883]], x, x + .0075, .001); m.em('paraf').tubo([-.020, R1, D1], [.020, R1, D1], .0065, 14, .0065, .001); for (const x of [-.055, .055]) m.paraf([x, .884, 0], [0, 1, 0], .0045); });
    m.gira(-v8, () => { m.em('estr'); for (const x of [-.018, .010]) m.recorte([[-.018, .858], [-.018, .884], [-.040, .892], [-.048, .886], [-.048, .874], [-.040, .868]], x, x + .008); m.em('paraf').tubo([-.022, .880, -.037], [.022, .880, -.037], .0065, 14, .0065, .001); m.em('aco').tubo([-.009, .880, -.037], [.009, .880, -.037], .0135, 18, .0135, .001).tubo([0, .880, -.046], [0, .880, -.062], .0125, 6, .0125, .001); m.em('cromo').tubo([0, .880, -.30], [0, .880, -.058], .0105, 28); });
    m.gira(-vT, () => { m.em('estr'); for (const x of [-.026, .018]) m.recorte([[-.030, .860], [-.034, .852], [-.024, .8465], [.024, .8465], [.034, .852], [.030, .860], [.016, .880], [-.016, .880]], x, x + .008); m.em('rolete'); for (const z of [-.022, .022]) m.tubo([-.017, .8535, z], [.017, .8535, z], .0082, 20, .0082, .001); });
    G.anel1 = m.geo();
  }
  { // anel 2 (saída): caixa com canal, garfos das pétalas externas, orelhas das forquilhas, carros de roletes e hastes
    const m = new Malha().em('estr').rev([[-.036, .891], [-.036, .934], [-.033, .937], [-.021, .937], [-.019, .932], [.019, .932], [.021, .937], [.033, .937], [.036, .934], [.036, .891], [.033, .888], [-.033, .888], [-.036, .891]], 36, ...arco);
    for (const k of tri) m.gira(-k * G1, () => {
      m.em('estr'); for (const x of [-.0665, .0565]) m.recorte([[.030, .893], [.030, .934], [.044, RF + .0145], [.052, RF + .012], [.0585, RF + .003], [.0585, RF - .005], [.050, RF - .013]], x, x + .010); m.em('paraf').tubo([-.069, RF + .003, .045], [.069, RF + .003, .045], .0062, 14, .0062, .001);
      for (const s of [-1, 1]) { m.em('estr'); for (const x of [.0665, .0935]) m.recorte([[.026, .889], [.030, .912], [D2 + .006, R2 + .014], [D2 + .014, R2 + .006], [D2 + .014, R2 - .006], [D2 + .004, R2 - .014]], s * x - (s < 0 ? .006 : 0), s * x + (s < 0 ? 0 : .006), .001); m.em('paraf').tubo([s * .064, R2, D2], [s * .102, R2, D2], .0062, 12, .0062, .001); for (const z of [-.027, .027]) m.paraf([s * .115, .937, z], [0, 1, 0], .0045); m.paraf([s * .04, .932, 0], [0, 1, 0], .005); }
    });
    m.gira(-v9, () => { m.em('estr'); for (const x of [-.0205, .0115]) m.recorte([[-.032, .892], [-.032, .934], [-.050, .926], [-.060, .919], [-.060, .905], [-.050, .898]], x, x + .009); m.em('paraf').tubo([-.025, .912, -.048], [.025, .912, -.048], .007, 14, .007, .001).tubo([-.028, .912, -.048], [-.021, .912, -.048], .0105, 6, .0105, .001); m.em('aco').tubo([-.0105, .912, -.048], [.0105, .912, -.048], .0145, 20, .0145, .0012).tubo([0, .912, -.058], [0, .912, -.078], .0125, 6, .0125, .001); m.em('cromo').tubo([0, .912, -.40], [0, .912, -.072], .0105, 28); });
    m.gira(-vT, () => { m.em('estr'); for (const x of [-.031, .023]) m.recorte([[-.044, .860], [-.038, .853], [.038, .853], [.044, .860], [.040, .878], [.030, .892], [-.030, .892], [-.040, .878]], x, x + .008); m.em('rolete'); for (const z of [-.030, 0, .030]) for (const s of [-1, 1]) m.tubo([s * .0075, .8685, z], [s * .0225, .8685, z], .0066, 18, .0066, .0008); m.em('paraf'); for (const z of [-.030, 0, .030]) for (const s of [-1, 1]) m.tubo([s * .030, .8685, z], [s * .035, .8685, z], .0065, 6, .0065, .001); });
    G.anel2 = m.geo();
  }
  { // parte fixa: carcaça, antepara com aro, trilhos em I, corpos dos atuadores, tubulação hidráulica e parafusos
    const m = new Malha().em('casca').rev([[10.05, .845], [10.404, .845], [10.408, .851], [10.424, .851], [10.428, .847], [10.428, .803], [10.40, .800], [10.40, .7905]], 36, ...arco).rev([[10.214, .925], [10.212, .918], [10.207, .912], [10.207, .858], [10.214, .853], [10.222, .850], [10.222, .845]], 36, ...arco);
    m.em('estr').rev([[10.128, .930], [10.128, .9560], [10.1305, .9585], [10.203, .9580], [10.214, .9555], [10.221, .950], [10.223, .943], [10.221, .934], [10.214, .925], [10.15, .922]], 36, ...arco); for (let i = 0; i < 6; i++) m.gira((i - 2.5) * G1, () => m.paraf([0, .9582, 10.165], [0, 1, 0], .0050, .0034));
    for (const k of tri) m.gira(-k * G1, () => { m.em('aco'); for (const x of [-.047, .033]) m.recorte([[10.405, .804], [10.405, .846], [10.432, .822], [ZH + .010, RH + .017], [ZH + .013, RH + .006], [ZH + .008, RH - .002], [10.42, .797]], x, x + .014); });
    for (let i = 0; i < 6; i++) m.gira((i - 2.5) * G1, () => m.paraf([0, .886, 10.207], [0, 0, 1], .0052)); for (let i = 0; i < 12; i++) m.gira((i - 5.5) * G1 / 2, () => m.paraf([0, .851, 10.416], [0, 1, 0], .0032, .003));
    m.gira(-vT, () => { m.em('estr'); const I = [[-.017, .857], [.017, .857], [.017, .861], [.0045, .8625], [.0045, .8745], [.017, .876], [.017, .880], [-.017, .880], [-.017, .876], [-.0045, .8745], [-.0045, .8625], [-.017, .861]]; m.loft([10.405, 10.775].map((z) => I.map(([x, y]) => [x, y, z])), false); for (const z of [10.405, 10.775]) m.caixa(0, .8685, z, .036, .026, .006); m.caixa(0, .852, 10.415, .05, .018, .028); for (const x of [-.018, .018]) { m.paraf([x, .861, 10.415], [0, 1, 0], .0042, .0035); m.em('casca').caixa(x * .6, .8445, 10.31, .014, .0035, .18, .001).em('estr'); } });
    const atuador = (ang, r, z1, R, lado) => m.gira(-ang, () => {
      m.em('corpo').tubo([0, r, 10.0], [0, r, z1 - .035], R, 30, R, .0015); m.em('estr').tubo([0, r, z1 - .036], [0, r, z1 - .012], R + .003, 30, R + .003, .002).tubo([0, r, z1 - .012], [0, r, z1], R * .74, 6, R * .74, .0015).tubo([0, r, 10.226], [0, r, 10.236], R + .0025, 30, R + .0025, .0015);
      m.em('paraf'); for (let i = 0; i < 4; i++) { const a = (i + .5) * PI / 2; m.tubo([Math.cos(a) * (R + .001), r + Math.sin(a) * (R + .001), z1 - .046], [Math.cos(a) * (R + .001), r + Math.sin(a) * (R + .001), z1 - .010], .0026, 8, .0026, .0005); }
      // tomadas e canos: avanço e recuo
      for (const [z, s] of [[10.250, 1], [z1 - .024, -1]]) { m.em('estr').tubo([s * lado * R * .7, r, z], [s * lado * (R + .012), r, z], .0068, 6, .0068, .001); const x = s * lado * (R + .012); m.em('tubo').cano([[x, r, z], [x + s * lado * .010, r - .001, z], [x + s * lado * .017, r - .012, z - .006], [x + s * lado * .018, .8545, z - .022], [x + s * lado * .017, .8525, Math.max(10.262, z - .05)], [x + s * lado * .012, .8525, s > 0 ? 10.232 : 10.246]], .0036, 8, 20); }
    });
    atuador(v8, .880, 10.268, .0235, 1); atuador(v9, .912, 10.425, .0215, 1);
    m.em('tubo'); for (const [z, r] of [[10.232, .8522], [10.246, .8522]]) m.cano(Array.from({ length: 25 }, (_, i) => pol(mist(-3 * G1, 3 * G1, i / 24), r, z)), .0046, 8, 48);
    for (let i = 0; i < 6; i++) m.gira((i - 2.5) * G1 + .06, () => m.em('estr').caixa(0, .8575, 10.239, .012, .004, .034, .001).caixa(0, .852, 10.239, .012, .009, .005, .001));
    m.em('tubo').cano([pol(-.40, .8488, 10.30), pol(-.2, .8488, 10.292), pol(0, .8488, 10.30), pol(.25, .8488, 10.292), pol(.40, .8488, 10.30)], .0025, 6, 40); G.fixo = m.geo();
  }
  { // câmara: forro ondulado, anéis em V com braços radiais, barras de injeção com bicos, ignitor, cone e palhetas da turbina
    const m = new Malha().em('forro'), f = []; for (let i = 0; i <= 140; i++) { const z = mist(9.42, 10.418, i / 140), k = suave(9.62, 9.70, z) * (1 - suave(10.36, 10.40, z)); f.push([z, .7835 + .0042 * Math.cos((z - 9.7) / .046 * 2 * PI) * k]); } f.push([10.428, .7830], [10.441, .7812], [10.4415, .7828], [10.430, .7856], [10.415, .7915]); m.rev(f.reverse(), 108);
    const calha = (z, h, e, p) => [[z, 0], [z + .010, h * .34], [z + .058, h], [z + .0585, h - e], [z + .013, h * .34 - e], [z + .0065, 0]].map(([a, b]) => [a, b]);
    for (const [r, h] of [[.24, .034], [.5, .038], [.72, .032]]) { const P = [[9.900, 0], [9.908, h * .30], [9.962, h], [9.9635, h - .0042], [9.914, h * .22], [9.909, 0], [9.914, -h * .22], [9.9635, -h + .0042], [9.962, -h], [9.908, -h * .30], [9.900, 0]]; m.em('anel').rev(P.map(([z, y]) => [z, r + y]), 96); }
    for (let i = 0; i < 12; i++) for (const s of [-1, 1]) m.gira(i / 12 * 2 * PI + s * .078, () => m.caixa(0, .768, 9.915, .066, .038, .200, .004));   // suportes do anel de fora; os dois de cima tapam a ponta da raiz da aleta, que atravessa o forro em 1 cm
    for (let i = 0; i < 12; i++) m.gira(i / 12 * 2 * PI, () => { for (const [a, b] of [[.262, .480], [.520, .702]]) { const s = (y) => { const w = .021; return [[0, 9.895], [w * .34, 9.904], [w, 9.955], [w - .0038, 9.957], [w * .2, 9.909], [-w * .2, 9.909], [-w + .0038, 9.957], [-w, 9.955], [-w * .34, 9.904]].map(([x, z]) => [x, y, z]).reverse(); }; m.em('anel').loft([s(a), s(b)], false); } });
    for (let i = 0; i < 24; i++) m.gira((i + .5) / 24 * 2 * PI, () => { const curta = i % 2; m.em('barra').loft([[.782, 1], [curta ? .42 : .155, .8]].map(([y, k]) => [[0, 9.772], [.0065, 9.782], [.0065, 9.800], [0, 9.812], [-.0065, 9.800], [-.0065, 9.782]].map(([x, z]) => [x * k, y, 9.79 + (z - 9.79) * k]))); for (const y of curta ? [.47, .55, .64, .72] : [.21, .29, .47, .55, .64, .72]) for (const s of [-1, 1]) m.tubo([s * .004, y, 9.792], [s * .0105, y, 9.792], .0032, 8, .0022); m.tubo([0, .775, 9.79], [0, .789, 9.79], .016, 16, .016, .002); });
    m.gira(-.62, () => { m.em('barra').tubo([0, .789, 9.846], [0, .575, 9.866], .012, 20, .0105, .001).tubo([0, .577, 9.866], [0, .553, 9.868], .0075, 16, .006, .001); m.tubo([0, .789, 9.845], [0, .765, 9.847], .022, 6, .022, .002); });
    m.em('fundo').rev([[9.44, .312], [9.52, .308], [9.62, .285], [9.72, .235], [9.80, .165], [9.85, .095], [9.872, .035], [9.875, .0002]], 96);
    for (let i = 0; i < 15; i++) m.gira(i / 15 * 2 * PI, () => { const s = (y, k) => Array.from({ length: 14 }, (_, j) => { const t = j / 14 * 2 * PI, x = (1 - Math.cos(t)) / 2, e = .016 * k * Math.sin(t) * (1.25 - .75 * x); return [e, y, 9.50 + .13 * k * x]; }).reverse(); m.loft([s(.29, 1), s(.788, 1.1)], false); });
    for (let i = 0; i < 64; i++) m.gira(i / 64 * 2 * PI, () => { const s = (y, k) => [[-.014, -.018], [-.003, -.004], [.012, .018], [.010, .020], [-.007, .000], [-.016, -.014]].map(([x, z]) => [x * k, y, 9.445 + z]).reverse(); m.loft([s(.31, 1), s(.55, 1.15), s(.785, 1.3)], false); });
    m.rev([[9.40, .79], [9.40, .0002]], 72); G.camara = m.geo(40);
  }
  return G;
}

// ---------------- material único: o tipo da peça vem do vértice
const V_CAB = 'uniform float uLado; attribute float aT; out vec3 vPB; out vec3 vNB; out float vT; flat out float vId;';
const V_POS = `vT=aT;
#ifdef USE_INSTANCING
 vPB=(instanceMatrix*vec4(position,1.)).xyz; vNB=mat3(instanceMatrix)*normal; vId=float(gl_InstanceID)+uLado*37.;
#else
 vPB=position; vNB=normal; vId=uLado*37.;
#endif
`;
const G_CAB = `in vec3 vPB; in vec3 vNB; in float vT; flat in float vId; uniform sampler2D tA,tR,tM,tI; uniform float uGlow,uCalor; uniform vec3 uJatoC; uniform vec4 uB0,uB1,uB2; ${G_SOLO}
float lB;   // nível de mip para 1 repetição por metro
#define TL(tx,p,k) textureLod(tx,p,lB+log2(k))
float im(vec2 p,float k){ return clamp((TL(tI,p,k).r-.065)*6.,0.,1.2); }   // k: repetições por metro; a foto de sujeira só usa de .06 a .26
float imS(vec2 p,float k,float m){ return clamp((textureLod(tI,p,max(lB+log2(k),m)).r-.065)*6.,0.,1.2); }   // idem, nunca mais nítida que o mip m: a têmpera muda em centímetros
float hB(float n){ return fract(sin(n*91.345+1.7)*47453.5453); }
float faixaB(float d,float w,float f){ return clamp((w-abs(d))/f+.5,0.,1.); }
float raioB(float z){ return z<10.43?.785:(z<uB0.x?mix(.795,uB0.y,(z-10.43)/(uB0.x-10.43)):mix(uB0.y,uB0.w,(z-uB0.x)/(uB0.z-uB0.x))); }
// corpo negro na aproximação de Wien, T em milhares de K; 1,0 no vermelho a 1500 K
vec3 brasa(float T){ return vec3(1.,1.678*exp(-2.573/T),3.885*exp(-7.355/T))*exp(15.725-23.587/T); }
// quanto de céu um ponto de dentro do bocal enxerga pela boca: parede do tubo ou disco virado para trás
float bocaB(vec3 p,vec3 n){ float z=p.z, zs=uB0.z, R=uB0.w, k1=1.; if(z<uB0.x){ float L=uB0.z-uB0.x; k1=uB0.w*uB0.w/(uB0.w*uB0.w+L*L)*1.5; k1=min(k1,1.); zs=uB0.x; R=uB0.y; }
  float d=max(zs-z,0.), k=d/(R+raioB(z)), w=(k*k+.5)/sqrt(k*k+1.)-k, disco=R*R/(R*R+d*d); float F=mix(w,disco,clamp(n.z,0.,1.)); F*=mix(1.,.3,clamp(-n.z,0.,1.)); return (z<uB0.x?1.9:1.)*k1*F/(1.-.4*(1.-F)); }
vec3 relevoB(vec3 n,float h){ vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition), r1=cross(dy,n), r2=cross(n,dx); float d=dot(dx,r1); return normalize(abs(d)*n-sign(d)*(dFdx(h)*r1+dFdy(h)*r2)); }
// têmpera do titânio e do níquel ao ar: natural, palha, bronze, púrpura, azul, cinza-azulado
vec3 tempera(float k){ vec3 c=mix(vec3(.42,.405,.38),vec3(.50,.41,.27),smoothstep(.10,.28,k)); c=mix(c,vec3(.34,.225,.145),smoothstep(.28,.44,k)); c=mix(c,vec3(.215,.145,.185),smoothstep(.44,.56,k)); c=mix(c,vec3(.135,.165,.255),smoothstep(.56,.70,k)); return mix(c,vec3(.215,.22,.225),smoothstep(.72,.95,k)); }
`;
const G_COR = `int tp=int(vT+.5); float fr=gl_FrontFacing?1.:-1.; vec3 nO=normalize(vNO)*fr, nB=normalize(vNB)*fr, aN=abs(nO); vec2 uvT=(aN.x>aN.y&&aN.x>aN.z)?vPO.zy:(aN.y>aN.z?vPO.zx:vPO.xy);
float fX=max(length(dFdx(vPO)),1e-5), fY=max(length(dFdy(vPO)),1e-5), fB=max(fX,fY), rB=length(vPB.xy), sor=hB(vId+vT*7.3); vec2 uvD=uvT+vec2(sor*3.1,sor*7.7);
lB=log2(sqrt(fX*fY)*4096.)-.3; float met=smoothstep(.085,.13,dot(TL(tA,uvD*1.1,1.1).rgb,vec3(.33))), suj=im(uvD*.9,.9), suj2=im(uvD*vec2(.21,.8)+.31,.8), rgT=TL(tR,uvD*1.1,1.1).g; vec4 mic=TL(tM,uvD/.35,2.857);
vec3 cB=vec3(.36,.345,.33); float ruB=.40, meB=1., hh=0., Tk=0., gas=0.;
if(tp>=1&&tp<=4){ gas=step(nO.y,-.3); float s=tp==2?vPO.z+.44:vPO.z, L=tp<3?.44:.86, kz=s/L, x=vPO.x;
  if(gas>.5){   // lado do gás: óxido claro, fuligem em fios, telhas com furos de filme, faixa polida onde o vedante corre
    float fio=im(vec2(x*1.6+sor*5.,vPB.z*.42+sor*3.),1.6), fio2=im(vec2(x*6.+sor*3.,vPB.z*1.1+sor),6.), gr=TL(tM,vec2(x*3.+sor,vPB.z*2.6),3.).a, me=(tp==1?mix(.262,.150,kz):tp==2?mix(.074,.140,kz):tp==3?mix(.150,.172,kz):mix(.140,.176,kz))*.5;
    // cerâmica cáqui ou cinza conforme a pétala; onde ela descascou o metal ficou preto, em manchas compridas de borda nítida
    cB=mix(vec3(.255,.228,.172),vec3(.205,.198,.188),hB(vId*3.7+vT)); cB*=mix(1.12,.48,smoothstep(.2,.9,fio)); cB=mix(cB,vec3(.21,.138,.080),.5*smoothstep(.45,.85,suj2)); cB*=.74+.5*sor;
    float pm=im(vec2(x*2.7+sor*9.,vPB.z*.75+sor*7.),2.7)*.55+gr*.42+(tp==2||tp==4?.20:.24*smoothstep(.72,1.,abs(x)/me))+.26*(kz-.55)*(tp>2?1.:-.5), pt=smoothstep(.80,.815+fB*6.,pm);
    cB*=1.+.20*smoothstep(.08,.0,.80-pm)*(1.-pt); cB=mix(cB,vec3(.052,.046,.042)*(.6+.8*fio2),pt*.93); hh-=.00035*pt; ruB=mix(.64,.50,pt)+.14*(fio-.4); meB=.3;
    if(tp==3) hh+=.00030*cos(s*598.4)*(1.-smoothstep(.0016,.0040,fB))*(1.-.5*pt);   // nervuras finas atravessadas, a cada 10,5 mm
    if(tp==1||tp==3){ float n=tp==1?3.:6., a=tp==1?.004:.008, b=tp==1?.432:.86, q=(s-a)/(b-a)*n, d=(q-floor(q))*(b-a)/n;
      float jx=(fract(x/.0092+.5*mod(floor(q),2.))-.5)*.0092, fu=clamp((.0017-length(vec2(jx,d-.013)))/fB+.5,0.,1.)*step(abs(x),.07); fu=mix(fu,.10*faixaB(d-.013,.002,fB),smoothstep(.0012,.0032,fB)); cB*=1.-.9*fu; ruB=mix(ruB,.95,fu);
      cB*=1.-.35*exp(-d*90.)-.25*exp(-abs(d-.013)*160.); cB*=1.+.10*smoothstep((b-a)/n-.012,(b-a)/n,d);
      float r0=tp==1?mix(.795,.48,kz):mix(.48,.526,kz), r1=tp==1?mix(.795,.75,kz):mix(.75,.915,kz), ws=tp==1?mix(.074,.140,kz):mix(.140,.176,kz), x0=r0*${TA.toFixed(5)}-ws*.5077, x1=r1*${TA.toFixed(5)}-ws*.5077, at=smoothstep(x0-.002,x0+.004,abs(x))*(1.-smoothstep(x1,x1+.004,abs(x)));
      float ri=smoothstep(.35,.8,TL(tM,vec2(s*5.3+sor,abs(x)*.55),5.3).b+.35*im(vec2(s*11.,abs(x)*1.2),11.)); at*=.35+.65*ri; cB=mix(cB,vec3(.42,.39,.355),at*.5); ruB=mix(ruB,.36,at*.8); meB=mix(meB,.9,at); hh-=.00012*ri*at;
    } else { float bo=(tp==2?mix(.074,.140,kz):mix(.140,.176,kz))*.5-abs(x); cB=mix(cB,vec3(.52,.49,.45),.45*smoothstep(.006,.001,bo)); ruB=mix(ruB,.42,smoothstep(.006,.001,bo)); float g=(fract(s/.143)-.5)*.143; cB*=1.-.55*faixaB(g,.0011,fB); }
    Tk=(tp<3?uB1.y*1.02:uB1.z*mix(1.03,.80,smoothstep(.0,1.,kz)))*(1.-.09*smoothstep(.3,.8,fio)-.05*sor-.03*fio2); cB*=mix(1.,.62,smoothstep(.90,1.,kz)*(tp>2?1.:0.));
  } else { cB=mix(tempera(.30+.45*kz+.25*(suj-.5)),vec3(.30,.285,.27),.45)*.85; ruB=.46; Tk=uB1.z*.80; float fu=smoothstep(.975,.99,kz)*(tp>2?1.:0.); cB*=1.-.72*fu; ruB=mix(ruB,.7,fu); }
} else if(tp==5){   // pétala externa: chapa de titânio com têmpera, fileiras de rebites e escorridos
  float s=vPO.z, w=s<.17?mix(.11,.285,smoothstep(.045,.17,s)):mix(.285,.190,(s-.17)/${(B.LF - .17).toFixed(4)}), bo=w*.5-abs(vPO.x), k=s/${B.LF.toFixed(4)}, on=im(vec2(vPO.x*1.7+sor*4.,s*.6+sor),1.7);
  float on2=im(vec2(vPO.x*.8+sor*6.,s*1.7+sor*2.),1.7), so2=hB(vId*1.7+3.1), kt=.13+k*.63+.24*(sor-.5)+.42*(imS(vec2(vPO.x*1.7+sor*4.,s*.6+sor),1.7,6.3)-.5)+.24*(imS(vec2(vPO.x*.8+sor*6.,s*1.7+sor*2.),1.7,6.3)-.5)+.07*(on-.5)+.14*smoothstep(.035,0.,bo)*k; cB=mix(tempera(kt),vec3(.215,.205,.195),.36)*(.40+.17*met)*(.78+.38*so2); cB*=1.-.20*smoothstep(.45,.95,on2)*smoothstep(.1,.6,k); ruB=.45+.17*suj+.08*mic.b+.06*so2; meB=.92;
  float ba=step(.19,s); vec2 rb=vec2(bo-.013,(fract(s/.0245)-.5)*.0245); float dr=length(rb), rr=clamp((.0031-dr)/fB+.5,0.,1.)*ba, an=faixaB(dr-.0033,.00035,fB)*ba*(1.-smoothstep(.0012,.003,fB)); hh+=.00055*smoothstep(.0033,.0018,dr)*ba; cB*=1.-.45*an; cB=mix(cB,cB*1.12+.02,rr*.6); cB*=1.-.22*exp(-dr*230.)*ba;
  float md=vPO.x, cr=faixaB(abs(md)-.030*mix(1.6,1.,k),.0007,fB)*step(.22,s)*step(s,.86); cB*=1.-.35*cr; hh+=.0010*smoothstep(.034,.028,abs(md)/mix(1.6,1.,k))*smoothstep(.20,.24,s)*smoothstep(.88,.84,s);   // reforço estampado no meio
  float es=smoothstep(.42,.9,im(vec2(vPO.x*7.+sor*9.,s*.23),7.)); cB*=1.-.30*es*smoothstep(.15,.5,k); cB=mix(cB,vec3(.085,.078,.072),.72*smoothstep(.90,1.,k+.05*(on-.5))); ruB=mix(ruB,.62,smoothstep(.88,1.,k)); if(nO.y<-.3){ cB=vec3(.16,.15,.14); ruB=.6; }
} else if(tp==6){ float k=vPO.z/${(B.LF - .17).toFixed(4)}; cB=mix(tempera(.35+.5*k+.2*(suj-.5)),vec3(.20,.19,.185),.5)*.55; meB=.9; float ri=smoothstep(.4,.8,TL(tM,vec2(vPO.z*4.+sor,vPO.x*.5),4.).b); cB=mix(cB,vec3(.42,.40,.37),.35*ri*smoothstep(.02,.05,abs(vPO.x))); ruB=.54-.1*ri; }
else if(tp==7){ cB=vec3(.80,.80,.81)*(1.-.10*suj2); ruB=.075+.10*smoothstep(.5,.9,suj); }
else if(tp==8){ cB=mix(vec3(.47,.455,.42),vec3(.30,.275,.24),smoothstep(.45,.8,suj)*.7); ruB=.36+.2*suj; float z=vPO.z; cB=mix(cB,vec3(.55,.36,.03),faixaB(z-10.245-step(10.33,z)*.105,.006,fB)*.8); meB=1.-.8*faixaB(z-10.245-step(10.33,z)*.105,.006,fB); }
else if(tp==9){ cB=mix(vec3(.52,.49,.44),vec3(.46,.37,.24),suj*.6); ruB=.26+.15*suj; }
else if(tp==10){ cB=vec3(.36,.345,.32)*(.75+.5*sor); ruB=.36+.2*suj; }
else if(tp==11){   // forro: cerâmica clara, ondulado com furos de refrigeração e riscas de calor alinhadas às barras
  gas=1.; float a=atan(vPB.y,vPB.x), z=vPB.z; vec2 q=vec2(a*${(162 / (2 * PI)).toFixed(4)},z/.0230); q.x+=.5*mod(floor(q.y),2.); vec2 g=vec2((fract(q.x)-.5)*.0304,(fract(q.y)-.5)*.0230); float dm=length(g), ma=step(9.66,z)*step(z,10.385), fu=clamp((.0042-dm)/fB+.5,0.,1.)*ma, bi=clamp((.0056-dm)/fB+.5,0.,1.)*ma-fu;
  float ris=.5+.5*cos(a*24.), fi=im(vec2(a*1.909859,z*.3),2.4), fj=im(vec2(a*.636620,z*1.1),1.1); cB=mix(vec3(.47,.435,.38),vec3(.30,.255,.205),smoothstep(.35,.8,fi)); cB=mix(cB,vec3(.16,.135,.115),.55*smoothstep(.5,.9,fj)); cB*=mix(1.,.80,ris*smoothstep(9.9,10.2,z)); cB*=(1.+.25*bi)*(1.-.94*fu); cB*=1.-.30*exp(-dm*260.)*ma; ruB=mix(.66,.95,fu); meB=.2; Tk=uB1.x*(1.+.07*ris-.10*fi-.05*fj)*(1.-.10*bi)*(1.-.35*fu)*smoothstep(9.70,9.98,z);
} else if(tp==12){ cB=mix(vec3(.20,.175,.155),vec3(.12,.085,.065),suj2)*(.7+.6*suj); ruB=.72; meB=.5; gas=1.; float a=atan(vPB.y,vPB.x), tr=nB.z>.1?1.:.86; Tk=uB1.w*tr*(1.-.07*suj2-.05*smoothstep(.4,.9,.5+.5*sin(a*24.)));   // borda de trás segura a chama: é a parte mais quente
} else if(tp==13){ cB=vec3(.29,.25,.21)*(.6+.6*suj); ruB=.50; gas=1.; Tk=uB1.w*.72; }
else if(tp==14){ cB=vec3(.24,.225,.205)*(.5+.8*suj); ruB=.62; gas=1.; Tk=uB1.w*.74+.03*suj; }
else if(tp==15){ float a=atan(vPB.y,vPB.x); cB=mix(vec3(.34,.325,.29),vec3(.20,.18,.155),smoothstep(.35,.8,suj))*(.9+.2*met); cB=mix(cB,tempera(.33+.25*(suj2-.5)),.35*smoothstep(10.25,10.43,vPB.z)); ruB=.42+.22*suj; float so=faixaB(vPB.z-10.292,.0016,fB); cB=mix(cB,vec3(.30,.27,.25),so*.6); hh+=.0006*smoothstep(.003,.0,abs(vPB.z-10.292)); }
else if(tp==16){ cB=mix(vec3(.33,.32,.31),tempera(.15+.26*suj2),.28)*(.8+.35*met); ruB=.34+.2*suj; float fu=smoothstep(.10,.45,vPB.z-uB2.x); cB*=1.-.72*fu; ruB=mix(ruB,.62,fu); }   // perto da boca, fuligem
else if(tp==17){ cB=vec3(.60,.59,.58); ruB=.14+.2*suj; }
else { cB=mix(vec3(.385,.37,.345),tempera(.14+.20*suj2),.30)*(.78+.3*met)*(1.-.16*suj); ruB=.36+.22*suj; float us=smoothstep(.45,.9,mic.b); cB=mix(cB,vec3(.50,.48,.45),us*.25); }
// graxa e poeira nos vãos do mecanismo
if(gas<.5&&tp!=5&&tp!=7){ float gr=smoothstep(.93,.85,rB)*smoothstep(10.95,10.6,vPB.z)*smoothstep(.35,.75,suj2); cB*=1.-.42*gr; ruB=mix(ruB,.58,gr*.6); }
diffuseColor.rgb=cB;`;
const G_AO = `float oc=1.; vec3 L0=uJatoC*uB2.w;
#if NUM_DIR_LIGHTS > 0
if(gas>.5&&vPB.z<uB0.x){ vec3 sB=vMB*inverseTransformDirection(directionalLights[0].direction,viewMatrix); float f=sB.z>.01?smoothstep(uB0.y+.004,uB0.y-.004,length(vPB.xy+sB.xy/sB.z*(uB0.x-vPB.z))):0.; reflectedLight.directDiffuse*=f; reflectedLight.directSpecular*=f; }
#endif

if(gas>.5){ oc=bocaB(vPB,nB); reflectedLight.indirectDiffuse*=oc*vec3(1.24,1.,.72); vec3 rd=reflect(normalize(vPB-uOlhoB),nB); float d=uB0.z-vPB.z, es=.12; if(rd.z>.02){ vec2 q=vPB.xy+rd.xy*d/rd.z; float b=.05+material.roughness*d*.7; es=mix(.12,1.,smoothstep(uB0.w+b,max(uB0.w-b,0.),length(q))); } reflectedLight.indirectSpecular*=es*mix(oc,1.,.35)*vec3(1.12,1.,.82); }
else { float rf=uB2.y-max(vPB.z-uB2.x,0.)*uB2.z, pr=vPB.z>uB2.x?rf-.002-rB:0., ba=smoothstep(.835,.935,rB); oc=vPB.z<uB2.x?mix(.30,1.,ba):mix(1.,.10,smoothstep(.0,.07,pr)); if(tp==5&&nO.y<-.3) oc=.12; if(tp==5&&nO.y>-.3) oc=1.; if((tp==1||tp==3||tp==2||tp==4)) oc=min(oc,.35); reflectedLight.indirectDiffuse*=oc; reflectedLight.indirectSpecular*=mix(oc,1.,.15); }`;
const G_DEPOIS = `{ vec3 lz=vec3(0.);
if(gas>.5){ float at=smoothstep(9.88,10.02,vPB.z), zt=smoothstep(uB0.z,uB0.x,vPB.z); lz=L0*at*mix(.9,5.2,zt*zt)*(.72+.28*clamp(-nB.z,-1.,1.)); lz+=L0*(1.-at)*1.4*clamp(nB.z*.5+.6,0.,1.); }
else for(int k=0;k<3;k++){ vec3 l=vec3(0.,0.,uB0.z+.55+float(k)*1.5)-vPB; float d2=dot(l,l); lz+=uJatoC*uB2.w*max(dot(nB,l)/sqrt(d2)*.8+.2,0.)/(d2+.5)*(1.-.28*float(k))*2.4*oc; }
outgoingLight+=diffuseColor.rgb*lz; if(gas<.5) outgoingLight+=diffuseColor.rgb*(1.-metalnessFactor*.75)*luzSolo(inverseTransformDirection(normal,viewMatrix),vPW)*.3*oc; outgoingLight+=vec3(1.,.28,.07)*uCalor*uCalor*.1*smoothstep(.2,-1.,nB.y*.8+nB.z*.9)*step(gas,.5)*oc; }`;

export class Bocal {
  // so: Sombras; det: texturas de detalhe da nave; uni: uniforms da nave (uJatoC, uGlow, uCalor…)
  constructor(so, det, uni) {
    this.u = { uB0: u(new THREE.Vector4()), uB1: u(new THREE.Vector4()), uB2: u(new THREE.Vector4()), uOlhoB: u(V3(0, 0, 0)) }; this.lados = [];
    this.g = pecas(); this.mat = (lado) => remenda(new THREE.MeshStandardMaterial(), so, {   // um material por motor (mesmo programa): sujeira e têmpera não se repetem
      chave: 'bocalCD', uniforms: { uLado: u(lado), tA: u(det.mAlb), tR: u(det.mRug), tM: u(det.micro), tI: u(det.imp), ...uni, ...this.u }, vtxCab: V_CAB + ' flat out vec3 uOlhoB; flat out mat3 vMB;', vtx: V_POS + 'vMB=transpose(mat3(modelMatrix)); uOlhoB=vMB*(cameraPosition-modelMatrix[3].xyz);', cab: G_CAB + ' flat in vec3 uOlhoB; flat in mat3 vMB;', cor: G_COR,
      rug: 'roughnessFactor=clamp(ruB+(rgT-.17)*.45+mic.b*.06,.05,1.); metalnessFactor=meB;', norm: 'if(hh!=0.||fB<.004) normal=relevoB(normal,hh+(tp==7?0.:.00003*mic.a));', emi: 'if(Tk>.7) totalEmissiveRadiance+=brasa(Tk)*7.;', ao: G_AO, depois: G_DEPOIS,
    });
  }
  // instala um bocal no grupo da nacele
  monta(grupo) {
    const l = { m: {} }, mat = this.mat(this.lados.length); for (const [k, n] of Object.entries({ of: N, anel2: 6, os: N, df: N, ds: N, forq: N, fixo: 6, anel1: 6, cf: N, cs: N, biela: N })) { const o = l.m[k] = new THREE.InstancedMesh(this.g[k], mat, n); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; grupo.add(o); }
    const c = new THREE.Mesh(this.g.camara, mat); c.frustumCulled = false; grupo.add(c); this.lados.push(l); this.estado({});   // `est` já existe antes do primeiro quadro (a chama lê dali)
  }
  // pot, mach, pres, alt e modo aceitam número ou função de t; abertura 0..1 manda na geometria
  estado({ t = 0, pot = MIL, mach = 0, pres = null, alt = null, modo = 0, abertura = null }) {
    const vivo = typeof pot === 'function', L = vivo ? bocalEm(t, { pot, mach, pres, alt, modo }) : leiBocal({ pot, mach: em(mach, t), pres: em(pres, t), alt: em(alt, t), modo: em(modo, t) });
    if (abertura != null) { const k = limita(abertura); L.r8 = mist(B.r8[0], .72, k); L.r9 = mist(.55, B.r9[1], k); }
    const lig = suave(.02, .1, em(pot, t)), R = new THREE.Matrix4(), Q = new THREE.Matrix4(); let p0;
    this.lados.forEach((l, i) => {
      // o controle corrige a área o tempo todo (±0,4%) e a queima sacode as pétalas em décimos de milímetro
      const k = lig * .0021, r8 = limita(L.r8 * (1 + k * tremor(t * 2.3, i * 4 + 1) + k * .35 * tremor(t * 9.1, i * 4 + 2)), ...B.r8), r9 = limita(L.r9 * (1 + k * tremor(t * 2.3, i * 4 + 1) + k * .8 * tremor(t * 3.1, i * 4 + 3)), ...B.r9), p = pose(r8, r9), am = lig * (.00016 + .00034 * L.chama); if (!i) p0 = p;
      const poe = (nome, [z, r, a], meio, forca) => { const o = l.m[nome]; for (let j = 0; j < o.count; j++) { const v = forca * am * Math.sin(2 * PI * (47 + 3.1 * (j * 7 % 5)) * t + j * 2.4 + i); o.setMatrixAt(j, R.makeRotationZ((j + meio) / o.count * 2 * PI).multiply(Q.copy(M4(z, r, a + v)))); } o.instanceMatrix.needsUpdate = true; };
      poe('cf', p.cf, 0, .3); poe('cs', p.cs, .5, .3); poe('df', p.df, 0, 1); poe('ds', p.ds, .5, 1); poe('of', p.of, 0, 1); poe('os', p.os, .5, 1); poe('biela', p.biela, 0, 0); poe('forq', p.forq, 0, .5);
      poe('anel1', [p.z1, 0, 0], 0, 0); poe('anel2', [p.z2, 0, 0], 0, 0); poe('fixo', [0, 0, 0], 0, 0);
    });
    const T = L.temp; this.u.uB0.value.set(p0.z8, p0.r8, p0.z9, p0.r9); this.u.uB1.value.set(T.forro, T.petala * .97, T.petala, T.anel).multiplyScalar(.001); this.u.uB2.value.set(p0.zf, B.RF, Math.tan(p0.tf), L.chama);
    return this.est = { ...L, ...p0, r8: p0.r8, r9: p0.r9 };
  }
}
