// Carregado antes do HyperFrames (NODE_OPTIONS=--import): dá ao Chrome dele um perfil fixo. Com perfil novo a cada trecho, a placa recompila todos os shaders e o primeiro quadro leva minutos. Também desliga o vigia da placa do Chrome: ele derruba o WebGL quando a carga da cena passa de alguns segundos, e o quadro sai branco.
import cp from 'node:child_process'; import { syncBuiltinESMExports } from 'node:module'; import { mkdirSync } from 'node:fs';
const orig = cp.spawn; let n = 0;
cp.spawn = function (exe, args, ...r) {
  if (/chrome-headless-shell/i.test(String(exe)) && Array.isArray(args)) { const p = `E:/nave/tmp/perfil-hf${n++}`; mkdirSync(p, { recursive: true }); args = [...args.filter((a) => !a.startsWith('--user-data-dir')), `--user-data-dir=${p}`, '--disable-gpu-watchdog']; if (process.env.GANCHO_DIZ) console.log('[gancho]', p); }
  return orig.call(this, exe, args, ...r);
};
syncBuiltinESMExports();
