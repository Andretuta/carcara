// Montagem no HyperFrames: a cada instante pedido carrega a cena do plano, desenha em 4K e põe a camada 2D por cima.
import { Filme } from './filme.js';
import { planoEm } from './roteiro.js';
import { Grafico } from './grafico.js';

const q = new URLSearchParams(location.search), v = window.__hyperframes?.getVariables?.() || {}, op = (k, d) => +(q.get(k) ?? v[k] ?? d);
const L = op('l', 3840), N = op('n', 0), DE = op('de', 0), ATE = op('ate', 1e9), tela = document.getElementById('tela'), g = new Grafico(document.getElementById('arte'));
let f, ultimo = NaN, fila = Promise.all([500, 600, 700].map((p) => document.fonts.load(p + ' 40px Barlow'))).then(() => document.fonts.ready);

// Sem isto, o WebGL que cai ou fica sem memória vira quadro branco ou preto e o render termina como se estivesse certo.
function confere(gl) { for (let e; (e = gl.getError());) if (e === gl.OUT_OF_MEMORY || e === gl.CONTEXT_LOST_WEBGL) throw new Error('webgl context lost ou sem memória: ' + e); if (gl.isContextLost()) throw new Error('webgl context lost'); }
async function desenha(t) {
  if (t === ultimo) return; ultimo = t;
  const p = planoEm(t), fora = t < DE - 1e-3 || t > ATE + 1e-3; let c = null;   // fora do trecho pedido nem carrega a cena
  tela.style.visibility = fora || !p.cena ? 'hidden' : 'visible';
  if (p.cena && !fora && !q.has('so2d')) { f ??= new Filme(tela, L, Math.round(L * 9 / 16)); c = await f.prepara(p.cena); c.plano = p.plano; f.nuc.quadro(c, t - p.ini + p.de, N || p.n, Math.round(t * 30)); confere(f.nuc.r.getContext()); }
  g.desenha(t, p, c && f, c); await Promise.all([...document.querySelectorAll('#arte image')].map((e) => e.decode()));   // o quadro só fecha com a Terra e a Lua do mapa já decodificadas
}
window.addEventListener('hf-seek', (e) => { const t = e.detail.time; fila = fila.then(() => desenha(t)); e.detail.waitUntil?.(fila); });
window.montagem = { desenha, erro: null }; fila.then(() => { window.montada = true; });
