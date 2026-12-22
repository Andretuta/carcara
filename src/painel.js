// Peças do painel da cabine: folha de legendas, instrumentos mecânicos, botões, luzes e o visor. Medidas em metros, eixos da cabine.
import { THREE, mist, limita, semente } from './nucleo.js';
import { param, junta, caixa, torno } from './nave.js';
import { ar } from './voo.js';

export const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
export const paraDir = (g, pos, z, x = [1, 0, 0]) => { const Z = V(...z).normalize(), X = V(...x).addScaledVector(Z, -V(...x).dot(Z)).normalize(), Y = Z.clone().cross(X); g.applyMatrix4(new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(...pos)); return g; };
// parafuso de fenda cruzada: cabeça abaulada e rebaixo escuro
export const paraf = (r = .0042) => torno([[0, r * 1.18], [.0007, r * 1.15], [.0016, r * .92], [.0019, r * .5], [.0019, .0001]], 18), fenda = (r = .0042, a = .5) => junta([caixa(r * 1.1, r * .24, .0006, 0, 0, .0018), caixa(r * .24, r * 1.1, .0006, 0, 0, .0018)]).rotateZ(a);
// contorno (z, y) com espessura em x
export const perfil = (pts, w, b = .0015, x = 0, furos = []) => { const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y))); for (const [z, y, r] of furos) s.holes.push(new THREE.Path().absarc(z, y, r, 0, 2 * PI, true)); const g = new THREE.ExtrudeGeometry(s, { depth: w - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1, steps: 1, curveSegments: 20 }); g.translate(0, 0, b - w / 2); g.rotateY(-PI / 2); g.translate(x, 0, 0); return g; };
export const cano = (pts, r, n = 48, m = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), n, r, m);
// botão giratório recartilhado, com risco branco
export const botao = (R, h, n = 26) => param(n * 6, 5, (s, v) => { const k = [0, .06, .8, .94, 1, 1][Math.round(v * 5)], r = [1, 1, .97, .9, .82, 0][Math.round(v * 5)], c = .5 + .5 * Math.cos(s * 2 * PI * n), t = s * 2 * PI; return [Math.cos(t) * R * r * (v > .1 && v < .75 ? 1 - .07 * c * c : 1), Math.sin(t) * R * r * (v > .1 && v < .75 ? 1 - .07 * c * c : 1), h * k]; });

// ---------------- folha única de legendas: cor e máscara da retroiluminação
export class Folha {
  constructor(W, H) { this.W = W; this.H = H; this.c = [0, 1].map(() => new OffscreenCanvas(W, H)); this.g = this.c.map((c, i) => { const g = c.getContext('2d'); g.fillStyle = i ? '#000' : '#1d2023'; g.fillRect(0, 0, W, H); return g; }); this.s = Array(W >> 3).fill(4); }
  // reserva w × h mm com d pontos por mm; f desenha em mm com a origem no centro. Devolve o retângulo em uv
  poe(w, h, d, f) {
    const W = Math.ceil(w * d), H = Math.ceil(h * d), n = (W + 15) >> 3, S = this.s; let y = 1e9, k = 0; for (let i = 0; i + n <= S.length; i++) { const m = Math.max(...S.slice(i, i + n)); if (m < y) { y = m; k = i; } } const x = k * 8 + 4;   // vão mais baixo em que a peça cabe
    if (y + H + 4 > this.H) throw new Error('painel: folha cheia'); S.fill(y + H + 8, k, k + n);
    for (const g of this.g) { g.save(); g.beginPath(); g.rect(x - 3, y - 3, W + 6, H + 6); g.clip(); g.translate(x + W / 2, y + H / 2); g.scale(d, d); g.textBaseline = 'middle'; } f(...this.g); for (const g of this.g) g.restore(); return [x / this.W, 1 - (y + H) / this.H, W / this.W, H / this.H];
  }
}
export const esc = (q, e, s, x, y, t = 3.4, { cor = '#e6e4da', al = 'center', p = 400, luz = '#ffb26b' } = {}) => { for (const [g, c] of [[q, cor], [e, luz]]) { if (!c) continue; g.font = `${p} ${t}px B612`; g.textAlign = al; g.fillStyle = c; g.fillText(s, x, y); } };
// retângulo e disco com o recorte da folha
export const cartao = (w, h, r) => { const g = param(1, 1, (a, b) => [(a - .5) * w, (b - .5) * h, 0]), U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, r[0] + U.getX(i) * r[2], r[1] + U.getY(i) * r[3]); return g; };
const disco = (R, r) => { const g = new THREE.CircleGeometry(R, 48), U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, r[0] + U.getX(i) * r[2], r[1] + U.getY(i) * r[3]); return g; };

// ---------------- mostradores. a0..a1: graus a partir do alto, no sentido do relógio
const ANG = (o, v) => mist(o.a0, o.a1, limita((v - o.de) / (o.ate - o.de))) * PI / 180;
const mostra = (f, o) => f.poe(54, 54, 10, (q, e) => {
  q.fillStyle = '#0a0b0c'; q.fillRect(-28, -28, 56, 56); for (const [a, b, c] of o.faixas || []) { q.strokeStyle = c; q.lineWidth = 1.7; q.beginPath(); q.arc(0, 0, 24.4, ANG(o, a) - PI / 2, ANG(o, b) - PI / 2); q.stroke(); }
  const n = Math.round((o.ate - o.de) / o.sub); for (let i = 0; i <= n; i++) { const v = o.de + i * o.sub, G = i % o.cada === 0, a = ANG(o, v); if (o.roda && i === n) continue; for (const [g, c] of [[q, '#eceade'], [e, '#ffb26b']]) { g.strokeStyle = c; g.lineWidth = G ? .95 : .45; g.beginPath(); g.moveTo(Math.sin(a) * 25.4, -Math.cos(a) * 25.4); g.lineTo(Math.sin(a) * (G ? 20.8 : 22.8), -Math.cos(a) * (G ? 20.8 : 22.8)); g.stroke(); } if (G) esc(q, e, o.txt(v), Math.sin(a) * 16.2, -Math.cos(a) * 16.2, 5.2, { p: 700 }); }
  esc(q, e, o.nome, 0, o.yn ?? 8.6, 3.7); esc(q, e, o.uni, 0, (o.yn ?? 8.6) + 4.4, 3.1);
});
const agulha = (l, cauda, w) => { const s = new THREE.Shape(); s.moveTo(-w * .7, -cauda); s.lineTo(w * .7, -cauda); s.lineTo(w * .5, 0); s.lineTo(w * .42, l * .8); s.lineTo(0, l); s.lineTo(-w * .42, l * .8); s.lineTo(-w * .5, 0); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: .0005, bevelEnabled: false }); };
export const MOSTRADORES = {
  vel: { nome: 'Velocidade', uni: 'km/h × 100', de: 0, ate: 1600, sub: 50, cada: 4, a0: -145, a1: 145, txt: (v) => v / 100, faixas: [[250, 1100, '#2f9e58'], [1100, 1400, '#e0b12c'], [1400, 1600, '#d13a1e']], v: (k) => 3.6 * k.vel * Math.sqrt(ar(k.alt).rho / 1.225) },
  alt: { nome: 'Altitude', uni: 'm × 100', de: 0, ate: 1000, sub: 20, cada: 5, a0: 0, a1: 360, roda: 1, txt: (v) => v / 100, yn: 7.4, v: (k) => k.alt },
  g: { nome: 'Força g', uni: '', de: -3, ate: 9, sub: .5, cada: 2, a0: -140, a1: 140, txt: (v) => v, faixas: [[7, 9, '#d13a1e']], v: (k) => k.g },
};
// monta o instrumento num furo de raio R em (x, y) da chapa. Devolve os ponteiros
export function instrumento(chapa, add, M, folha, o, x, y, R = .0262) {
  const g = new THREE.Group(); g.position.set(x, y, 0); chapa.add(g); add(torno([[0, R + .0052], [.0032, R + .0052], [.0050, R + .003], [.0050, R + .0004], [.0024, R - .0006], [-.010, R - .0004]], 64), M.preto, g);
  const r = mostra(folha, o); add(disco(R, r).translate(0, 0, -.0095), M.folha, g); const A = [agulha(.0205, .006, .0021)]; if (o.roda) A.push(agulha(.0125, .004, .0036)); add(torno([[-.009, .0036], [-.0042, .0036], [-.0036, .0028], [-.0036, .0001]], 24), M.preto, g);
  g.userData = { o, pts: A.map((a, i) => { const p = new THREE.Group(); p.position.z = -.0062 - i * .0012; add(a, M.branco, p); g.add(p); return p; }) }; return g;
}
export const aponta = (g, v) => { const { o, pts } = g.userData; if (o.roda) { const m = Math.min(v, 30000); pts[0].rotation.z = -(m % 1000) / 1000 * 2 * PI; pts[1].rotation.z = -(m / 10000) * 2 * PI; } else pts[0].rotation.z = -ANG(o, v); };
// horizonte de reserva: bola de verdade, girando com a nave
export function horizonte(chapa, add, M, folha, x, y, R = .0262) {
  const g = new THREE.Group(); g.position.set(x, y, 0); chapa.add(g); add(torno([[0, R + .0052], [.0032, R + .0052], [.0050, R + .003], [.0050, R + .0004], [.0024, R - .0006], [-.006, R - .0004]], 64), M.preto, g);
  const r = folha.poe(120, 60, 8, (q, e) => { q.fillStyle = '#2b6ea0'; q.fillRect(-61, -31, 122, 31); q.fillStyle = '#5a3a22'; q.fillRect(-61, 0, 122, 31); for (const [c, k] of [[q, '#f0eee4'], [e, '#c98a50']]) { c.fillStyle = k; c.fillRect(-61, -.45, 122, .9); for (let a = -80; a <= 80; a += 10) { if (!a) continue; const l = a % 30 ? 3 : 5.5; for (let i = 0; i < 12; i++) c.fillRect(-60 + i * 10 - l / 2 / Math.max(.3, Math.cos(a * PI / 180)), a / 3 - .2, l / Math.max(.3, Math.cos(a * PI / 180)), .4); } } });
  const b = new THREE.SphereGeometry(.0235, 96, 64), U = b.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, r[0] + (U.getX(i) % 1.0001) * r[2], r[1] + U.getY(i) * r[3]); const bola = add(b, M.folha, g); bola.position.z = -.0265;
  add(junta([param(64, 1, (s, v) => { const t = s * 2 * PI, q = mist(.0205, R, v); return [Math.cos(t) * q, Math.sin(t) * q, -.0032]; }), ...[-60, -30, 0, 30, 60].map((a) => caixa(.0007, a ? .0028 : .0045, .0004, 0, .0225, -.0029).rotateZ(a * PI / 180))]), M.preto, g); add(junta([caixa(.012, .0012, .0008, -.0115, 0, -.0016), caixa(.012, .0012, .0008, .0115, 0, -.0016), caixa(.0018, .0018, .0008, 0, 0, -.0016), caixa(.0012, .005, .0008, 0, .018, -.0016)]), M.laranja, g); g.userData.bola = bola; return g;
}

// ---------------- visor: base usinada, lente, braços vazados, presilhas, cabo. Os vidros saem à parte
export const VIDROS = [{ a: [-.180, -.902], b: [-.022, -.811], w: .280 }, { a: [-.078, -.817], b: [.058, -.7385], w: .280 }];
export function visorReal(add, M, folha) {
  const pf = [], fe = [], R = semente(31), par = (p, n, r = .0036) => { const a = R() * 3; pf.push(paraDir(paraf(r), p, n)); fe.push(paraDir(fenda(r, a), p, n)); };
  // corpo: frente inclinada para o piloto, tampo levemente caído, chanfros e aletas de calor
  const corpo = [[-.7290, -.290], [-.7330, -.2625], [-.7715, -.2385], [-.7800, -.2380], [-.940, -.2572], [-.948, -.263], [-.948, -.345]]; add(perfil(corpo, .172, .0025), M.fosco); add(junta(Array.from({ length: 8 }, (_, i) => [-1, 1].map((s) => caixa(.006, .0022, .15, s * .0885, -.266 - i * .0052, -.86, .0006))).flat()), M.fosco);
  // lente: aro com parafusos, vidro abaulado com revestimento
  const eixo = [0, .9929, -.1191], cl = [0, -.2466, -.848]; add(paraDir(torno([[-.002, .067], [.0045, .067], [.0070, .0645], [.0070, .0605], [.0052, .0590], [.0030, .0575], [-.001, .057]], 96), cl, eixo), M.preto); for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI; par([Math.cos(a) * .0628, cl[1] + .0071 + Math.sin(a) * .0075, cl[2] - .0009 + Math.sin(a) * .0624], eixo, .0019); }
  add(paraDir(torno([[.001, .0572], [.0040, .046], [.0064, .030], [.0074, .014], [.0076, .0001]], 96), cl, eixo), M.lente);
  for (const [x, z] of [[-.076, -.790], [.076, -.790], [-.076, -.932], [.076, -.932]]) par([x, -.2380 + (.78 + z) * .12 + .0002, z], eixo);
  // frente: teclas, dois botões e a plaqueta da matrícula
  const fr = new THREE.Group(), n = V(0, .8437, .5368), up = V(0, .5368, -.8437); fr.applyMatrix4(new THREE.Matrix4().makeBasis(V(1, 0, 0), up, n).setPosition(0, -.2593, -.7385)); add.raiz.add(fr);
  add(junta([-1, 1].map((s) => botao(.0095, .015).translate(s * .067, .0125, .0005))), M.preto, fr); add(junta([-1, 1].map((s) => caixa(.0014, .0085, .0006, 0, .0045, .0157).rotateZ(s * .7).translate(s * .067, .0125, 0))), M.branco, fr);
  const TEC = ['Rota', 'Rádio', 'Pouso', 'Mira', 'Luz', 'Mapa', 'Voo', 'Ar', 'Carta', 'Teste'], tc = [], tl = []; TEC.forEach((s, i) => { const x = ((i % 5) - 2) * .0178, y = .0150 - (i / 5 | 0) * .0138; tc.push(caixa(.0160, .0120, .0055, x, y, .0027, .0012)); tl.push(cartao(.0150, .0110, folha.poe(15, 11, 14, (q, e) => { q.fillStyle = '#17191b'; q.fillRect(-8, -6, 16, 12); esc(q, e, s, 0, .3, 4.1); })).translate(x, y, .00552)); }); add(junta(tc), M.preto, fr); add(junta(tl), M.folha, fr);
  add(cartao(.060, .0125, folha.poe(60, 12.5, 16, (q) => { q.fillStyle = '#b4b2aa'; q.fillRect(-31, -7, 62, 14); q.strokeStyle = '#2a2b2c'; q.lineWidth = .35; q.strokeRect(-29.2, -5.4, 58.4, 10.8); q.fillStyle = '#c8431c'; q.fillRect(-29.2, -5.4, 3, 10.8); esc(q, q, 'PT-CRC', 1.5, .4, 8.4, { cor: '#1b1c1d', luz: null, p: 700 }); })).translate(0, .0312, .0022), M.folha, fr); add(caixa(.061, .0135, .002, 0, .0312, .0010, .0004), M.aco, fr); for (const s of [-1, 1]) add(cartao(.022, .004, folha.poe(22, 4, 14, (q, e) => { q.fillStyle = '#1a1c1f'; q.fillRect(-12, -3, 24, 6); esc(q, e, s < 0 ? 'Brilho' : 'Contraste', 0, .2, 3.4); })).translate(s * .067, .0282, .0009), M.folha, fr);
  // braços: chapa vazada que segura os dois vidros
  const br = [[-.944, -.335], [-.946, -.196], [-.920, -.182], [-.905, -.150], [-.834, -.022], [-.822, -.012], [-.790, -.010], [-.762, .028], [-.744, .036], [-.734, .028], [-.772, -.052], [-.792, -.098], [-.776, -.172], [-.764, -.196], [-.764, -.295]], fu = [[-.862, -.128, .0125], [-.836, -.078, .0098], [-.806, -.044, .0068], [-.822, -.158, .0085], [-.880, -.170, .0060]];
  for (const s of [-1, 1]) { add(perfil(br, .0055, .001, s * .1465, fu), M.cinza); for (const { a, b } of VIDROS) for (const k of [.14, .62]) { const y = mist(a[0], b[0], k), z = mist(a[1], b[1], k); if (y > .03) continue; add(paraDir(caixa(.014, .017, .0135, 0, 0, 0, .0018), [s * .1385, y, z], [0, -.5, .866]), M.preto); par([s * .1385, y - .0034, z + .0058], [0, -.5, .866], .0030); par([s * .1430, y + .003, z - .012], [-s, 0, 0], .0030); } for (const [z, y] of [[-.925, -.215], [-.785, -.215]]) par([s * .1434, y, z], [-s, 0, 0], .0042); }
  add(junta([-1, 1].map((s) => caixa(.050, .010, .160, 0, 0, 0, .002).rotateX(-.322).translate(s * .1215, -.2915, -.853))), M.fosco);
  // cabo do visor com conector recartilhado, entrando no couro por um passador
  add(cano([[-.086, -.272, -.905], [-.120, -.266, -.915], [-.168, -.270, -.905], [-.196, -.292, -.880], [-.204, -.318, -.868]], .0046), M.preto); add(paraDir(botao(.0088, .022, 18), [-.086, -.272, -.905], [-1, .08, -.12]), M.aco); add(paraDir(torno([[-.004, .0105], [.002, .0105], [.0036, .0085], [.0036, .0050]], 32), [-.2015, -.305, -.872], [-.1, .94, -.31]), M.preto);
  add(junta(pf), M.aco); add(junta(fe), M.furo);
}
// placa com cantos arredondados no plano do vidro: faces e borda polida
export function placaVidro({ a, b, w }, esp = .0062) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), r = .013, s = new THREE.Shape(), X = w / 2; s.moveTo(-X + r, 0); s.lineTo(X - r, 0); s.quadraticCurveTo(X, 0, X, r); s.lineTo(X, L - r); s.quadraticCurveTo(X, L, X - r, L); s.lineTo(-X + r, L); s.quadraticCurveTo(-X, L, -X, L - r); s.lineTo(-X, r); s.quadraticCurveTo(-X, 0, -X + r, 0);
  const M = new THREE.Matrix4().makeBasis(V(1, 0, 0), V(0, (b[0] - a[0]) / L, (b[1] - a[1]) / L), V(0, -(b[1] - a[1]) / L, (b[0] - a[0]) / L)).setPosition(0, a[0], a[1]), C = s.getSpacedPoints(180), borda = param(C.length - 1, 3, (u, v) => { const p = C[Math.round((1 - u) * (C.length - 1))], q = [[-.0008, 0], [0, -.0008], [0, -esp + .0008], [-.0008, -esp]][Math.round(v * 3)], n = V(p.x, p.y - L / 2, 0).normalize(); return [p.x + n.x * q[0], p.y + n.y * q[0], q[1]]; });
  return { face: new THREE.ShapeGeometry(s, 10).applyMatrix4(M), borda: borda.applyMatrix4(M) };
}
