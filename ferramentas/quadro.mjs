// Quadros do filme montado (3D + camada 2D) sem passar pelo HyperFrames. Uso: node quadro.mjs <t1,t2|de:ate:passo> [--l 1920] [--n 0] [--nome x] [--so2d] [--fundo pasta] [--mosaico --col 4 --ml 640] [--jpg]
import { createServer } from 'node:http';
import { createReadStream, statSync, mkdirSync, rmdirSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import esbuild from 'esbuild';
import puppeteer from 'puppeteer-core';
import { planoEm } from '../src/roteiro.js';

const RAIZ = 'E:/nave', A = process.argv.slice(2), tem = (n) => A.includes('--' + n), op = (n, d) => (tem(n) ? A[A.indexOf('--' + n) + 1] : d);
const lista = A[0].split(',').flatMap((s) => { if (!s.includes(':')) return [+s]; const [a, b, p] = s.split(':').map(Number); return Array.from({ length: Math.round((b - a) / p) }, (_, i) => +(a + i * p).toFixed(4)); });
const L = +op('l', 1920), N = +op('n', 0), nome = op('nome', 'q'), so2d = tem('so2d'), ext = tem('jpg') ? 'jpg' : 'png', trava = RAIZ + '/tmp/gpu.lock';
const CHROME = process.env.USERPROFILE + '/.cache/hyperframes/chrome/chrome-headless-shell/win64-158.0.8127.107/chrome-headless-shell-win64/chrome-headless-shell.exe';
mkdirSync(RAIZ + '/fotos', { recursive: true });
await esbuild.build({ entryPoints: [RAIZ + '/src/montagem.js'], bundle: true, format: 'esm', outfile: RAIZ + '/projeto/build/quadro.js', logLevel: 'error', target: 'chrome130' });
const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json', '.ttf': 'font/ttf', '.wav': 'audio/wav' };
const srv = createServer((q, s) => { const arq = resolve(join(RAIZ + '/projeto', decodeURIComponent(q.url.split('?')[0]).replace('/build/montagem.js', '/build/quadro.js'))); try { const st = statSync(arq); s.writeHead(200, { 'content-type': tipos[extname(arq)] || 'application/octet-stream', 'content-length': st.size, 'cache-control': 'no-store' }); createReadStream(arq).pipe(s); } catch { s.writeHead(404); s.end(); } });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const pega = async () => { for (;;) { try { mkdirSync(trava); return; } catch { try { if (Date.now() - statSync(trava).mtimeMs > 4e6) rmdirSync(trava); } catch {} await new Promise((r) => setTimeout(r, 700)); } } }, larga = () => { try { rmdirSync(trava); } catch {} };
const grupos = []; for (const t of lista) { const c = so2d ? '' : planoEm(t).cena; const u = grupos[grupos.length - 1]; if (u && u.c === c && u.l.length < +op('lote', 60)) u.l.push(t); else grupos.push({ c, l: [t] }); }
let erro = 0; const saidas = [];
const vid = tem('video') ? spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', op('fps', '12'), '-i', '-', '-c:v', 'h264_nvenc', '-preset', 'p5', '-rc', 'vbr', '-cq', '24', '-b:v', '0', '-pix_fmt', 'yuv420p', '-movflags', 'frag_keyframe+empty_moov+default_base_moof', op('video')], { stdio: ['pipe', 'inherit', 'inherit'] }) : null, fimVid = vid && new Promise((r) => vid.on('close', r));
for (const g of grupos) {
  if (g.c) await pega();
  const nav = await puppeteer.launch({ executablePath: CHROME, headless: 'shell', userDataDir: RAIZ + '/tmp/perfil-q', protocolTimeout: 900000, args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu-rasterization', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', '--no-first-run'], defaultViewport: { width: 1920, height: 1080, deviceScaleFactor: L / 1920 } });
  try {
    const pg = await nav.newPage(); pg.on('console', (m) => { const t = m.text(); if (/Context Lost|CONTEXT_LOST|OUT_OF_MEMORY|glTexStorage|glRenderbufferStorage|Shader Error/i.test(t)) erro = 1; if (!/GPU stall|performance warning|X4000/i.test(t)) console.log('[pag]', t.slice(0, 1500)); }); pg.on('pageerror', (e) => { erro = 1; console.log('[erro]', String(e.stack || e).slice(0, 1500)); });
    await pg.goto(`http://127.0.0.1:${srv.address().port}/index.html?l=${L}&n=${N}${so2d ? '&so2d=1' : ''}`); await pg.waitForFunction('window.montada', { timeout: 60000 });
    const a = Date.now();
    for (const t of g.l) { await pg.evaluate((x) => window.montagem.desenha(x), t); const arq = `${RAIZ}/fotos/${nome}_${t.toFixed(2).padStart(6, '0').replace('.', '-')}.${ext}`; const img = await pg.screenshot({ ...(vid ? {} : { path: arq }), type: ext === 'jpg' ? 'jpeg' : 'png', ...(ext === 'jpg' ? { quality: 90 } : {}) }); if (vid) { if (!vid.stdin.write(img)) await new Promise((r) => vid.stdin.once('drain', r)); } else saidas.push(arq); }
    console.log(g.c || '2D', g.l[0], '→', g.l[g.l.length - 1], g.l.length, 'quadros', ((Date.now() - a) / 1000).toFixed(1) + 's');
  } catch (e) { erro = 1; console.log('[falha]', g.c, String(e.stack || e).slice(0, 1200)); }
  await nav.close().catch(() => {}); if (g.c) { larga(); await new Promise((r) => setTimeout(r, 3000)); }   // a pausa deixa outro processo da fila entrar
}
if (tem('mosaico') && saidas.length > 1) {
  const col = +op('col', 4), ml = +op('ml', 640), mh = Math.round(ml * 9 / 16), por = +op('por', 24);
  for (let k = 0; k * por < saidas.length; k++) { const s = saidas.slice(k * por, (k + 1) * por); execFileSync('ffmpeg', ['-y', '-v', 'error', ...s.flatMap((x) => ['-i', x]), '-filter_complex', s.map((x, i) => `[${i}]scale=${ml}:${mh},drawtext=text='${x.match(/_(\d+-\d+)\./)[1].replace('-', '.')}':x=8:y=8:fontsize=22:fontcolor=white:box=1:boxcolor=black@.5:fontfile='C\\:/Windows/Fonts/arial.ttf'[a${i}]`).join(';') + ';' + s.map((_, i) => `[a${i}]`).join('') + (s.length > 1 ? `xstack=inputs=${s.length}:fill=black:layout=` + s.map((_, i) => `${(i % col) * ml}_${Math.floor(i / col) * mh}`).join('|') : 'null'), '-frames:v', '1', `${RAIZ}/fotos/${nome}_mosaico${k || ''}.jpg`]); console.log('mosaico', `${RAIZ}/fotos/${nome}_mosaico${k || ''}.jpg`); }
}
if (vid) { vid.stdin.end(); await fimVid; } srv.close(); process.exit(erro);
