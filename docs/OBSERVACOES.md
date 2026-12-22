# Observações para o coordenador

O que merece atenção no filme da nave Carcará, por gravidade. Aqui só há relato: nada foi corrigido por mim.

- **Atualizado:** 21/12/2026, 22:37, depois da rodada 17, a última.
- **Frentes:** o pedido falava em quatro pastas. Às 22:11 vi que há mais três: `E:\nave-bocal` e `E:\nave-moveis` (criadas às 21:32) e `E:\nave-reentrada` (22:05). Só as acompanho a partir das 22:11.
- **Como ler:** cada item traz o lugar no código, a evidência e o efeito no filme. O que é dedução minha está marcado como *(dedução)*.
- Os caminhos sem unidade partem de `E:\nave`. Os números de linha são da versão lida; se o arquivo mudou, procure pelo trecho citado.
- A numeração não muda de uma rodada para outra. Número que falta na lista foi resolvido e está na tabela do fim. O A7 é o antigo M4, que subiu de gravidade.

## Alta

### A8. Fotos saem estragadas sem nenhum aviso, e o mesmo pode acontecer no filme
- **Desde as 22:08, em cinco pastas, há três sintomas:**
  1. **Foto preta.** A primeira foi `floresta.rio`, às 22:08:01. Das 22:09:54 às 22:11:22, tudo o que `foto.mjs` tirou saiu preto: seis rodadas do avião, duas da natureza, duas do bocal e duas dos móveis. Depois disso, mais três (`teste_11`, `so_aberto_5` e `so_recife_5`, a última às 22:19:11). Na segunda prévia do coordenador (40 a 60 s, às 22:20), os 13 quadros do mar e da barreira do som saíram sem imagem: uns na cor do fundo da página, outros totalmente brancos.
  2. **Foto errada que parece boa.** Às 22:17:19 o mesmo `floresta.rio` saiu com as árvores sem nenhuma folha, o céu sem nuvens e sem borrifo. Às 22:05, com o mesmo código, estava completo: 74% dos pontos mudaram.
  3. **A abertura sem nuvens.** Na primeira prévia do filme montado (22:17:42), o mar de nuvens sumiu dos 0,5 s aos 15,5 s. A ferramenta (`ferramentas/quadro.mjs`) não tem opção que desligue nuvens.

![O mesmo instante do rio: à esquerda às 22:05, na série; à direita às 22:17, sozinho, sem folhas e sem nuvens](imagens/obs_memoria_rio.jpg)

![Prévia das 22:18: os sete primeiros quadros deviam ter um mar de nuvens](imagens/coord_2218_animatic.jpg)

- **O que o registro diz:** nas fotos pretas, `E:\nave-aviao\tmp\q3.log` traz `THREE.WebGLRenderer: Context Lost.`, e nenhum shader compila, nem o mais simples.
- **Causa provável** *(dedução)*: falta de memória do Windows, não da placa. Às 22:12 restavam 4,3 GB dos 44,2 GB que o sistema pode reservar; às 22:19, 2,9 GB. Só o Chrome que `E:\nave-reentrada\ferramentas\quente.mjs` mantém aberto reserva 9,4 GB, e cada foto abre outro. A placa tinha folga: pico de 7,1 dos 12,3 GB, medido pelo avião. Quem usa a página já aberta (a reentrada) não teve nenhuma foto estragada.
- **A favor:** entre 22:19 e 22:22 o `quente.mjs` foi fechado e a memória livre subiu de 2,4 para 5,6 GB. Depois disso, o `recife` (22:22:24) e o próprio `rio` (22:23:55) tirados sozinhos saíram iguais aos da série: diferença máxima de 1 e de 4 em 255. As prévias do coordenador das 22:25 às 22:30 saíram todas boas.
- **O que não fecha:** dez segundos antes, às 22:22:14, o `aberto` ainda saiu preto. A primeira foto preta é 17 segundos anterior à abertura daquela página. E o registro do Windows não mostra memória esgotada nem queda do driver nas últimas três horas.
- **Por que é grave:** as ferramentas gravam a imagem e terminam com código 0. `ferramentas/foto.mjs:41` só marca erro quando a página lança exceção, e `quadro.mjs` faz igual. No render final, um trecho sem folhas ou sem nuvens passaria por todos os testes automáticos: `blackdetect` só pega o quadro preto, não o branco nem o incompleto.
- **O que reduz o risco:** fechar o `quente.mjs` antes de renderizar; tratar `Context Lost` e erro de memória do WebGL como falha; e comparar um quadro de cada plano do filme pronto com a foto aprovada daquele plano.

### A9. A trava da placa ficou presa e parou a fila por cinco minutos
- **Evidência:** `E:\nave\tmp\gpu.lock` foi criada às 22:11:24. Às 22:16:08 ela continuava lá, o processo que tirava foto naquela hora (`foto.mjs bocal … --nome m_ok`) já não existia e a placa estava ociosa. Duas fotos esperavam desde as 22:11:52 e as 22:13:10.
- **Como acabou:** as fotos voltaram às 22:16:22, antes do prazo de 10 minutos da ferramenta. Alguém deve ter apagado a trava à mão *(dedução)*.
- **Causa:** a trava só é apagada quando a ferramenta termina sozinha (`ferramentas/foto.mjs:31`). Se o processo é morto de fora, ela fica, e as outras frentes só podem removê-la depois de 10 minutos (`ferramentas/foto.mjs:30`).
- **Efeito:** todas as frentes paradas a cada foto interrompida. Guardar o número do processo na trava e conferir se ele ainda existe resolveria.

### A7. O mesmo quadro sai diferente conforme a ordem do render
- **Situação às 22:08: corrigido no código, falta a prova.** Às 22:06:45 o coordenador fez todo quadro partir do mesmo estado (`src/nucleo.js:163`) e a luz do ambiente partir sempre da mesma cor (`src/base.js:32`). Pela leitura, cobre todas as cenas da tabela abaixo. Para encerrar: fotografar `cidade.chegada`, `nuvem.abre` e `lua.tiro` no mesmo instante em duas ordens e obter diferença zero.
- **Onde:** a luz do ambiente é capturada uma vez por plano e usa o que sobrou do quadro anterior: o relógio da névoa (`uTempo`), a cor do céu (`uAmbCima`, `uAmbBaixo`) e a sombra.
- **Evidência:** comparei duas fotos da floresta no mesmo instante (3 s), tiradas em ordens diferentes às 21:31. Mudaram 8,37% dos pontos, com diferença de até 60 em 255. A natureza corrigiu às 21:35 e a diferença foi a zero. Em 4K também passou, às 21:47 (mata) e às 21:58 (mar).
- **São Paulo falha:** nas fotos das 21:58 e das 22:00, no plano `chegada`, o mesmo instante mudou em 28% dos pontos, com diferença de até 69. Os prédios inteiros clareiam ou escurecem; o céu não muda. O plano `avenida` passou.

![Diferença entre duas fotos do mesmo instante; claro é o que mudou](imagens/obs_ordem_cidade.jpg)

- **O que dependia da ordem em `E:\nave` até as 22:06:**

| Cena | Linha | Situação |
|---|---|---|
| Cidade | `src/cenas/cidade.js:39` | **confirmado em foto**; não zera nada, usa a névoa e a sombra |
| Floresta antiga | `src/cenas/floresta.js:135` | some quando a natureza entrar |
| Oceano antigo | `src/cenas/oceano.js:36` | some quando a natureza entrar |
| Barreira do som | `src/cenas/sonico.js:44` | só zera `uAmbCima` |
| Nuvens | `src/cenas/nuvem.js:60` e `src/base.js:33` | mistura metade da cor do quadro anterior, a cada quadro |
| Terra e Lua | `src/cenas/terra.js:39` e `src/cenas/lua.js:54` | dependem pouco: refazem a captura a cada quadro, mas com a cor do céu do anterior |

- **Efeito:** o HyperFrames divide o render em vários processos, cada um com o seu Chrome. O guia dele avisa que a imagem pula onde o trecho de um processo encontra o do outro. Nas nuvens, o salto apareceria em cada emenda.
- **Enquanto não houver a prova:** renderizar com `--workers 1`, de uma vez só. O teste está em `COMO-USAR.md`.

### A2. Falta juntar quatro frentes, e três delas mudam o mesmo `nave.js`
- **Já entraram em `E:\nave`:** o jato (21:13:24) e o avião (21:29:53 e, com tudo o que fez depois, 22:15:44). O avião está completo: os arquivos dele são iguais aos de lá, e o `nave.js` somou as duas versões sem perder a brasa da reentrada nem o canhão novo.
- **Como testei o resto:** mesclagem de três vias (`git merge-file -p`), só na tela, sem gravar nada, com o `nave.js` das 22:15:44.

| Frente | Partiu de | Entra inteiro | Trechos em choque |
|---|---|---|---|
| Natureza | `tmp\base-src` | `arvores.js`, `vento.js`, `borrifo.js`, `mata.js`, `oceano.js`, `cenas/floresta.js`, `cenas/oceano.js`, `ferramentas/folhagem.py` | nenhum |
| Reentrada (ainda mudando às 22:36) | `tmp\base3-src` | `plasma.js`, `cenas/terra.js`, `planeta.js` | nenhum; o `nave.js` mudou nos dois lados, mas em trechos diferentes |
| Bocal (ainda mudando às 22:31) | `tmp\base2-src` | `bocal.js`, `cenas/bocal.js`, `fogo.js`, `ferramentas/bocal.teste.mjs` | `nave.js`: 2 (importação e a lista de parâmetros de `estado`) |
| Superfícies móveis (ainda mudando às 22:36) | `tmp\base2-src` | `superficies.js`, `cenas/moveis.js`, `ferramentas/superficies.teste.mjs` | `nave.js`: 5 (importação, passe de profundidade do casco, aletas, portas do canhão e `estado`) |

- **Nunca copiar inteiro o `nave.js` de uma frente.** Os do bocal e dos móveis são anteriores às 22:01. Voltariam o canhão antigo e sumiriam a brasa da reentrada (`brasa`), a ponta metálica do nariz e o passe só de profundidade. O da reentrada também não tem os dois últimos.
- **Atenção aos móveis:** o casco agora é recortado em peças. O passe de profundidade do avião usa o casco inteiro; se ele continuar como está, vai esconder o vão das superfícies abertas *(dedução pela leitura)*. As portas do canhão também passam a ser as de `superficies.js`.
- **Natureza, o que não trazer:** `base.js`, `ceu.js`, `planeta.js`, `particulas.js`, `cenas/nuvem.js` e `cenas/terra.js` de lá são da cópia das 20:36. Voltariam as nuvens em fileiras, a emenda do satélite e o clarão da subida.
- **Ao juntar o mar novo:** ele tem um filtro para o rastro da onda curta não se repetir em cada amostra, ligado por `uPasso`. A cena do oceano preenche esse valor (`nave-natureza/src/cenas/oceano.js:45`), a da barreira do som não. Sem ele a cena funciona, mas sem o filtro.
- **Cuidado agora: a pasta da natureza pode estar com os arquivos antigos.** Para medir memória, `tmp\par.sh` troca `mata.js`, `oceano.js`, `cenas/oceano.js` e `cenas/floresta.js` pelos de `E:\nave` e devolve no fim. Aconteceu das 22:30:29 às 22:32:33 (só o mar) e de novo às 22:36:41 (os quatro). Às 22:36:52 ainda estavam trocados.
  - Durante a troca, os novos ficam em `E:\nave-natureza\tmp\guarda\`.
  - Se o processo for morto à força, a devolução pode não acontecer *(dedução)*.
  - Antes de juntar, compare `src` com `tmp\guarda`: os quatro têm de ser iguais.
- **`filme.js`:** bocal e móveis acrescentam cada um a sua cena de teste à lista. Basta somar as linhas; não são planos do filme.

### A3. A cauda da nave está aberta
- **Onde:** `src/nave.js:24` (largura do contorno) e `src/nave.js:27` (largura do corpo).
- **Evidência:** atrás de z = 11 m o corpo é mais largo que o contorno, então a casca de cima e a de baixo não se encontram. Calculei o vão com as funções do próprio código:

| z (m) | 11,2 | 11,4 | 11,6 | 11,8 | 12,0 | 12,2 |
|---|---|---|---|---|---|---|
| vão entre as cascas (cm) | 23,4 | 27,1 | 29,7 | 31,2 | 31,0 | 27,9 |

![Cauda aberta no casco novo](imagens/obs_cauda_aberta_nova.jpg)

- **Efeito:** aparece em todo plano visto por trás (`chegada`, `espelho`, `estrato`). A foto do avião das 21:48 mostra de novo (`imagens/aviao_2148_pA5.jpg`).
- **Mais uma evidência:** no quarto quadro de `imagens/bocal_2206_dia.jpg` a casca de cima (branca) e a de baixo (azul) aparecem separadas. Há também uma elipse branca solta no ar atrás da cauda, que não consegui explicar.
- **Pista:** o avião achou o mesmo defeito no nariz e o fechou às 21:50:22 com uma peça metálica. A cauda não foi mexida.

### A4. Cinco fontes exigem crédito, e a tela final não basta para todas
- **Solar System Scope** (`nuvens_8k.jpg`, em uso como mapa de nuvens): licença CC BY 4.0. Em `ferramentas/baixar.py:100` ela está no mesmo grupo dos arquivos da NASA, o que pode levar a creditar errado.
- **Sentinel-2 sem nuvens, da EOX** (Brasil e São Paulo vistos do alto): a camada usada é a de 2016, CC BY 4.0, com link. **Não troque por outro ano:** a partir de 2019 a licença proíbe uso comercial.
- **OpenStreetMap** (São Paulo inteira): licença ODbL, exige "© OpenStreetMap contributors".
- **Terrain Tiles** (relevo de São Paulo): atribuição obrigatória.
- **Música "Discovery", de Scott Buckley** (escolhida às 22:24:39): CC BY 4.0. O site do autor avisa que um robô lê a **descrição** do vídeo e reivindica direito autoral quando não acha o crédito. Ter o nome só na tela não evita isso.
- **O que falta na tela final** (`CREDITOS`, em `src/grafico.js`): o endereço da EOX, que a licença pede com link, e os órgãos americanos do relevo (USGS e NOAA). Resolva na descrição. A tela também diz "2016 e 2017"; o texto oficial dessa camada diz só 2016.
- O texto pronto para colar na descrição está no começo de `CREDITOS.md`.

### A5. A montagem nasceu às 22:16:57 e tem pontas soltas
- **O que já existe:** `src/roteiro.js` (24 cortes), `src/montagem.js`, `projeto/index.html` (30 quadros por segundo) e `ferramentas/quadro.mjs`.
- **Duração:** a linha do tempo soma **188 s**, ou 3 min 08 s. O pedido era "quase 3 minutos".
- **O fim não existe, e os créditos moram nele:** o último corte (172 a 188 s) chama `oceano.poente`. Não há esse plano em `src/cenas/oceano.js`, nem na versão da natureza. A cena para em `src/cenas/oceano.js:29`, porque o plano vem vazio.
- **Seis cortes passam do fim do plano:**

| Plano | Tempo no roteiro | Duração do plano | Passa |
|---|---|---|---|
| `terra.blecaute` | 8 s | 6 s | **2 s** |
| `terra.orbita` | 8 s | 7 s | 1 s |
| `lua.chega` | 8 s | 7,5 s | 0,5 s |
| `lua.mira` | 5 s | 4,5 s | 0,5 s |
| `lua.tiro` | 8,8 s | 8,5 s | 0,3 s |
| `lua.canhao` | 6,2 s | 6,1 s | 0,1 s |

- **Efeito** *(dedução pelo código)*: depois do fim, a câmera para e o resto continua. Vale olhar o último quadro de cada um desses cortes.
- **Falta ligar o som:** a música está baixada (`baixados\musica\discovery.mp3`, 235 s) e já aparece nos créditos, mas não há áudio em `projeto` nem marcação de áudio no `index.html` (22:34). O filme tem 188 s, então a música precisa de corte e fim.
- **Conferido:** o tiro aos 138 s e o impacto aos 140 s do roteiro batem com os instantes das cenas (`src/cenas/lua.js:32` e `src/cenas/lua.js:13`).

### A10. No mapa, a Lua some e a tela fica preta por 0,8 segundo
- **Onde:** função `mapa` de `src/grafico.js`, no cálculo de `foco`.
- **Evidência:** refiz a conta do enquadramento. Na aproximação final a Lua sai pela direita aos 118,7 s, chega a ficar 445 pontos fora da tela e só volta aos 119,5 s. A foto de 119,3 s (`fotos\g2d_119-30.png`) é preta: brilho máximo de 4 em 255.
- **Causa:** o primeiro termo de `foco` depende da escala. Quando a segunda aproximação aumenta a escala, ele volta para perto de zero, isto é, para a Terra, e puxa a câmera para longe da Lua.
- **Efeito:** um buraco preto no meio da virada da Terra para a Lua. As três mudanças seguintes do arquivo, até as 22:33:07, não mexeram nisso.

![Mapa de 112 a 120 s; o quadro 119.30 está vazio](imagens/coord_2225_g2d.jpg)

## Média

### M25. A régua de altitude anda para trás no corte dos 96 s
- **Onde:** `src/cenas/terra.js:12` e `src/cenas/terra.js:15`, lidos pela função `regua` de `src/grafico.js`, que fica na tela de 88,5 a 103,9 s.
- **Evidência:** `estrato` termina a 120,4 km e `karman` começa a 96,2 km. O ponteiro sobe até 120, cai para 96 e cruza a linha dos 100 km duas vezes: aos 95,4 s e aos 99,3 s.
- **Depois da foto:** às 22:30:50 a altura virou um número grande no alto da tela, até os 103,9 s. O salto de 120 para 96 km continua no código e agora chama mais atenção.

![Subida com a régua, antes da troca das 22:30:50](imagens/coord_2230_gC.jpg)

### M26. Dois letreiros claros sobre fundo claro
- **"Cone de vapor", aos 60,0 s:** a nave passa na frente do reflexo do sol e o texto some.
- **"Efeito solo", aos 43,5 s:** estava sobre o céu claro. Mudou de lugar às 22:28:23, agora sobre a água; falta foto.
- **Causa:** a sombra do texto (`SOMBRA`, no alto de `src/grafico.js`) não basta contra um fundo quase branco. Os letreiros de lugar não sofrem disso, porque têm um degradê escuro atrás.

![Letreiros de 43 a 79 s](imagens/coord_2228_gB.jpg)

### M27. Quatro frases da tela merecem ajuste
As contas e as fontes estão em `FISICA.md`, seção 12. As outras frases conferem, com duas simplificações anotadas lá.

| Letreiro | Problema | Evidência |
|---|---|---|
| "São Paulo, 11,4 milhões de pessoas" | número cortado, não arredondado, e já antigo | [Censo 2022](https://servicodados.ibge.gov.br/api/v3/agregados/4709/periodos/2022/variaveis/93?localidades=N6[3550308]): 11.451.999, ou 11,5 milhões. [Estimativa de 2026](https://servicodados.ibge.gov.br/api/v3/agregados/6579/periodos/-1/variaveis/9324?localidades=N6[3550308]): 11.911.337, ou 11,9 milhões |
| "um quilômetro de nuvem pesa umas 500 toneladas" | falta "cúbico" | a conta do [Serviço Geológico dos EUA](https://www.usgs.gov/media/images/how-much-does-a-cloud-weigh) é para uma nuvem de 1 km de lado |
| "o da cápsula Orion aguentou uns 2.760 °C" | esse valor é a previsão, não a medida | a NASA escreveu ["around 5,000 degrees Fahrenheit"](https://www.nasa.gov/humans-in-space/after-15-years-1000-tests-orions-heat-shield-ready-to-take-the-heat/) (2.760 °C) antes do voo. No voo com tripulação, relatou ["exceeding 4,000 degrees"](https://www.nasa.gov/missions/artemis/artemis-2/rigorous-analysis-confirms-nasas-artemis-ii-heat-shield-performance/) (acima de 2.200 °C) |
| "Meio dia depois" | lê-se como "meio-dia" | o código usa 43.200 s, isto é, 12 horas (`src/cenas/lua.js:27`). "Doze horas depois" não deixa dúvida |

### M24. No apagão do rádio a cabine fica sem peso e sem tremor
- **Situação:** corrigido em `E:\nave-reentrada` às 22:28:07, **falta juntar**. Na foto das 22:29 a capivara volta a pender e o painel marca de 3,1 a 3,8 g ([foto](imagens/reent_2229_blecaute.jpg)). Resta um número: a velocidade do painel ainda cai 240 m/s a cada segundo, o que daria 24 g, e não 3,8.
- **Onde:** `src/cenas/terra.js:39`. A linha foi escrita para o `karman`, em que o motor corta aos 2 s. Ela vale para todo plano de cabine da Terra, então passa por cima do que o `blecaute` pede (`g: 5`, `trem: 2.4`).
- **Evidência:** nas fotos das 22:04 o mostrador vai de 2,4 g (0,6 s) a 0,0 g (3,6 s), com a nave caindo pela atmosfera. Continua nas fotos da frente da reentrada, às 22:10: 0,0 g a 67,4 km e 32.861 km/h (`imagens/reent_2210_b0_28.jpg`). No mesmo intervalo o painel mostra a velocidade cair 240 m/s a cada segundo, o que daria 24 g.
- **Efeito:** no momento mais violento do voo, o tremor para e a "Força g" marca zero. Na Apollo 11 o máximo previsto era 6,12 g.

![Aos 3,6 s: aviso cortado e 0,0 g](imagens/obs_blecaute_painel.jpg)

### M22. O disco não comporta o filme em quadros soltos
- **Evidência:** cada foto 4K em PNG pesa de 13 a 19 MB. São 5.400 quadros em 3 minutos, cerca de 85 GB. Os discos usados no projeto não tinham esse espaço livre.
- **Efeito:** exportar em sequência de PNG não cabe. Renderizar direto para vídeo, com a pasta temporária em `E:`. Os comandos estão em `COMO-USAR.md`.

### M1. Três shaders estão perto do limite de 16 texturas
| Shader | Texturas | Folga |
|---|---|---|
| Mar raso antigo, em uso (`src/oceano.js`) | 15 | 1 |
| Terra vista do alto, com o plasma da reentrada (`src/planeta.js`, `src/ceu.js`, `src/plasma.js`) | 15 | 1 |
| Mar raso novo (`E:\nave-natureza\src\oceano.js`) | 13 | 3 |
| Pele nova da nave (`src/pele.js`) | 12; 13 com o mapa de calor da reentrada nova | 3 |
| Terreno da Lua (`src/lua.js`) | 9 | 7 |
| Bocal novo e mecanismos das superfícies móveis (`E:\nave-bocal\src\bocal.js`, `E:\nave-moveis\src\superficies.js`) | 4, mais as sombras e o ambiente | folgado |
| Folha e tronco novos (`E:\nave-natureza\src\mata.js`) | 7 | 9 |

- **Efeito:** a reentrada usou uma das duas vagas da Terra. Ligar a Via Láctea (`uVia`) ocupa a última. Neblina ou sombra (mais 3) já não cabem: o shader não compila.
- **Contagem:** feita lendo o código, variável por variável. Não rodei nada na placa.

### M2. A chama não ilumina a água
- **Onde:** a cor do jato (`uJatoC`) só é lida em `base.js` (nuvens), em `nave.js` (a própria nave) e em `cenas/cidade.js` (prédios). O mar e o rio novos também não a leem.
- **Evidência:** a chama passa rente à superfície e a água embaixo não muda de cor (`imagens/natureza_2150_e3f_t3.jpg`, `imagens/natureza_2146_e2o5_v0.jpg`).
- **Efeito:** a nave parece colada por cima nos planos `espelho`, `aberto` e `recife`.

### M8. A luz que volta do chão só está ligada numa cena
- **Onde:** `src/nave.js:433`, que clareia a barriga da nave com a cor do chão.
- **Evidência:** só `cenas/sonico.js` a chama. Oceano, floresta, cidade e nuvens não chamam.
- **Efeito:** a barriga continua preta sobre a cidade (`imagens/aviao_2126_par_cidade.jpg`) e sobre o mar.

### M3. Duas funções escrevem a mesma cor do jato
- **Onde:** `src/nave.js:437` (`Nave.estado`) e `src/fogo.js:96` (`Jatos.estado`).
- **Efeito:** vale a que rodar por último, e as escalas são diferentes. Se uma cena chamar as duas na ordem contrária, a luz do jato na nave, na nuvem e nos prédios muda de intensidade sem ninguém mexer nela.

### M11. Letreiros da nave encobertos
- **Matrícula nas asas ("PT-CRC"):** na asa esquerda, a primeira faixa branca cobre o "P" e o último "C" invade a faixa branca da raiz e some, branco no branco. Na asa direita, a faixa cobre o último "C". Vale para a pintura final (fotos das 21:30 e 21:47).
- **"CRC" da deriva:** a tira verde de luz passa por cima do topo das letras, só na face de fora. Continua na foto das 21:48 (`imagens/aviao_2148_pA5.jpg`).

| Asa esquerda, "C" na raiz | "C" e "P" sob a faixa | Deriva |
|---|---|---|
| ![C branco sobre faixa branca](imagens/obs_matricula_raiz.jpg) | ![Matrícula encoberta](imagens/obs_matricula.jpg) | ![Tira verde sobre o CRC](imagens/obs_crc_tira.jpg) |

### M6. A posição do sol é impossível em alguns planos
Calculei a declinação que o sol precisaria ter para estar onde a cena o coloca. Na Terra ela nunca passa de 23,44°.

| Plano | Declinação exigida | Possível? |
|---|---|---|
| `nuvem.subida`, `cidade.chegada`, `terra.karman`, `terra.estrato` | −10,9° a −12,4° | sim (fevereiro ou outubro) |
| `cidade.avenida`, `cidade.arranca` | +22,0° | sim (junho) |
| `oceano.recife` | 10° a 22° | sim |
| `terra.reentra`, `terra.blecaute` | 9,7° a 10,2° | sim (abril ou agosto) |
| `nuvem.abre`, `nuvem.cabine` | 50° a 64° | não |
| `floresta` (três planos) | 65,6° | não |
| `oceano.aberto` | 54° a 65° | não |
| `terra.orbita` | 58,3° | não |

- **Efeito:** quase ninguém nota no vídeo. O que pode incomodar é a continuidade: na `chegada` a São Paulo o sol está no rumo 262° e na `avenida`, segundos depois, em 298°, posições de épocas opostas do ano.

### M9. Memória de vídeo
- **Evidência** *(estimativa minha, pelo tamanho das imagens abertas na placa)*: fachadas de São Paulo ~1,25 GB; mapas da Terra ~2,5 GB; Lua ~1,06 GB; mais a pintura de 8K da nave e as cascas de árvore novas.
- **Medido às 22:12:** com só a cena da Terra aberta (a página do `quente.mjs`), a placa marca 6,5 GB e o Chrome reserva 9 GB da memória do Windows.
- **Efeito:** a RTX 3060 tem 12 GB. Carregar todas as cenas na mesma página pode estourar. Vale descartar uma cena antes de abrir a seguinte.

### M10. Aviso do compilador na Terra e na cidade
- **Evidência:** `X4000: use of potentially uninitialized variable (f_fundo)` na composição da Terra, e um aviso do mesmo tipo na cidade, no registro das fotos da rodada 3.
- **Efeito:** a imagem sai certa hoje, mas uma variável sem valor inicial pode virar pixel aleatório em outra placa ou outro driver.

### M18. O brilho do Sol no rio parece uma chama no painel
- **Evidência:** em `floresta.rio`, no começo do plano (1,5 a 2 s), o reflexo do Sol na água fica logo acima do projetor do visor e parece fogo saindo dele. É uma mancha branca de borda rasgada. Continua nas fotos das 21:51 e das 22:01. Aos 5 s está natural.

| 21:34 | 21:51, aos 1,5 s |
|---|---|
| ![Reflexo que parece chama](imagens/obs_rio_chama.jpg) | ![Reflexo depois da mudança](imagens/obs_rio_chama_15.jpg) |

### M7. Trocar a mata muda também São Paulo
- **Onde:** `src/cenas/cidade.js` planta as espécies 0, 1 e 2. Na mata nova esses números são dossel, paricá e, por fim, açaí e buriti.
- **Evidência:** a natureza testou a cidade às 21:25 e às 21:49 e nada quebrou (`imagens/natureza_2149_cidade.jpg`). As árvores passam bem de longe.
- **Efeito:** há palmeiras da Amazônia na Avenida Paulista. É escolha de estilo, não defeito.

### M12. Pontos claros no céu em grade
- **Evidência:** em `sub1` (4,6 s) há manchas de pontos numa grade regular. O mesmo tipo de repetição aparece nos brilhos do mar da cena sônica (`imagens/aviao_2130_som_c.jpg`, 4,3 s). Deve ser a pouca quantidade de amostras das fotos de teste *(dedução)*; vale conferir com 32.

## Baixa

- **B1. `karman` freia sem motor.** `src/cenas/terra.js:15`: depois do corte a altitude usa `−.03t²` km, o que dá 60 m/s² para baixo com 0 g no visor. Em queda livre seriam 9,5 m/s² menos o efeito da velocidade orbital, perto de 1 m/s². Trocar `.03` por `.0005` resolve sem mudar o plano.
- **B2. `estrato` sobe a 37 km/s.** `src/cenas/terra.js:12`. O comentário no código já diz que o tempo é acelerado: é licença artística, basta não mostrar velocímetro nesse plano.
- **B3. Painel chama de "Espaço" só acima de 600 km.** `src/telas.js:34`. A 400 km aparece "Termosfera", que está certo pela NOAA, mas o público espera "Espaço" depois da linha de Kármán (100 km).
- **B6. Comentário impreciso.** `src/nucleo.js:232` diz "spline monótona", mas a curva é Catmull-Rom e pode passar do valor da chave. Importa para quem anima altura perto do chão.
- **B7. Chave de cache dos materiais.** `src/sombra.js:80` identifica o shader pelo **comprimento** dos trechos, não pelo conteúdo. Dois materiais com trechos diferentes do mesmo tamanho e mesma `chave` usariam o mesmo programa.
- **B8. Trava da placa vence antes do tempo limite.** `ferramentas/foto.mjs:30` apaga a trava depois de 10 minutos, mas uma foto pode durar até 15 (`ferramentas/foto.mjs:33`). Uma foto 4K longa pode ter a placa tomada por outra frente.
- **B9. `--tela` não existe.** Está na ajuda de `ferramentas/foto.mjs:1`, sem código que a trate.
- **B10. Altura de prédio sorteada.** `ferramentas/sp.py:46`: sem dado no OpenStreetMap, a altura é escolhida ao acaso entre 4, 6 e 7,5 m, com teto de 172 m na linha seguinte. O sorteio é fixo, então não treme.
- **B11. Imagens de satélite sem receita.** As pastas `baixados\nasa\ciclone`, `baixados\nasa\noite` e `baixados\s2` foram baixadas por comando avulso. Se forem perdidas, não há script que as refaça. Os endereços estão em `CREDITOS.md`.
- **B12. Cratera mais funda que o letreiro.** A cratera em 3D tem 5,8 km do fundo à borda, e o texto na tela diz "4,4 km de fundo". O texto está certo: é o que a lei de Pike dá para 120 km de diâmetro ([equação 2 deste artigo](https://arxiv.org/pdf/2103.00291)). O modelo passa disso em 30%.
- **B13. Fundo do igapó roxo e liso.** Em `floresta.dossel`, entre as copas, o chão alagado aparece como uma cor chapada, sem reflexo (`imagens/obs_igapo_roxo.jpg`).
- **B15. Nome popular da nuvem.** O comentário de `sonico.js` chama a nuvem de condensação de "Prandtl–Glauert". O nome é popular, mas a física é a queda de temperatura do ar que se expande (ver `FISICA.md`). Não use esse nome numa legenda.
- **B16. Pluma no vácuo com grãos.** Vista de perto, às 21:13, ela mostrava bolas roxas (`imagens/obs_pluma_vacuo.jpg`). Em `lua.chega` está lisa. Vale olhar de novo se algum plano chegar perto do bocal no espaço.
- **B17. Dois detalhes no painel da cabine.** O número da "Força g" fica cortado pelo console da direita e o rótulo "Troposfera" é riscado pela linha do indicador (`imagens/aviao_2138_cabine_p.jpg`).
- **B20. O vento da brasa é fixo no casco.** `src/nave.js:349` supõe sempre 38° de ataque. Se o ângulo do plano mudar, o calor aparece no lugar errado.
- **B21. Portas do canhão lisas.** Aos 0,95 s de `lua.canhao`, as portas abertas são chapas cinza-claras sem a pintura quadriculada da barriga, e chamam mais atenção que o canhão (`imagens/coord_2207_can8_095.jpg`). *(opinião visual)* As portas de `nave-moveis` já têm nervuras e borda vermelha (`imagens/moveis_2233_lua_canhao.jpg`); falta juntar.
- **M17. Tamanho da cratera.** Melhorou muito às 21:54, com degraus na parede e rachaduras de vários tamanhos (`imagens/coord_2154_cratv5_t3.jpg`). O pico central ainda lembra maquete. *(opinião visual)*
- **B22. Só um dos três pesos da fonte é carregado antes do primeiro quadro.** `src/montagem.js:8` espera o Barlow 500; o 600 e o 700, usados nos títulos e nos números, só são pedidos quando aparecem. O primeiro quadro de cada um pode sair sem o texto ou com outra letra. Desde as 22:33:07 a régua também mede a largura do número com o peso 600 *(dedução pelo código; nas prévias não vi acontecer)*.

## Resolvidos durante a observação

| Hora | O que era | Quem resolveu |
|---|---|---|
| 20:43 | O jato trabalhava sobre uma cópia antiga da base | jato |
| 20:47 | Um comentário `//` engoliu o resto da linha 20 de `base.js` e a foto falhava | coordenador, em 3 s |
| 20:48 | Nuvens em fileiras e emenda do satélite na estratosfera | coordenador |
| 20:57 | A pluma nova sumia na estratosfera | jato |
| 20:58 | Folhas cortadas na prancha | natureza |
| 21:00 | Clarão dos motores lavava a subida por mais de 3 s | coordenador |
| 21:06 | Texto da deriva saiu espelhado ao trocar a pele | avião, em 2 min |
| 21:18 | Barriga da nave ficava laranja ao disparar o canhão | coordenador, em 5 min |
| 21:28 | Gás dos jatos de controle parecia discos com borda | coordenador |
| 21:29 | A nave sumia no escuro em `lua.chega`; a câmera foi para o lado iluminado | coordenador |
| 21:29 | `nave.js` mudava em duas frentes (antigo A1): 2 conflitos, os dois resolvidos somando as versões | coordenador |
| 21:29 | "42 Nm" virou "42 N·m" (antigo B4) | avião |
| 21:35 | Floresta e oceano novos mudavam conforme a ordem dos quadros (parte do A7) | natureza |
| 21:36 | Feixe do canhão saía torto em relação ao cano ([antes](imagens/obs_feixe_torto.jpg), [depois](imagens/coord_2136_can3_t474.jpg)) | coordenador |
| 21:36 | Riscos fortes no vidro lateral da cabine contra o sol (antigo M14) | avião |
| 21:40 | A barreira do som quebraria com o mar novo (antigo A6): a natureza criou `uLava` e `uLavaDir` no mar dela. Falta foto da cena com ele | natureza |
| 21:45 | Faixas horizontais largas no céu no clarão do disparo novo | coordenador, em 1 min |
| 21:46 | Espuma do mar novo em manchas chapadas (antigo M19) ([antes](imagens/obs_mar_espuma.jpg), [depois](imagens/natureza_2146_e2o5.jpg)) | natureza |
| 21:47 | O jato de controle parecia um holofote no começo de `lua.canhao` ([foto](imagens/obs_rcs_holofote.jpg)). Ficou menor e mais fraco ([depois](imagens/coord_2207_can8_315.jpg)) | coordenador |
| 21:50 | O nariz tinha um vão entre as cascas, como a cauda ([antes](imagens/aviao_2149_nariz_aberto.jpg), [depois](imagens/aviao_2150_pB0.jpg)) | avião |
| 21:50 | O borrifo no rio parecia algodão (antigo M21) ([antes](imagens/natureza_2142_f15_v2.jpg), [depois](imagens/natureza_2150_e3f_t3.jpg)) | natureza |
| 21:55 | Rebites tortos na junta entre o motor e a asa ([foto](imagens/aviao_2155_emendas.jpg)) | avião |
| 22:00 | A reentrada saiu clara demais na primeira foto ([antes](imagens/coord_2159_ree1_mosaico.jpg), [depois](imagens/coord_2202_ree3_mosaico.jpg)) | coordenador, em 1 min |
| 22:01 | O calor no casco era um laranja chapado (antigo B14). Agora depende do ângulo do vento | coordenador |
| 22:00 | Trama de pontos na turbina girando ([antes](imagens/aviao_2154_motD.jpg), [depois](imagens/aviao_2205_motF.jpg)) | avião |
| 22:02 | O texto das fitas do Bonfim estava de cabeça para baixo ([antes](imagens/aviao_2202_fita.jpg), [depois](imagens/aviao_2206_fita.jpg)) | avião |
| 22:06 | A cabine nas nuvens marcava de −3 a +5,3 g (antigo M15). Pela conta com o trajeto novo, vai de 0,2 a 1,8 g; falta foto | coordenador |
| 22:06 | O plasma e as faíscas do tiro acompanhavam o recuo do cano (antigo M23). Agora partem da posição que a boca tinha no disparo; falta foto | coordenador |
| 22:06 | O tremor na Lua eram anéis brancos iguais, como água (antigo B18). Virou uma onda só ([antes](imagens/coord_2150_tiro6_t16.jpg), [depois](imagens/coord_2206_tiro7_18.jpg)) | coordenador |
| 22:08 | A Terra saía cortada na borda de cima no fim de `lua.cratera` (antigo B19) ([antes](imagens/coord_2154_cratv5_t75.jpg), [depois](imagens/coord_2208_cratv6_76.jpg)) | coordenador |
| 22:15 | "Alvo travado" e "Sem sinal de rádio" saíam cortados na borda do visor (antigo M16) ([antes](imagens/obs_visor_cortado.jpg)). O texto subiu em `src/telas.js:92`; falta foto | coordenador |
| 22:15 | O avião tinha andado muito depois da primeira junção (parte do antigo A2). Entrou tudo | coordenador |
| 22:16 | Os planos do oceano não tinham duração (antigo M5). O roteiro agora dá 8 s a cada um | coordenador |
| 22:16 | Turbina e grão supõem 30 quadros por segundo (antigo M20). O filme foi definido em 30 (`projeto/index.html`) | coordenador |
| 22:24 | O mapa de 112 a 120 s estava em branco (parte do A5) | coordenador |
| 22:28 | Na cabine, "Visor" e "Capivara" saíam um por cima do outro ([foto](imagens/coord_2226_gA.jpg), quadro 013.50). Agora entram um de cada vez; falta foto | coordenador |
| 22:28 | A última linha dos créditos, com o site do músico, saía cortada embaixo ([foto](imagens/coord_2225_g2d.jpg), quadro 180.00). Subiu de y = 1078 para 976, numa tela de 1080 | coordenador |
| 22:28 | A fila de trinta Terras passava por cima da Lua. Com o espaço refeito, a última encosta nela | coordenador |
| 22:30 | "MASP" e "Modo foguete" saíam pela borda de baixo ([foto](imagens/coord_2230_gC.jpg)). Mudaram de lugar; falta foto | coordenador |
| 22:30 | Perto do ponteiro da régua, o nome da marca apagava, inclusive "linha de Kármán" na hora de cruzá-la | coordenador |

## Conferido e aprovado

- **Determinismo por sorteio ou relógio:** não há `Math.random`, `Date.now`, `performance.now`, `requestAnimationFrame` nem temporizador nos `src` das sete pastas (busca repetida às 22:34). O problema que existe é outro, o do A7.
- **Teste de contas do voo:** rodei `ferramentas/voo.teste.mjs`, que não usa a placa, e passou (22:34).
- **Testes do bocal e das superfícies móveis:** rodei `bocal.teste.mjs` e `superficies.teste.mjs` às 22:13 e de novo às 22:34, também sem a placa. Os dois passaram, inclusive a parte que confere se o resultado depende da ordem dos quadros.
- **Horizonte da cabine:** a 102,6 km a depressão calculada é 10,2° e o visor mostra o horizonte no lugar certo.
- **Terra vista da Lua:** com o Sol onde a cena o coloca, a Terra apareceria 89% a 92% iluminada. É o que as fotos mostram.
- **Curva de 6 g:** a 265 m/s com raio de 1.211 m, a conta dá 5,99 g.
- **Velocidade no visor da Lua:** 5.904 km/h, contra 5.947 km/h da órbita circular a 58 km. Confere.
- **Gotas de metal do tiro:** o resfriamento por radiação e a cor pela lei de Planck batem com a conta feita à parte (ver `FISICA.md`).
- **Constantes físicas:** atmosfera, massa de ar e espectro das ondas batem com as fontes (ver `FISICA.md`).
