// Borrifo erguido pelo jato rente à água: gotas balísticas com arrasto e névoa fina levada pelo ar. Função pura do tempo.
import { suave } from './nucleo.js';
const G = 9.81, acaso = (k, c, i) => { let h = Math.imul(k + 1, 0x9e3779b1) ^ Math.imul(c + 7, 0x85ebca6b) ^ Math.imul(i + 13, 0xc2b2ae35); h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d); h = Math.imul(h ^ h >>> 12, 0x297a2d39); return ((h ^ h >>> 15) >>> 0) / 4294967296; };
// nave(t) → posição; dir = direção do voo no plano xz; vel em m/s; forca 0..1; ar = vento a ~2 m (m/s, xz); passo = intervalo entre amostras (s); nevoa = opacidade de cada tufo
export function borrifo(bor, t, { nave, dir: [dx, dz], vel, forca, ar = [0, 0], n = 9000, passo = 7e-4, nevoa = .06 }) {
  bor.limpa(); if (forca <= .02) return;
  for (let k = 0; k < n; k++) {
    const gota = k % 5 === 0, vida = gota ? 1.6 : 1.3 + 1.5 * acaso(k, 0, 20), x0 = t + 60 + acaso(k, 0, 21) * vida, c = Math.floor(x0 / vida), id = x0 - c * vida, T = (i) => acaso(k, c, i);
    // τ = v terminal / g: gota de 1 a 4 mm cai a 4–9 m/s; a névoa acompanha o ar e a turbulência a levanta
    const tau = gota ? .30 + .60 * T(5) : .10, uy = gota ? -G * tau : .3 + 1.5 * T(7) ** 2, v0y = gota ? 1.5 + 8.5 * T(2) ** 2.2 : 2 + 4 * T(2), q = tau * (1 - Math.exp(-id / tau)), y = .04 + uy * id + (v0y - uy) * q; if (y < -.05) continue;
    const e = nave(t - id), la = T(0) < .5 ? -1 : 1, tr = -4 + 26 * T(4), lat = la * (1.3 + 2.4 * T(1) + Math.max(0, tr) * .06), ub = 9 * Math.exp(-id * .6), v0b = 5 + 13 * T(6), v0l = la * (.8 + 5 * T(3) ** 1.5), ex = Math.exp(-id / tau);
    const uX = ar[0] - dx * ub, uZ = ar[1] - dz * ub, vX = -dx * v0b - dz * v0l, vZ = -dz * v0b + dx * v0l, X = e.x - dx * tr - dz * lat + uX * id + (vX - uX) * q, Z = e.z - dz * tr + dx * lat + uZ * id + (vZ - uZ) * q;
    if (gota) { const r = .007 + .020 * T(8) ** 2.5; bor.poe(X, y, Z, r, .75 * forca * suave(1, .8, id / vida), 0, k % 16, passo * .6 / r, uX + (vX - uX) * ex - dx * vel, uy + (v0y - uy) * ex, uZ + (vZ - uZ) * ex - dz * vel); }
    else { const a = id / vida, r = .25 + .45 * T(8) + 1.3 * Math.sqrt(id) * (.4 + .8 * T(9)); bor.poe(X, y + r * .35, Z, r, nevoa * forca * Math.pow(1 - a, 1.2) * suave(0, .03, a), T(12) * 6.28 + id * (T(10) - .5) * 1.6, Math.floor(T(11) * 16)); }
  }
}
