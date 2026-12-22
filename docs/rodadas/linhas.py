# Confere e atualiza as referências "arquivo:linha" dos documentos quando o código muda de lugar.
# Uso: python E:/nave/docs/rodadas/linhas.py      (ancoras.tsv = arquivo <TAB> linha <TAB> trecho que identifica a linha)
import re, pathlib
D = pathlib.Path('E:/nave/docs'); T = D / 'rodadas/ancoras.tsv'; troca, novo, falha = {}, [], []
def abre(a): return pathlib.Path('E:/' + (a if a.startswith('nave-') else 'nave/' + a)).read_text(encoding='utf-8').splitlines()
for l in T.read_text(encoding='utf-8').splitlines():
    if not l.strip(): continue
    a, n, tr = l.split('\t'); ls = [i + 1 for i, x in enumerate(abre(a)) if tr in x]
    if not ls: falha.append(l); novo.append(l); continue
    k = min(ls, key=lambda i: abs(i - int(n))); troca[f'{a}:{n}'] = f'{a}:{k}'; novo.append(f'{a}\t{k}\t{tr}')
R = re.compile(r'(?:nave-\w+/)?(?:src|ferramentas)/(?:cenas/)?[\w.-]+\.(?:mjs|js|py):\d+'); soltas = {}
for f in sorted(D.glob('*.md')):
    t = f.read_text(encoding='utf-8'); u = R.sub(lambda m: troca.get(m[0], m[0]), t); f.write_text(u, encoding='utf-8', newline='\n') if u != t else None
    for r in set(R.findall(t)) - set(troca): soltas.setdefault(r, []).append(f.name)
T.write_text('\n'.join(novo) + '\n', encoding='utf-8', newline='\n')
print(len(troca), 'âncoras;', sum(a != b for a, b in troca.items()), 'mudaram de linha'); [print('NÃO ACHEI:', x) for x in falha]; [print('SEM ÂNCORA:', k, v) for k, v in sorted(soltas.items())]
