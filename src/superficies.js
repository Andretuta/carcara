// Superfícies móveis da Carcará: elevons, flapes de bordo de ataque, lemes, freio dorsal, flape de corpo, portas do canhão e persianas dos jatos de manobra.
// Cada peça é recortada dos próprios triângulos do casco (mesma posição de repouso, normal e uv): parada, a pintura continua sem salto; o vão ganha geometria de verdade.
// Ângulos em graus. elev* > 0: bordo de fuga para baixo · bordo > 0: bordo de ataque para baixo · leme > 0: bordo de fuga para a esquerda (nariz vai para a esquerda)
// freio 0..60 · corpo 0..22,5 (para baixo) · rcsDir e rcsEsq 0..1 (persianas). Verificação: node ferramentas/superficies.teste.mjs
import { THREE, u, mist, limita, suave } from './nucleo.js';
import { remenda } from './sombra.js';
import { G_SOLO, TIPO } from './pele.js';
import { atitudeEm, CARC, G0, GRAU } from './voo.js';
import { alt, param, torno, junta, yref, XN } from './nave.js';
import { fases } from './baia.js';

const PI = Math.PI, v3 = (x, y, z) => new THREE.Vector3(x, y, z), Y = v3(0, 1, 0), GS = .010;   // GS: folga lateral de cada peça
const _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _a = v3(), _b = v3(), _c = v3(), _d = v3(), _e = v3(), UM = v3(1, 1, 1);

// ================================================================ comandos de voo
// Limites e taxas de aviões reais: elevon ±30° a 60°/s e leme ±30° (F-16XL, NASA TP-2004-212046); flape de bordo de ataque 0 a 25° a 25°/s, atraso .136 s e leme a 120°/s (F-16, NASA TP-1538);
// freio 0 a 60° a 24°/s (F/A-18, NASA TM-107601). O elevon da Carcará para em ±25° para o nariz não tocar o lábio da asa.
export const LIM = { elev: 25, vElev: 60, tElev: .0495, bordo: 25, vBordo: 25, tBordo: .136, leme: 30, vLeme: 120, freio: 60, vFreio: 24, corpo: 22.5 };
// derivadas por radiano e inércias estimadas para um delta de 24 t; é delas que sai o ângulo que cada manobra pede
const AER = { c: 9, Ixx: 1.9e5, Iyy: 5.5e5, a0: 4 * GRAU, Cmq: -1.2, Cmd: -.28, Clp: -.2, Cld: .07 }, DT = 1 / 60, JAN = 90, MEMO = new WeakMap(), CHAVES = ['solo', 'nivel', 'flape', 'nMax', 'alfaMax', 'rolaMax', 'm', 'suaviza', 'passo', 'turb', 'rola'];
const ondas = (t, s) => Math.sin(6.9 * t + s * 2.1) * .5 + Math.sin(15.1 * t + s * 4.3) * .3 + Math.sin(29.7 * t + s * 1.7) * .14 + Math.sin(47.3 * t + s * 5.9) * .06;
const val = (f, t) => (typeof f === 'function' ? f(t) : f || 0), satura = (x, m) => limita(x, -m, m);
const doTempo = (o, t) => { const r = { ...o }; for (const k of ['solo', 'nivel', 'flape']) if (typeof o[k] === 'function') r[k] = o[k](t); return r; };

// Ângulos de todas as superfícies para a trajetória pos(t) → {x,y,z}. Função pura: a grade de 1/60 s só guarda contas já feitas, nunca muda o resultado.
// opções: as de atitudeEm (solo, nivel e flape em número ou função do tempo) + rola(t) em radianos, quando a cena inclina a nave por conta própria (a mesma que vai para aponta), freio 0..1 (número ou função do tempo), turb (tremor do fly-by-wire, 1 = ar calmo), rcs [[instante, sentido, 1 arfagem | 0 rolagem]] como em b.sopro
export function comandos(pos, t, o = {}) {
  let l = MEMO.get(pos); if (!l) MEMO.set(pos, l = []); let c = l.find((e) => CHAVES.every((k) => e.o[k] === o[k])); if (!c) { if (l.length > 7) l.shift(); l.push(c = { o: { ...o }, m: [new Map(), new Map(), new Map()] }); }
  const [mA, mB, mS] = c.m, guarda = (M, k, f) => { let v = M.get(k); if (v === undefined) { if (M.size > 4000) M.clear(); M.set(k, v = f(k)); } return v; };
  const fis = (x) => { const a = atitudeEm(pos, x, doTempo(o, x)); return o.rola ? { ...a, rola: o.rola(x) } : a; }, at = (k) => guarda(mA, k, () => fis(k * DT)), arf = (k) => { const a = at(k); return G0 / a.vel * (a.n - Math.cos(a.rola)) + (at(k + 3).alfa - at(k - 3).alfa) / (6 * DT); };
  // com pouco ar (q < 3 kPa) quem acelera a nave são os jatos, não a superfície
  // o que a manobra pede, em graus: [int. dir., ext. dir., int. esq., ext. esq., alfa, bordo (parte fixa), leme]
  const pede = (k) => guarda(mB, k, () => {
    const a = at(k), T = k * DT, H = 3 * DT, V = a.vel, qs = Math.max(400, a.q) * CARC.S, qi = Math.max(3000, a.q) * CARC.S, kq = suave(100, 900, a.q), M = a.mach;   // no ônibus espacial os jatos de rolagem param a 10 psf (479 Pa) e os de arfagem a 20 psf (958 Pa)
    const p = -(at(k + 3).rola - at(k - 3).rola) / (2 * H), dp = -(at(k + 3).rola - 2 * a.rola + at(k - 3).rola) / (H * H), q = arf(k), dq = (arf(k + 3) - arf(k - 3)) / (2 * H), Cma = mist(-.12, -.30, suave(.92, 1.1, M));
    const e = (AER.Iyy * dq / (qi * AER.c) - Cma * (a.alfa - AER.a0) - AER.Cmq * q * AER.c / (2 * V)) / AER.Cmd / GRAU, r = (AER.Ixx * dp / (qi * CARC.b) - AER.Clp * p * CARC.b / (2 * V)) / AER.Cld / GRAU;
    const fl = val(o.flape, T), A = kq * .32 * (o.turb ?? 1), fora = 1 - .65 * suave(.85, 1.1, M), af = a.alfa / GRAU, f = (s, ke, kr, i) => satura(kq * (e * ke - s * r * kr + 11 * fl) + A * ondas(T, i), LIM.elev);   // elevon externo perde força perto do som: rola com o interno
    return [f(1, 1.1, .75, 1), f(1, .75, 1.2 * fora, 2), f(-1, 1.1, .75, 3), f(-1, .75, 1.2 * fora, 4), af, kq * (1.45 - 9.05 * .7 * M * M), satura(-kq * limita(.075 * af, 0, 1) * satura(r, 20) - kq * 2.2 * Math.sin(-a.rola) + A * .6 * ondas(T, 5), LIM.leme), kq, fl];
  });
  // servos: atraso de primeira ordem com teto de velocidade, simulados sempre a partir de t − 1,5 s
  const servo = (k) => guarda(mS, k, () => {
    let i = k - JAN; const c0 = pede(i), x = [...c0.slice(0, 4), limita(1.38 * c0[4] * c0[7] + c0[5], 0, LIM.bordo), c0[6]]; let lento = c0[4];
    for (i++; i <= k; i++) { const c = pede(i); lento += (c[4] - lento) * (1 - Math.exp(-7.25 * DT)); const b = Math.max(limita(1.38 * (2 * c[4] - lento) * c[7] + c[5], 0, LIM.bordo), 15 * c[8]);   // 1,38·(2s+7,25)/(s+7,25)·α − 9,05·q/ps + 1,45
      for (let j = 0; j < 6; j++) { const [alvo, v, ta] = j < 4 ? [c[j], LIM.vElev, LIM.tElev] : j === 4 ? [b, LIM.vBordo, LIM.tBordo] : [c[6], LIM.vLeme, LIM.tElev]; x[j] += satura((alvo - x[j]) * (1 - Math.exp(-DT / ta)), v * DT); } }
    return x;
  });
  const k = Math.floor(t / DT), fr = t / DT - k, A = servo(k), B = servo(k + 1), x = A.map((a, i) => mist(a, B[i], fr)), a = fis(t);
  // freio: rampa de 24°/s até o ângulo pedido; flape de corpo: compensa a arfagem no voo hipersônico
  const rampa = (n) => { let v = 60 * val(o.freio, (n - 180) * DT); for (let i = n - 179; i <= n; i++) v += satura(60 * val(o.freio, i * DT) - v, LIM.vFreio * DT); return v; }, fre = o.freio ? mist(rampa(k), rampa(k + 1), fr) : 0;
  const abre = (lado) => (o.rcs || []).reduce((s, [t0, se, ar]) => (ar ? se < 0 : se === lado) ? Math.max(s, suave(-.12, -.03, t - t0) * (1 - suave(.5, .66, t - t0))) : s, 0);
  for (let i = 0; i < 4; i++) x[i] = satura(x[i] + 1.6 * suave(0, 60, fre), LIM.elev);   // o freio dorsal levanta o nariz; o elevon segura
  return { elevDirInt: x[0], elevDirExt: x[1], elevEsqInt: x[2], elevEsqExt: x[3], bordo: x[4], leme: x[5], freio: fre, corpo: LIM.corpo * limita(suave(3, 8, a.mach) * suave(100, 1500, a.q) * (.55 + .02 * a.alfa / GRAU)), rcsDir: abre(1), rcsEsq: abre(-1), at: a };
}

// Dirige tudo pelo plano da cena: nave.estado({ t, ..., sup: piloto(P) }). Lê P.nave(t, P) → ponto ou { p, rol }, P.rol (a inclinação que se vê na tela) e P.rcs; sem P.nave, a altitude vem de P.alt em km; sem os dois, vácuo.
// P.voo guarda o resto: { freio, flape, solo, turb, vel }. Muita trajetória é curva que para de andar fora de 0..dur: ali ela segue reto, senão os servos veriam um tranco que não existe.
export const piloto = (P) => (P.comando ??= (() => {
  const { vel = P.ar ? 7000 : 600, ...voo } = P.voo || {}, D = P.dur || 8, h = .02;
  if (!P.nave) {   // subida: a asa puxa só 0,2 g; reentrada (P.ar): 1 g
    const reto = (t) => ({ x: 0, y: P.ar ? 0 : -.4 * G0 * t * t, z: -vel * t }), o = { nivel: P.alt ? (t) => P.alt(t) * 1000 : 4e5, rola: P.rol, rcs: P.rcs, ...voo }; return (t) => comandos(reto, t, o); }
  const le = (t) => { const n = P.nave(t, P), p = n.p || n; return [p.x, p.y, p.z, 100 * (P.rol ? P.rol(t, P) : n.rol || 0)]; };
  const borda = (t0, s) => { const a = le(t0), d = (x) => le(t0 + x * h).map((v, i) => (v - a[i]) / (x * h)), den = d(-s), fora = d(s); return Math.hypot(...den.map((v, i) => v - fora[i])) > 2 ? { a, den } : null; };
  const ini = borda(0, -1), fim = borda(D, 1), em = (t) => { const b = t < 0 ? ini : t > D ? fim : null; return b ? b.a.map((v, i) => v + b.den[i] * (t < 0 ? t : t - D)) : le(t); };
  const pos = (t) => { const [x, y, z] = em(t); return { x, y, z }; }, o = { rola: P.rol || 'rol' in P.nave(0, P) ? (t) => em(t)[3] / 100 : undefined, rcs: P.rcs, ...voo };
  return (t) => comandos(pos, t, o);
})());

// ================================================================ eixos de articulação (lado direito; o esquerdo é o espelho)
// coordenadas locais: f para a frente, h para cima (no leme, para dentro), t ao longo do eixo
class Eixo {
  constructor(A, B, cima, F) { this.A = A; this.L = A.distanceTo(B); this.e1 = B.clone().sub(A).divideScalar(this.L); this.e2 = cima.clone().addScaledVector(this.e1, -cima.dot(this.e1)).normalize(); this.e3 = v3().crossVectors(this.e1, this.e2); this.F = F; this.mR = new Map(); }
  p(f, h, t) { return this.A.clone().addScaledVector(this.e3, -f).addScaledVector(this.e2, h).addScaledVector(this.e1, t); }
  arco(r, a, t) { return this.p(r * Math.sin(a), r * Math.cos(a), t); }   // a: 0 em cima, 90° na frente, 180° embaixo
  m(f, h, t) { return new THREE.Matrix4().makeBasis(this.e3.clone().negate(), this.e2, this.e1).setPosition(this.p(f, h, t)); }
  h(f, t, s) { let h = s * .05; for (let i = 0; i < 8; i++) h -= this.F(this.p(f, h, t), s); return h; }   // altura da pele (s = 1 de cima, −1 de baixo)
  R(t, s) { const k = Math.round(t * 1e4) * s; let r = this.mR.get(k); if (r === undefined) this.mR.set(k, r = Math.abs(this.h(0, t, s))); return r; }
  fim(t, a, b) { for (let i = 0; i < 26; i++) { const m = (a + b) / 2; if (this.h(m, t, 1) - this.h(m, t, -1) > 4e-4) a = m; else b = m; } return a; }   // onde as duas peles se encontram
}
// compartimento do canhão em dente de serra (baia.js monta o resto): colunas em x, linhas da frente, do meio e de trás, e o contorno das duas folhas da direita
const dente = (x) => 1 - Math.abs(2 * ((Math.abs(x) / .215) % 1) - 1), COL = [0, .1075, .215, .3225, .43], LIN = [(x) => -8.58 - .11 * dente(x), (x) => -5.6 - .06 * dente(x), (x) => -2.62 + .11 * dente(x)];
export const FOLHA_C = [0, 1].map((i) => { const x = [.004, .1075, .215, .3225, .421]; return [...x.map((a) => [a, LIN[i](a) + (i ? .0052 : .0129)]), ...x.reverse().map((a) => [a, LIN[i + 1](a) - (i ? .0129 : .0052)])]; });
const zE = (x) => 8.65 - .2675 * (x - 4.2), zB = (x) => 1.55 + (x - 3.95) * 5.05 / 4.5, GB = .009;
let MED;
export function medidas() {
  if (MED) return MED;
  const Fa = (p, s) => p.y - alt(p.x, p.z, s > 0, false), eixo = (a, b, z, y) => new Eixo(v3(a, y(a), z(a)), v3(b, y(b), z(b)), Y, Fa);
  const el = [[4.2, 6.07], [6.07, 7.98]].map(([a, b]) => eixo(a, b, zE, yref)), bo = [[4.24, 6.2], [6.2, 8.02]].map(([a, b]) => eixo(a, b, zB, (x) => alt(x, zB(x), false, false) + .009));
  // leme: o eixo corre dentro da aleta, com h apontado para a linha de centro
  const xm = (y) => XN + .06 + (y - .72) / 2.95 * 1.02, Fl = (p, s) => { const v = (p.y - .72) / 2.95, z0 = mist(5.3, 8.15, v), c = limita((p.z - z0) / (mist(10, 10.35, v) - z0)); return xm(p.y) - s * mist(.13, .035, v) * 2.5 * Math.pow(c, .7) * Math.pow(1 - c, .92) - p.x; };
  const le = new Eixo(v3(xm(1.22), 1.22, 9.26), v3(xm(3.35), 3.35, 9.75), v3(-1, 0, 0), Fl), gE = [.2 * el[0].R(0, 1) + .003, .2 * el[1].R(el[1].L, 1) + .003], gL = [.26 * le.R(0, 1) + .003, .26 * le.R(le.L, 1) + .003];
  el.forEach((E) => { E.g = (t) => mist(gE[0], gE[1], (E.A.x + t * E.e1.x - 4.2) / 3.78); }); le.g = (t) => mist(gL[0], gL[1], t / le.L); bo.forEach((E) => { E.g = () => GB; });
  const dorso = alt(0, 3.345, true, false), ventre = alt(0, 10.46, false, false), fr = new Eixo(v3(-.36, dorso - .10, 3.345), v3(.36, dorso - .10, 3.345), Y, Fa), co = new Eixo(v3(-.6, ventre + .05, 10.47), v3(.6, ventre + .05, 10.47), Y, Fa);
  const po = [[-8.7, -5.6], [-5.6, -2.5]].map(([a, b]) => { const y = (z) => alt(.4255, z, false, false), q = .004 + Math.max(...Array.from({ length: 33 }, (_, i) => mist(y(a), y(b), i / 32) - y(mist(a, b, i / 32)))); return new Eixo(v3(.4255, y(a) - q, a), v3(.4255, y(b) - q, b), Y, Fa); });   // 4 mm por fora da pele no ponto mais baixo: a folha abre sem tocar no lábio
  return MED = { el, bo, le, fr, co, po, gE, gL };
}
const planta = (E, l) => l.map(([f, t]) => { const p = E.p(f, 0, t); return [p.x, p.z]; }), lateral = (E, l) => l.map(([f, t]) => { const p = E.p(f, 0, t); return [p.z, p.y]; });
// polígono com cantos arredondados
const arredonda = (c, r, n = 6) => c.flatMap((p, i) => { const a = c[(i + c.length - 1) % c.length], b = c[(i + 1) % c.length], q = (w) => { const L = Math.hypot(w[0] - p[0], w[1] - p[1]); return [p[0] + (w[0] - p[0]) * r / L, p[1] + (w[1] - p[1]) * r / L]; }, A = q(a), B = q(b); return Array.from({ length: n + 1 }, (_, j) => { const k = j / n, s = 1 - k; return [s * s * A[0] + 2 * s * k * p[0] + k * k * B[0], s * s * A[1] + 2 * s * k * p[1] + k * k * B[1]]; }); });
const CAM = { freio: arredonda([[-.383, 3.302], [.383, 3.302], [.378, 5.098], [-.378, 5.098]], .045), corpo: arredonda([[-.74, 10.43], [.74, 10.43], [.42, 11.72], [-.42, 11.72]], .05), canhao: [0, 2].flatMap((k) => { const x = [...COL.slice(1).map((a) => -a).reverse(), ...COL]; if (k) x.reverse(); return x.map((a) => [a, LIN[k](a)]); }) };
const encolhe = (c, d) => c.map((p, i) => { const a = c[(i + c.length - 1) % c.length], b = c[(i + 1) % c.length], tx = b[0] - a[0], tz = b[1] - a[1], L = Math.hypot(tx, tz); return [p[0] - tz / L * d, p[1] + tx / L * d]; });   // para dentro, com o caminho no sentido anti-horário em (x, z)
const RCS = [-9.9, -9.66].flatMap((z) => [.34, .52].map((x) => [x, z]));

// ================================================================ pintura: fixadores e avisos vetoriais ao lado das juntas novas (chamado por nave.js)
export function riscaMoveis(V, topo, lados, av) {
  const { el, bo } = medidas(), fila = (E, f, t0, t1, passo, r, tipo) => { const a = E.p(f, 0, t0), b = E.p(f, 0, t1); for (const s of lados) V.fila(a.z, a.x * s, b.z, b.x * s, passo, r, tipo); }, risca = (E, l) => { const p = l.map(([f, t]) => E.p(f, 0, t)); for (const s of lados) V.poli(p.map((q) => [q.z, q.x * s]), .0016, TIPO.junta); };
  if (topo) {
    for (const E of el) { const L = E.L, g = E.g(L / 2); fila(E, g + .018, .03, L - .03, .048, .0036, TIPO.parafuso); fila(E, g + .060, .02, L - .02, .026, .0024); fila(E, -.022, .03, L - .03, .026, .0024); fila(E, -.046, .03, L - .03, .026, .0024); risca(E, [[-.062, .011], [-.062, L - .011]]); for (const t of [.024, L - .024]) { const a = E.fim(t, -.3, -1.3); fila(E, -.07, t, t, 1, .0024); const p = E.p(-.08, 0, t), q = E.p(a + .06, 0, t); for (const s of lados) V.fila(p.z, p.x * s, q.z, q.x * s, .026, .0024); } }
    for (const E of bo) { const L = E.L; fila(E, -GB - .018, .03, L - .03, .048, .0036, TIPO.parafuso); fila(E, -GB - .052, .02, L - .02, .026, .0024); fila(E, .020, .03, L - .03, .026, .0024); fila(E, .042, .03, L - .03, .026, .0024); }
    const F = CAM.freio; for (const [d, r, tp, passo] of [[-.022, .0038, TIPO.parafuso, .052], [.024, .0024, TIPO.rebite, .026]]) { const c = encolhe(F, d); let ac = 0; for (let i = 0; i < c.length; i++) { const a = c[i], b = c[(i + 1) % c.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (; ac < L; ac += passo) V.ponto(a[1] + (b[1] - a[1]) * ac / L, a[0] + (b[0] - a[0]) * ac / L, r, tp); ac -= L; } }
    const p = (E, f, t) => { const q = E.p(f, 0, t); return [q.z, q.x]; };
    av('NÃO EMPURRE', ...p(el[0], -.50, 1.05), .018, '#d9d5cb'); av('NÃO EMPURRE', ...p(el[1], -.40, 1.35), .018, '#d9d5cb'); av('VÃO DO FLAPE', ...p(bo[0], -.11, 1.2), .016, '#d9d5cb'); av('FREIO AERODINÂMICO', 4.72, .20, .018, '#c8280e');
  }
  return Array.from({ length: 41 }, (_, i) => { const x = 4.2 + i * .0945; return [zE(x), x]; });   // linha de articulação, para o desgaste
}
export function riscaLeme(T) {
  const { le: E } = medidas(), fila = (f, t0, t1, passo, r, tipo, f1 = f) => { const a = E.p(f, 0, t0), b = E.p(f1, 0, t1); T.fila(a.z, a.y, b.z, b.y, passo, r, tipo); }, L = E.L;
  fila(E.g(1) + .018, .02, L - .02, .048, .0036, TIPO.parafuso); fila(E.g(1) + .05, .02, L - .02, .026, .0024); fila(-.02, .03, L - .03, .026, .0024); fila(-.042, .03, L - .03, .026, .0024); for (const t of [.022, L - .022]) fila(-.06, t, t, .026, .0024, 0, -.5);
  const p = E.p(-.3, 0, 1.75); T.aviso('NÃO EMPURRE', p.z, p.y, .026, 0, '#1c1c1e');
}

// ================================================================ recorte das malhas
const anti = (p) => { let a = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; }); return a > 0 ? p : [...p].reverse(); };
// furos: [{ p: polígono convexo, pecas: [polígonos] }] no plano dos eixos (ea, eb) da posição. Devolve [casco furado, peça, peça...]
export function recorta(geo, furos, ea, eb) {
  const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv.array, nt = P.length / 9, inteiro = [], fora = [], F = furos.map((f) => { const p = anti(f.p), x = p.map((q) => q[0]), y = p.map((q) => q[1]); return { p, cx: [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)], pecas: (f.pecas || []).map((q) => ({ p: anti(q), l: [] })) }; });
  const parte = (pol, p, q) => { const A = [], B = [], d = pol.map((v) => (q[0] - p[0]) * (v[eb] - p[1]) - (q[1] - p[1]) * (v[ea] - p[0])); for (let i = 0; i < pol.length; i++) { const j = (i + 1) % pol.length, a = pol[i], b = pol[j]; if (d[i] >= 0) A.push(a); if (d[i] <= 0) B.push(a); if (d[i] * d[j] < 0) { const k = d[i] / (d[i] - d[j]), m = a.map((x, c) => x + (b[c] - x) * k); A.push(m); B.push(m); } } return [A, B]; };
  for (let i = 0; i < nt; i++) {
    const o = i * 9, a0 = P[o + ea], a1 = P[o + 3 + ea], a2 = P[o + 6 + ea], b0 = P[o + eb], b1 = P[o + 3 + eb], b2 = P[o + 6 + eb], x0 = Math.min(a0, a1, a2), x1 = Math.max(a0, a1, a2), y0 = Math.min(b0, b1, b2), y1 = Math.max(b0, b1, b2); let resto = null;
    for (const f of F) {
      if (x1 <= f.cx[0] || x0 >= f.cx[1] || y1 <= f.cx[2] || y0 >= f.cx[3]) continue;
      resto ??= [[0, 1, 2].map((k) => { const p = o + 3 * k, q = i * 6 + 2 * k; return [P[p], P[p + 1], P[p + 2], N[p], N[p + 1], N[p + 2], U[q], U[q + 1]]; })]; const novo = [];
      for (const r of resto) { let d = r; for (let e = 0; e < f.p.length && d.length > 2; e++) { const [A, B] = parte(d, f.p[e], f.p[(e + 1) % f.p.length]); if (B.length > 2) novo.push(B); d = A; } if (d.length > 2) for (const pc of f.pecas) { let q = d; for (let e = 0; e < pc.p.length && q.length > 2; e++) q = parte(q, pc.p[e], pc.p[(e + 1) % pc.p.length])[0]; if (q.length > 2) pc.l.push(q); } }
      resto = novo;
    }
    if (resto) fora.push(...resto); else inteiro.push(i);
  }
  const monta = (l, cop = []) => {
    let n = cop.length * 3; for (const p of l) n += (p.length - 2) * 3; const a = new Float32Array(n * 3), b = new Float32Array(n * 3), c = new Float32Array(n * 2); let k = 0;
    for (const i of cop) { a.set(P.subarray(i * 9, i * 9 + 9), k * 3); b.set(N.subarray(i * 9, i * 9 + 9), k * 3); c.set(U.subarray(i * 6, i * 6 + 6), k * 2); k += 3; }
    for (const p of l) for (let i = 1; i < p.length - 1; i++) for (const v of [p[0], p[i], p[i + 1]]) { a.set(v.slice(0, 3), k * 3); b.set(v.slice(3, 6), k * 3); c.set(v.slice(6), k * 2); k++; }
    const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.BufferAttribute(a, 3)); s.setAttribute('normal', new THREE.BufferAttribute(b, 3)); s.setAttribute('uv', new THREE.BufferAttribute(c, 2)); return s;
  };
  return [monta(fora, inteiro), ...F.flatMap((f) => f.pecas.map((p) => monta(p.l)))];
}

// ================================================================ peças de mecânica. uv = (oclusão, tipo de material)
export const MT = { primer: 0, alum: 1, cromo: 2, borracha: 3, branco: 4, vermelho: 5, aco: 6, laranja: 7, malha: 8, preto: 9, carenagem: 10, borda: 11, narizE: 20, narizB: 21, narizL: 22, costela: 23, parE: 24, parE2: 25, parB: 26, parL: 27 };
const pinta = (g, tipo, ao = 1) => { const h = g.index ? g.toNonIndexed() : g, V = h.attributes.uv, n = h.attributes.position.count, U = new Float32Array(n * 2); for (let i = 0; i < n; i++) { U[2 * i] = typeof ao === 'function' ? ao(V.getX(i), V.getY(i)) : ao; U[2 * i + 1] = tipo; } h.setAttribute('uv', new THREE.BufferAttribute(U, 2)); return h; };
const faceta = (g) => { const h = g.index ? g.toNonIndexed() : g; h.computeVertexNormals(); return h; };
const espelha = (g) => { const h = g.clone(); for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = h.attributes[k].array; if (n === 3) for (let i = 0; i < a.length; i += 3) a[i] = -a[i]; for (let i = 0; i < a.length; i += 3 * n) for (let c = 0; c < n; c++) { const x = a[i + n + c]; a[i + n + c] = a[i + 2 * n + c]; a[i + 2 * n + c] = x; } } return h; };
const tubo = (a, b, r0, r1, seg, tipo, ao = 1) => { const d = b.clone().sub(a), L = d.length(), g = new THREE.CylinderGeometry(r1, r0, L, seg, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d.divideScalar(L))); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return pinta(g, tipo, ao); };
const bloco = (M, w, h, d, tipo, ao = 1) => pinta(new THREE.BoxGeometry(w, h, d).applyMatrix4(M), tipo, ao);
// varre um perfil [[a, b], ...] por uma linha; q[i] = [ponto, eixo a, eixo b]
const varre = (Q, perfil, tipo, ao = 1) => pinta(faceta(param(Q.length - 1, perfil.length - 1, (s, v) => { const [p, a, b] = Q[Math.round(s * (Q.length - 1))], [x, y] = perfil[Math.round(v * (perfil.length - 1))]; return [p.x + a.x * x + b.x * y, p.y + a.y * x + b.y * y, p.z + a.z * x + b.z * y]; })), tipo, ao);
const placa = (E, pts, t, esp, tipo, ao = 1) => { const s = new THREE.Shape(); pts.forEach(([f, h], i) => (i ? s.lineTo(f, h) : s.moveTo(f, h))); s.closePath(); return pinta(new THREE.ExtrudeGeometry(s, { depth: esp - .002, bevelEnabled: true, bevelThickness: .001, bevelSize: .001, bevelSegments: 1, steps: 1 }).applyMatrix4(E.m(0, 0, t - esp / 2 + .001)), tipo, ao); };
const roda = (f, h, r, a0, a1, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const a = mist(a0, a1, i / n); return [f + Math.cos(a) * r, h + Math.sin(a) * r]; });
const NT = (a, b, d = .1) => Math.max(1, Math.ceil(Math.abs(b - a) / d));

// articulação de nariz redondo (elevon e leme): nariz com janelas e garfos na peça; calha, lábios, vedantes, nervuras e braços na asa
function dobra(E, t0, t1, dob, tipo) {
  const fixo = [], mov = [], W = .027, r = (t, a) => mist(E.R(t, 1), E.R(t, -1), (1 - Math.cos(a)) / 2), rn = (t, a) => r(t, a) - .002, rc = (t, a) => r(t, a) + .009, a0 = (t, s) => Math.acos((E.R(t, s) - .0038) / (E.R(t, s) + .009));
  const cortes = [t0, ...dob.flatMap((d) => [d - W, d + W]), t1];
  for (let i = 0; i < cortes.length; i += 2) { const [a, b] = [cortes[i], cortes[i + 1]]; mov.push(pinta(param(NT(a, b), 24, (s, v) => E.arco(rn(mist(a, b, s), v * PI), v * PI, mist(a, b, s)).toArray()), tipo, (s, v) => v)); for (const t of [a, b]) mov.push(pinta(param(1, 20, (s, v) => E.arco(rn(t, v * PI) * mist(.001, 1, s), v * PI, t).toArray()), i && t === a || t !== t1 && t === b ? tipo : MT.costela, (s, v) => v)); }
  mov.push(pinta(param(NT(t0, t1, .3), 14, (s, v) => { const t = mist(t0, t1, s); return E.arco(.40 * r(t, 1.5), v * 2 * PI, t).toArray(); }), MT.alum, .3));
  for (const s of [1, -1]) mov.push(pinta(faceta(param(NT(t0, t1), 2, (q, v) => { const t = mist(t0, t1, q), h = s * E.R(t, s), k = Math.round(v * 2); return E.p([0, .0014, .0016][k], h - s * [0, .0011, .0036][k], t).toArray(); })), MT.borda));
  for (const d of dob) {   // braço da asa com olhal e pino; garfo da peça dos dois lados
    const R = r(d, 1.5), q = .62 * R; fixo.push(placa(E, [...roda(0, 0, q, PI / 2, 1.5 * PI, 12), [R * .8, -.62 * R], [R + .007, -.8 * R], [R + .007, .8 * R], [R * .8, .62 * R]], d, .015, MT.aco, .55));
    for (const s of [-1, 1]) { mov.push(placa(E, [...roda(0, 0, q * 1.02, -PI / 2, PI / 2, 12), [-R * 1.2, q], [-R * 1.2, -q]], d + s * .0165, .007, MT.alum, .6), tubo(E.p(0, 0, d + s * .019), E.p(0, 0, d + s * .025), .30 * R, .27 * R, 6, MT.aco, .8)); }
  }
  // lábio: chanfro que pega luz, espessura da chapa e aba por baixo da pele; calha e nervuras atrás
  const L = E.L, n = NT(0, L);
  for (const s of [1, -1]) {
    fixo.push(pinta(faceta(param(n, 3, (q, v) => { const t = q * L, g = E.g(t), h = E.h(g, t, s), k = Math.round(v * 3), a = a0(t, s); return E.p([g, g - .0014, g - .0014, (E.R(t, s) + .009) * Math.sin(a)][k], [h, h - s * .0011, h - s * .0028, s * (E.R(t, s) - .0038)][k], t).toArray(); })), MT.borda, (q, v) => [1, 1, .7, .05][Math.round(v * 3)]));
    // vedante de borracha: lâmina presa sob o lábio que raspa no nariz
    fixo.push(pinta(param(n, 4, (q, v) => { const t = q * L, g = E.g(t), k = Math.round(v * 4), R = rn(t, s > 0 ? 0 : PI), f = [g + .008, g * .8, g * .52, g * .46, g * .47][k]; return E.p(f, s * (k < 2 ? E.R(t, s) - .0031 : Math.sqrt(R * R - f * f) + [0, 0, .0021, .0014, .0002][k]), t).toArray(); }), MT.borracha, (q, v) => mist(.5, .8, v)));
  }
  const jan = (t) => dob.reduce((m, d) => Math.max(m, Math.exp(-(((t - d) / .04) ** 2))), 0);   // pelas janelas das dobradiças entra um pouco de céu
  fixo.push(pinta(param(NT(0, L, .02), 14, (q, v) => { const t = q * L, a = mist(a0(t, 1), PI - a0(t, -1), v); return E.arco(rc(t, a), a, t).toArray(); }), MT.primer, (q, v) => Math.max(.02 + .4 * Math.exp(-Math.min(v, 1 - v) * 12), .30 * jan(q * L))));
  for (let t = .11; t < L; t += .22) if (dob.every((d) => Math.abs(d - t) > .05)) fixo.push(pinta(param(12, 1, (q, v) => { const a = mist(.62, PI - .62, q); return E.arco(mist(r(t, a) + .003, rc(t, a), v), a, t).toArray(); }), MT.primer, .12));
  return { fixo, mov };
}
// fecho lateral em t: aba com chanfro, degrau, alma rebaixada e furos de alívio. s: sentido para dentro da peça ao longo do eixo
function costela(E, t, f0, f1, s, tipo, { aba = .008, fundo = .007, mostra = true, pot = 1 } = {}) {
  const n = 28, l = [], H = Array.from({ length: n + 1 }, (_, i) => { const f = mist(f0, f1, 1 - (1 - i / n) ** pot), a = E.h(f, t, 1), b = E.h(f, t, -1), m = (a + b) / 2; return [f, Math.max(m, a - .0004), Math.min(m, b + .0004), Math.max(m, a - .0004 - aba), Math.min(m, b + .0004 + aba)]; }), T = t + s * fundo;
  const tira = (a, b, ta, tb, ao) => l.push(pinta(faceta(param(n, 1, (q, v) => { const h = H[Math.round(q * n)]; return E.p(h[0], h[v < .5 ? a : b], v < .5 ? ta : tb).toArray(); })), tipo, ao)); tira(1, 3, t, t, 1); tira(4, 2, t, t, 1); tira(3, 3, t, T, .7); tira(4, 4, T, t, .7); tira(3, 4, T, T, .75);
  if (mostra) for (let i = 3; i < n - 1; i += 4) { const h = H[i], r = .5 * (h[3] - h[4]) * .62; if (r < .009) continue; const M = E.m(h[0], (h[3] + h[4]) / 2, T - s * .0012); l.push(pinta(new THREE.CircleGeometry(r, 20).applyMatrix4(M), MT.borracha, .1), pinta(new THREE.TorusGeometry(r, .0024, 6, 22).applyMatrix4(M), tipo, 1)); }
  return l;
}
// quina da pele nas laterais da peça (ou do furo): chanfro e espessura; s: para fora do material
const quina = (E, t, f0, f1, s, tipo = MT.borda, pot = 1) => [1, -1].map((c) => { const n = 26, Q = Array.from({ length: n + 1 }, (_, i) => { const f = mist(f0, f1, 1 - (1 - i / n) ** pot); return [f, E.h(f, t, c)]; }); return pinta(faceta(param(n, 2, (q, v) => { const [f, h] = Q[Math.round(q * n)], k = Math.round(v * 2); return E.p(f, h - c * [0, .0011, .0032][k], t + s * [0, .0014, .0014][k]).toArray(); })), tipo); });

// ================================================================ painéis (freio, flape de corpo, portas) e seus vãos
const sup = (cima) => (x, z) => { const e = .004, s = cima ? 1 : -1, y = (a, b) => alt(a, b, cima, false); return [v3(x, y(x, z), z), v3(-(y(x + e, z) - y(x - e, z)) / (2 * e), 1, -(y(x, z + e) - y(x, z - e)) / (2 * e)).multiplyScalar(s).normalize()]; };
// divide as arestas longas para o contorno acompanhar a curva da pele; m: contorno que manda na contagem (os dois lados do lábio têm os mesmos pontos)
const fraciona = (c, m = c, d = .07) => c.flatMap((p, i) => { const j = (i + 1) % c.length, b = c[j], n = Math.max(1, Math.ceil(Math.hypot(m[j][0] - m[i][0], m[j][1] - m[i][1]) / d)); return Array.from({ length: n }, (_, k) => [mist(p[0], b[0], k / n), mist(p[1], b[1], k / n)]); });
// volta fechada: [ponto, para fora do contorno, para dentro da nave]
const volta = (S, c) => { const cx = c.reduce((s, p) => s + p[0], 0) / c.length, cz = c.reduce((s, p) => s + p[1], 0) / c.length, q = c.map((p, i) => { const [P, n] = S(...p), a = c[(i + c.length - 1) % c.length], b = c[(i + 1) % c.length], o = v3(b[0] - a[0], 0, b[1] - a[1]).cross(n).normalize(); if (o.x * (p[0] - cx) + o.z * (p[1] - cz) < 0) o.negate(); return [P, o, n.clone().negate()]; }); return [...q, q[0]]; };
const PERFIL_I = [[-.012, 0], [-.012, .0022], [-.0014, .0022], [-.0014, .024], [-.010, .024], [-.010, .0262], [.010, .0262], [.010, .024], [.0014, .024], [.0014, .0022], [.012, .0022], [.012, 0]];
const viga = (S, a, b, n, fundo, k, tipo, ao) => { const D = v3(b[0] - a[0], 0, b[1] - a[1]).normalize(); return varre(Array.from({ length: n + 1 }, (_, i) => { const [p, nn] = S(mist(a[0], b[0], i / n), mist(a[1], b[1], i / n)); return [p, v3().crossVectors(nn, D).normalize(), nn.clone().negate()]; }), PERFIL_I.map(([x, y]) => [x * k, y * k + fundo]), tipo, ao); };
// folha: pele recortada + quina vermelha, chapa interna, vigas e nervuras
function folha(S, pele, cam, esp, vigas, tipo = MT.branco) {
  cam = fraciona(cam);
  const i = pele.clone(), P = i.attributes.position.array, N = i.attributes.normal.array; for (let k = 0; k < P.length; k++) P[k] -= N[k] * esp; for (let k = 0; k < P.length; k += 9) for (let c = 0; c < 3; c++) for (const A of [P, N]) { const x = A[k + 3 + c]; A[k + 3 + c] = A[k + 6 + c]; A[k + 6 + c] = x; } for (let k = 0; k < N.length; k++) N[k] = -N[k];
  return [pinta(i, tipo, .85), varre(volta(S, cam), [[0, 0], [.0014, .0012]], MT.borda), varre(volta(S, cam), [[.0014, .0012], [.0014, esp - .004], [-.001, esp - .001], [-.010, esp]], MT.vermelho), ...vigas.map(([a, b, n, k = 1]) => viga(S, a, b, n, esp - .001, k, tipo, (s, v) => mist(.6, 1, Math.sin(v * PI))))];
}
// marca as peças de um vão (1 freio, 2 flape de corpo, 3 portas do canhão): com a tampa fechada a junta fica escura; o chanfro da pele não entra
const fecha = (l, gp) => { for (const g of l) { const U = g.attributes.uv; for (let i = 0; i < U.count; i++) if (U.getY(i) < 100 && U.getY(i) !== MT.borda) U.setY(i, U.getY(i) + 100 * gp); } return l; };
// quanto do céu um ponto vê por uma abertura poligonal (fórmula de Lambert, recortada no plano da face)
function oclui(g, C) {
  const P = g.attributes.position, N = g.attributes.normal, Uv = g.attributes.uv, p = v3(), n = v3();
  const ve = () => { const q = C.map((c) => c.clone().sub(p)), R = []; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], da = a.dot(n), db = b.dot(n); if (da > 0) R.push(a); if ((da > 0) !== (db > 0)) R.push(a.clone().lerp(b, da / (da - db))); } let s = 0; if (R.length > 2) for (let i = 0; i < R.length; i++) { const a = R[i], b = R[(i + 1) % R.length], c = v3().crossVectors(a, b), l = c.length(); if (l > 1e-9) s += Math.acos(limita(a.dot(b) / (a.length() * b.length()), -1, 1)) * c.dot(n) / l; } return Math.abs(s) / (2 * PI); };
  for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i); let F = ve(); n.negate(); F = Math.max(F, ve()); Uv.setX(i, Uv.getX(i) * F / (1 - .45 * (1 - F))); } return g;
}
// vão: lábio, teto sob a pele, paredes, fundo e cavernas. par: contorno da parede; yf(x, z): altura do fundo
function vao(cima, canto, par, yf, cavernas, tipo = MT.branco) {
  const cam = fraciona(canto); par = fraciona(par, canto);
  const S = sup(cima), s = cima ? 1 : -1, V = volta(S, cam), W = [...par, par[0]].map(([x, z]) => S(x, z)), l = [varre(V, [[0, 0], [-.0014, .0012]], MT.borda), varre(V, [[-.0014, .0012], [-.0014, .0036], [.010, .0036]], tipo, (q, v) => (v > .9 ? .3 : 1))], n = V.length - 1, z = par.map((p) => p[1]), z0 = Math.min(...z), z1 = Math.max(...z);
  const larg = (c) => par.reduce((m, p, i) => { const q = par[(i + 1) % par.length]; return (p[1] - c) * (q[1] - c) <= 0 && p[1] !== q[1] ? Math.max(m, Math.abs(mist(p[0], q[0], (c - p[1]) / (q[1] - p[1])))) : m; }, 0);   // meia largura do vão em z = c
  const it = [pinta(param(n, 1, (q, v) => { const i = Math.round(q * n); return (v < .5 ? V[i][0].clone().addScaledVector(V[i][1], .010).addScaledVector(V[i][2], .0036) : W[i][0].clone().addScaledVector(W[i][1], -.0036)).toArray(); }), tipo, .5), pinta(faceta(param(n, 8, (q, v) => { const p = W[Math.round(q * n)][0]; return [p.x, mist(p.y - s * .0036, yf(p.x, p.z), v), p.z]; })), tipo), pinta(param(NT(z0, z1, .12), 10, (a, b) => { const c = mist(z0, z1, a), x = mist(-1, 1, b) * larg(c); return [x, yf(x, c), c]; }), tipo)];
  for (const c of cavernas) for (const [x0, x1, vert] of [[-1, 1, 0], [-1, -1, 1], [1, 1, 1]]) {   // cavernas em U, com a largura do vão naquele z
    const w = larg(c), yb = S(w * .98, c)[0].y - s * .012;
    const Q = Array.from({ length: 7 }, (_, i) => { const k = i / 6; return vert ? [v3(x0 * w, mist(yf(x0 * w, c), yb, k), c), v3(0, 0, 1), v3(-x0, 0, 0)] : [v3(mist(x0 * w, x1 * w, k), yf(mist(x0 * w, x1 * w, k), c), c), v3(0, 0, 1), v3(0, s, 0)]; }); it.push(varre(Q, PERFIL_I.map(([a, b]) => [a * 1.3, b * 1.5]), MT.primer));
  }
  const m = Math.ceil(canto.length / 10); l.push(oclui(junta(it), canto.filter((_, i) => i % m === 0).map((p) => S(...p)[0]))); return l;
}

// ================================================================ montagem
export class Superficies {
  // nave: precisa de grupo, gCasco, det, sombras e uni. mTop e mAl: peles do casco e da aleta; aletas: [lado, face, face] ainda inteiras
  constructor(nave, mTop, mAl, add) {
    const { el, bo, le, fr, co, po } = medidas(), g = nave.grupo; this.nave = nave; this.m = {}; this.atu = []; this.fitas = [];
    this.uni = { uNaveI: u(new THREE.Matrix4()), uMv: u(new THREE.Vector4()), uMw: u(new THREE.Vector4()), uPo: u(0) };
    const mec = this.mec = this.material(nave), dir = [], fixo = [], peca = (nome, E, esq, pele, mat, l) => {
      const q = new THREE.Group(); q.matrixAutoUpdate = false; g.add(q); if (pele) add(pele, mat, q); if (l.length) this.liga3(add(junta(l), mec, q)); const A = E.A.clone(), e = E.e1.clone(); if (esq) { A.x = -A.x; e.y = -e.y; e.z = -e.z; } q.userData.e = e; this.m[nome] = { q, A, e }; return q;
    };
    const lados = [[false, 'Dir', (x) => x], [true, 'Esq', espelha]], esp = (l) => l.map(([x, z]) => [-x, z]);
    // ---- furos e peças no casco
    const fE = [...planta(el[0], [[el[0].g(0), 0]]), ...planta(el[1], [[el[1].g(el[1].L), el[1].L], [-1.6, el[1].L]]), ...planta(el[0], [[-1.6, 0]])], pE = el.map((E) => planta(E, [[0, GS], [0, E.L - GS], [-1.6, E.L - GS], [-1.6, GS]]));
    const fB = (a) => [...planta(bo[0], [[a, 0], [.62, 0]]), ...planta(bo[1], [[.62, bo[1].L], [a, bo[1].L]])], pB = (a) => bo.map((E) => planta(E, [[a, GS], [a, E.L - GS], [.62, E.L - GS], [.62, GS]]));
    const asa = (a, b) => [{ p: fE, pecas: pE }, { p: esp(fE), pecas: pE.map(esp) }, { p: fB(a), pecas: pB(b) }, { p: esp(fB(a)), pecas: pB(b).map(esp) }], cir = RCS.flatMap(([x, z]) => [1, -1].map((s) => ({ p: Array.from({ length: 28 }, (_, i) => [s * x + Math.cos(i / 14 * PI) * .046, z + Math.sin(i / 14 * PI) * .046]) })));
    const pf = encolhe(CAM.freio, .005), pc = encolhe(CAM.corpo, .005), pp = [0, 1, 2, 3].flatMap((j) => [1, -1].map((s) => ({ p: [[s * COL[j], LIN[0](COL[j])], [s * COL[j + 1], LIN[0](COL[j + 1])], [s * COL[j + 1], LIN[2](COL[j + 1])], [s * COL[j], LIN[2](COL[j])]], pecas: FOLHA_C.map((c) => [c[j], c[j + 1], c[8 - j], c[9 - j]].map(([x, z]) => [s * x, z])) })));
    const [cT, ...T] = recorta(nave.gCasco[0], [...asa(-GB, 0), { p: CAM.freio, pecas: [pf] }, ...cir], 0, 2), [cB, ...B] = recorta(nave.gCasco[1], [...asa(-.012, .007), { p: CAM.corpo, pecas: [pc] }, ...pp], 0, 2);
    add(cT, mTop); add(cB, mTop);
    // ---- elevons
    const fuga = (E, t) => E.fim(t, -.3, -1.4), at = [(4.95 - 4.2) / el[0].e1.x, (6.75 - 6.07) / el[1].e1.x];
    el.forEach((E, i) => {
      const L = E.L, dob = [.16, .5, .86].map((k) => k * L), { fixo: fx, mov } = dobra(E, GS, L - GS, dob, MT.narizE), t0 = fuga(E, GS), t1 = fuga(E, L - GS);
      mov.push(...costela(E, GS - .0014, t0, 0, 1, MT.costela), ...costela(E, L - GS + .0014, t1, 0, -1, MT.costela), ...quina(E, GS, t0, 0, -1), ...quina(E, L - GS, t1, 0, 1));
      // parede da asa na ponta livre do vão, com vedante lateral; entre os elevons, uma placa fixa
      const t = i ? L : 0, s = i ? 1 : -1, tf = fuga(E, t), pa = i ? MT.parE2 : MT.parE; fx.push(...costela(E, t, tf, .02, s, pa, { mostra: false }), ...quina(E, t, tf, E.g(t), -s), pinta(param(1, 16, (q, v) => E.arco((E.R(t, 1) + .009) * mist(.001, 1, q), mist(.3, PI - .3, v), t).toArray()), pa, .4));
      const lam = (t, w, f1) => { const Q = Array.from({ length: 13 }, (_, k) => { const f = mist(fuga(E, t) + .03, f1, k / 12); return [E.p(f, (E.h(f, t, 1) + E.h(f, t, -1)) / 2, t), E.e1, E.e2]; }); return varre(Q, [[-w, -.004], [w, -.004], [w, .004], [-w, .004], [-w, -.004]], MT.borracha, .5); }; mov.push(lam(GS / 2, GS / 2 - .0005, .02), lam(L - GS / 2, GS / 2 - .0005, .02));
      this.atuador(E, at[i], 1, fx, mov); for (const t of [.3 * L, .7 * L]) for (const [f, l] of [[E.g(t) + .028, fx], [-.03, mov]]) { const h = E.h(f, t, -1); l.push(tubo(E.p(f, h, t), E.p(f, h - .0035, t), .010, .010, 16, MT.aco), tubo(E.p(f, h - .0035, t), E.p(f, h - .009, t), .006, .0055, 6, MT.cromo)); }
      for (const x of i ? [6.6, 7.4] : [5, 5.8]) { const t = (x - E.A.x) / E.e1.x + .12, f = fuga(E, t); mov.push(bloco(E.m(f + .045, 0, t), .07, .010, .016, MT.alum), tubo(E.p(f + .03, 0, t), E.p(f - .03, 0, t), .0065, .0055, 8, MT.preto), tubo(E.p(f - .03, 0, t), E.p(f - .30, 0, t), .0042, .0016, 6, MT.preto)); }
      dir.push(...fx); const nome = i ? 'Ext' : 'Int';
      lados.forEach(([esq, n, M], k) => { const q = peca('elev' + n + nome, E, esq, junta([T[i + 2 * k], B[i + 2 * k]]), mTop, [M(junta(mov))]); this.liga(E, at[i], esq, q, 1); for (const t of [.3 * L, .7 * L]) this.fitas.push([E, t, esq, q]); });
    });
    // ---- flape de bordo de ataque: eixo na face de baixo, com charneira de piano; em cima, um tambor liso sai de sob a pele
    bo.forEach((E, i) => {
      const L = E.L, fx = [], mov = [], AM = 38 * GRAU, n = NT(0, L), le1 = E.fim(GS, .25, .45), le2 = E.fim(L - GS, .25, .45), rk = (t) => E.R(t, 1) - .0015;
      mov.push(pinta(param(n, 16, (s, v) => { const t = mist(GS, L - GS, s), a = mist(-.02, AM, v); return E.arco(rk(t), -a, t).toArray(); }), MT.narizB, (s, v) => v), pinta(param(n, 1, (s, v) => { const t = mist(GS, L - GS, s); return (v < .5 ? E.arco(rk(t), -AM, t) : E.p(-.004, -.004, t)).toArray(); }), MT.primer, .1));
      for (const t of [GS, L - GS]) mov.push(pinta(param(1, 10, (s, v) => E.arco(rk(t) * s, -AM * v, t).toArray()), MT.costela, .8));
      mov.push(pinta(faceta(param(n, 2, (s, v) => { const t = mist(GS, L - GS, s), k = Math.round(v * 2), h = E.R(t, 1); return E.p(-[0, .0014, .0016][k], h - [0, .0011, .0030][k], t).toArray(); })), MT.borda));
      mov.push(...costela(E, GS - .0014, 0, le1, 1, MT.costela, { pot: 1.7 }), ...costela(E, L - GS + .0014, 0, le2, -1, MT.costela, { pot: 1.7 }), ...quina(E, GS, .003, le1, -1, MT.borda, 1.7), ...quina(E, L - GS, .003, le2, 1, MT.borda, 1.7));
      const af = (t) => Math.acos((E.R(t, 1) - .0036) / (E.R(t, 1) + .008));
      fx.push(pinta(faceta(param(n, 3, (s, v) => { const t = s * L, h = E.h(-GB, t, 1), k = Math.round(v * 3), a = af(t), R = E.R(t, 1); return E.p(-[GB, GB - .0014, GB - .0014, (R + .008) * Math.sin(a)][k], [h, h - .0011, h - .0024, R - .0036][k], t).toArray(); })), MT.borda, (s, v) => [1, 1, .7, .06][Math.round(v * 3)]));
      fx.push(pinta(param(n, 14, (s, v) => { const t = s * L; return E.arco(E.R(t, 1) + .008, -mist(af(t), 1.62, v), t).toArray(); }), MT.primer, (s, v) => .02 + .35 * Math.exp(-v * 14)), pinta(param(n, 1, (s, v) => { const t = s * L; return (v < .5 ? E.arco(E.R(t, 1) + .008, -1.62, t) : E.p(-.012, E.h(-.012, t, -1), t)).toArray(); }), MT.primer, .1));
      fx.push(pinta(param(n, 3, (s, v) => { const t = s * L, R = rk(t), k = Math.round(v * 3), f = [.013, .0075, .0052, .0050][k]; return E.p(-f, k < 1 ? E.R(t, 1) - .0032 : Math.sqrt(R * R - f * f) + [0, .0022, .0016, .0003][k], t).toArray(); }), MT.borracha, .6));
      for (let k = 0, m = Math.round((L - .04) / .055); k < m; k++) { const a = .02 + k * .055; (k % 2 ? mov : fx).push(tubo(E.p(0, 0, a + .0015), E.p(0, 0, a + .0535), .0105, .0105, 12, MT.aco)); }
      for (const t of [.22 * L, .78 * L]) { fx.push(tubo(E.p(-.016, -.004, t - .07), E.p(-.016, -.004, t + .07), .021, .021, 20, MT.alum)); for (const s of [-1, 1]) fx.push(tubo(E.p(-.016, -.004, t + s * .07), E.p(-.016, -.004, t + s * .082), .024, .022, 20, MT.aco), tubo(E.p(-.016, -.004, t + s * .082), E.p(-.016, -.004, t + s * .088), .010, .010, 6, MT.cromo)); }   // engrenagem de linha de articulação
      const t = i ? L : 0, s = i ? 1 : -1, lf = E.fim(t, .25, .45); fx.push(...costela(E, t, -.10, lf, s, MT.parB, { pot: 1.7, mostra: false }), ...quina(E, t, -GB, lf, -s, MT.borda, 1.7));
      const lam = (t) => varre(Array.from({ length: 13 }, (_, k) => { const f = mist(.01, lf - .02, k / 12); return [E.p(f, (E.h(f, t, 1) + E.h(f, t, -1)) / 2, t), E.e1, E.e2]; }), [[-.0094, -.004], [.0094, -.004], [.0094, .004], [-.0094, .004], [-.0094, -.004]], MT.borracha, .3); fx.push(lam(t)); if (!i) mov.push(lam(L));
      dir.push(...fx); lados.forEach(([esq, nm, M], k) => { peca('bordo' + nm + (i ? 'Ext' : 'Int'), E, esq, junta([T[4 + i + 2 * k], B[4 + i + 2 * k]]), mTop, [M(junta(mov))]); });
    });
    // ---- lemes
    { const E = le, L = E.L, { fixo: fx, mov } = dobra(E, GS, L - GS, [.13, .5, .87].map((k) => k * L), MT.narizL), a = fuga(E, GS), b = fuga(E, L - GS);
      mov.push(...costela(E, GS - .0014, a, 0, 1, MT.costela), ...costela(E, L - GS + .0014, b, 0, -1, MT.costela), ...quina(E, GS, a, 0, -1), ...quina(E, L - GS, b, 0, 1));
      for (const [t, s] of [[0, -1], [L, 1]]) { const tf = fuga(E, t); fx.push(...costela(E, t, tf, .015, s, MT.parL, { mostra: false }), ...quina(E, t, tf, E.g(t), -s), pinta(param(1, 16, (q, v) => E.arco((E.R(t, 1) + .009) * mist(.001, 1, q), mist(.3, PI - .3, v), t).toArray()), MT.parL, .4), varre(Array.from({ length: 13 }, (_, k) => { const f = mist(tf + .03, .02, k / 12); return [E.p(f, 0, t), E.e1, E.e2]; }), [[-.0092, -.003], [.0092, -.003], [.0092, .003], [-.0092, .003], [-.0092, -.003]], MT.borracha, .3)); }
      this.atuador(E, .2 * L, .5, fx, mov); dir.push(...fx); this.lemeP = { E, mov, mAl, peca, add, t: .2 * L }; }
    // ---- freio dorsal
    { const E = fr, S = sup(true), vg = [[[-.30, 3.40], [-.30, 5.04], 14], [[.30, 3.40], [.30, 5.04], 14], [[-.09, 3.40], [-.09, 5.06], 14, 1.25], [[.09, 3.40], [.09, 5.06], 14, 1.25], ...[3.62, 3.9, 4.18, 4.46, 4.74, 5.0].map((z) => [[-.345, z], [.345, z], 12])], l = folha(S, T[8], pf, .030, vg);
      for (const t of [.11, .36, .61]) { const c = (f) => { const p = E.p(f, 0, t); return alt(p.x, p.z, true, false) - p.y - .031; }; l.push(placa(E, [...roda(0, 0, .030, 0, -PI, 10), [-.06, Math.min(.01, c(-.06) - .03)], [-.30, c(-.30) - .027], [-.30, c(-.30)], [-.05, c(-.05)], [.03, Math.min(.04, c(.03))]], t, .016, MT.alum, .7)); }   // o dorso cai para os lados: o braço segue a pele por dentro
      const H = [-.80, .008, .36]; for (const s of [-1, 1]) l.push(placa(E, [...roda(H[0], H[1], .036, PI, 2 * PI, 10), [H[0] + .05, .062], [H[0] - .05, .062]], .36 + s * .030, .010, MT.aco, .8)); l.push(tubo(E.p(H[0], H[1], .318), E.p(H[0], H[1], .402), .014, .014, 14, MT.cromo));
      const par = arredonda([[-.40, 3.20], [.40, 3.20], [.395, 5.125], [-.395, 5.125]], .05), it = []; for (const t of [.11, .36, .61]) for (const s of [-1, 1]) it.push(placa(E, [...roda(0, 0, .034, -PI / 2, PI / 2, 10), [-.03, .034], [-.05, -.26], [.06, -.26], [.05, -.034]], t + s * .017, .010, MT.aco, .5)); for (const t of [.11, .36, .61]) it.push(tubo(E.p(0, 0, t - .03), E.p(0, 0, t + .03), .012, .012, 14, MT.cromo, .6));
      const cabo = (pts, r, tipo) => { const c = new THREE.CatmullRomCurve3(pts.map((p) => v3(...p))); it.push(pinta(new THREE.TubeGeometry(c, 60, r, 9), tipo)); };
      cabo([[-.33, .80, 3.24], [-.33, .795, 3.8], [-.325, .80, 4.4], [-.33, .795, 5.1]], .009, MT.cromo); cabo([[-.30, .80, 3.24], [-.30, .795, 3.8], [-.295, .80, 4.4], [-.30, .795, 5.1]], .009, MT.cromo); cabo([[.32, .80, 3.24], [.325, .80, 3.7], [.31, .81, 4.2], [.32, .795, 4.7], [.32, .80, 5.1]], .014, MT.laranja); cabo([[.285, .795, 3.24], [.28, .795, 4.0], [.285, .795, 5.1]], .007, MT.preto);
      cabo([[-.30, .80, 3.75], [-.2, .83, 3.72], [-.10, .81, 3.62], [-.05, .80, 3.56]], .007, MT.preto); cabo([[-.33, .80, 3.85], [-.2, .84, 3.83], [-.08, .82, 3.70], [-.045, .81, 3.60]], .007, MT.preto);
      for (const z of [3.48, 4.0, 4.55, 4.95]) it.push(pinta(new THREE.BoxGeometry(.10, .020, .02).translate(-.315, .80, z), MT.alum), pinta(new THREE.BoxGeometry(.09, .024, .02).translate(.305, .80, z), MT.alum));
      it.push(pinta(new THREE.BoxGeometry(.13, .05, .17).translate(0, .80, 3.52), MT.aco)); for (let i = 0; i < 4; i++) it.push(tubo(v3(i & 1 ? .05 : -.05, .825, i & 2 ? 3.585 : 3.455), v3(i & 1 ? .05 : -.05, .835, i & 2 ? 3.585 : 3.455), .009, .009, 6, MT.cromo));
      const caixa = (x, y, z, w, h, d, tipo) => {   // equipamento com tampa aparafusada, plaqueta e conectores com cabo
        const T = (a, b, c) => new THREE.Matrix4().makeTranslation(a, b, c), yt = y + h / 2; it.push(bloco(T(x, y, z), w, h, d, tipo), bloco(T(x, yt, z), w + .012, .005, d + .012, tipo), bloco(T(x, yt + .003, z), w * .5, .0012, d * .28, MT.alum));
        for (const a of [-1, 1]) for (const c of [-1, -.33, .33, 1]) it.push(tubo(v3(x + a * w * .46, yt, z + c * d * .46), v3(x + a * w * .46, yt + .0062, z + c * d * .46), .0052, .0048, 6, MT.aco));
        for (const a of [-.27, .27]) { const X = x + a * w, Z = z - d / 2; it.push(tubo(v3(X, y, Z), v3(X, y, Z - .012), .016, .016, 6, MT.alum), tubo(v3(X, y, Z - .012), v3(X, y, Z - .040), .0115, .0115, 18, MT.aco)); cabo([[X, y, Z - .036], [X, y - .006, Z - .08], [X + a * .12, .783, Z - .13], [X + a * .5, .779, Z - .17], [X + a * 1.1, .779, Z - .18]], .0065, MT.preto); }
      }; caixa(.12, .83, 4.73, .16, .09, .24, MT.carenagem); caixa(-.12, .822, 4.32, .13, .074, .20, MT.preto);
      const c4 = CAM.freio.filter((_, i) => i % 7 === 3).map((p) => S(...p)[0]); fixo.push(...fecha([...vao(true, CAM.freio, par, () => .77, [3.7, 4.12, 4.54, 4.94]), oclui(junta(it), c4)], 1));
      const q = peca('freio', E, false, T[8], mTop, fecha(l, 1)); this.atu.push({ W: v3(0, .84, 3.52), H: E.p(...H), q, r: .040, rh: .024, c: .84 }); }
    // ---- flape de corpo, na barriga entre os bocais
    { const E = co, S = sup(false), l = folha(S, B[8], pc, .026, [[[-.45, 10.5], [-.30, 11.66], 10], [[.45, 10.5], [.30, 11.66], 10], [[0, 10.5], [0, 11.66], 10], ...[10.72, 11.0, 11.28, 11.52].map((z) => { const w = mist(.68, .40, (z - 10.43) / 1.29); return [[-w, z], [w, z], 12]; })], MT.primer), par = arredonda([[-.76, 10.36], [.76, 10.36], [.43, 11.74], [-.43, 11.74]], .05);
      fixo.push(...fecha(vao(false, CAM.corpo, par, (x, z) => Math.min(mist(-.22, -.06, limita((z - 10.36) / 1.4)), alt(x, z, true, false) - .04), [10.62, 10.95, 11.3], MT.primer), 2)); const q = peca('corpo', E, false, B[8], mTop, fecha(l, 2)); for (const x of [-.22, .22]) this.atu.push({ W: v3(x, -.21, 10.52), H: v3(x, alt(x, 11.05, false, false) + .045, 11.05), q, r: .022, rh: .013, c: .6 }); }
    // ---- portas do canhão: aqui só as peles recortadas, os eixos e um atuador por folha; cinta, estrutura, travas e vão em baia.js
    po.forEach((E, i) => { const t = (i ? .30 : .27) * E.L, H = E.p(-.16, E.h(-.16, t, -1) + .062, t); lados.forEach(([esq, n], k) => { const s = esq ? -1 : 1, q = peca('porta' + n + i, E, esq, junta([0, 1, 2, 3].map((j) => B[9 + 4 * j + 2 * k + i])), mTop, []); this.atu.push({ W: v3(s * .36, H.y + .43, H.z), H: v3(s * H.x, H.y, H.z), q, r: .017, rh: .0105, c: .80 }); }); });
    // ---- persianas dos jatos de manobra (nariz e pontas de asa)
    { const bases = [], S = sup(true); for (const s of [1, -1]) for (const [x, z] of RCS) { const [p, n] = S(s * x, z), k = v3(0, 0, 1).addScaledVector(n, -n.z).normalize(), i = v3().crossVectors(n, k), M = new THREE.Matrix4().makeBasis(i, n, k).setPosition(p); bases.push([M, .0445, 5, s > 0 ? 'rcsDir' : 'rcsEsq']); fixo.push(pinta(torno([[.0005, .0458], [.012, .044], [.03, .034], [.052, .020], [.066, .0125], [.075, .0125], [.075, .0001]], 40).rotateX(PI / 2).applyMatrix4(M), MT.aco, (a, v) => mist(.9, .05, Math.min(1, v * 1.4)))); }
      const yp = alt(8.55, 7, true) - .03; for (const s of [1, -1]) for (const z of [5.95, 7.9]) for (const [i, D] of [[0, v3(s, 0, 0)], [1, v3(0, 1, 0)], [2, v3(0, -1, 0)]]) { const k = v3(0, 0, 1), M = new THREE.Matrix4().makeBasis(v3().crossVectors(D, k), D, k).setPosition(v3(s * 8.66, yp, z).addScaledVector(D, .149)); bases.push([M, .036, 4, i === 1 === s > 0 ? 'rcsDir' : 'rcsEsq', !i]); }
      const l = bases.flatMap(([M, r, n, k, parada]) => Array.from({ length: n }, (_, i) => { const w = 2 * r / n, c = -r + (i + .5) * w; return { M, c, w: w * .97, L: 2 * Math.sqrt(Math.max(1e-6, r * r - Math.max(0, Math.abs(c) - w * .25) ** 2)) - .002, k: parada ? '' : k }; }));
      const q = this.lam = new THREE.InstancedMesh(pinta(new THREE.BoxGeometry(1, .0022, 1), MT.aco), mec, l.length); q.frustumCulled = false; q.userData.l = l; g.add(q); this.liga3(q); }
    // ---- atuadores: corpo, haste cromada e olhais em malhas repetidas
    { const c = junta([pinta(torno([[0, .0001], [0, .8], [.05, 1], [.90, 1], [.90, 1.16], [.985, 1.16], [1, .95], [1, .0001]], 28), MT.alum), pinta(torno([[.12, 1.005], [.12, 1.07], [.16, 1.07], [.16, 1.005]], 28), MT.aco), pinta(torno([[.52, 1.004], [.52, 1.012], [.60, 1.012], [.60, 1.004]], 28), MT.vermelho), pinta(new THREE.CylinderGeometry(.2, .2, .74, 10).rotateX(PI / 2).translate(0, 1.22, .5), MT.cromo), pinta(new THREE.BoxGeometry(.6, .5, .05).translate(0, 1.1, .15), MT.aco), pinta(new THREE.BoxGeometry(.6, .5, .05).translate(0, 1.1, .86), MT.aco)]);
      const h = pinta(torno([[0, 1], [1, 1]], 24), MT.cromo), o = junta([pinta(new THREE.SphereGeometry(1, 20, 12), MT.aco), pinta(new THREE.CylinderGeometry(.62, .62, 2.1, 14).rotateZ(PI / 2), MT.cromo)]);
      this.inst = [[c, 1], [h, 1], [o, 2]].map(([geo, n]) => { const q = new THREE.InstancedMesh(geo, mec, this.atu.length * n + 8); q.frustumCulled = false; g.add(q); return this.liga3(q); }); }
    const D = junta(dir); this.liga3(add(junta([D, espelha(D), ...fixo]), mec));
    // fitas de ligação elétrica: malha de cobre que dobra com a peça
    { const n = this.fitas.length * 14 * 6, gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); gg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); gg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2).map((_, i) => (i & 1 ? MT.malha : .8)), 2)); this.mFita = this.liga3(add(gg, mec)); }
  }

  // carenagem e haste do atuador por fora da face de baixo (no leme, do lado de fora): metade fixa na asa, metade presa à peça, chifre entre as duas
  atuador(E, t, k, fixo, mov) {
    const w = .078 * k, d = .118 * k, fa = .06 * k, fb = -.055 * k, ft = Math.max(-.86 * k, E.fim(t, -.3, -1.4) + .07), Rh = E.R(t, -1) + .055 * k, r = E.R(t, -1);
    const corte = (f, p, e) => (v) => { const a = v * PI, x = t + Math.max(0, w * p - e) * Math.cos(a); return E.p(f, E.h(f, x, -1) - Math.max(0, d * p - e) * Math.sin(a) ** .8, x).toArray(); };
    const frente = (f) => Math.sqrt(1 - (1 - limita((1.08 * k - f) / (.66 * k))) ** 2), tras = (f) => Math.cos(limita((fb - f) / (fb - ft)) * PI / 2) ** .8, casca = (f0, f1, p, e, tipo, ao) => pinta(param(26, 22, (s, v) => { const f = mist(f0, f1, s); return corte(f, p(f), e)(v); }), tipo, ao), aro = (f, a, b) => pinta(param(1, 22, (s, v) => corte(f, 1, mist(a, b, s))(v)), MT.borda);
    fixo.push(casca(1.08 * k, fa, frente, 0, MT.carenagem, 1), casca(.8 * k, fa, frente, .003, MT.primer, (s) => mist(.06, .7, s * s)), aro(fa, 0, .003), bloco(E.m(mist(E.g(t), .075 * k, .5), E.h(.04 * k, t, -1) - .0006, t), .075 * k - E.g(t), .0012, .022, MT.preto));
    mov.push(casca(fb, ft, tras, 0, MT.carenagem, 1), aro(fb, 0, .003), pinta(param(1, 22, (s, v) => corte(fb - .004, 1, mist(.003, w, s))(v)), MT.primer, .55));
    mov.push(...[-1, 1].map((s) => placa(E, [...roda(0, -Rh, .019 * k + .004, PI, 2 * PI, 10), [r * .30, -r * .8], [-r * .9, -r * .45]], t + s * (.014 * k + .004), .007, MT.aco, .9)), tubo(E.p(0, -Rh, t - .024 * k - .006), E.p(0, -Rh, t + .024 * k + .006), .009 * k + .001, .009 * k + .001, 12, MT.cromo));
  }
  liga(E, t, esq, q, k) { const M = (p) => (esq ? p.setX(-p.x) : p); this.atu.push({ W: M(E.p(.66 * k, E.h(.66 * k, t, -1) - .056 * k, t)), H: M(E.p(0, -E.R(t, -1) - .055 * k, t)), q, r: .032 * k, rh: .0165 * k, c: .68 }); }
  // recorta o leme nas duas faces de uma aleta (s: 1 direita, −1 esquerda); chamado por nave.js
  aleta(s, faces) {
    const { E, mov, mAl, peca, add, t } = this.lemeP, L = E.L, esq = s < 0, r = faces.map((f) => recorta(f, [{ p: lateral(E, [[E.g(0), 0], [E.g(L), L], [-1.6, L], [-1.6, 0]]), pecas: [lateral(E, [[0, GS], [0, L - GS], [-1.6, L - GS], [-1.6, GS]])] }], 2, 1));
    for (const [c] of r) add(c, mAl); const m = junta(mov); this.liga(E, t, esq, peca('leme' + (esq ? 'Esq' : 'Dir'), E, esq, junta(r.map((x) => x[1])), mAl, [esq ? espelha(m) : m]), .5);
  }

  // um só material para toda a mecânica: o tipo vem em uv.y e a oclusão em uv.x. Frestas estreitas demais para o mapa de sombra são fechadas por conta, no espaço da nave
  material(nave) {
    const d = nave.det, { le, gE, gL } = medidas(), n = (x) => (+x).toFixed(5), v = (p) => `vec3(${n(p.x)},${n(p.y)},${n(p.z)})`;
    const COR = [[.155, .175, .062, .62, 0], [.58, .59, .60, .36, 1], [.74, .75, .77, .09, 1], [.017, .017, .019, .78, 0], [.60, .585, .545, .42, 0], [.50, .030, .016, .40, 0], [.20, .205, .215, .34, 1], [.62, .11, .015, .45, 0], [.60, .47, .36, .40, 1], [.018, .018, .020, .50, 0], [.62, .60, .55, .38, 0], [.50, .505, .50, .30, 1]];
    const m = remenda(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1, metalness: 1 }), nave.sombras, {
      chave: 'mec', uniforms: { tA: u(d.mAlb), tR: u(d.mRug), tM: u(d.micro), tI: u(d.imp), ...nave.uni, ...this.uni }, luzMul: 'gFr',
      vtxCab: 'uniform mat4 uNaveI; out vec2 vAT; out vec3 vPT; out vec3 vPN;',
      vtx: 'vAT=uv;\n#ifdef USE_INSTANCING\n vPT=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));\n#else\n vPT=position;\n#endif\n',
      cab: `uniform sampler2D tA,tR,tM,tI; uniform vec4 uMv,uMw; uniform float uPo; in vec2 vAT; in vec3 vPT; in vec3 vPN; float gFr=1.,gAO=1.,gRu=.5,gMe=0.; ${G_SOLO}`,
      cor: `{ int tp=int(floor(vAT.y+.5)), gp=tp/100; tp-=gp*100; vec3 q=vec3(abs(vPN.x),vPN.yz), aN=abs(vNO); vec2 uvT=(aN.x>aN.y&&aN.x>aN.z)?vPT.zy:(aN.y>aN.z?vPT.zx:vPT.xy); vec3 c=vec3(.155,.175,.062); gRu=.62; gAO=vAT.x; float px=max(length(dFdx(vPT)),length(dFdy(vPT)));
        ${COR.map(([r, g, b, ru, me], i) => (i ? `${i > 1 ? 'else ' : ''}if(tp==${i}){ c=vec3(${n(r)},${n(g)},${n(b)}); gRu=${n(ru)}; gMe=${n(me)}; }` : '')).join('\n        ')}
        float suj=texture(tI,uvT*.9).r, suj2=texture(tI,uvT*3.1+.3).r, l=dot(texture(tA,uvT*1.1).rgb,vec3(.33));
        if(tp>=20){
          float dE=(8.65-.2675*(q.x-4.2)-q.z)/1.03516, dB=(1.55+(q.x-3.95)*1.122222-q.z)/1.50313, dL=dot(${v(le.A)}-q,${v(le.e3)}), ris=texture(tI,vec2((tp==22?q.y:q.x)*2.3,.21)).r;
          if(tp<=22){   // narizes: abertos ao céu até o lábio, escuros por baixo dele; a borracha deixa riscos no sentido do giro
            float g=tp==20?mix(${n(gE[0])},${n(gE[1])},(q.x-4.2)/3.78):tp==21?${n(GB)}:mix(${n(gL[0])},${n(gL[1])},clamp((q.y-1.22)/2.13,0.,1.)), f=tp==20?dE:tp==21?-dB:dL;
            c=tp==20?vec3(.034,.036,.040):tp==21?vec3(.40,.40,.41):vec3(.56,.545,.51); gRu=tp==20?.56:tp==21?.30:.42; gMe=tp==21?1.:0.; c*=1.-.45*smoothstep(.45,.75,ris); gRu+=.18*(ris-.5);
            float ab=smoothstep(g+.0015,g*.45,f); gAO=mix(.02,1.,ab*(.35+.65*smoothstep(g*.9,-.004,f))); gFr=smoothstep(g,g*.55,f);
          } else {   // fechos laterais: abrem conforme a peça se afasta da parede
            float a=tp==24?(vPN.x>0.?uMv.x:uMv.z):tp==25?(vPN.x>0.?uMv.y:uMv.w):tp==26?uMw.x:uMw.y, r=abs(tp<=25?dE:tp==26?dB:dL), ds=tp==23?length(vPN-vPO):r*abs(a), k=smoothstep(.0,.075,ds); c=tp==23?(q.y>.8?vec3(.52,.505,.47):vec3(.13,.134,.14)):tp==27?vec3(.42,.41,.385):vec3(.155,.175,.062); gRu=.5; gAO*=mix(.05,1.,k); gFr=smoothstep(.0,.03,ds);
          }
        } else gFr=smoothstep(.0,.12,vAT.x);
        if(gp>0){ float ab=gp==1?uMw.z:gp==2?uMw.w:uPo; gAO*=mix(.03,1.,smoothstep(.0,.16,ab)); gFr*=smoothstep(.0,.05,ab); }   // junta fechada: escura
        if(tp==8){ vec2 w=vec2(dot(vPN,vec3(.71,0.,.71)),dot(vPN,vec3(.71,0.,-.71)))/.0032; float t=.5+.5*sin(w.x*6.2832)*sin(w.y*6.2832); c*=mix(.75,.45+.75*t,1.-smoothstep(.0006,.002,px)); }
        if(tp==11){ float nu=smoothstep(.40,.62,texture(tM,uvT/.35).a*.5+suj2*.5); c=mix(q.y<.6&&(q.x>3.99||q.x<1.)?vec3(.036,.038,.042):vec3(.50,.49,.455),c,nu); gMe=nu; gRu=mix(.42,.30,nu); }
        if(tp==10){ if(q.y<.6) c=vec3(.105,.107,.112); float j=abs(fract(vPT.z/.31)-.5)*.31; c*=1.-.55*(1.-smoothstep(.0012,.0012+px,abs(j-.02))); }
        c*=mix(.86,1.12,smoothstep(.085,.13,l)); if(gMe<.5){ c=mix(c,c*vec3(.52,.47,.40),smoothstep(.42,.85,suj)*.55+(1.-gAO)*.25); gRu+=(suj2-.5)*.22; } else if(tp!=2){ c*=1.-.35*smoothstep(.5,.8,suj); gRu*=.65+2.13*texture(tR,uvT*1.1).g; }
        diffuseColor.rgb=c; }`,
      rug: 'roughnessFactor=clamp(gRu,.05,1.); metalnessFactor=gMe;',
      ao: 'reflectedLight.indirectDiffuse*=gAO; reflectedLight.indirectSpecular*=computeSpecularOcclusion(saturate(dot(geometryNormal,geometryViewDir)),gAO,material.roughness)*mix(gAO,1.,.35);',
      depois: 'outgoingLight+=diffuseColor.rgb*(1.-metalnessFactor)*luzSolo(inverseTransformDirection(normal,viewMatrix),vPW)*.25*gAO;',
    }), ob = m.onBeforeCompile;
    m.onBeforeCompile = (s) => { ob(s); s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvPN=(uNaveI*mvPosition).xyz;'); }; return m;   // vista → nave, sem passar por coordenadas de mundo (que perdem milímetros longe da origem)
  }
  liga3(malha) { malha.onBeforeRender = (r, c, cam) => { this.uni.uNaveI.value.multiplyMatrices(cam.matrixWorldInverse, this.nave.grupo.matrixWorld).invert(); }; return malha; }

  // coloca todas as peças. s: ângulos em graus (os de comandos()); o que faltar fica neutro. canhao 0..1 move as portas
  poe(s = {}, canhao = 0, tiro = -1) {
    const g = (k) => s[k] || 0, gira = (n, gr) => { const { q, A, e } = this.m[n]; _q.setFromAxisAngle(e, gr * GRAU); q.matrix.compose(_a.copy(A).sub(_b.copy(A).applyQuaternion(_q)), _q, UM); q.matrixWorldNeedsUpdate = true; };
    const el = ['elevDirInt', 'elevDirExt', 'elevEsqInt', 'elevEsqExt']; for (const k of el) gira(k, satura(g(k), LIM.elev)); for (const k of ['DirInt', 'DirExt', 'EsqInt', 'EsqExt']) gira('bordo' + k, -limita(g('bordo'), 0, LIM.bordo));
    gira('lemeDir', -satura(g('leme'), LIM.leme)); gira('lemeEsq', satura(g('leme'), LIM.leme)); gira('freio', -limita(g('freio'), 0, LIM.freio)); gira('corpo', limita(g('corpo'), 0, LIM.corpo));
    const po = fases(canhao, tiro).folha; for (const n of ['Dir', 'Esq']) for (const i of [0, 1]) gira('porta' + n + i, po[i]);
    this.uni.uMv.value.set(...el.map((k) => g(k) * GRAU)); this.uni.uPo.value = po[0] * GRAU; this.uni.uMw.value.set(g('bordo') * GRAU, g('leme') * GRAU, g('freio') * GRAU, g('corpo') * GRAU);
    // atuadores: o corpo aponta para o olhal da peça e a haste cobre o que falta
    const [C, H, O] = this.inst, base = (M, e, D, r, c, L, p) => { _d.crossVectors(D, e).normalize(); _e.crossVectors(_d, D); return M.makeBasis(_e.multiplyScalar(r), _d.multiplyScalar(r), _c.copy(D).multiplyScalar(L)).setPosition(p); };
    this.atu.forEach(({ W, H: h, q, r, rh, c }, i) => {
      const e = q.userData.e, corpo = W.distanceTo(h) * c, P = _a.copy(h).applyMatrix4(q.matrix), D = _b.copy(P).sub(W), L = D.length(); D.divideScalar(L); C.setMatrixAt(i, base(_m, e, D, r, c, corpo, W)); H.setMatrixAt(i, base(_m, e, D, rh, c, L - corpo + .012, v3().copy(W).addScaledVector(D, corpo - .012)));
      O.setMatrixAt(2 * i, base(_m, e, D, rh * 1.55, c, rh * 1.55, P)); O.setMatrixAt(2 * i + 1, base(_m, e, D, r * .8, c, r * .8, W));
    });
    C.count = H.count = this.atu.length; O.count = 2 * this.atu.length; for (const x of this.inst) x.instanceMatrix.needsUpdate = true;
    // persianas dos jatos de manobra: fechadas rentes à pele, abertas a 80 graus
    this.lam.userData.l.forEach(({ M, c, w, L, k }, i) => { const a = (k ? 4 + 76 * limita(g(k)) : 4) * GRAU; _q.setFromAxisAngle(_a.set(1, 0, 0), a); this.lam.setMatrixAt(i, _m.compose(_a.set(0, -.0035, c), _q, _b.set(L, 1, w)).premultiply(M)); }); this.lam.instanceMatrix.needsUpdate = true;
    // fitas de ligação elétrica: curva de Bézier entre a asa e o elevon, por baixo
    const P = this.mFita.geometry.attributes.position, N = this.mFita.geometry.attributes.normal; let j = 0;
    for (const [E, t, esq, q] of this.fitas) {
      const f0 = E.g(t) + .028, M = (p) => (esq ? p.setX(-p.x) : p), p0 = M(E.p(f0, E.h(f0, t, -1) - .005, t)), p1 = M(E.p(-.03, E.h(-.03, t, -1) - .005, t)).applyMatrix4(q.matrix), c0 = v3(0, -.030, -.012).add(p0), c1 = v3(0, -.030, .012).add(p1), ls = _c.copy(E.e1).setX(esq ? -E.e1.x : E.e1.x).multiplyScalar(.0065);
      const pt = (k) => { const s = 1 - k; return v3().addScaledVector(p0, s * s * s).addScaledVector(c0, 3 * s * s * k).addScaledVector(c1, 3 * s * k * k).addScaledVector(p1, k * k * k); };
      for (let i = 0; i < 14; i++) { const a = pt(i / 14), b = pt((i + 1) / 14), n = v3().crossVectors(ls, _d.copy(b).sub(a)).normalize(); for (const [p, l] of [[a, -1], [b, -1], [a, 1], [a, 1], [b, -1], [b, 1]]) { P.setXYZ(j, p.x + l * ls.x, p.y + l * ls.y, p.z + l * ls.z); N.setXYZ(j++, n.x, n.y, n.z); } }
    }
    P.needsUpdate = N.needsUpdate = true;
  }
}

export { CAM, pinta, faceta, espelha, tubo, bloco, varre, placa, roda, sup, fraciona };   // para baia.js
