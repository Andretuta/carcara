// Registro das cenas. Cada cena é um módulo com `async cria(filme)` que devolve o contrato lido por Nucleo.quadro().
import { Nucleo, THREE, passeMat, u } from './nucleo.js';
import { Ceu, G_NUVEM, perfilNuvem } from './ceu.js';
import * as nuvens from './cenas/nuvens.js';
import * as estudio from './cenas/estudio.js';
import * as oceano from './cenas/oceano.js';
import * as nuvem from './cenas/nuvem.js';
import * as floresta from './cenas/floresta.js';
import * as cidade from './cenas/cidade.js';
import * as terra from './cenas/terra.js';
import * as lua from './cenas/lua.js';
import * as sonico from './cenas/sonico.js';
import * as moveis from './cenas/moveis.js';

import * as bocal from './cenas/bocal.js';
const MODULOS = { bocal, nuvens, estudio, oceano, nuvem, floresta, cidade, terra, lua, sonico, moveis };

export class Filme {
  constructor(canvas, w, h) {
    this.nuc = new Nucleo(canvas, w, h);
    this.ceu = new Ceu(this.nuc);
    this.cenas = {};
  }
  async prepara(nome) {
    if (this.cenas[nome]) return this.cenas[nome];
    const c = await MODULOS[nome].cria(this);
    this.cenas[nome] = c;
    // o compileAsync espera com setTimeout; no HyperFrames ele anda no tempo do filme, que está parado neste quadro: sem o relógio de verdade a espera não acaba
    const st = globalThis.setTimeout; globalThis.setTimeout = globalThis.__HF_VIRTUAL_TIME__?.originalSetTimeout ?? st;
    for (const [s, cam] of [[c.fundo3d, c.camera], [c.cena, c.camera], [c.luz, c.camera]]) if (s) await this.nuc.r.compileAsync(s, cam);
    globalThis.setTimeout = st;
    return c;
  }
}
globalThis.DBG = { THREE, passeMat, u, G_NUVEM, perfilNuvem };
export { THREE };
