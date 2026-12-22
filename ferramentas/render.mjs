// Render final em 4K pelo HyperFrames, trecho a trecho, sempre na placa. Uso: node render.mjs [de:ate | plano ...] [--passo 4] [--saida pasta] [--refaz]
// Cada trecho fica dentro de um plano do roteiro. Trecho pronto e inteiro não é refeito, então dá para parar e continuar.
import { spawnSync, execFileSync } from 'node:child_process';
import { mkdirSync, rmdirSync, rmSync, existsSync, statSync, appendFileSync, renameSync } from 'node:fs';
import esbuild from 'esbuild';
import { LINHA } from '../src/roteiro.js';

const R = 'E:/nave', A = process.argv.slice(2), op = (n, d) => (A.includes('--' + n) ? A[A.indexOf('--' + n) + 1] : d), passo = +op('passo', 4), saida = op('saida', R + '/final'), refaz = A.includes('--refaz'), trava = R + '/tmp/gpu.lock';
const HF = process.env.USERPROFILE + '/AppData/Local/npm-cache/_npx/702923228c2ce1e6/node_modules/hyperframes/dist/cli.js', FPS = 30, q = (t) => Math.round(t * FPS);
const planos = LINHA.map((p) => ({ a: q(p.ini), b: q(p.fim), nome: p.plano }));
const alvo = A.filter((x, i) => !x.startsWith('--') && !(A[i - 1] || '').startsWith('--passo') && !(A[i - 1] || '').startsWith('--saida')).map((x) => (/^[\d.]+:[\d.]+$/.test(x) ? x.split(':').map((v) => q(+v)) : x));
const pedido = (p, a, b) => !alvo.length || alvo.some((x) => (Array.isArray(x) ? a < x[1] && b > x[0] : x === p.nome));
const trechos = planos.flatMap((p) => { const n = Math.max(1, Math.ceil((p.b - p.a) / (passo * FPS))), l = []; for (let i = 0; i < n; i++) { const a = p.a + Math.round((p.b - p.a) * i / n), b = p.a + Math.round((p.b - p.a) * (i + 1) / n); if (pedido(p, a, b)) l.push({ a, b, nome: p.nome }); } return l; });
const quadros = (f) => { try { return +execFileSync('ffprobe', ['-v', 'error', '-count_packets', '-select_streams', 'v', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', f], { encoding: 'utf8' }).trim(); } catch { return 0; } };
const dorme = (ms) => new Promise((r) => setTimeout(r, ms)), diz = (s) => { const l = new Date().toLocaleTimeString('pt-BR') + ' ' + s; console.log(l); appendFileSync(saida + '/render.log', l + '\n'); };

mkdirSync(saida, { recursive: true }); if (!A.includes('--sem-montar')) await esbuild.build({ entryPoints: [R + '/src/montagem.js'], bundle: true, format: 'esm', outfile: R + '/projeto/build/montagem.js', logLevel: 'error', target: 'chrome130' });
let falhas = 0;
for (const s of trechos) {
  const f = `${saida}/${String(s.a).padStart(4, '0')}-${String(s.b).padStart(4, '0')}_${s.nome}.mp4`, n = s.b - s.a; if (!refaz && existsSync(f) && quadros(f) === n) { console.log('pronto', f); continue; }
  for (let k = 1; ; k++) {
    for (;;) { try { mkdirSync(trava); break; } catch { await dorme(700); } }
    const t0 = Date.now(), tmp = f.replace('.mp4', '.parte.mp4'); rmSync(tmp, { force: true });
    const r = spawnSync(process.execPath, [HF, 'render', R + '/projeto', '-o', tmp, '--start', (s.a / FPS).toFixed(4), '--end', (s.b / FPS).toFixed(4), '--resolution', 'landscape-4k', '-w', '1', '--gpu', '--browser-gpu', '--no-low-memory-mode', '--sdr', '--video-bitrate', op('taxa', '70M'), '--keyframe-interval', '1', '--protocol-timeout', '900000', '--player-ready-timeout', '300000', '--variables', JSON.stringify({ de: s.a / FPS, ate: (s.b - 1) / FPS })], { encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, TEMP: 'E:\\nave\\tmp', TMP: 'E:\\nave\\tmp', npm_config_cache: 'E:\\nave\\tmp\\npmc', HYPERFRAMES_HISTORY_ROOT: 'E:\\nave\\tmp\\hf-historico', NODE_OPTIONS: '--import=file:///E:/nave/ferramentas/gancho-perfil.mjs', PRODUCER_PAGE_UNRESPONSIVE_TIMEOUT_MS: '600000' } });
    try { rmdirSync(trava); } catch {}
    const log = (r.stdout || '') + (r.stderr || ''), m = quadros(tmp), ruim = [m !== n && `quadros ${m} de ${n}`, /software gpu/i.test(log) && 'renderizou por software', /context lost|out_of_memory|shader error/i.test(log) && 'erro da placa'].filter(Boolean);
    if (!ruim.length) { rmSync(f, { force: true }); renameSync(tmp, f); diz(`ok ${f.split('/').pop()} ${((Date.now() - t0) / 1000).toFixed(0)} s, ${((Date.now() - t0) / n / 1000).toFixed(2)} s/quadro, ${(statSync(f).size / 1e6).toFixed(0)} MB`); await dorme(4000); break; }
    diz(`FALHA ${f.split('/').pop()} tentativa ${k}: ${ruim.join(', ')}`); appendFileSync(saida + '/falhas.log', log.slice(-6000) + '\n=====\n'); await dorme(8000); if (k >= 3) { falhas++; break; }
  }
}
diz(`fim: ${trechos.length} trechos, ${falhas} falhas`); process.exit(falhas ? 1 : 0);
