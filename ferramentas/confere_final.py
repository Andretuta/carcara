"""Confere os trechos do render final: conta quadros, acha quadro vazio ou parado, mede o salto nas emendas e monta folhas para olhar.
Uso: python -X utf8 ferramentas/confere_final.py [pasta=E:/nave/final] [--folhas]"""
import glob, os, subprocess, sys
import numpy as np
from PIL import Image

P = next((a for a in sys.argv[1:] if not a.startswith('--')), 'E:/nave/final'); W, H = 240, 135
arq = sorted(f for f in glob.glob(P + '/[0-9]*_*.mp4') if '.parte.' not in f)

def quadros(f):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-hwaccel', 'cuda', '-i', f, '-vf', f'scale={W}:{H}:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE, check=True).stdout
    return np.frombuffer(r, np.uint8).reshape(-1, H, W, 3).astype(np.float32)

ant, erros, celulas = None, 0, []
for f in arq:
    n = os.path.basename(f)[:-4]; a, b = map(int, n.split('_')[0].split('-')); q = quadros(f); d = np.abs(np.diff(q, axis=0)).mean((1, 2, 3)); m, s = q.mean((1, 2, 3)), q.std((1, 2, 3)); ruim = []
    if len(q) != b - a: ruim.append(f'{len(q)} quadros, eram {b - a}')
    vazio = np.where((s < 2.5) & (m > 200))[0]; preto = np.where((m < .6) & (s < 1))[0]; parado = np.where(d < .003)[0]
    if len(vazio): ruim.append(f'branco em {a + vazio[0]} ({len(vazio)})')
    if len(preto): ruim.append(f'preto em {a + preto[0]} ({len(preto)})')
    if len(parado) > 2: ruim.append(f'parado em {a + parado[0]} ({len(parado)})')
    # salto isolado: um quadro que destoa dos vizinhos dos dois lados (piscada)
    v = np.median(d) if len(d) else 0; pisca = [a + i + 1 for i in range(len(d) - 1) if min(d[i], d[i + 1]) > 6 * v + 4 and np.abs(q[i + 2] - q[i]).mean() < .5 * min(d[i], d[i + 1])]
    if pisca: ruim.append(f'piscada em {pisca[:5]}')
    if ant and ant[0] == a and ant[1] == n.split('_')[1]:
        salto = np.abs(q[0] - ant[2]).mean(); viz = max(ant[3], d[0] if len(d) else 0)
        if salto > 1.8 * viz + 1: ruim.append(f'emenda salta {salto:.1f} contra {viz:.1f}')
    ant = (b, n.split('_')[1], q[-1], d[-1] if len(d) else 0); erros += bool(ruim)
    print(f'{n:22s} {a / 30:6.1f}-{b / 30:6.1f} s  luz {m.min():5.1f} a {m.max():5.1f}  mexe {v:5.2f}  {"; ".join(ruim) or "ok"}'); celulas.append((n, f, len(q)))
print(f'{len(arq)} trechos, {sum(c[2] for c in celulas)} quadros, {erros} com problema')
if '--folhas' in sys.argv:
    os.makedirs(P + '/folhas', exist_ok=True); fr = []
    for n, f, k in celulas:
        for i in (0, k // 2, k - 1):
            r = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{i / 30:.4f}', '-i', f, '-frames:v', '1', '-vf', 'scale=640:360:flags=lanczos', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE).stdout
            fr.append(Image.frombytes('RGB', (640, 360), r) if len(r) == 640 * 360 * 3 else Image.new('RGB', (640, 360), (255, 0, 255)))
    for k in range(0, len(fr), 18):
        g = fr[k:k + 18]; m = Image.new('RGB', (1920, 360 * ((len(g) + 2) // 3)))
        for i, im in enumerate(g): m.paste(im, (i % 3 * 640, i // 3 * 360))
        m.save(f'{P}/folhas/folha{k // 18:02d}.jpg', quality=88)
    print('folhas em', P + '/folhas')
sys.exit(erros > 0)
