# Arquitetura do motor

Como o filme da nave Carcará é desenhado, do dado bruto ao pixel. Escrito lendo o código em 21/12/2026.

- Os caminhos partem de `E:\nave`. As linhas citadas foram conferidas com o filme pronto, em 22/12/2026.
- As fórmulas e as fontes estão em `FISICA.md`. Os comandos estão em `COMO-USAR.md`.

## Resumo

- É um programa em three.js 0.188 (WebGL2) que desenha **um quadro por vez, a pedido**, sem relógio próprio. Dado o tempo `t`, o quadro sai sempre igual.
- Cada quadro é a **média de várias amostras** (4 em teste, de 10 a 42 na versão final, conforme o plano). Cada amostra usa um instante um pouco diferente e um deslocamento menor que um pixel. Dessa média vêm, de uma vez, o borrão de movimento, as bordas lisas e a limpeza do ruído.
- Cada **cena** é um arquivo em `src/cenas/`. Uma cena tem um ou mais **planos**, que são as tomadas do filme.
- O céu, as nuvens e a neblina não são imagens de fundo: são calculados por pixel, com a profundidade da geometria.

## Mapa dos arquivos

| Arquivo | Papel |
|---|---|
| `src/filme.js` | lista de cenas; prepara cada uma na primeira vez que é pedida |
| `src/nucleo.js` | motor: amostras, soma, brilho, cor final; funções de tempo e curvas |
| `src/base.js` | o que quase toda cena usa: câmera, sol, ambiente, nave, jatos, cabine |
| `src/ceu.js` | atmosfera, nuvens, estrelas e a composição de cada amostra |
| `src/sombra.js` | sombra do sol em três distâncias e a função que altera os materiais |
| `src/nave.js`, `src/pele.js`, `src/turbina.js` | casco, pintura, detalhe fino e motor visto pela entrada de ar |
| `src/fogo.js` | jato dos motores |
| `src/canhao.js`, `src/tiro.js` | canhão de bobinas e o disparo: fio de plasma, gás e gotas de metal |
| `src/plasma.js` | reentrada: onda de choque, esteira e o brilho visto da cabine |
| `src/voo.js` | contas de voo: atmosfera padrão, atitude, estampido |
| `src/sonico.js` | nuvem de condensação, vórtices de ponta e frente de choque |
| `src/cabine.js`, `src/telas.js` | cabine por dentro, painel, visor e a capivara pendurada |
| `src/oceano.js` | ondas, espuma e fundo raso |
| `src/mata.js` | árvores em grande quantidade |
| `src/cidade.js` | São Paulo: prédios, ruas, carros e pessoas |
| `src/planeta.js` | Terra vista do alto |
| `src/lua.js` | Lua, cratera do impacto, nuvem de vapor e cortina de rocha |
| `src/particulas.js` | tufos de fumaça, pontos de luz e traços |
| `src/cenas/*.js` | as cenas e seus planos |
| `projeto/` | pasta do HyperFrames: `assets/` (dados) e `build/filme.js` (código junto num arquivo só) |
| `ferramentas/` | fotos de teste e preparo dos dados |

## Do pedido ao pixel

O caminho de um quadro está em `src/nucleo.js:160`:

1. **Uma vez por quadro**, `cena.preQuadro(t)` acerta sol, nuvens, ambiente e sombras.
2. **Para cada amostra** `i` de `N`:
   1. O instante é `t + obturador · ((i + 0,5)/N − 0,5)`. O obturador é o tempo que a câmera fica aberta; cada plano escolhe o seu.
   2. `cena.atualiza(tt)` põe a nave e a câmera no lugar daquele instante.
   3. A câmera se desloca menos de um pixel (sequência de Halton, `src/nucleo.js:19`).
   4. `cena.preAmostra(...)` prepara o que depende da câmera já posicionada.
   5. A geometria é desenhada em `rtCena`, com profundidade de 32 bits.
   6. `cena.compoe(...)` junta a geometria com céu, nuvens e neblina em `rtComp`.
   7. `cena.luz`, se existir, soma por cima o que emite luz: fogo, faróis, traços, vidro.
   8. O resultado é somado em `rtAcc`, com 32 bits por cor (`src/nucleo.js:132`).
3. **No fim**, `pos()` cria o brilho em 8 tamanhos, aplica a curva de cor AgX (`src/nucleo.js:56`), contraste, saturação, vinheta e grão.

Três cuidados embutidos:
- **Tela em ladrilhos.** Passes pesados são desenhados em pedaços (`src/nucleo.js:139`). Um comando longo demais faz o Windows reiniciar a placa.
- **Esperar a placa.** A cada 4 amostras o programa espera a placa terminar (`espera()`), para a fila não crescer sem limite.
- **Profundidade invertida.** `reversedDepthBuffer` guarda bem tanto o parafuso a 1 m quanto o horizonte a centenas de quilômetros.

### Imagem final
O padrão está em `src/nucleo.js:68`. Cada plano muda o que quiser no campo `imagem`, que pode ser um objeto ou uma função do tempo.

| Campo | O que faz | Padrão |
|---|---|---|
| `expo` | exposição | 1 |
| `bloom` | brilho em volta do que é claro | 0,045 |
| `contraste`, `satur` | contraste e saturação | 1,18 e 1,14 |
| `vinheta`, `grao` | escurecimento das bordas e grão | 0,28 e 0,016 |
| `risco` | risco horizontal de lente | 0 |
| `preto`, `branco` | fusão para preto ou branco, de 0 a 1 | 0 |

## Céu e nuvens

- **Atmosfera.** Duas tabelas são calculadas ao abrir: quanto da luz do Sol atravessa o ar (256 × 64) e a luz que se espalhou várias vezes (32 × 32). Classe `src/ceu.js:87`.
- **Nuvens.** São volumes percorridos passo a passo: 96 a 340 passos por pixel, conforme a cena. A forma vem de dois ruídos 3D, de 128³ e 64³. A função central é `src/ceu.js:135`.
- **A nave mexe na nuvem.** Ela abre um túnel e a chama ilumina por dentro (`src/base.js:41`).
- **Composição.** `src/ceu.js:172` monta o shader com o que a cena pedir: nuvens, neblina, sem atmosfera, oclusão nos cantos.
- **Reflexos.** O próprio céu é desenhado num cubo pequeno e vira a luz ambiente da nave (`src/ceu.js:340`).
- **Curvatura da Terra.** Entra na altitude de cada ponto da nuvem. Quem posiciona luz ou rastro longe da origem precisa somar `(x² + z²)/12.742.000` à altura.

Os três vetores que descrevem as nuvens de um plano (`nv`):

| Vetor | Valores, na ordem |
|---|---|
| `nv[0]` | base (km), topo (km), cobertura de 0 a 1, densidade |
| `nv[1]` | deslocamento x, y, z (km), escala |
| `nv[2]` | detalhe, cirro, raio do furo (km), tipo (0 camada lisa, 1 cúmulo) |

## Luz e sombra

- **Sol.** `b.poeSol(direção, intensidade, turbidez, altitude)` (`src/base.js:24`). A cor já desconta o ar atravessado: perto do horizonte o sol fica laranja sozinho.
- **Sombra em três distâncias.** Três mapas de 4096² (`src/sombra.js:23`). O primeiro é sempre da nave ou da cabine.
- **`remenda()`.** O projeto usa os materiais padrão do three.js e encaixa trechos próprios neles (`src/sombra.js:63`). É assim que casco, folhas e prédios recebem sombra, neblina e detalhe.

## Nave

- Cerca de 24 m por 17,5 m, feita só com geometria do código. O nariz aponta para −Z.
- **Casco:** duas cascas, de cima e de baixo, com largura e altura dadas por curvas (`src/nave.js:24` e as linhas seguintes).
- **Pintura:** desenhada ao abrir, em 8192², com cerca de 3 mm por ponto. O detalhe menor que isso (juntas, rebites, lascas) é calculado por pixel em `src/pele.js`.
- **Turbina:** 24 pás. Cada amostra desenha as pás numa posição do arco percorrido, e a soma vira borrão contínuo (`src/turbina.js:9`).
- **Estado por instante:** `src/nave.js:437` recebe empuxo, abertura do bocal, canhão, luzes e farol.
- **Luz do chão:** `src/nave.js:433` clareia a barriga com a cor do mar, da mata ou da cidade.

### Jato
A forma média do fogo é calculada uma vez num mapa de distância por raio e percorrida depois como volume, com turbulência por cima. O ar quente desvia o fundo (`src/fogo.js:72`). Parâmetros de `estado`: `pot` (potência), `pres` (1 no nível do mar, 0 no vácuo), `modo` (0 respirando ar, 1 foguete) e `brilho`.

### Canhão e disparo
- **Canhão** (`fazCanhao`, `src/canhao.js:19`): 13 bobinas num carro que recua, dentro de um cano que se dobra em telescópio para caber na barriga. A nave o move por `userData.estado(k, e, yBarriga, dt)`: `k` é a descida, `e` vai de 0 (recolhido) a 1 (estendido) e `dt` são os segundos desde o tiro. `userData.boca` diz onde está a ponta.
- **Disparo** (`Disparo`, `src/tiro.js:41`): três peças que só somam luz. São um fio de plasma feito de 10 linhas, o gás da boca, percorrido como volume, e 500 gotas de metal. A cena chama `pronto(nuc, camera, { boca, dir, dt, dA, forca })` em cada amostra; com `dt` negativo ele se apaga.
- **Luz do tiro:** `luzTiro` em `src/cenas/lua.js` acende três luzes de ponto, que clareiam o casco.
- O campo `tiro` de `Nave.estado` são os segundos desde o disparo. O padrão é −1: sem tiro.

### Reentrada
`Plasma` (`src/plasma.js:65`) funciona em duas etapas:
1. **`mapa(b, ar)`**, uma vez por quadro. Desenha a nave vista de onde vem o ar e abre esse contorno em paraboloides. O resultado é uma imagem de 512 × 512 com a altura da onda de choque em cada ponto.
2. **`G_PLASMA`**, por pixel. Percorre 110 passos dentro de um cilindro em volta da nave e soma a camada quente, a linha do choque e a esteira.

O mesmo trecho cuida da vista de dentro: `uPl.w` acende os riscos de gás que passam pelo vidro. O casco em brasa é outra peça, a função `brasa` de `src/nave.js`, ligada pelo campo `calor` de `Nave.estado`.

### Cabine
- As telas e o visor são desenhados em 2D uma vez por quadro (`src/cabine.js:184`) e colados na geometria.
- A força g sai da própria trajetória: a segunda derivada da posição, com passo de 0,25 s (`src/base.js:65`). Ela move a capivara e aparece no painel.
- Consequência: **a câmera da cabine precisa de um caminho suave.** Um degrau na posição vira um número absurdo no visor.

## Ambientes

- **Oceano.** Quatro conjuntos de ondas somados, cada um de 512 × 512, em tamanhos diferentes para o desenho não se repetir. A espuma nasce onde a crista dobra. A espuma segue o vento, e a nave deixa esteira e borrifo (`src/oceano.js:7`).
- **Mata.** Cada árvore é uma cópia de um modelo, com posição, giro e tamanho próprios. O nível de detalhe é sorteado em cada amostra, e a troca vira transição suave. As árvores são geradas em metros, com 11 grupos de espécies (`src/arvores.js:157`).
- **São Paulo.** Ruas e prédios do OpenStreetMap, com cerca de 165 mil carros possíveis e 11 mil pedestres; só os que estão perto da câmera são desenhados. As janelas têm sala por trás do vidro (`src/cidade.js:26`).
- **Planeta.** Globo com mapas da NASA e do Sentinel-2. As nuvens de um ciclone real servem de molde para as nuvens volumétricas (`src/planeta.js:64`).
- **Lua.** Relevo medido por sonda, crateras pequenas geradas e a cratera de 120 km por cima. No impacto, `uVap` controla a nuvem de vapor e `uOnda` o tremor que corre pelo chão. A origem das coordenadas anda com a nave, porque números grandes demais fariam a imagem tremer (`src/lua.js:216`).
- **Barreira do som.** Nuvem, vapor de asa, vórtices e choque num volume só (`src/sonico.js`). `SONS` traz os instantes e a força do estampido, prontos para a mixagem (`src/cenas/sonico.js:33`).

## Contrato de uma cena

Uma cena é um arquivo que exporta `async function cria(f)`, em que `f` é o filme. Ela devolve um objeto com:

| Campo | Obrigatório | Quando roda | Para quê |
|---|---|---|---|
| `camera` | sim | | câmera do three.js |
| `cena` | sim | | geometria com material |
| `atualiza(t, i, N, nuc)` | sim | por amostra | mover nave e câmera |
| `compoe(nuc, t, i)` | sim | por amostra | juntar geometria e céu em `rtComp` |
| `imagem` | não | fim do quadro | exposição e cor; objeto ou função de `t` |
| `preQuadro(t, nuc)` | não | início do quadro | sol, ambiente, sombras |
| `preAmostra(t, i, N, nuc)` | não | por amostra, câmera pronta | partículas, jatos, ondas |
| `fundo3d` | não | por amostra | cena desenhada antes da principal |
| `luz` | não | por amostra | o que só soma luz |
| `posAmostra(t, i, nuc)` | não | por amostra | ajustes depois da composição |

Quem usa `base()` já recebe `camera`, `cena`, `luz`, `compoe` e `preAmostra` prontos. Cenas com mais de uma tomada têm ainda `PLANOS` (a lista) e `plano` (o nome do atual).

**Regra principal:** tudo é função de `t`. Nada de somar a cada quadro, sortear ou ler o relógio. O HyperFrames pode pedir os quadros fora de ordem ou em partes.

### Campos de um plano

| Campo | Significado |
|---|---|
| `dur` | duração em segundos |
| `sol` | direção: `dirSol(elevação, azimute)`, em graus |
| `E`, `mie` | intensidade do sol (três cores) e turbidez do ar |
| `ob` | tempo de obturador, por exemplo `1 / 90` |
| `imagem` | exposição e cor |
| `nv` | nuvens (tabela acima) |
| `neb` | neblina: densidade, altura e dois ajustes |
| `nave(t)`, `rol(t)` | posição em metros e inclinação lateral em radianos |
| `cam(t, n, P)` | câmera: `{ p: posição, a: alvo, fov, rola }` |
| `pot`, `farol` | potência do motor e farol |
| `prep(b, P)` | preparo feito uma vez por plano |
| `cabine: true` | tomada de dentro. Troca `nave` e `cam` por `pos(t)`, `olha(t)`, `cabeca(t)`, `trem` (tremor) e `est` (dados das telas) |

Campos só de algumas cenas:
- **Terra:** `alt` (km), `sobre` (ponto do solo), `modo` (ar ou foguete), `estrelas`, `luzes`, `luar`, `rcs` (jatos de controle). Na reentrada: `ar` (de onde vem o vento), `atq` (ângulo de ataque, em graus), `plasma` (brilho por fora), `dentro` (brilho pela janela) e `treme`.
- **Lua:** `tau` (segundos depois do impacto), `o` (posição), `alvo`, `giro`, `carga`, `fogo`, `canhao`, `recuo`, `clarao`.
- **Nuvem:** `miolo`, `esteira`, `raio` e `raioPos` (relâmpagos).
- Na Terra e na Lua, `cam` é uma `curva` com `[x, y, z, alvo x, y, z, fov]` no referencial da nave.

## Lista de planos

| Cena | Plano | Duração (s) | De onde se vê | O que acontece |
|---|---|---|---|---|
| `nuvem` | `abre` | 10 | fora | a nave rompe o mar de nuvens |
| `nuvem` | `cabine` | 8 | dentro | voo por cima e por dentro das nuvens |
| `floresta` | `dossel` | 8 | fora | rente às copas; o rio aparece |
| `floresta` | `rio` | 8 | dentro | a poucos metros da água |
| `floresta` | `espelho` | 8 | fora | ao lado do motor, com reflexo no rio |
| `oceano` | `aberto` | sem `dur` (cerca de 9) | fora | rente ao mar, contra o sol |
| `sonico` | `passagem` | 6 | fora | de Mach 0,90 a 1,065 |
| `sonico` | `curva` | 4 | fora | curva de 6 g com vapor nas asas |
| `oceano` | `recife` | sem `dur` (cerca de 8) | fora | passagem sobre o recife |
| `cidade` | `chegada` | 8 | fora | chegada a São Paulo |
| `cidade` | `avenida` | 9 | dentro | voo pela Avenida Paulista |
| `cidade` | `arranca` | 3 | fora | a nave passa pelo MASP e empina |
| `nuvem` | `subida` | 8 | fora | sobe por dentro da tempestade |
| `terra` | `estrato` | 8 | fora | de 10 a 120 km, em tempo acelerado |
| `terra` | `karman` | 8 | dentro | cruza os 100 km e desliga o motor |
| `terra` | `orbita` | 7 | fora | 400 km de altura, lado noturno |
| `lua` | `chega` | 7,5 | fora | gira 180° e freia |
| `lua` | `mira` | 4,5 | dentro | o visor trava o alvo |
| `lua` | `canhao` | 6,1 | fora | o canhão abre, carrega e dispara |
| `lua` | `tiro` | 8,5 | fora | impacto, 60 vezes mais rápido que o real |
| `lua` | `cratera` | 8 | fora | sobrevoo do piso derretido, 12 h depois |
| `terra` | `reentra` | 8 | fora | entra na atmosfera de barriga, de 82 a 73 km |
| `terra` | `blecaute` | 6 | dentro | o vidro tomado pelo brilho e o rádio mudo |

- A duração é a do plano inteiro. Quanto dele entra no filme está na montagem, logo abaixo.
- `sonico.curva` está pronto e não entrou no roteiro.
- `nuvens`, `estudio` e o plano `lua.livre` servem só para teste.

## Montagem

Nasceu às 22:16:57 e ainda está em construção.

- **`src/roteiro.js`** é a linha do tempo. Cada corte diz o instante em que começa, a cena, o plano, o ponto do plano em que ele entra e quantas amostras por quadro usar. A música tem um compasso a cada 4 segundos, e os cortes seguem as batidas.
- **`src/montagem.js`** recebe do HyperFrames o instante pedido (`hf-seek`), carrega a cena daquele corte, desenha em 4K e põe a camada 2D por cima. Ele pede ao HyperFrames que espere o desenho terminar (`waitUntil`). A versão instalada, 0.10.59, aceita isso: conferi no código dela.
- **`src/grafico.js`** é a camada 2D: letreiros, mapa e créditos. Está descrita logo abaixo.
- **`projeto/index.html`** declara 188 s, 1920 × 1080 e 30 quadros por segundo, com a tela 3D em 3840 × 2160.

| Início (s) | Dura (s) | Cena e plano | Início (s) | Dura (s) | Cena e plano |
|---|---|---|---|---|---|
| 0 | 9 | `nuvem.abre` | 88 | 8 | `terra.estrato` |
| 9 | 7 | `nuvem.cabine` | 96 | 8 | `terra.karman` |
| 16 | 8 | `floresta.dossel` | 104 | 8 | `terra.orbita` |
| 24 | 8 | `floresta.rio` | 112 | 8 | mapa (só 2D) |
| 32 | 8 | `floresta.espelho` | 120 | 8 | `lua.chega` |
| 40 | 8 | `oceano.aberto` | 128 | 5 | `lua.mira` |
| 48 | 8 | `oceano.recife` | 133 | 6,2 | `lua.canhao` (tiro aos 138 s) |
| 56 | 5 | `sonico.passagem` | 139,2 | 8,8 | `lua.tiro` (impacto aos 140 s) |
| 61 | 8 | `cidade.chegada` | 148 | 8 | `lua.cratera` |
| 69 | 8 | `cidade.avenida` | 156 | 8 | `terra.reentra` |
| 77 | 3 | `cidade.arranca` | 164 | 8 | `terra.blecaute` |
| 80 | 8 | `nuvem.subida` | 172 | 16 | `oceano.poente` |

O que ainda não fecha está no item A5 de `OBSERVACOES.md`.

### Camada 2D

Nasceu vazia às 22:17:19 e ganhou conteúdo às 22:24:39. É um SVG de 1920 × 1080 por cima da imagem 3D, redesenhado do zero a cada quadro só com o instante `t`. Por isso não depende do quadro anterior.

- **Como o letreiro gruda na nave:** o núcleo guarda em `nuc.meio` a posição da câmera, da nave e da cabine na amostra do meio da exposição (``src/nucleo.js:174``). `Grafico.desenha` usa essas matrizes para transformar um ponto 3D em ponto da tela: `m.nv(x, y, z)` parte do eixo da nave, `m.cb` da cabine e `m.w` do mundo.
- **Peças prontas:** `rot` (anel no ponto, linha guia, nome e explicação), `lugar` (nome do lugar com degradê escuro atrás), `motor` (corte desenhado sobre a nacele), `regua` (altitude), `mapa` (Terra e Lua em escala), `bobinas` (canhão), `corte` (perfil da cratera) e a lista `CREDITOS`.
- **O que entra em cada plano** está no objeto `PECAS` (``src/grafico.js:121``). A chave é o nome do plano. A função recebe `t`, contado a partir do corte; `m`, com as projeções; e `T`, o instante do filme.
- **Para acrescentar um letreiro:** some uma chamada na linha do plano. Exemplo: `rot(t, 1, 5, m.nv(0, .5, -9.4), 150, -120, 'Nome', ['explicação'])` mostra o texto de 1 a 5 s, preso ao nariz.
- **Discos do mapa:** `ferramentas/discos.py` gera `projeto/assets/arte/terra.png` e `lua.png`.

## Peças feitas em separado

Três peças nasceram fora do projeto principal e entraram no filme em 22/12:

| Peça | Arquivo | O que faz | Cena de teste |
|---|---|---|---|
| Bocal de peças rígidas | `src/bocal.js` | troca o bocal que deformava por 18 pétalas por anel, bielas e dois anéis. `leiBocal` diz a abertura; `bocalEm` acrescenta a demora do mecanismo; `pose` põe cada peça no lugar. O `fogo.js` dali acompanha a garganta e acende em três anéis | `bocal` |
| Superfícies móveis | `src/superficies.js` | recorta elevons, flapes, lemes, freio, flape de corpo e portas do próprio casco. `comandos(pos, t)` devolve o ângulo de cada uma a partir da trajetória | `moveis` |
| Plasma novo | `src/plasma.js` | esteira turbulenta que afunila, com dois vórtices, e um mapa de quanto o ar já correu sobre o casco, que alimenta o calor das placas | plano `terra.reentra` |

## Como criar uma cena nova

**1.** Crie `src/cenas/minha.js`. O exemplo abaixo tem tudo o que é obrigatório. Conferi que ele compila; não rodei na placa.

```js
import { suave, mist } from '../nucleo.js';
import { base, V, dirSol, aponta } from '../base.js';

export const PLANOS = {
  passa: {
    dur: 6, sol: dirSol(12, -98), E: V(20, 19, 17.5), mie: 2, ob: 1 / 90,
    imagem: { expo: .85, contraste: 1.2, satur: 1.12 },
    nv: [[1.1, 2.7, .33, 1], [3, 0, 5, 1.2], [.9, 0, 0, 1]],
    nave: (t) => V(0, 900, -150 * t),
    cam: (t, p) => ({ p: p.clone().add(V(18, 5, mist(30, 12, suave(0, 6, t)))), a: p, fov: 42 }),
  },
};

export async function cria(f) {
  const b = await base(f, { comp: { nuvens: true } }), { nuc, camera, q, nave } = b;
  b.PLANOS = PLANOS; b.plano = 'passa';
  b.preQuadro = (t) => {
    const P = b.P = PLANOS[b.plano];
    b.imagem = P.imagem; nuc.obturador = P.ob; b.verNave(); b.poeSol(P.sol, P.E, P.mie);
    q.uNv.value.fromArray(P.nv[0]); q.uNv2.value.fromArray(P.nv[1]); q.uNv3.value.fromArray(P.nv[2]);
    b.ambiente(V(0, 900, 0), b.plano);          // céu nos reflexos, uma vez por plano
  };
  b.atualiza = (t) => {
    const P = b.P, p = P.nave(t), c = P.cam(t, p);
    nave.grupo.position.copy(p); aponta(nave.grupo, V(0, 0, -1), 0); nave.grupo.updateMatrixWorld(true);
    nave.estado({ t, empuxo: .8 }); b.jatos.estado({ t, pot: .8 });
    camera.position.copy(c.p); camera.lookAt(c.a); camera.fov = c.fov; camera.updateMatrixWorld();
  };
  const antes = b.preAmostra;
  b.preAmostra = (t, i, N, n) => { antes(t, i, N, n); if (i === 0) b.sombraNave(16); b.luzesNave(); };
  return b;
}
```

**2.** Em `src/filme.js`, importe o arquivo e ponha o nome na lista `src/filme.js:16`.

**3.** Tire uma foto: `node ferramentas\foto.mjs minha 0,3,5.9 --mosaico`. Os cuidados estão em `COMO-USAR.md`.

### Regras que evitam retrabalho
- **Só funções de `t`.** Para sorteio fixo, use `semente(n)`; para tremor, `tremor(t)`.
- **Chame `nave.estado` antes de `b.jatos.estado`.** As duas gravam a cor do jato e vale a última.
- **No máximo 16 texturas por shader.** Veja a contagem em `OBSERVACOES.md`, item M1.
- **Comentário no meio de linha longa: use `/* */`.** Um `//` já engoliu o resto de uma linha e parou o projeto.
- **Perto da origem.** Acima de uns 10 km de distância, mova o mundo e não a nave, como a Lua faz.
- **Uma cena nova que use a água nova** deve ler `uNav`, não `uLava`. Veja o item A6 de `OBSERVACOES.md`.
