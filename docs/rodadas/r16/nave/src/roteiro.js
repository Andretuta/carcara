// Linha do tempo do filme. A música tem um compasso a cada 4 s, com o tempo forte em 0, 4, 8…; os cortes caem nas batidas.
// [início, cena, plano, instante do plano no corte, amostras por quadro]
export const LINHA = [
  [0, 'nuvem', 'abre', 1, 12], [9, 'nuvem', 'cabine', 0, 12],
  [16, 'floresta', 'dossel', 0, 10], [24, 'floresta', 'rio', 0, 10], [32, 'floresta', 'espelho', 0, 10],
  [40, 'oceano', 'aberto', 0, 14], [48, 'oceano', 'recife', 0, 14], [56, 'sonico', 'passagem', 1, 14],
  [61, 'cidade', 'chegada', 0, 12], [69, 'cidade', 'avenida', .5, 12], [77, 'cidade', 'arranca', 0, 14],
  [80, 'nuvem', 'subida', 0, 12], [88, 'terra', 'estrato', 0, 14], [96, 'terra', 'karman', 0, 14], [104, 'terra', 'orbita', 0, 14],
  [112, '', 'mapa', 0, 1],
  [120, 'lua', 'chega', 0, 14], [128, 'lua', 'mira', 0, 14], [133, 'lua', 'canhao', 0, 16], [139.2, 'lua', 'tiro', 0, 16], [148, 'lua', 'cratera', 0, 14],
  [156, 'terra', 'reentra', 0, 14], [164, 'terra', 'blecaute', 0, 14],
  [172, 'oceano', 'poente', 0, 14],
].map(([ini, cena, plano, de, n]) => ({ ini, cena, plano, de, n }));
export const DUR = 188;
LINHA.forEach((p, i) => { p.fim = LINHA[i + 1]?.ini ?? DUR; });
export const TIRO = 138, IMPACTO = 140;
export const planoEm = (t) => LINHA.find((p) => t >= p.ini - 1e-6 && t < p.fim - 1e-6) || LINHA[LINHA.length - 1];
