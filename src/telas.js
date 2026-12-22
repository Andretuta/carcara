// Desenho 2D das telas da cabine e do visor (canvas). Tudo mostra o estado real da cena.
import { limita, mist, suave } from './nucleo.js';
import { ar } from './voo.js';

const F = 'B612, sans-serif', C = { fundo: '#05090d', traco: '#24333d', texto: '#e9eff2', fraco: '#8ea1ab', laranja: '#ff8b3d', azul: '#6cc9ff', verde: '#93f2ad', ambar: '#ffc861' };
const PI = Math.PI, machDe = (e) => e.mach ?? (e.alt < 86000 && !e.espaco ? e.vel / ar(e.alt).som : 0);   // o som depende da temperatura na altitude
export const num = (v, c = 0) => (Math.round(v * 10 ** c) / 10 ** c).toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c });
const txt = (g, s, x, y, tam, cor = C.texto, al = 'left', peso = 400) => { g.font = `${peso} ${tam}px ${F}`; g.fillStyle = cor; g.textAlign = al; g.textBaseline = 'alphabetic'; g.fillText(s, x, y); };
const limpa = (g, w, h, tit) => { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.setLineDash([]); g.fillStyle = C.fundo; g.fillRect(0, 0, w, h); txt(g, tit, w * .05, h * .085, h * .052, C.fraco); };

// ---------------- propulsão: corte dos dois motores com o fluxo correndo
export function telaMotor(g, w, h, e) {
  limpa(g, w, h, 'Motores'); const fog = e.modo > .5;
  txt(g, fog ? 'Foguete: metano e oxigênio' : 'Respirando ar', w * .95, h * .085, h * .046, fog ? C.azul : C.laranja, 'right');
  for (const [ld, cy] of [[0, h * .312], [1, h * .562]]) {
    const x0 = w * .07, x1 = w * .74, r = h * .106, xs = (a) => mist(x0, x1, a);
    // fluxo
    g.save(); g.beginPath(); g.moveTo(xs(0), cy - r); g.lineTo(xs(.42), cy - r * .82); g.lineTo(xs(.8), cy - r * .78); g.lineTo(xs(1), cy - r * (.5 + .4 * e.pot)); g.lineTo(xs(1), cy + r * (.5 + .4 * e.pot)); g.lineTo(xs(.8), cy + r * .78); g.lineTo(xs(.42), cy + r * .82); g.lineTo(xs(0), cy + r); g.closePath(); g.clip();
    const gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, fog ? '#0b1116' : '#174a68'); gr.addColorStop(.4, fog ? '#10212c' : '#2b7ba6'); gr.addColorStop(.52, fog ? '#2f6bd0' : '#e2702b'); gr.addColorStop(.75, fog ? '#8fb6ff' : '#ff9b45'); gr.addColorStop(1, fog ? '#dfe9ff' : '#ffd9a0'); g.fillStyle = '#0b1116'; g.fillRect(x0, cy - r, x1 - x0, 2 * r); g.globalAlpha = limita(e.pot * 5); /* motor cortado: câmara apagada e nada correndo */ g.fillStyle = gr; g.fillRect(x0, cy - r, x1 - x0, 2 * r);
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = h * .005; g.setLineDash([h * .05, h * .06]); g.lineDashOffset = -e.t * h * (.5 + e.pot);
    for (const f of [-.6, -.3, .3, .6]) { g.beginPath(); g.moveTo(xs(fog ? .48 : 0), cy + r * f * 1.1); g.bezierCurveTo(xs(.4), cy + r * f * .9, xs(.8), cy + r * f * .8, xs(1), cy + r * f * (.6 + .5 * e.pot)); g.stroke(); } g.setLineDash([]); g.restore();
    // corpo
    g.strokeStyle = C.texto; g.lineWidth = h * .0075; g.lineJoin = 'round'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(xs(0), cy + s * r); g.lineTo(xs(.42), cy + s * r * .84); g.lineTo(xs(.8), cy + s * r * .8); g.lineTo(xs(1), cy + s * r * (.52 + .4 * e.pot)); g.stroke(); }
    g.fillStyle = C.texto; g.beginPath(); g.moveTo(xs(-.02), cy); g.quadraticCurveTo(xs(.12), cy - r * .42, xs(.24), cy - r * .34); g.lineTo(xs(.74), cy - r * .22); g.lineTo(xs(.84), cy); g.lineTo(xs(.74), cy + r * .22); g.lineTo(xs(.24), cy + r * .34); g.quadraticCurveTo(xs(.12), cy + r * .42, xs(-.02), cy); g.fill();
    g.strokeStyle = C.fundo; g.lineWidth = h * .006; g.globalAlpha = 1; g.strokeStyle = C.texto; for (let i = 0; i < 7; i++) { const x = xs(.27 + i * .03), a = (i & 1 ? 1 : -1) * h * .003; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + a, cy + s * r * .3); g.lineTo(x - a, cy + s * r * .8); g.stroke(); } }
    // empuxo
    const bx = w * .795, bh = h * .212, k = limita(e.pot * (ld ? 1 : .995)); g.fillStyle = C.traco; g.fillRect(bx, cy - bh / 2, w * .03, bh); g.fillStyle = fog ? C.azul : C.laranja; g.fillRect(bx, cy + bh / 2 - bh * k, w * .03, bh * k);
    txt(g, num(k * 100), w * .955, cy + h * .012, h * .07, C.texto, 'right', 700); txt(g, '%', w * .955, cy + h * .062, h * .036, C.fraco, 'right');
  }
  const y = h * .172, /* em cima: o pé da tela sai do quadro na avenida */ ps = [[.07, 'Entrada'], [.236, 'Compressor'], [.478, 'Câmara'], [.660, 'Bocal'], [.955, 'Empuxo', 1]]; for (const [x, s, d] of ps) txt(g, s, w * x, y, h * .044, C.fraco, d ? 'right' : 'left');
}

// ---------------- altitude: camadas da atmosfera em escala própria e a nave subindo
const CAM = [[0, 'Troposfera', '#2c6f9e'], [12, 'Estratosfera', '#1f5180'], [50, 'Mesosfera', '#163a63'], [85, 'Termosfera', '#0e2542'], [100, 'Espaço', '#070f1c']];
const escAlt = (km) => { const p = [[0, 0], [12, .2], [50, .42], [85, .58], [100, .66], [600, .86], [4e5, 1]]; let i = 0; while (i < p.length - 2 && km > p[i + 1][0]) i++; const [a, b] = p[i], [c, d] = p[i + 1]; return mist(b, d, limita((km - a) / (c - a))); };
export function telaAltura(g, w, h, e) {
  limpa(g, w, h, 'Altitude'); const x0 = w * .05, x1 = w * .5, y0 = h * .93, y1 = h * .14, Y = (km) => mist(y0, y1, escAlt(km)), km = e.alt / 1000;
  CAM.forEach(([a, nome, cor], i) => { const ya = Y(a), yb = i < 4 ? Y(CAM[i + 1][0]) : y1; g.fillStyle = cor; g.fillRect(x0, yb, x1 - x0, ya - yb); });
  g.strokeStyle = C.ambar; g.lineWidth = h * .005; g.setLineDash([h * .02, h * .014]); g.beginPath(); g.moveTo(x0, Y(100)); g.lineTo(x1, Y(100)); g.stroke(); g.setLineDash([]); txt(g, '100 km', x1 - w * .015, Y(100) - h * .014, h * .034, C.ambar, 'right');
  const yn = Y(km), quase = (y) => Math.abs(y - h * .012 - yn) < h * .032; CAM.forEach(([a, nome], i) => { const ya = Y(a), yb = i < 4 ? Y(CAM[i + 1][0]) : y1; if (ya - yb < h * .055) return; let y = ya - h * .022; if (quase(y)) y = ya - yb > h * .12 ? yn + (yn - h * .075 > yb ? -h * .028 : h * .062) : y; if (!quase(y) || ya - yb > h * .12) txt(g, nome, x0 + w * .025, y, h * .040, 'rgba(233,239,242,.88)'); }); g.fillStyle = C.laranja; g.beginPath(); g.moveTo(x1 - w * .005, yn); g.lineTo(x1 + w * .045, yn - h * .026); g.lineTo(x1 + w * .045, yn + h * .026); g.fill(); g.fillRect(x0, yn - h * .003, x1 - x0, h * .006);
  const L = [['Altura', km < 10 ? num(e.alt) : num(km, km < 1000 ? 1 : 0), km < 10 ? 'm' : 'km'], ['Velocidade', num(e.vel * 3.6), 'km/h'], ['Força g', num(e.g, 1), 'g']];
  const M = machDe(e); if (M > .1) L[1][2] = 'km/h   Mach ' + num(M, 2);
  L.forEach(([a, b, c], i) => { const y = h * (.163 + i * .215);   /* da altura do título: o último número cabe no quadro em todos os planos */ txt(g, a, w * .955, y - h * .078, h * .04, C.fraco, 'right'); let tam = h * .085; g.font = `700 ${tam}px ${F}`; const lg = g.measureText(b).width; if (lg > w * .33) tam *= w * .33 / lg; txt(g, b, w * .955, y, tam, C.texto, 'right', 700); txt(g, c, w * .955, y + h * .05, h * .038, C.fraco, 'right'); });
}

// ---------------- rota: mapa vetorial (Natural Earth) ou trajetória Terra-Lua
const LUG = { amazonia: [-60.02, -3.1, 'Amazônia'], atlantico: [-35.2, -12.4, 'Atlântico'], sp: [-46.63, -23.55, 'São Paulo'] };
let BR = null; const cam2d = new Map();
export async function carregaMapa() { BR ??= await (await fetch('assets/mapas/brasil.json')).json(); return BR; }
export const lugares = LUG;
export function desenhaMapa(g, w, h, lon, lat, graus, o = {}) {   // centro e altura em graus
  const k = h / graus, X = (x) => w / 2 + (x - lon) * k * Math.cos(lat * PI / 180), Y = (y) => h / 2 - (y - lat) * k;
  g.fillStyle = o.mar || '#0a1a26'; g.fillRect(0, 0, w, h); if (!BR) return { X, Y };
  const cam = (nome, fn) => { let p = cam2d.get(nome); if (!p) { p = new Path2D(); for (const l of BR[nome]) { p.moveTo(l[0], -l[1]); for (let i = 2; i < l.length; i += 2) p.lineTo(l[i], -l[i + 1]); if (nome === 'terra') p.closePath(); } cam2d.set(nome, p); } g.save(); g.translate(w / 2, h / 2); g.scale(k * Math.cos(lat * PI / 180), k); g.translate(-lon, lat); fn(p); g.restore(); };
  cam('terra', (p) => { g.fillStyle = o.terra || '#183326'; g.fill(p, 'evenodd'); g.lineWidth = 1.6 / k; g.strokeStyle = o.costa || '#79a98c'; g.stroke(p); });
  cam('estados', (p) => { g.lineWidth = .8 / k; g.strokeStyle = o.estado || 'rgba(160,190,170,.28)'; g.stroke(p); });
  cam('rios', (p) => { g.lineWidth = 1.7 / k; g.strokeStyle = o.rio || '#3f8fbd'; g.stroke(p); });
  return { X, Y };
}
export function telaRota(g, w, h, e) {
  if (e.espaco) return telaEspaco(g, w, h, e);
  limpa(g, w, h, ''); const r = e.rota || { lon: -52, lat: -12, graus: 30 }, { X, Y } = desenhaMapa(g, w, h, r.lon, r.lat, r.graus, {});
  const P = ['amazonia', 'atlantico', 'sp'].map((k) => LUG[k]); g.strokeStyle = 'rgba(255,139,61,.45)'; g.lineWidth = h * .007; g.setLineDash([h * .02, h * .018]); g.beginPath(); P.forEach((p, i) => (i ? g.lineTo : g.moveTo).call(g, X(p[0]), Y(p[1]))); g.stroke(); g.setLineDash([]);
  const nx = X(r.nlon ?? r.lon), ny = Y(r.nlat ?? r.lat);
  for (const p of P) { const x = X(p[0]), y = Y(p[1]); if (y < h * .17) continue; g.fillStyle = C.texto; g.beginPath(); g.arc(x, y, h * .012, 0, 7); g.fill(); const s = nx > x + h * .02 && nx < x + h * .4 && Math.abs(ny - y) < h * .1 ? -1 : 1;   /* o nome foge da seta */ txt(g, p[2], x + s * h * .062, y - h * .02, h * .046, C.texto, s < 0 ? 'right' : 'left'); }
  g.save(); g.translate(nx, ny); g.rotate((e.prumo || 0) * PI / 180); g.fillStyle = C.laranja; g.beginPath(); g.moveTo(0, -h * .055); g.lineTo(h * .036, h * .036); g.lineTo(0, h * .016); g.lineTo(-h * .036, h * .036); g.closePath(); g.fill(); g.restore();
  g.fillStyle = 'rgba(5,9,13,.78)'; g.fillRect(0, 0, w, h * .13); txt(g, 'Rota', w * .04, h * .088, h * .052, C.fraco); txt(g, e.lugar || '', w * .96, h * .088, h * .052, C.texto, 'right', 700);
}
function telaEspaco(g, w, h, e) {
  limpa(g, w, h, 'Rota'); txt(g, e.lugar || '', w * .96, h * .088, h * .052, C.texto, 'right', 700);
  const k = e.viagem ?? 0, ax = w * .17, ay = h * .66, bx = w * .84, by = h * .34, rt = h * .1, rl = rt * .2727;
  const pt = (s) => { const a = -PI * .5 + s * PI * 1.0, q = s * s * (3 - 2 * s); return [mist(ax, bx, q) + Math.cos(a) * rt * 1.8 * (1 - s) * .8, mist(ay, by, q) + Math.sin(a) * rt * 1.9 * (1 - s) * .9 - Math.sin(s * PI) * h * .06]; };
  g.lineWidth = h * .006; g.strokeStyle = C.traco; g.beginPath(); for (let i = 0; i <= 90; i++) { const p = pt(i / 90); i ? g.lineTo(...p) : g.moveTo(...p); } g.stroke(); g.strokeStyle = C.laranja; g.beginPath(); for (let i = 0; i <= 90 * k; i++) { const p = pt(i / 90); i ? g.lineTo(...p) : g.moveTo(...p); } g.stroke();
  g.fillStyle = '#2f7fb5'; g.beginPath(); g.arc(ax, ay, rt, 0, 7); g.fill(); g.fillStyle = 'rgba(5,9,13,.55)'; g.beginPath(); g.arc(ax, ay, rt, PI * .5, PI * 1.5); g.fill(); g.fillStyle = '#c9c6bf'; g.beginPath(); g.arc(bx, by, rl, 0, 7); g.fill();
  const p = pt(k); g.fillStyle = C.laranja; g.beginPath(); g.arc(p[0], p[1], h * .017, 0, 7); g.fill();
  txt(g, 'Terra', ax, ay + rt + h * .065, h * .046, C.texto, 'center'); txt(g, 'Lua', bx, by + rl + h * .06, h * .046, C.texto, 'center'); txt(g, num(384400 * (1 - k)) + ' km até a Lua', w * .5, h * .93, h * .05, C.texto, 'center');
}

// ---------------- visor: horizonte, rumo, velocidade e altitude; w px cobrem `graus` de largura; (cx,cy) é o eixo da nave
export function visor(g, w, h, e, pg, cx, cy) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); const cor = '#7dffa6'; g.strokeStyle = g.fillStyle = cor; g.lineWidth = w * .0036; g.lineCap = 'round';
  const T = (s, x, y, t, al = 'center', p = 400) => txt(g, s, x, y, t, cor, al, p);
  g.save(); g.beginPath(); g.rect(w * .2, h * .24, w * .6, h * .61); g.clip(); g.translate(cx, cy); g.rotate(e.rol || 0);   /* rolagem positiva baixa a asa esquerda: o horizonte desce à direita */ const a0 = (e.arf || 0) * 180 / PI;
  for (let a = -90; a <= 90; a += 5) { const y = (a0 - a) * pg; if (Math.abs(y) > h) continue; const l = a === 0 ? w * .5 : w * .13, v = w * .075, S = Math.abs(Math.sin(e.rol || 0)) * (l + w * .05), yc = cy + y * Math.cos(e.rol || 0); if (a && (yc - S < h * .272 || yc + S > h * .84 || (e.aviso && Math.abs(yc - h * .685) < h * .05 + S))) continue;   /* degrau inteiro e longe do aviso, ou nenhum */ g.setLineDash(a < 0 ? [w * .014, w * .01] : []); g.beginPath(); g.moveTo(-l, y); g.lineTo(-v, y); g.moveTo(v, y); g.lineTo(l, y); if (a) { const s = a > 0 ? 1 : -1; g.moveTo(-l, y); g.lineTo(-l, y + s * w * .018); g.moveTo(l, y); g.lineTo(l, y + s * w * .018); } g.stroke(); if (a) { T(num(Math.abs(a)), -l - w * .03, y + w * .012, w * .034); T(num(Math.abs(a)), l + w * .03, y + w * .012, w * .034); } }
  g.restore(); g.setLineDash([]);
  const fx = cx + (e.desv || 0) * pg, fy = cy + ((e.arf || 0) - (e.traj ?? e.arf ?? 0)) * 180 / PI * pg, r = w * .02; g.beginPath(); g.arc(fx, fy, r, 0, 7); g.moveTo(fx - r, fy); g.lineTo(fx - r * 2.6, fy); g.moveTo(fx + r, fy); g.lineTo(fx + r * 2.6, fy); g.moveTo(fx, fy - r); g.lineTo(fx, fy - r * 1.9); g.stroke();
  // rumo
  const pr = ((e.prumo || 0) % 360 + 360) % 360, yh = h * .160, ps = w * .021; g.save(); g.beginPath(); g.rect(w * .22, 0, w * .56, h * .210); g.clip(); for (let k = -16; k <= 16; k++) { const d = Math.round(pr / 5) * 5 + k * 5, x = w / 2 + (d - pr) * ps; const m = ((d % 360) + 360) % 360; g.beginPath(); g.moveTo(x, yh + h * .04); g.lineTo(x, yh + h * (m % 10 ? .025 : .012)); g.stroke(); if (m % 10 === 0 && Math.abs(x - w / 2) < w * .245) T({ 0: 'N', 90: 'L', 180: 'S', 270: 'O' }[m] || String(m / 10).padStart(2, '0'), x, yh, w * .034); } g.restore();
  g.beginPath(); g.moveTo(w / 2, h * .205); g.lineTo(w / 2 - w * .010, h * .221); g.lineTo(w / 2 + w * .010, h * .221); g.closePath(); g.stroke();
  // caixas
  const cx1 = w * .1, cx2 = w * .9, yb = cy, bw = w * .175, bh = h * .066; g.strokeRect(cx1 - bw / 2, yb - bh / 2, bw, bh); g.strokeRect(cx2 - bw / 2, yb - bh / 2, bw, bh);
  const km = e.alt >= 1e5; T(num(e.vel * 3.6), cx1, yb + w * .014, w * .04, 'center', 700); T(km ? num(e.alt / 1000, e.alt < 1e6 ? 1 : 0) : num(e.alt), cx2, yb + w * .014, w * .04, 'center', 700); T('km/h', cx1, yb + bh * 1.15, w * .028); T(km ? 'km' : 'm', cx2, yb + bh * 1.15, w * .028);
  const M = machDe(e), yM = Math.max(yb + bh * 2.1, h * .462);   /* abaixo da borda do segundo vidro */ if (M > .1) T('Mach ' + num(M, 2), cx1, yM, w * .032); T(num(e.g, 1) + ' g', cx1, yM + bh * .8, w * .032); if (e.aviso) { const y = h * .70, t = w * .050; g.font = `700 ${t}px ${F}`; const l = g.measureText(e.aviso).width; g.clearRect(w / 2 - l / 2 - t * .5, y - t * 1.1, l + t, t * 1.55); T(e.aviso, w / 2, y, t, 'center', 700); }
  if (e.mira) { const [mx, my, k] = e.mira, x = cx + mx * pg, y = cy - my * pg, R = w * mist(.2, .055, suave(0, 1, k)); g.lineWidth = w * .005; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(x, y, R, i * PI / 2 + .35, i * PI / 2 + PI / 2 - .35); g.stroke(); } g.beginPath(); g.arc(x, y, w * .004, 0, 7); g.fill(); }
}
