# Gera src/marcas.js com os desenhos originais (vetor) das marcas pintadas na nave. Uso: python -I -X utf8 marcas.py
import re, io, site, sys
sys.path.append(site.getusersitepackages())   # -I não enxerga os pacotes do usuário
from fontTools.svgLib.path import parse_path
from fontTools.pens.boundsPen import BoundsPen
R = 'E:/nave/baixados/'
FONTES = {'RO': ('realoficial/logo_rofc.svg', 'Real Oficial, de https://cdn.realoficial.com.br/logo_rofc.svg'), 'XIS': ('realoficial/x.svg', 'X, de simple-icons (CC0)')}
saida = ['// Gerado por ferramentas/marcas.py: desenho original das marcas pintadas na nave. cx: x, y, largura e altura do traçado']
for nome, (arq, fonte) in FONTES.items():
    d = re.search(r'<path[^>]*\sd="([^"]+)"', open(R + arq, encoding='utf-8').read()).group(1)
    assert re.fullmatch(r'[MmLlCcQqZzHhVvSsTtAa0-9eE+\-., ]+', d), 'caractere estranho no traçado'
    b = BoundsPen(None); parse_path(d, b); x0, y0, x1, y1 = b.bounds
    d = re.sub(r'(\d+\.\d{2})\d+', r'\1', d) if nome == 'RO' else d   # 0,01 num quadro de 1500: centésimo de milímetro na nave
    saida.append(f"export const {nome} = {{ cx: [{x0:.3f}, {y0:.3f}, {x1 - x0:.3f}, {y1 - y0:.3f}], d: '{d.strip()}' }};   // {fonte}")
    print(nome, [round(v, 2) for v in b.bounds], 'l/a', round((x1 - x0) / (y1 - y0), 4), len(d))
io.open('E:/nave/src/marcas.js', 'w', newline='\n', encoding='utf-8').write('\n'.join(saida) + '\n')
