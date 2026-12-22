// Tira fotos das cenas. Uso: node foto.mjs <cena> <t1,t2,...> [--l 1920] [--n 4] [--nome x] [--js "código antes da foto"] [--tela] [--mosaico]
import { createServer } from 'node:http';
import { createReadStream, statSync, writeFileSync, mkdirSync, rmdirSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import esbuild from 'esbuild';
import puppeteer from 'puppeteer-core';

const RAIZ = 'E:/nave', A = process.argv.slice(2), op = (n, d) => { const i = A.indexOf('--' + n); return i < 0 ? d : A[i + 1]; };
const cena = A[0], tempos = (A[1] || '0').split(',').map(Number), L = +op('l', 1920), H = Math.round(L * 9 / 16), N = +op('n', 4), nome = op('nome', cena), pre = op('js', '');
const CHROME = process.env.USERPROFILE + '/.cache/hyperframes/chrome/chrome-headless-shell/win64-158.0.8127.107/chrome-headless-shell-win64/chrome-headless-shell.exe';
mkdirSync(RAIZ + '/fotos', { recursive: true });

await esbuild.build({ entryPoints: [RAIZ + '/src/filme.js'], bundle: true, format: 'esm', outfile: RAIZ + '/projeto/build/filme.js', logLevel: 'error', target: 'chrome130', loader: { '.glsl': 'text' } });

const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json', '.css': 'text/css', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };
const srv = createServer((q, s) => {
  const url = decodeURIComponent(q.url.split('?')[0]);
  if (q.method === 'POST') {
    const p = []; q.on('data', (d) => p.push(d)); q.on('end', () => { writeFileSync(RAIZ + '/fotos/' + url.slice(1).replace(/[^\w.-]/g, '_'), Buffer.concat(p)); s.end('ok'); }); return;
  }
  const arq = url === '/dev.html' ? RAIZ + '/ferramentas/dev.html' : resolve(join(RAIZ + '/projeto', url));
  try { const st = statSync(arq); s.writeHead(200, { 'content-type': tipos[extname(arq)] || 'application/octet-stream', 'content-length': st.size, 'cache-control': 'no-store' }); createReadStream(arq).pipe(s); }
  catch { s.writeHead(404); s.end(); }
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const porta = srv.address().port;
// uma foto por vez na placa: trava compartilhada entre as copias do projeto
const trava = 'E:/nave/tmp/gpu.lock';
for (;;) { try { mkdirSync(trava); break; } catch { try { if (Date.now() - statSync(trava).mtimeMs > 4e6) rmdirSync(trava); } catch {} await new Promise((r) => setTimeout(r, 1200)); } }
process.on('exit', () => { try { rmdirSync(trava); } catch {} });
const nav = await puppeteer.launch({
  executablePath: CHROME, headless: 'shell', userDataDir: RAIZ + '/tmp/perfil', protocolTimeout: 900000,
  args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu-rasterization', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', '--no-first-run', '--force-device-scale-factor=1'],
  defaultViewport: { width: Math.min(L, 1920), height: Math.min(H, 1080) },
});
let erro = 0;
try {
  const pg = await nav.newPage();
  pg.on('console', (m) => { const t = m.text(); if (/Context Lost|CONTEXT_LOST|OUT_OF_MEMORY|glTexStorage|glRenderbufferStorage|Shader Error/i.test(t)) erro = 1; if (!/GPU stall|performance warning/i.test(t)) console.log('[pag]', t.slice(0, 1800)); });
  pg.on('pageerror', (e) => { erro = 1; console.log('[erro]', String(e.stack || e).slice(0, 1500)); });
  await pg.goto(`http://127.0.0.1:${porta}/dev.html`);
  await pg.waitForFunction('window.pronto', { timeout: 60000 });
  const saidas = [];
  const vars = op('vars', '') ? op('vars', '').split(';;') : [''];
  for (const t of tempos) for (let v = 0; v < vars.length; v++) {
    const arq = `${nome}_${String(t).replace('.', '-')}${vars.length > 1 ? '_v' + v : ''}.png`;
    const r = await pg.evaluate((c, t, l, h, n, p, a) => window.tira(c, t, l, h, n, p, a), cena, t, L, H, N, pre + ';' + vars[v], arq);
    console.log(arq, r); saidas.push(RAIZ + '/fotos/' + arq);
  }
  if (A.includes('--mosaico') && saidas.length > 1) {
    const col = +op('col', 3), lar = +op('ml', 960);
    execFileSync('ffmpeg', ['-y', '-v', 'error', ...saidas.flatMap((s) => ['-i', s]), '-filter_complex', saidas.map((_, i) => `[${i}]scale=${lar}:-1[a${i}]`).join(';') + ';' + saidas.map((_, i) => `[a${i}]`).join('') + `xstack=inputs=${saidas.length}:fill=black:layout=` + saidas.map((_, i) => `${(i % col) * lar}_${Math.floor(i / col) * Math.round(lar * 9 / 16)}`).join('|'), '-frames:v', '1', `${RAIZ}/fotos/${nome}_mosaico.jpg`]);
    console.log('mosaico', `${RAIZ}/fotos/${nome}_mosaico.jpg`);
  }
} catch (e) { erro = 1; console.log('[falha]', String(e.stack || e).slice(0, 1500)); }
await nav.close().catch(() => {}); srv.close(); process.exit(erro);
