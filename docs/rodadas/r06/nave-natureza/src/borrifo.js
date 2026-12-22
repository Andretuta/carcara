// Borrifo erguido pelo jato rente à água: gotas balísticas com arrasto e névoa fina levada pelo ar. Função pura do tempo.
import { suave } from './nucleo.js';
const T = (h) => { const x = Math.sin(h * 127.1) * 43758.5453; return x - Math.floor(x); }, G = 9.81;
// nave(t) → posição; dir = direção do voo no plano xz; vel em m/s; forca 0..1; ar = vento a ~2 m (m/s, xz); passo = intervalo entre amostras (s)
export function borrifo(bor, t, { nave, dir: [dx, dz], vel, forca, ar = [0, 0], n = 5200, passo = 7e-4 }) {
  bor.limpa(); if (forca <= .02) return;
  for (let k = 0; k < n; k++) {
    const gota = k % 4, vida = gota ? 1.6 : 1.3 + 1.5 * T(k * 3.7), x0 = t + 60 + T(k * 1.3) * vida, c = Math.floor(x0 / vida), id = x0 - c * vida, s = k * 17.13 + c * 7.7;
    // τ = v terminal / g: gota de 1 a 4 mm cai a 4–9 m/s; a névoa acompanha o ar e a turbulência a levanta
    const tau = gota ? .30 + .60 * T(s + 5) : .10, uy = gota ? -G * tau : .3 + 1.5 * T(s + 7) ** 2, v0y = gota ? 1.5 + 8.5 * T(s + 2) ** 2.2 : 2 + 4 * T(s + 2), q = tau * (1 - Math.exp(-id / tau)), y = .04 + uy * id + (v0y - uy) * q; if (y < -.05) continue;
    const e = nave(t - id), la = T(s) < .5 ? -1 : 1, tr = 4 + 20 * T(s + 4), lat = la * (1.3 + 2.4 * T(s + 1) + tr * .06), ub = 9 * Math.exp(-id * .6), v0b = 5 + 13 * T(s + 6), v0l = la * (.8 + 5 * T(s + 3) ** 1.5), ex = Math.exp(-id / tau);
    const uX = ar[0] - dx * ub, uZ = ar[1] - dz * ub, vX = -dx * v0b - dz * v0l, vZ = -dz * v0b + dx * v0l, X = e.x - dx * tr - dz * lat + uX * id + (vX - uX) * q, Z = e.z - dz * tr + dx * lat + uZ * id + (vZ - uZ) * q;
    if (gota) { const r = .005 + .014 * T(s + 8) ** 2; bor.poe(X, y, Z, r, .75 * forca * suave(1, .8, id / vida), 0, k % 16, passo * .6 / r, uX + (vX - uX) * ex - dx * vel, uy + (v0y - uy) * ex, uZ + (vZ - uZ) * ex - dz * vel); }
    else { const a = id / vida, r = .16 + .30 * T(s + 8) + 1.0 * Math.sqrt(id) * mistura(T(s + 9)); bor.poe(X, y + r * .3, Z, r, .10 * forca * Math.pow(1 - a, 1.4) * suave(0, .10, a), s % 6.28 + id * (T(s + 10) - .5) * 1.6, Math.floor(T(s + 11) * 16)); }
  }
}
const mistura = (a) => .35 + .9 * a;
