// Camada 2D do filme (SVG): rótulos presos às coisas da cena, corte do motor, régua de altitude, mapa em escala e créditos.
// Cada quadro é desenhado do zero como função do instante; nada depende do quadro anterior.
import { THREE, suave, suave5, limita, mist } from './nucleo.js';
import { LINHA, DUR } from './roteiro.js';

const CL = '#f7f2e8', AC = '#ff8a3a', AZ = '#a9d4ff', PI = Math.PI;
const n2 = (v) => (Math.round(v * 100) / 100).toString(), br = (v, c = 0) => v.toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c });
const ent = (t, a, d = .7) => 1 - (1 - limita((t - a) / d)) ** 4;      // entra rápido e assenta
const sai = (t, b, d = .35) => 1 - suave(b - d, b, t);
const dentro = (t, a, b) => t >= a && t < b;

// ---------- peças ----------
const _g = document.createElement('canvas').getContext('2d'), larg = (s, t, p = 500) => { _g.font = `${p} ${t}px Barlow`; return _g.measureText(s).width; };
const SOMBRA = 'text-shadow:0 0 2px rgba(0,0,0,.7),0 1px 6px rgba(0,0,0,.6),0 2px 24px rgba(0,0,0,.65)';
// uma linha de texto que sobe de trás de uma borda invisível; k = 0..1
const tx = (x, y, s, { t = 34, p = 500, c = CL, o = 1, a = 'start', f = 'Barlow', k = 1, w = 1500 } = {}) => {
  if (o < .004 || k <= .001) return '';
  const e = 30, X = a === 'start' ? e : a === 'end' ? w - e : w / 2, g = 24;   // g: folga em cima; embaixo a borda desce quando a linha assenta, senão corta a sombra em linha reta
  return `<svg x="${n2(x - X)}" y="${n2(y - t * 1.12 - g)}" width="${w}" height="${n2(g + t * 1.5 + 44 * suave(.86, 1, k))}"><text x="${X}" y="${n2(g + t * 1.12 + (1 - k) * t * 1.5)}" font-family="${f}" font-size="${t}" font-weight="${p}" fill="${c}" opacity="${n2(o)}" text-anchor="${a}" style="${SOMBRA}">${s}</text></svg>`;
};
const tr = (d, k = 1, { c = CL, e = 2, o = 1, x = '' } = {}) => (k <= .001 || o < .004 ? '' : `<path d="${d}" fill="none" stroke="${c}" stroke-width="${e}" stroke-linecap="round" stroke-linejoin="round" opacity="${n2(o)}" ${k < 1 ? `pathLength="1" stroke-dasharray="${n2(k * 1)} 2"` : ''} ${x}/>`);
const pol = (pts, fecha) => 'M' + pts.map((p) => n2(p[0]) + ' ' + n2(p[1])).join('L') + (fecha ? 'Z' : '');
// rótulo: anel no ponto da cena, linha guia em cotovelo, nome e explicação
function rot(t, a, b, p, dx, dy, nome, sub = [], { tam = 42, lado = dx < 0 ? -1 : 1, anel = 1, area, som = 1 } = {}) {
  if (!p || !dentro(t, a, b)) return '';
  const o = sai(t, b), k = ent(t, a, .6), [x, y] = p, d = Math.hypot(dx, dy) || 1, qx = x + dx, qy = y + dy, fx = qx + lado * 40, tx0 = fx + lado * 14, an = lado > 0 ? 'start' : 'end', r = 9 * anel;
  const [lg, hs] = area || [Math.max(larg(nome, tam, 600), ...sub.map((s) => larg(s, 30))), 20 + sub.length * 18];
  return `<g opacity="${n2(o)}"><ellipse cx="${n2(tx0 + lado * lg / 2)}" cy="${n2(qy + hs)}" rx="${n2(lg * .5 + 190)}" ry="${n2(hs + 120)}" fill="url(#sob)" opacity="${n2(som * ent(t, a, .9))}"/><circle cx="${n2(x)}" cy="${n2(y)}" r="${n2(r * ent(t, a, .35))}" fill="rgba(0,0,0,.25)" stroke="${AC}" stroke-width="2.6"/><circle cx="${n2(x)}" cy="${n2(y)}" r="2.6" fill="${AC}"/>`
    + tr(`M${n2(x + dx / d * r)} ${n2(y + dy / d * r)}L${n2(qx)} ${n2(qy)}L${n2(fx)} ${n2(qy)}`, k, { c: 'rgba(0,0,0,.4)', e: 5 }) + tr(`M${n2(x + dx / d * r)} ${n2(y + dy / d * r)}L${n2(qx)} ${n2(qy)}L${n2(fx)} ${n2(qy)}`, k, { e: 2.2 })
    + tx(tx0, qy + tam * .33, nome, { t: tam, p: 600, a: an, k: ent(t, a + .22, .6) }) + sub.map((s, i) => tx(tx0, qy + tam * .33 + 40 + i * 35, s, { t: 30, a: an, o: .94, k: ent(t, a + .36 + i * .08, .6) })).join('') + '</g>';
}
// nome do lugar, embaixo à esquerda
const lugar = (t, a, b, nome, sub = [], { x = 112, y = 1000 - sub.length * 42, tam = 92, som = 1 } = {}) => (!dentro(t, a, b) ? '' : `<g opacity="${n2(sai(t, b))}"><ellipse cx="${x + 230}" cy="${y + sub.length * 21}" rx="720" ry="330" fill="url(#sob)" opacity="${n2(som * ent(t, a, .8))}"/>` + tx(x, y, nome, { t: tam, p: 600, k: ent(t, a + .05, .8) }) + sub.map((s, i) => tx(x + 3, y + 52 + i * 42, s, { t: 36, o: .95, k: ent(t, a + .28 + i * .1, .7) })).join('') + '</g>');

// ---------- corte do motor: desenho 2D colado na nacele de verdade ----------
const ZM = { a: .95, b: 11.7 }, XM = 2.9, YM = -.05;
function motor(t, a, b, nv, lado) {
  if (!dentro(t, a, b)) return '';
  const x0 = XM * lado, P = (r, ang, z) => nv(x0 + r * Math.cos(ang), YM + r * Math.sin(ang), z), o = sai(t, b, .5), av = suave5(a, a + 2.2, t), zf = mist(ZM.a, ZM.b, av);
  const raio = (z) => (z < 10 ? .97 : mist(.97, .80, (z - 10) / 1.7)), anel = (r, z, n = 40) => Array.from({ length: n }, (_, i) => P(r, i / n * 2 * PI, z));
  const cen = (z) => nv(x0, YM, z), c0 = cen(3), c1 = cen(8); if (!c0 || !c1) return '';
  // silhueta: as duas bordas do cilindro vistas da câmera
  const eixo = [c1[0] - c0[0], c1[1] - c0[1]], L = Math.hypot(...eixo), nx = -eixo[1] / L, ny = eixo[0] / L, borda = (r, z, s) => { let m = null, v = -1e9; for (const q of anel(r, z, 28)) { if (!q) continue; const d = (q[0] * nx + q[1] * ny) * s; if (d > v) { v = d; m = q; } } return m; };
  const zs = Array.from({ length: 15 }, (_, i) => mist(ZM.a, zf, i / 14)), cima = zs.map((z) => borda(raio(z), z, 1)), baixo = zs.map((z) => borda(raio(z), z, -1)); if ([...cima, ...baixo].some((q) => !q)) return '';
  let s = `<path d="${pol([...cima, ...baixo.reverse()], 1)}" fill="rgba(7,13,20,.80)"/>` + tr(pol(cima), 1, { e: 2.4 }) + tr(pol(baixo), 1, { e: 2.4 });
  const ve = (z, f = .5) => suave(z, z + f, zf), disco = (z, r0, r1, n, giro, c = CL, e = 1.4) => { const k = ve(z); if (!k) return ''; let q = tr(pol(anel(r1, z), 1), 1, { c, e: 2, o: k }) + tr(pol(anel(r0, z, 24), 1), 1, { c, e: 1.2, o: k * .8 }), d = ''; for (let i = 0; i < n; i++) { const g = i / n * 2 * PI + t * giro, p = P(r0, g, z), u = P(r1 * .97, g + .16, z + .10); if (p && u) d += pol([p, u]); } return q + tr(d, 1, { c, e, o: k * .85 }); };
  s += tr(pol(anel(.97, ZM.a), 1), 1, { e: 2.8, c: AC });
  s += disco(1.9, .26, .88, 18, 5.1) + [[2.8, .80, 22], [3.35, .74, 24], [3.85, .68, 26], [4.3, .63, 28]].map(([z, r, n]) => disco(z, .34, r, n, 5.1, CL, 1.1)).join('');
  { const k = ve(4.9); if (k) { const g = [4.9, 5.6, 6.4].map((z) => tr(pol(anel(.70, z), 1), 1, { c: AC, e: 1.6, o: k }) + tr(pol(anel(.36, z, 24), 1), 1, { c: AC, e: 1.1, o: k * .8 })).join(''); let d = ''; for (let i = 0; i < 12; i++) { const h = i / 12 * 2 * PI, p = P(.70, h, 4.9), q = P(.70, h, 6.4); if (p && q) d += pol([p, q]); } s += g + tr(d, 1, { c: AC, e: 1.1, o: k * .7 }); } }
  s += disco(6.95, .34, .74, 30, 4.3, AC, 1.1) + disco(7.35, .34, .78, 30, 4.3, AC, 1.1);
  for (const z of [8.4, 9.3, 10.2]) { const k = ve(z); if (k) s += tr(pol(anel(.82, z), 1), 1, { e: 1.2, o: k * .6 }); }
  { const k = ve(10.9); if (k) { let d = ''; for (let i = 0; i < 16; i++) { const h = i / 16 * 2 * PI, p = P(.80, h, 10.2), q = P(.62, h, 10.95), u = P(.76, h, 11.65); if (p && q && u) d += pol([p, q, u]); } s += tr(d, 1, { e: 1.2, o: k * .85 }) + tr(pol(anel(.62, 10.95), 1), 1, { c: AC, e: 1.8, o: k }); } }
  // ar que entra azul, queima e sai laranja; o passo do traço cresce com a velocidade
  const traj = (z) => (z < 4.6 ? mist(.72, .52, (z - ZM.a) / 3.6) : z < 7.6 ? .54 : mist(.56, .40, limita((z - 7.6) / 3.4)));
  for (let i = 0; i < 9; i++) { const g = i / 9 * 2 * PI + .3; for (let j = 0; j < 7; j++) { const f = (j / 7 + t * .62 + i * .137) % 1, zz = ZM.a - 1.2 + 12.6 * (f * .55 + f * f * .45), le = .22 + .75 * f * f; if (zz > zf || zz + le > 12.4) continue; const p = P(traj(Math.max(zz, ZM.a)), g, zz), q = P(traj(Math.max(zz + le, ZM.a)), g, zz + le); if (p && q) s += tr(pol([p, q]), 1, { c: zz < 4.9 ? AZ : AC, e: 2.6, o: .9 * suave(0, .08, f) }); } }
  // a aleta nasce em cima da nacele e pende para fora: vista de lado ou do alto, fica na frente do corte
  const ale = [[.066, 0], [1, 0], [1, 1], [.066, 1]].map(([v, c]) => nv(x0 + lado * (.06 + v * 1.02), .72 + v * 2.95, mist(mist(5.3, 8.15, v), mist(10, 10.35, v), c))), rec = ale.every(Boolean);
  return `${rec ? `<clipPath id="ale"><path clip-rule="evenodd" d="M-99 -99H2019V1179H-99Z${pol(ale, 1)}"/></clipPath>` : ''}<g opacity="${n2(o)}"${rec ? ' clip-path="url(#ale)"' : ''}>${s}</g>`;
}

// ---------- régua de altitude ----------
const YR = (h) => 900 - 660 * Math.log(1 + h / 10) / Math.log(41), MARCAS = [[0, 'nível do mar'], [11, 'avião de carreira'], [25, 'camada de ozônio'], [50, 'fim da estratosfera'], [100, 'linha de Kármán, aqui começa o espaço'], [400, 'Estação Espacial']];
function regua(T, h, a, b) {
  if (!dentro(T, a, b)) return '';
  const x = 128, k = ent(T, a, 1.1), o = sai(T, b, .5), y = YR(h); let s = `<rect width="820" height="1080" fill="url(#lado)" opacity="${n2(k)}"/>` + tr(`M${x} 900L${x} ${n2(mist(900, 240, k))}`, 1, { e: 2.2, o: .85 }) + tr(`M${x} 900L${x} ${n2(Math.max(y, mist(900, 240, k)))}`, 1, { e: 7, c: AC });
  MARCAS.forEach(([v, n], i) => { const q = ent(T, a + .35 + i * .1, .7), ym = YR(v), viva = h >= v - .5, perto = Math.exp(-(((ym - y) / 34) ** 2)), l = v > 99 ? 96 : v > 9 ? 80 : 66; s += tr(`M${x - 9} ${n2(ym)}L${x + 15} ${n2(ym)}`, 1, { e: 2.4, o: q }) + tx(x + 38, ym + 11, `${v} km`, { t: 31, p: 600, k: q, c: perto > .4 ? AC : CL, o: viva ? 1 : .8 }) + tx(x + 38 + l, ym + 11, n, { t: 31, k: q, o: viva || perto > .3 ? 1 : .74 }); });
  s += `<path d="M${x - 8} ${n2(y)}l-22 -12v24z" fill="${AC}" opacity="${n2(k)}"/>` + tx(x - 6, 178, `${br(h)} km`, { t: 104, p: 600, k }) + tx(x + 12 + larg(`${br(h)} km`, 104, 600), 178, 'de altura', { t: 40, o: .95, k: ent(T, a + .2, .7) });
  return `<g opacity="${n2(o)}">${s}</g>`;
}

// ---------- Terra e Lua em escala ----------
function mapa(t) {   // t = 0..8. mundo em raios da Terra: Terra em 0, Lua a 60,34
  const D = 60.336, RL = .2727, z0 = 470, z1 = 1640 / D, z2 = 1500, k1 = suave5(0, 2.1, t), k2 = suave5(6.3, 8.05, t);
  const esc = Math.exp(mist(mist(Math.log(z0), Math.log(z1), k1), Math.log(z2), k2)), foco = k2 > 0 ? D - D / 2 * z1 * (1 - suave5(6.3, 7.7, t)) / esc : mist(0, D / 2, limita((1 / esc - 1 / z0) / (1 / z1 - 1 / z0))), X = (u) => 960 + (u - foco) * esc, cy = 560;
  const perto = (k) => `<g transform="translate(960 ${cy}) scale(${(1 + (mist(.94, 1.03, t / 8) - 1) * k).toFixed(5)}) translate(-960 ${-cy})">`;   // avanço lento o plano inteiro, para nunca parecer parado; as estrelas andam menos
  const disco = (href, u, r, folga) => { const R = r * esc * folga, x = X(u); return x + R < -120 || x - R > 2040 ? '' : `<image href="assets/arte/${href}" x="${n2(x - R)}" y="${n2(cy - R)}" width="${n2(2 * R)}" height="${n2(2 * R)}"/>`; };
  let s = `<rect width="1920" height="1080" fill="#000"/>` + perto(.35); const est = 1 - k2;
  for (let i = 0; i < 130; i++) { const a = Math.sin(i * 127.1) * 43758.5453, b = Math.sin(i * 311.7) * 24634.6345, fx = a - Math.floor(a), fy = b - Math.floor(b); s += `<circle cx="${n2(fx * 1920)}" cy="${n2(fy * 1080)}" r="${n2(.6 + .9 * ((fx * 7.3) % 1))}" fill="#cfd8e6" opacity="${n2((.12 + .3 * ((fy * 9.1) % 1)) * est * k1)}"/>`; }
  s += '</g>' + perto(1) + disco('terra.png', 0, 1, 1.03) + disco('lua.png', D, RL, 1);
  // trinta Terras enfileiradas, uma por vez
  const nT = limita((t - 2.3) / 2.6) * 30, sT = 1 - suave(5.7, 6.2, t); if (nT > 0 && sT > 0) { let q = ''; for (let i = 0; i < 30; i++) { const e = limita(nT - i); if (e > 0) q += `<circle cx="${n2(X(1 + .9843 * (2 * i + 1)))}" cy="${cy}" r="${n2(esc * .9843 * (.6 + .4 * (1 - (1 - e) ** 3)))}" fill="none" stroke="${CL}" stroke-width="2" opacity="${n2(e * .75)}"/>`; } s += `<g opacity="${n2(sT)}">${q}</g>`; }
  // rota da nave
  const rA = (f) => [X(mist(0, D - RL, f)), cy - Math.sin(f * PI) * 210 - 0], kr = suave5(4.5, 6.5, t), oR = 1 - suave(6.5, 7.0, t); if (kr > 0 && oR > 0) { const p = Array.from({ length: 61 }, (_, i) => rA(i / 60 * kr)), u = rA(kr), v = rA(Math.max(0, kr - .01)), g = Math.atan2(u[1] - v[1], u[0] - v[0]) * 180 / PI; s += `<g opacity="${n2(oR)}">` + tr(pol(p), 1, { c: AC, e: 3.4 }) + `<path d="M16 0L-12 -9L-6 0L-12 9Z" fill="${AC}" transform="translate(${n2(u[0])} ${n2(u[1])}) rotate(${n2(g)})"/></g>`; }
  const o1 = sai(t, 6.4, .4), kA = ent(t, 1.75, .7), kB = ent(t, 2.3, .7), kC = ent(t, 2.5, .8);
  s += `<g opacity="${n2(o1)}">` + tx(X(0), cy + 92, 'Terra', { t: 38, p: 600, a: 'middle', k: kA, w: 400 }) + tx(X(D), cy + 92, 'Lua', { t: 38, p: 600, a: 'middle', k: kA, w: 400 })
    + (t > 2.3 ? tx(960, cy + 190, `${br(Math.round(384400 * Math.min(1, nT / 30) / 100) * 100)} km`, { t: 104, p: 600, a: 'middle', k: kC }) + tx(960, cy + 250, 'cabem trinta Terras nesse espaço', { t: 40, a: 'middle', o: .95, k: ent(t, 3.2, .7) }) : '')
    + tx(960, cy - 250, 'tamanhos e distância na mesma escala', { t: 34, a: 'middle', o: .8, k: ent(t, 1.9, .7) }) + '</g>';
  return s + '</g>';
}

// ---------- canhão de bobinas ----------
function bobinas(t, a, b, carga, tiro) {   // tiro = instante do disparo
  if (!dentro(t, a, b)) return '';
  const x = 116, y = 862, d = 56, k = ent(t, a, .8), o = sai(t, b, .3); let s = `<rect y="480" width="1300" height="600" fill="url(#canto)" opacity="${n2(k)}"/>` + tx(x, y - 160, 'Canhão de bobinas', { t: 78, p: 600, k }) + tx(x + 2, y - 106, 'treze ímãs ligam em sequência e puxam o projétil', { t: 34, o: .95, k: ent(t, a + .25, .7) });
  const dt = t - tiro, f = (t - a - .9) / 1.6, demo = f > 0 && f < 2 ? (f % 1) : -1, pos = dt < 0 ? (demo < 0 ? 0 : limita(demo / .86) ** 1.9) : limita(dt / .10) ** .75;
  for (let i = 0; i < 13; i++) { const e = ent(t, a + .3 + i * .045, .5), xi = x + 12 + i * d, on = dt < 0 ? (demo >= 0 ? Math.exp(-(((pos * 13.4 - i + .55) / .8) ** 2)) * suave(0, .05, demo) * (1 - suave(.86, .95, demo)) : 0) + .22 * carga : Math.exp(-Math.abs(pos * 13 - i) * .7) * Math.exp(-Math.max(0, dt - .1) * 6), h = 34 * e; for (const m of [-1, 1]) s += `<rect x="${n2(xi - 17)}" y="${n2(y + (m < 0 ? -20 - h : 20))}" width="34" height="${n2(h)}" rx="4" fill="${AC}" fill-opacity="${n2(.10 + .9 * on)}" stroke="${CL}" stroke-width="2" opacity="${n2(e)}"/>`; }
  s += tr(`M${x - 14} ${y - 13}L${x + 13 * d} ${y - 13}M${x - 14} ${y + 13}L${x + 13 * d} ${y + 13}`, 1, { e: 2, o: k }); const px = x + pos * 13.4 * d; if (dt < .12) s += `<path d="M${n2(px - 16)} ${y - 7}h22l12 7l-12 7h-22z" fill="${CL}" opacity="${n2(k * (demo >= 0 ? 1 - suave(.86, .95, demo) : 1))}"/>`;
  return `<g opacity="${n2(o)}">${s}</g>`;
}

// ---------- corte da cratera, mesma escala na horizontal e na vertical ----------
function corte(t, a, b) {
  if (!dentro(t, a, b)) return '';
  const x = 860, y = 384, L = 960, e = L / 150, k = suave5(a + .2, a + 1.9, t), o = sai(t, b, .5), perfil = (r) => { r = Math.abs(r); return r < 60 ? -4.4 * (1 - (r / 60) ** 5) + 1.1 * (r / 60) ** 5 + (r < 7 ? 1.5 * (1 + Math.cos(r / 7 * PI)) / 2 : 0) : 1.1 * (r / 60) ** -4.2; };
  const p = Array.from({ length: 241 }, (_, i) => { const r = -75 + 150 * i / 240; return [x + (r + 75) * e, y - perfil(r) * e]; }), n = Math.max(2, Math.round(p.length * k)), q = p.slice(0, n), xa = x + 15 * e, xb = x + 135 * e, kt = ent(t, a + 1.5, .7);
  return `<g opacity="${n2(o)}">` + (k > .005 ? `<path d="${pol([...q, [q[n - 1][0], y + 62], [x, y + 62]], 1)}" fill="url(#rocha)"/>` + tr(pol(q), 1, { e: 3 }) : '')
    + tr(`M${xa} ${y - 40}L${xb} ${y - 40}M${xa} ${y - 50}v20M${xb} ${y - 50}v20`, ent(t, a + 1.2, .9), { c: AC, e: 2.6 }) + tx((xa + xb) / 2, y - 58, '120 km de borda a borda', { t: 44, p: 600, a: 'middle', k: kt }) + tx((xa + xb) / 2 + 176, y + 13, '4,4 km de fundo', { t: 32, a: 'middle', k: ent(t, a + 1.9, .7), w: 500 })
    + tx(x, y - 172, 'Doze horas depois', { t: 86, p: 600, k: ent(t, a, .8) }) + tx(x + 3, y - 122, 'caberiam sete cidades de São Paulo no buraco', { t: 35, o: .95, k: ent(t, a + .3, .7) }) + '</g>';
}

// ---------- créditos ----------
const CREDITOS = [
  ['Imagens da Terra', ['NASA Blue Marble, VIIRS e Black Marble', 'EOxCloudless, cloudless.eox.at, EOX IT Services GmbH, CC BY 4.0', 'com dados Copernicus Sentinel de 2016 modificados']],
  ['Lua', ['NASA LRO, câmera LROC e altímetro LOLA']],
  ['Cidade e relevo', ['© colaboradores do OpenStreetMap, ODbL', 'Terrain Tiles (USGS, NOAA) e Natural Earth']],
  ['Materiais e céu', ['Poly Haven e ambientCG, CC0', 'Solar System Scope, CC BY 4.0']],
  ['Música e sons', ['gerados no ElevenLabs']],
];

// ---------- o que aparece em cada plano. t conta a partir do corte; T é o instante do filme ----------
const PECAS = {
  abre: (t) => { const o = sai(t, 8.4, .6), k = ent(t, 3.3, 1.1); return !dentro(t, 3.3, 8.4) ? '' : `<g opacity="${n2(o)}"><ellipse cx="430" cy="290" rx="760" ry="300" fill="url(#sob)" opacity="${n2(k * .5)}"/>` + tx(112, 300, 'Carcará', { t: 210, p: 700, k }) + tx(122, 366, 'da Amazônia à Lua, ida e volta', { t: 46, k: ent(t, 3.75, .9) }) + '</g>'; },
  cabine: (t, m) => rot(t, .5, 2.7, m.cb(-.131, .05, -.802), -110, -120, 'Visor', ['velocidade, altitude e horizonte', 'escritos no vidro'], { lado: -1, som: .45 /* idem Cumulus */ }) + (m.cap ? rot(t, 2.5, 4.9, m.cb(m.cap.x, m.cap.y + .004, m.cap.z), -150, 60, 'Capivara', ['mostra para onde', 'a gravidade puxa'], { lado: -1, som: .45 }) : '') + rot(t, 4.7, 6.9, m.cb(-.36, -.36, -.655), -60, -190, 'Motores', ['ar e fogo dentro', 'de cada propulsor'], { lado: -1, som: .45 }),
  dossel: (t) => lugar(t, .5, 7.2, 'Amazônia', ['cerca de 390 bilhões de árvores']),
  rio: (t) => lugar(t, .8, 7.3, 'Rio voador', ['a floresta põe no ar uns', '20 bilhões de toneladas', 'de vapor por dia'], { x: 64, y: 800, tam: 76 }),
  espelho: (t, m) => { const l = m.ladoMotor, p = (z, r = .97) => m.nv(l * XM, YM + r, z), q = (z) => m.nv(l * XM, YM - .97, z); return motor(t, .5, 7.7, m.nv, l) + rot(t, 1.3, 7.7, p(1.9), -40, -255, 'Ventoinha', ['engole e comprime o ar'], { lado: -1 }) + rot(t, 2.3, 7.7, q(5.6), -20, 170, 'Combustão', ['queima e incha o gás'], { lado: -1 }) + rot(t, 3.3, 7.7, p(10.9, .6), -164, -560, 'Bocal', ['acelera o gás para trás', 'e a nave vai para a frente'], { lado: 1 }); },
  aberto: (t, m) => rot(t, .5, 3.5, m.nv(m.ladoMotor * XM, .3, 12.3), 150, 150, 'Pós-combustor', ['mais combustível', 'queimando no jato']) + rot(t, 3.7, 7.6, m.nv(6.2, -.3, 7.2), 130, 130, 'Efeito solo', ['rente à água, o ar', 'preso debaixo da asa', 'ajuda a sustentar'], { area: [larg('debaixo da asa ajuda a sustentar', 30), 56] /* o escurecido segue igual ao do trecho anterior, já pronto */ }),
  recife: (t) => lugar(t, .6, 7.4, 'Abrolhos', ['sul da Bahia, o maior conjunto', 'de recifes do Atlântico Sul']),
  passagem: (t, m) => rot(t, 1.5, 3.5, m.nv(0, 3.6, 2.35 * t + .9) /* o cone recua com o Mach */, 170, -190, 'Cone de vapor', ['o ar se expande, esfria', 'e a umidade vira nuvem']),
  chegada: (t) => lugar(t, .5, 7.2, 'São Paulo', ['11,9 milhões de pessoas']),
  avenida: (t) => lugar(t, .6, 7.2, 'Avenida Paulista', ['a rua mais famosa', 'de São Paulo'], { x: 64, y: 900, tam: 54 }),
  arranca: (t) => lugar(t, 0, 1.9, 'MASP', ['74 metros de vão livre'], { tam: 84 }),
  subida: (t) => lugar(t, 1.0, 5.2, 'Cumulus', ['um quilômetro cúbico de nuvem', 'pesa umas 500 toneladas'], { som: .4 /* na nuvem lisa o escurecido inteiro aparece como mancha */, x: 1290 /* a cauda passa pelo canto esquerdo ao sair da nuvem */ }),
  estrato: (t, m, T) => regua(T, m.km, 88.5, 103.9) + rot(t, 2.6, 7.4, m.nv(m.ladoMotor * XM, 0, 12.8), 330, -110, 'Modo foguete', ['o ar acabou, agora o motor', 'queima oxigênio do tanque']),
  karman: (t, m, T) => regua(T, m.km, 88.5, 103.9),
  orbita: (t) => (dentro(t, 1.2, 7.4) ? `<g opacity="${n2(sai(t, 7.4))}"><rect y="560" width="1920" height="520" fill="url(#pe)" opacity="${n2(ent(t, 1.2, .8))}"/>` + tx(1810, 874, '7,7 km/s', { t: 100, p: 600, a: 'end', k: ent(t, 1.2, .8) }) + ['a 400 km de altura,', 'uma volta na Terra', 'leva 92 minutos'].map((s, i) => tx(1808, 928 + 42 * i, s, { t: 36, a: 'end', k: ent(t, 1.5 + .1 * i, .7) })).join('') /* linhas curtas: a ponta da asa chega a x 1440 */ + '</g>' : ''),
  mapa: (t) => mapa(t),
  chega: (t, m) => rot(t, 1.0, 3.1, m.nv(0, .5, -9.4), -150, -170, 'Jatos de controle', ['sem ar, a asa não vira nada;', 'o empurrão de gás gira a nave'], { lado: -1 }) + rot(t, 4.5, 7.8, m.nv(0, .6, 13), 120, -210, 'Freio', ['de costas para a Lua, o motor', 'segura a queda']),
  mira: (t) => lugar(t, .5, 4.7, 'Oceano das Tempestades', ['planície de lava fria, o alvo do tiro'], { x: 360, y: 170, tam: 66 }),
  canhao: (t, m) => bobinas(t, .5, 6.15, m.carga, 5),
  tiro: (t, m) => (dentro(t, 2.0, 8.5) ? `<g opacity="${n2(sai(t, 8.5, .4))}">` + tx(1808, 1004, 'imagem acelerada 60 vezes', { t: 36, a: 'end', o: .95, k: ent(t, 2.0, .7) }) + '</g>' : '') + (dentro(t, 3.6, 8.5) ? `<g opacity="${n2(sai(t, 8.5, .4))}"><rect y="560" width="1920" height="520" fill="url(#pe)" opacity="${n2(ent(t, 3.6, .8))}"/>` + tx(1810, 898, 'Uma cratera de 120 km', { t: 84, p: 600, a: 'end', k: ent(t, 3.6, .8) }) + tx(1808, 954, 'na natureza, só com um asteroide de uns 8 km', { t: 36, a: 'end', o: .95, k: ent(t, 3.95, .7) }) + '</g>' : ''),
  cratera: (t) => corte(t, .7, 7.6),
  reentra: (t, m) => rot(t, .9, 5.4, m.nv(0, -.75, -9.5), -70, 200, 'Onda de choque', ['a nave chega a 11 km/s', 'e o ar, sem tempo', 'de sair, vira plasma'], { lado: -1 }) + rot(t, 2.4, 5.4, m.nv(-5.4, -.55, 6.6), -120, 170, 'Escudo térmico', ['o da cápsula Orion foi feito', 'para aguentar 2.760 °C'], { lado: -1 }),
  blecaute: (t) => lugar(t, .7, 6.4, 'Sem rádio', ['o plasma em volta da nave', 'não deixa o sinal passar'], { x: 64, y: 800, tam: 76 }),
  poente: (t) => { if (t < 4.2) return ''; const o = 1 - suave(15.2, 15.9, t); let y = 356, s = `<rect width="1920" height="1080" fill="url(#lado2)" opacity="${n2(ent(t, 4.2, 1.6))}"/>` + tx(1180, 218, 'Carcará', { t: 150, p: 700, k: ent(t, 4.3, 1.1) }) + tx(1186, 268, 'modelado e renderizado em three.js', { t: 34, k: ent(t, 4.7, .9) }); CREDITOS.forEach(([n, l], i) => { const a = 5.2 + i * .22; s += tx(1186, y, n, { t: 32, p: 600, c: '#ffb37c', k: ent(t, a, .8) }); l.forEach((q, j) => { s += tx(1186, y + 38 + j * 34, q, { t: 28, k: ent(t, a + .08 + j * .05, .8) }); }); y += 38 + l.length * 34 + 24; }); return `<g opacity="${n2(o)}">${s}</g>`; },
};

const DEFS = `<defs><linearGradient id="pe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".55" stop-color="#000" stop-opacity=".34"/><stop offset="1" stop-color="#000" stop-opacity=".66"/></linearGradient>
<linearGradient id="lado"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset=".5" stop-color="#000" stop-opacity=".28"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>
<linearGradient id="lado2"><stop offset=".42" stop-color="#000" stop-opacity="0"/><stop offset=".7" stop-color="#000" stop-opacity=".48"/><stop offset="1" stop-color="#000" stop-opacity=".62"/></linearGradient>
<radialGradient id="sob"><stop offset="0" stop-color="#000" stop-opacity=".44"/><stop offset=".45" stop-color="#000" stop-opacity=".25"/><stop offset=".78" stop-color="#000" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<radialGradient id="canto" cx="0" cy="1" r="1"><stop offset="0" stop-color="#000" stop-opacity=".7"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<linearGradient id="rocha" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9b958a" stop-opacity=".85"/><stop offset="1" stop-color="#4a463f" stop-opacity="0"/></linearGradient></defs>`;

export class Grafico {
  constructor(svg) { this.svg = svg; this.erro = null; }
  // f = filme (com o núcleo e as matrizes do meio da exposição), c = cena
  desenha(T, p, f, c) {
    const t = T - p.ini, peca = PECAS[p.plano]; if (!peca) { this.svg.innerHTML = ''; return; }
    const M = f?.nuc.meio, v = new THREE.Vector4(), proj = (mat) => (x, y, z) => { if (!M || !mat) return null; v.set(x, y, z, 1).applyMatrix4(mat).applyMatrix4(M.vp); return v.w <= 1e-6 ? null : [(v.x / v.w * .5 + .5) * 1920, (.5 - v.y / v.w * .5) * 1080]; };
    const m = { nv: proj(M?.nave), cb: proj(M?.cab), w: proj(new THREE.Matrix4()), cap: f?.cab?.cap.position, ladoMotor: 1, km: 0, carga: 0, masp: 0 };
    if (M?.nave) { const q = new THREE.Vector3().setFromMatrixPosition(M.cam).applyMatrix4(M.nave.clone().invert()); m.ladoMotor = q.x < 0 ? -1 : 1; }
    const P = c?.PLANOS?.[p.plano], tp = t + p.de; if (p.cena === 'terra' && P?.alt) m.km = P.alt(tp); if (P?.carga) m.carga = P.carga(tp); if (c?.cid) m.masp = c.cid.alt(-6, 11);
    this.svg.innerHTML = DEFS + peca(t, m, T);
  }
}
export { DUR, LINHA };
