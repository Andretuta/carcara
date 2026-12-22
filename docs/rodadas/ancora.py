# Troca @@arquivo~trecho@@ por `arquivo:linha` nos documentos e guarda a âncora em ancoras.tsv (depois quem mantém é linhas.py).
# Uso: python E:/nave/docs/rodadas/ancora.py
import re, pathlib
D = pathlib.Path('E:/nave/docs'); T = D / 'rodadas/ancoras.tsv'; velhas = T.read_text(encoding='utf-8').splitlines() if T.exists() else []; novas = set(filter(None, velhas)); erro = 0
def acha(a, tr):
    p = pathlib.Path('E:/' + (a if a.startswith('nave-') else 'nave/' + a)); return [i + 1 for i, x in enumerate(p.read_text(encoding='utf-8').splitlines()) if tr in x]
for f in sorted(D.glob('*.md')):
    t = f.read_text(encoding='utf-8')
    def sub(m):
        global erro; a, tr = m[1], m[2]; ls = acha(a, tr)
        if not ls: print('NÃO ACHEI', f.name, a, '~', tr); erro += 1; return m[0]
        if len(ls) > 1: print('repetido', a, tr, ls[:4])
        novas.add(f'{a}\t{ls[0]}\t{tr}'); return f'`{a}:{ls[0]}`'
    u = re.sub(r'@@(.+?)~(.+?)@@', sub, t)
    if u != t: f.write_text(u, encoding='utf-8', newline='\n')
T.write_text('\n'.join(sorted(novas)) + '\n', encoding='utf-8', newline='\n'); print(len(novas), 'âncoras,', erro, 'sem achar')
