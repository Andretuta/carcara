"""Procura dados pessoais em tudo o que o git vai publicar. Rode antes de cada push: python -X utf8 ferramentas/privado.py  (termina com erro se achar algo)"""
import getpass, re, subprocess, sys
git = lambda *a: subprocess.run(['git', *a], capture_output=True, check=False).stdout.decode('utf-8', 'replace')
email = git('config', '--global', 'user.email').strip()
meus = {getpass.getuser(), email, email.split('@')[0]} - {''}
EU = '(?i:' + '|'.join(rf'(?<!\w){re.escape(x)}(?!\w)' for x in meus) + ')'
TEXTO = re.compile('|'.join([EU,
    r'[A-Za-z]:[\\/]+Users[\\/]|/(?:home|Users)/\w+|One[D]rive', r'\b[A-DF-Z]:[\\/]{1,2}\w',               # pasta do usuário e discos fora do E: do projeto
    r'[\w.+-]+@[\w-]+\.\w[\w.]+', r'(?<!\d)(?:\+?55\s?)?\(?\d{2}\)?\s?9\d{4}[-\s]\d{4}(?!\d)',              # e-mail e celular
    r'\b(?:sk|pk|rk)[_-][A-Za-z0-9_-]{16,}|\bgh[pousr]_\w{20,}|\bgithub_pat_\w+|\bAKIA[0-9A-Z]{16}|\beyJ[\w-]{20,}|BEGIN [A-Z ]*PRIVATE KEY',
    r'''(?i:api[_-]?key|token|secret|senha|password)["']?\s*[:=]\s*["'][^"'\s]{8,}["']''']))
BINARIO = re.compile(('|'.join([EU, 'Exif\x00', 'photoshop', 'xmpmeta', r'[A-Za-z]:\\+Users'])).encode('latin-1', 'ignore'), re.I)
ruim = 0
for arq in filter(None, git('ls-files', '-z').split('\0')):
    b = open(arq, 'rb').read()
    if b'\0' in b[:8000]:
        for m in BINARIO.finditer(b): ruim += 1; print(f'{arq}: {m[0][:60]!r}')
        continue
    for n, l in enumerate(b.decode('utf-8', 'replace').splitlines(), 1):
        for m in TEXTO.finditer(l): ruim += 1; print(f'{arq}:{n}: {m[0][:80]}')
for quem in sorted(set(git('log', '--all', '--format=%ae%n%ce').split())):
    if not quem.endswith('noreply.github.com'): ruim += 1; print('autor de commit com e-mail exposto:', quem)
print(ruim, 'suspeitas' if ruim else 'suspeitas: pode publicar'); sys.exit(bool(ruim))
