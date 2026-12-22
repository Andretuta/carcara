// Solta a trava da placa quando sobra de uma foto cancelada: trava com mais de 25 s e nenhum Chrome de foto vivo em duas checagens seguidas.
import { statSync, rmdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const T = 'E:/nave/tmp/gpu.lock', vivo = () => /chrome-headless-shell/i.test(execFileSync('tasklist', ['/FI', 'IMAGENAME eq chrome-headless-shell.exe', '/NH'], { encoding: 'utf8' }));
let livre = 0, ultima = 0;
for (;;) {
  try { const m = statSync(T).mtimeMs; if (m !== ultima) { ultima = m; livre = 0; } livre = Date.now() - m > 25000 && !vivo() ? livre + 1 : 0; if (livre >= 2) { rmdirSync(T); livre = 0; console.log(new Date().toLocaleTimeString('pt-BR'), 'trava órfã solta, era de', new Date(m).toLocaleTimeString('pt-BR')); } } catch {}
  await new Promise((r) => setTimeout(r, 6000));
}
