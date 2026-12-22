"""Trilha do filme no tempo da imagem. Música e efeitos vêm todos do ElevenLabs (eleven_musica.py e eleven.py); aqui só entram corte, distância, filtro e volume.
Uso: python -X utf8 ferramentas/som.py [musica|tudo]  → projeto/assets/som/trilha.wav (48 kHz, estéreo, -14 LUFS)
Precisa de tmp/distancias.json (node ferramentas/distancias.mjs)."""
import json, subprocess, sys, os
import numpy as np
from scipy.signal import fftconvolve, butter, sosfilt, sosfiltfilt
R = 'E:/nave/'; SR = 48000; DUR = 188.0; N = int(DUR * SR); PI2 = 2 * np.pi
EL = R + 'baixados/eleven/'

def le(p, ss=None, t=None):
    a = ['ffmpeg', '-v', 'error'] + (['-ss', str(ss)] if ss is not None else []) + (['-t', str(t)] if t else []) + ['-i', p, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-']
    return np.frombuffer(subprocess.run(a, stdout=subprocess.PIPE, check=True).stdout, np.float32).reshape(-1, 2).astype(np.float64).copy()
db = lambda v: 10 ** (np.asarray(v, float) / 20)
rms = lambda x: 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-12)
def env(pts, n, ini=0.0):
    """curva em dB por pontos (tempo, dB); tempo em segundos do filme, ini = começo do trecho"""
    t = np.arange(n) / SR + ini; p = np.array(pts, float); return db(np.interp(t, p[:, 0], p[:, 1]))
def curva(pts, n, ini=0.0):
    t = np.arange(n) / SR + ini; p = np.array(pts, float); return np.interp(t, p[:, 0], p[:, 1])
def forma(x, pts):
    """equalizador por FFT: pontos (Hz, dB)"""
    n = len(x); f = np.fft.rfftfreq(n, 1 / SR); p = np.array(pts, float); g = db(np.interp(np.log(np.maximum(f, 1)), np.log(p[:, 0]), p[:, 1]))
    return np.fft.irfft(np.fft.rfft(x, axis=0) * (g[:, None] if x.ndim > 1 else g), n, axis=0)
def pb(x, fc, o=2): return sosfilt(butter(o, fc / (SR / 2), output='sos'), x, axis=0)
def pa(x, fc, o=2): return sosfilt(butter(o, fc / (SR / 2), 'high', output='sos'), x, axis=0)
def pbv(x, fc):
    """passa-baixa que se move: mistura 9 versões filtradas; fc = corte por amostra"""
    cs = np.geomspace(90, 18000, 9); k = np.clip(np.interp(np.log(np.maximum(fc, 90)), np.log(cs), np.arange(9)), 0, 8); y = np.zeros_like(x)
    for i, c in enumerate(cs):
        w = np.clip(1 - np.abs(k - i), 0, 1)
        if w.max() > 0: y += (x if c > 17000 else sosfiltfilt(butter(2, c / (SR / 2), output='sos'), x, axis=0)) * (w[:, None] if x.ndim > 1 else w)
    return y
def graos(x, n, s, g=.9):
    """textura sem fim a partir de um trecho gravado: grãos com emendas de potência constante"""
    r = np.random.default_rng(s); L = int(g * SR); L -= L % 2; w = np.sqrt(np.hanning(L + 1)[:L])[:, None]; y = np.zeros((n + 2 * L, 2)); x = x if len(x) > L * 1.5 else np.concatenate([x, x[::-1]])
    for p in range(0, n + L, L // 2): a = r.integers(0, len(x) - L); y[p:p + L] += x[a:a + L] * w
    return y[L // 2:L // 2 + n]
def norma(x, alvo=-20.0): return x * db(alvo - rms(x))
def pan(x, p):
    """p de -1 a 1 (número ou curva); soma os dois lados e reparte com potência constante"""
    a = (np.clip(p, -1, 1) + 1) * np.pi / 4; m = x.mean(1); return np.stack([m * np.cos(a), m * np.sin(a)], 1) * 1.414
class Trilha:
    def __init__(s): s.x = np.zeros((N, 2))
    def poe(s, y, t, ganho=0.0, fi=.004, fo=.02):
        y = np.asarray(y); y = np.stack([y, y], 1) if y.ndim == 1 else y; i = int(round(t * SR)); a = max(0, -i); y = y[a:][:max(0, N - max(i, 0))].copy(); i = max(i, 0)
        if not len(y): return
        k = min(int(fi * SR), len(y)); q = min(int(fo * SR), len(y))
        if k > 1: y[:k] *= (np.sin(np.linspace(0, np.pi / 2, k)) ** 2)[:, None]
        if q > 1: y[-q:] *= (np.cos(np.linspace(0, np.pi / 2, q)) ** 2)[:, None]
        s.x[i:i + len(y)] += y * db(ganho)

# ---------- música ----------
def musica():
    b, a = le(EL + 'musica_b.mp3'), le(EL + 'musica_a.mp3')
    # (filme de, até, tomada, instante da música no começo). A 120 BPM, com o ataque 16 ms antes do segundo cheio: virada no 2o estrondo (59,95), último golpe no corte do motor (98), Lua (120), canhão (133), impacto (140)
    T = [(0, 24, b, .984), (24, 113, b, 26.984), (113, 126, b, 113.984), (126, 135, b, 125.984), (135, 138.1, b, 138.984), (140, 174.0, b, 144.976), (173.99, DUR, a, 174.01)]
    y = np.zeros((N + SR, 2)); X = int(.12 * SR); G = int(.012 * SR); sobe = np.sin(np.linspace(0, np.pi / 2, X))[:, None]; desce = sobe[::-1]
    for k, (de, ate, m, q) in enumerate(T):   # a troca acontece nos 120 ms antes do tempo forte, que ja vem inteiro do trecho novo
        emenda = k and T[k - 1][1] == de; h = X + G if emenda else 0; n = int(round((ate - de) * SR)); i = int(de * SR); p = int(q * SR); segue = k + 1 < len(T) and T[k + 1][0] == ate
        z = m[p - h:p + n - (G if segue else 0)].copy(); z = np.concatenate([z, np.zeros((max(0, h + n - (G if segue else 0) - len(z)), 2))])
        if emenda: z[:X] *= sobe
        if segue: z[-X:] *= desce
        elif ate < DUR: c = int((2.2 if ate == 174.0 else .012) * SR); z[-c:] *= np.cos(np.linspace(0, np.pi / 2, c))[:, None] ** 2
        y[i - h:i - h + len(z)] += z
    y = y[:N]; y[int(138.1 * SR):int(140 * SR)] = 0
    # partes finas sobem um pouco; na mira a música fecha para o canhão tomar conta
    y *= env([(0, -30), (.15, 12), (3.8, 12), (5.0, 0), (20.8, 0), (22, 6), (26.8, 6), (28, 0), (101, 0), (103, 9), (119.6, 9), (119.98, 0), (134, 0), (137, -4), (138.0, -7), (139.9, 0), (173.9, 0), (174, 3), (184.5, 3), (187.8, -40)], N)[:, None]
    c, d = int(134 * SR), int(138.1 * SR); y[c:d] = pbv(y[c:d], np.exp(np.interp(np.arange(d - c) / SR + 134, [134, 136, 138], np.log([18000, 5000, 700]))))
    return y

# ---------- efeitos do ElevenLabs ----------
_c = {}
def el(nome, a=0, b=None):
    if nome not in _c: _c[nome] = le(EL + nome + '.wav')
    return _c[nome][int(a * SR):None if b is None else int(b * SR)].copy()
def golpe(nome, a=0, b=None): y = el(nome, a, b); return y / abs(y).max()                    # um som só, pico em 0 dB
def laco(nome, n, s, a=0, b=None, g=3.0): return norma(graos(norma(el(nome, a, b)), n, s, g))      # textura sem fim, -20 dB
def tom(y, v):
    """muda velocidade e altura juntas; v número ou curva de velocidade por amostra de saída"""
    p = np.cumsum(np.full(int(len(y) / v), float(v)) if np.isscalar(v) else v); p = p[p < len(y) - 1]; return np.stack([np.interp(p, np.arange(len(y)), y[:, c]) for c in (0, 1)], 1)

# ---------- montagem no tempo do filme ----------
def distancias():
    """ganho do jato por instante a partir da geometria de cada plano externo: 20 log da distância e a direção do escape"""
    d = json.load(open(R + 'tmp/distancias.json')); g = {}
    for p in d:
        l = np.array(p['l']); dirj = np.interp(l[:, 3], [0, 20, 45, 70, 90, 130, 180], [-3, -1, 0, -3, -7, -13, -17]); g[p['cena'] + '/' + p['plano']] = (l[:, 0], -20 * np.log10(l[:, 1] / 32) + dirj)
    return g
def pecas():
    """instantes em que cada rótulo entra, lidos do próprio grafico.js, para um toque discreto"""
    return [9.5, 11.5, 13.7, 16.5, 24.8, 32.5, 33.3, 34.3, 35.3, 40.5, 43.7, 48.6, 56.5 + 1, 61.5, 69.6, 77.15, 81, 88.6, 90.6, 105.2, 121.0, 124.5, 128.5, 133.5, 141.2, 142.8, 148.7, 156.9, 158.4, 164.7]

def efeitos():
    G = distancias(); J, A, F = Trilha(), Trilha(), Trilha(); n_ = lambda a, b: int(round((b - a) * SR)); T = lambda n, a: np.arange(n) / SR + a
    def ronco(n, s): return laco('jato_perto', n, s) + laco('jato_voo', n, s + 1) * db(-4) + laco('turbina2', n, s + 2) * db(-13)
    def corta(y, a, pts): return pbv(y, np.exp(np.interp(T(len(y), a), [c[0] for c in pts], np.log([c[1] for c in pts]))))
    def jato(a, b, plano, s, extra=0.0, corte=None, fi=.03, fo=.03):
        n = n_(a, b); t, g = G[plano]; y = ronco(n, s); y = corta(y, a, corte) if corte else y
        J.poe(y * db(np.interp(T(n, a), t, g))[:, None] * (db(extra) if np.isscalar(extra) else env(extra, n, a)[:, None]), a, 0, fi, fo)
    def amb(nome, a, b, ganho, s=1, pts=None, fi=.05, fo=.05): n = n_(a, b); y = laco(nome, n, s); A.poe(y * env(pts, n, a)[:, None] if pts else y, a, ganho, fi, fo)
    def dentro(a, b, s, ar, mot, treme=None, gelo=None):
        """dentro da nave: ar na capota, motor chegando pela estrutura, sacudida e gelo no vidro"""
        n = n_(a, b); y = laco('cabine', n, s) * env(ar, n, a)[:, None] + (pb(laco('jato_perto', n, s + 1), 320) * db(4) + pb(laco('turbina2', n, s + 2), 3200) * db(-15)) * env(mot, n, a)[:, None]
        if treme: y += (laco('turbulencia2', n, s + 3) + pb(laco('foguete', n, s + 4), 90) * db(2)) * env(treme, n, a)[:, None]
        if gelo: y += laco('gelo', n, s + 5) * env(gelo, n, a)[:, None]
        J.poe(y, a, 0, .05, .05)
    def rcs(t, ganho): F.poe(pb(golpe('controle', 0, .55), 900) * db(-3) + np.pad(pb(golpe('controle2', .1, .62), 2200), ((0, n_(0, .55) - n_(.1, .62)), (0, 0))) * db(-7), t, ganho, .002, .2)
    def sopro(t, ganho, v=1.0): F.poe(tom(golpe('sopro_grave', .3, 2.4), v), t - .62 / v, ganho, .05, .3)       # o pico cai em t

    # 0 abertura: a nave vem abafada por baixo e rompe o topo das nuvens em 1,0 s; em 7,8 s entra na torre
    amb('vento_alto', 0, 9, 2, 1, [(0, -30), (1.4, -2), (9, 0)]); jato(0, 9, 'nuvem/abre', 11, [(0, -2), (.7, 0), (1.1, 5), (2.5, 2), (6, 1), (9, 0)], [(0, 160), (.5, 330), (.92, 900), (1.12, 16000), (7.5, 16000), (8.1, 3600), (9, 1500)], fi=.5)
    F.poe(golpe('rompe_nuvem', .7), 0, -5, .15); F.poe(golpe('rompe_nuvem', .6), 6.7, -11, .3); F.poe(golpe('titulo', .36), 4.3, -11, .001, .4)
    # 9 cabine dentro da nuvem; sai do outro lado em 12,25 s
    dentro(9, 16, 100, [(9, 1), (12, 1), (12.8, -4), (16, -4)], [(9, -7), (16, -6)], [(9, -3), (10.5, -2), (12, -3), (12.8, -15), (16, -20)], [(9, -13), (11.9, -12), (12.7, -32), (13.4, -60)]); F.poe(pb(golpe('rompe_nuvem', .6), 2600), 11.15, -12, .1)
    # 16 floresta, 24 rio por dentro, 32 ao lado do motor (raio x)
    amb('floresta2', 16, 24, -4, 2); amb('folhas', 16, 24, -13, 3); jato(16, 24, 'floresta/dossel', 21, 0)
    dentro(24, 32, 130, [(24, -2), (32, -1)], [(24, -7), (32, -6)], [(24, -20), (26, -14), (28, -17), (30, -12), (32, -18)])
    n = n_(32, 40); jato(32, 40, 'floresta/espelho', 31, [(32, -1), (33, -4.5), (35.2, -2), (36, 0), (40, 1)]); J.poe(laco('turbina2', n, 33) * env([(32, -14), (33.2, -3), (35, -7), (40, -10)], n, 32)[:, None], 32); amb('floresta2', 32, 40, -14, 4)
    # 40 mar aberto e recife
    amb('mar', 40, 56, 0, 5); amb('spray2', 40, 48, -9, 6); jato(40, 48, 'oceano/aberto', 41, [(40, 1), (48, 0)]); jato(48, 56, 'oceano/recife', 43, -2)
    # 56 barreira do som. Antes do cone a câmera quase não ouve a nave, só o vento do avião que filma. Os choques chegam em 59,38 e 59,93 e o ronco vem junto
    n = n_(56, 61); amb('vento_alto', 56, 61, -2, 7); J.poe(ronco(n, 53) * env([(56, -26), (58, -24), (59.37, -20), (59.40, 0), (59.93, 5), (60.5, 4), (61, 2)], n, 56)[:, None], 56)
    F.poe(golpe('estalo1'), 59.381 - .02, -1, .0005, .3); F.poe(golpe('estalo2', .25), 59.929, -1.5, .0005, .3); F.poe(golpe('estrondo', .95), 60.15, -13, .1, .5)
    # 61 São Paulo; 69 avenida por dentro, com os prédios passando; 77 passagem com pico em 79,05
    amb('cidade', 61, 69, 0, 8); jato(61, 69, 'cidade/chegada', 61, -1)
    dentro(69, 77, 160, [(69, -3), (77, -2)], [(69, -6), (77, -5)], [(69, -18), (73, -14), (77, -16)]); J.poe(laco('predios', n_(69, 77), 9, g=4), 69, -5, .1, .1)
    amb('cidade', 77, 80, -2, 10); p = el('passagem', 1.35, 5.4); J.poe(pan(p, curva([(0, -.7), (1.7, -.3), (2.3, .5), (3.2, .8)], len(p)))[:n_(77, 80)] / abs(p).max(), 77, -1.5, .25, .02); jato(77, 80, 'cidade/arranca', 75, [(77, -6), (79, -2), (80, 1)])
    # 80 subida na tempestade: nuvem abafa, o trovão chega 0,6 s depois de cada relâmpago e o topo rompe perto de 83,8
    jato(80, 88, 'nuvem/subida', 81, [(80, 0), (83.6, -1), (84.2, 3), (88, 2)], [(80, 1400), (83.2, 1100), (83.75, 2400), (84.1, 16000), (88, 14000)]); amb('turbulencia2', 80, 84.2, -8, 82, fo=.5); amb('vento_alto', 80, 88, -5, 83)
    F.poe(golpe('trovao1', .45), 81.17, -3, .002, .8); F.poe(golpe('trovao2', .66), 82.5, -2, .002, .8); F.poe(tom(golpe('trovao1', .45), .84), 83.9, -7, .002, .8); F.poe(golpe('rompe_nuvem', .6), 82.75, -8, .1)
    # 88 estratosfera: o ar acaba e leva o som embora, primeiro os agudos
    n = n_(88, 97); h = 10 * np.exp(.311 * np.arange(n) / SR); g = -8.686 * (h - 10) / 8 * .62; J.poe(pbv(ronco(n, 88), np.maximum(90, 15000 * db(g * 1.3))) * db(np.maximum(g, -80) + 1)[:, None], 88, 0, .03, .5)
    # 96 cabine: foguete pela estrutura, corte do motor em 98 e silêncio de nave
    n = n_(96, 104); J.poe(laco('cabine_espaco', n, 190) * db(-9) + laco('foguete', n, 191) * env([(96, 3), (97.9, 3), (98.12, -26), (98.6, -70), (104, -90)], n, 96)[:, None], 96, 0, .05, .3); F.poe(golpe('casco', .28), 98.02, -13, .002, .5)
    J.poe(laco('cabine_espaco', n_(104, 112), 192), 104, -17, .3, .3)
    # 112 mapa: tique por Terra enfileirada, rota e zoom
    sopro(112.0, -15)
    for i in range(30): F.poe(tom(golpe('tique3', .02, .16), .85 + .022 * i)[:int(.075 * SR)], 114.33 + 2.6 * i / 30, -27, .002, .05)
    F.poe(tom(golpe('sopro', .3, .8), .4), 116.5, -24, .05, .2); sopro(119.95, -10, .6)
    # 120 Lua: vácuo, só o que chega pelo casco
    J.poe(laco('cabine_espaco', n_(120, 128), 210), 120, -14, .4, .1); rcs(121.25, -9); rcs(123.2, -9); n = n_(123.7, 127.8); J.poe((norma(el('freio_lua', .5)[:n]) + laco('foguete', n, 212) * db(-3)) * env([(123.7, -60), (123.85, -20), (124.2, -4), (127.0, -5), (127.45, -40), (127.8, -90)], n, 123.7)[:, None], 123.7)
    # 128 mira: bipes que apertam até travar
    J.poe(laco('cabine_espaco', n_(128, 133), 220), 128, -11, .05, .05); tb = 128.75; dt = .44
    while tb < 130.5: F.poe(golpe('bipe', 0, .12), tb, -25, .002, .03); tb += dt; dt = max(.10, dt * .86)
    F.poe(golpe('trava', 0, 1.0), 130.62, -27, .01, .1)
    # 133 canhão: as travas soltam em 134,0 e as folhas batem no fim em 135,04 e 135,12; o berço desce e para em 135,62; o cano corre e trava em 136,22. Jatos de controle e a carga subindo de tom
    J.poe(laco('cabine_espaco', n_(133, 138.0), 230), 133, -13, .05, .004); F.poe(golpe('portas', 0, 2.4), 133.99, -4, .02, .5)
    F.poe(tom(golpe('portas', .95, 1.6), .55), 135.62 - .40, -5, .02, .5); F.poe(tom(golpe('portas', 1.0, 1.5), .8), 136.22 - .21, -8, .02, .3)
    for tt in (133.45, 135.95, 137.15): rcs(tt, -12)
    n = n_(135.6, 138); u = np.linspace(0, 1, n); v = .45 * 4 ** u; c = tom(np.tile(el('turbina2'), (1, 1)), v)[:n]; d = tom(np.concatenate([el('carga2', .3, 2.8)] * 3), v)[:n]; F.poe((norma(c) + norma(d) * db(2)) * env([(0, -34), (1.2, -14), (2.4, 0)], n)[:, None], 135.6, 1, .1, .004)
    # 138 disparo pelo casco e nada mais; 140 no vácuo não há som: o golpe é o tremor da imagem, junto da música
    F.poe(golpe('disparo2', .03), 138.0, 0, .0005, .6); F.poe(golpe('casco', .28), 138.03, -5, .002, .4)
    F.poe(golpe('impacto'), 140.0, 0, .0008, 1.5); F.poe(golpe('titulo', .37), 140.0, -3, .001, .5); J.poe(pb(laco('foguete', n_(148, 156), 148), 90), 148, -14, .5, .3)
    # 156 reentrada: o ar volta fininho e vira rugido
    n = n_(156, 164); y = laco('reentrada', n, 160, .9, 8.2) + laco('jato_perto', n, 161) * db(-3) + laco('spray', n, 162) * db(-6); J.poe(corta(y, 156, [(156, 420), (158.5, 3600), (164, 10000)]) * env([(156, -16), (158.6, -1), (162, 2), (164, 3)], n, 156)[:, None], 156, 0, .2, .04)
    # 164 apagão por dentro: peças batendo, estática; o sinal volta em 170,4
    n = n_(164, 172); q = [(164, 0), (168, 0), (169.4, -4), (171, -13), (172, -20)]; J.poe((pb(laco('reentrada', n, 250, .9, 8.2), 700) * db(3) + laco('turbulencia2', n, 251) + laco('apagao2', n, 252, .8, 8.6, 2.0) * db(-3)) * env(q, n, 164)[:, None] + laco('cabine', n, 253) * db(-6), 164, 0, .04, .05)
    F.poe(norma(el('estatica', .5)[:n_(0, 6.48)]) * env([(0, -4), (2, 0), (5.6, -2), (6.48, 0)], n_(0, 6.48))[:, None], 163.95, -8, .02, .02); F.poe(golpe('alarme', .44, 1.95), 170.45, -19, .005, .1)
    # 172 pôr do sol: a nave passa por cima e vai embora; fica o mar
    amb('mar', 172, 188, 4, 172, [(172, -4), (176, 0), (186.4, 0), (187.9, -40)], .2, .1); p = el('vai_embora', 2.05); J.poe(pan(p, curva([(0, -.1), (1.1, -.35), (2.2, -.45), (12, -.3)], len(p))) / abs(p).max(), 172, -3, .05, 1.0)
    # toques de cada rótulo e as passagens de cena
    for i, tt in enumerate(pecas()): F.poe(tom(golpe('sopro', .28, .75), 1.0 + .08 * (i % 3)), tt - .16, -33, .02, .1)
    for tt, g_ in ((16, -20), (40, -19), (48, -22), (61, -20), (77, -21), (104, -24), (156, -17), (164, -19)): sopro(tt, g_)
    return J.x, A.x, F.x

def mestre(y, saida):
    """-14 LUFS com pico real abaixo de -1 dBTP: ganho, limitador com folga de amostragem e conferência"""
    def mede(arq): 
        o = subprocess.run(['ffmpeg', '-hide_banner', '-i', arq, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True, encoding='utf8', errors='replace').stderr; o = o[o.rindex('Summary'):]; v = lambda k: float(o.split(k)[1].split()[0]); return v('I:'), v('LRA:'), v('Peak:')
    def grava(x, arq, filtro=None): subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-'] + (['-af', filtro] if filtro else []) + ['-ar', str(SR), '-c:a', 'pcm_s24le', arq], input=x.astype(np.float32).tobytes(), check=True)
    tmp = R + 'tmp/mix.wav'; grava(y / max(1, abs(y).max()) , tmp); I = mede(tmp)[0]; g = -14 - I - 20 * np.log10(1 / max(1, abs(y).max())) * 0
    for _ in range(5):
        grava(y / max(1, abs(y).max()), saida, f'volume={g:.3f}dB,aresample=192000,alimiter=limit=0.835:attack=4:release=90:level=disabled,aresample={SR}'); I, L, P = mede(saida); print(f'ganho {g:+.2f} dB → {I} LUFS, LRA {L}, pico real {P} dBTP')
        if abs(I + 14) < .15: break
        g += -14 - I
    return I, L, P

if __name__ == '__main__':
    os.makedirs(R + 'projeto/assets/som', exist_ok=True); M = musica(); J, A, F = efeitos(); t = np.arange(N) / SR
    # a música abre espaço para o estrondo e o disparo
    M *= env([(0, 0), (59.2, 0), (59.38, -8), (59.93, -8), (60.6, -3), (77.8, -3), (78.6, -6), (80, -3), (97.9, -3), (102, 0), (139.98, 0), (140.05, -3), (155.5, -2), (156.5, -3.5), (172, -3), (173.9, 0), (188, 0)], N)[:, None]
    gM, gJ, gA, gF = 0.0, 2.5, -1.0, 1.0; Y = M * db(gM) + J * db(gJ) + A * db(gA) + F * db(gF); Y = pa(Y, 18, 2)
    for nome, x in (('musica', M * db(gM)), ('jato', J * db(gJ)), ('ambiente', A * db(gA)), ('efeitos', F * db(gF))): np.save(R + f'tmp/st_{nome}.npy', x[::12].astype(np.float32)); print(f'{nome:9}', ' '.join(f'{rms(x[int(a * SR):int((a + 4) * SR)]):4.0f}' for a in range(0, 188, 4)))
    print('tempo    ', ' '.join(f'{a:4d}' for a in range(0, 188, 4))); mestre(Y, R + 'projeto/assets/som/trilha.wav')
