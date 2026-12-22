# Diário de produção — Carcará

Linha do tempo do filme, de 21/12/2026. Os horários até 20:41 foram reconstituídos pelas datas dos arquivos e pelo registro do coordenador. A partir de 20:42, cada rodada foi observada ao vivo, comparando as quatro pastas com a cópia de partida `E:\nave\tmp\base-src`.

**Como ler.** Tudo aqui foi visto em arquivo ou em imagem. O que é conclusão minha está marcado com *(dedução)*. As cópias dos arquivos alterados em cada rodada estão em `docs\rodadas\rNN\`.

| Frente | Pasta | O que faz |
|---|---|---|
| Coordenador | `E:\nave` | céu, nuvens, planeta, câmeras, Lua, montagem e som |
| Jato | `E:\nave-jato` | fogo dos motores e bocal |
| Avião | `E:\nave-aviao` | textura fina, turbinas, cabine e barreira do som |
| Natureza | `E:\nave-natureza` | vegetação, água e vento |

---

## Antes da observação (18:03 a 20:41)

### 18:03 a 18:34 — projeto, dados e nuvens
- **18:03** — projeto criado, com three.js 0.188 e o programa de fotos `ferramentas\foto.mjs`.
- **18:11 a 18:34** — descarga dos dados: modelos e texturas (Poly Haven e ambientCG), mapas da NASA, relevo e OpenStreetMap de São Paulo.
- **18:22** — primeiro mar de nuvens.
- **18:31 a 18:34** — nave montada e fotografada no estúdio.

| Nuvens, 18:23 | Nave no estúdio, 18:51 |
|---|---|
| ![Mar de nuvens](imagens/coord_1823_nuvens.jpg) | ![Nave no estúdio](imagens/coord_1851_nave_estudio.jpg) |

### 18:37 a 19:05 — oceano, voo nas nuvens e cabine
- **18:37 a 18:43** — oceano com ondas calculadas por FFT.
- **18:51 a 18:58** — a nave entra no mar de nuvens e abre um sulco.
- **19:00 a 19:05** — cabine com telas vivas, visor e a capivara pendurada, que mostra a gravidade.

| Oceano, 18:43 | Nave nas nuvens, 18:58 | Cabine, 19:03 |
|---|---|---|
| ![Oceano](imagens/coord_1843_oceano.jpg) | ![Nave nas nuvens](imagens/coord_1858_nave_nas_nuvens.jpg) | ![Cabine](imagens/coord_1903_cabine.jpg) |

### 19:45 a 20:28 — mata e São Paulo
- **19:45 a 19:55** — sombras em três níveis de distância e mata à beira do rio.
- **19:56 a 20:16** — São Paulo a partir do OpenStreetMap, em cinco versões (`cid1` a `cid5`).
- **20:26 a 20:28** — primeiras fotos em 4K: avenida Paulista e recife com 32 amostras por quadro, rio com 24.

| Mata, 19:55 | Arrancada no MASP, 20:16 | Paulista da cabine, 20:27 |
|---|---|---|
| ![Mata](imagens/coord_1955_mata.jpg) | ![Arrancada](imagens/coord_2016_arrancada_masp.jpg) | ![Paulista](imagens/coord_2027_paulista_da_cabine.jpg) |

| Recife, 20:27 | Rio da cabine, 20:28 |
|---|---|
| ![Recife](imagens/coord_2027_recife.jpg) | ![Rio](imagens/coord_2028_rio_da_cabine.jpg) |

### 20:17 a 20:41 — planeta visto do alto
- **20:17** — o endereço antigo do mapa de nuvens da NASA respondeu "não encontrado" (404). O coordenador passou a usar fotografia real de satélite.
- **20:19** — escolheu a passagem do satélite Suomi NPP de 16/06/2023, com um ciclone no litoral sul do Brasil.
- **20:31 a 20:37** — primeira imagem do planeta. As nuvens saíram com cara de espinhos; a máscara de cobertura foi refeita e São Paulo ganhou imagem de 10 m por ponto.
- **20:38** — criadas as cópias de trabalho do avião e da natureza. A do jato já existia.
- **20:40** — luzes das cidades à noite.

| Planeta, 20:32 | Planeta, 20:37 |
|---|---|
| ![Planeta 1](imagens/coord_2032_planeta_1.jpg) | ![Planeta 2](imagens/coord_2037_planeta_2.jpg) |

---

## Rodada 1 — 20:42

**Coordenador.** Criou `src/cenas/terra.js` com três planos: `estrato` (sobe de 10 a 120 km), `karman` (cruza os 100 km dentro da cabine) e `orbita` (400 km, lado noturno). Nas primeiras fotos havia três defeitos visíveis:
- o tapete de nuvens repetia o mesmo desenho em fileiras;
- aparecia a emenda reta entre duas passagens do satélite;
- o gás dos jatos de controle parecia couve-flor.

| Estratosfera, 20:44 | Órbita, 20:45 |
|---|---|
| ![Estratosfera](imagens/coord_2044_estratosfera.jpg) | ![Órbita](imagens/coord_2045_orbita.jpg) |

**Jato.** Trabalhava desde 20:17 sobre uma cópia antiga da base e a sincronizou às 20:43. Trocou o fogo antigo, uma fila de bolhas rosadas iguais, por um escoamento calculado: células de choque que encurtam e somem, borda turbulenta e ar que treme atrás do motor.

| Antes, 20:17 | Primeiros testes, 20:26 |
|---|---|
| ![Jato antigo de dia](imagens/jato_2017_antes_dia.jpg) | ![Jato novo, teste a5](imagens/jato_2026_a5.jpg) |

| Antes, à noite, 20:17 | Teste de dia e de noite, 20:33 |
|---|---|
| ![Jato antigo à noite](imagens/jato_2017_antes_noite.jpg) | ![Jato novo, teste a9](imagens/jato_2033_a9.jpg) |

**Avião e natureza.** Só tiraram fotos de referência ("antes").

| Avião, vista geral | Mata | Oceano |
|---|---|---|
| ![Avião antes](imagens/aviao_2044_antes.jpg) | ![Mata antes](imagens/natureza_2040_antes_mata.jpg) | ![Oceano antes](imagens/natureza_2041_antes_oceano.jpg) |

---

## Rodada 2 — 20:47

**Coordenador.** Atacou os três defeitos da rodada 1:
- o desenho das nuvens passou a ser entortado por uma função chamada `torce` (`src/planeta.js:25`), para as células não formarem fileiras;
- o detalhe fino some com a distância, entre 26 e 45 km, porque ali ele só virava ruído;
- as partículas de gás ganharam a opção `liso` (`src/particulas.js:35`), uma mancha de borda suave no lugar da textura de fumaça.

Às 20:47:28 uma foto falhou com `Cannot read properties of undefined (reading 'uNv')`. Causa: um comentário `//` no meio da linha 20 de `base.js` engoliu o resto da linha. Corrigido três segundos depois, com `/* */`.

**Jato.** O bocal ganhou fundo de verdade: anéis em brasa, tubo, palhetas e cone central.

| Bocal antes | Bocal depois, 20:46 |
|---|---|
| ![Bocal antes](imagens/jato_2046_bocal_antes.jpg) | ![Bocal depois](imagens/jato_2046_bocal_depois.jpg) |

**Avião.** Tirou fotos de perto da pintura atual, para comparar depois.

![Closes da pintura antes](imagens/aviao_2046_antes_closes.jpg)

**Natureza.** Montou uma prancha com 16 folhas tiradas de fotos e desenhos. Na primeira versão havia folíolos cortados e uma folha de embaúba com falhas horizontais.

---

## Rodada 3 — 20:53

**Coordenador.** As nuvens da estratosfera deixaram de se repetir e a emenda do satélite saiu do quadro. O plano `karman` ganhou câmera, telas e força g: 2,4 g com motor e 0 g depois do corte, quando a capivara passa a boiar.

| Estratosfera, 20:48 | Linha de Kármán, 20:52 | Órbita, 20:51 |
|---|---|---|
| ![Estratosfera corrigida](imagens/coord_2048_estratosfera.jpg) | ![Kármán](imagens/coord_2052_karman.jpg) | ![Órbita](imagens/coord_2051_orbita.jpg) |

Surgiu também o plano `subida` (`src/cenas/nuvem.js:37`), a saída da tempestade. No primeiro teste o clarão dos motores lavou a imagem por mais de três segundos.

**Jato.** Testou o fogo novo nas cenas do filme: cidade e rio.

| Cidade, 20:52 | Rio, 20:53 |
|---|---|
| ![Jato na cidade](imagens/jato_2052_cidade.jpg) | ![Jato no rio](imagens/jato_2053_floresta.jpg) |

**Avião.** Nasceu `src\pele.js`: juntas, rebites e parafusos guardados como vetores, para continuarem nítidos a 1 m de distância em 4K. Ainda não estava ligado à nave.

**Natureza.** Nasceu `src\vento.js`: um vento único para árvores, água e neblina, com rajadas que viajam.

---

## Rodada 4 — 21:00

**Coordenador.** Corrigiu a subida pela tempestade em cinco tentativas (`sub2` a `sub6`):
- a luz do motor dentro da nuvem caiu para menos de 1% do valor padrão (`luz: .007`);
- a nuvem ganhou bolsões e fiapos por dentro (`uMiolo`, `src/ceu.js:116`);
- a posição das luzes na nuvem passou a considerar a curvatura da Terra (`src/base.js:42`). Sem isso, longe da origem elas acendiam na altitude errada *(dedução a partir do comentário no código)*.

| Primeiro teste, 20:51 | Corrigido, 21:00 |
|---|---|
| ![Subida estourada](imagens/coord_2051_subida.jpg) | ![Subida corrigida](imagens/coord_2100_subida.jpg) |

**Jato.** Na estratosfera a pluma nova quase desaparecia. Ganhou um reforço que cresce com a altitude, tratado no código como "exposição da câmera". Testou três versões da cor em modo foguete *(dedução a partir da foto)*.

| Pluma sumindo, 20:56 | Variantes, 20:57 |
|---|---|
| ![Pluma fraca](imagens/jato_2056_terra.jpg) | ![Variantes](imagens/jato_2057_variantes.jpg) |

**Natureza.** Refez a prancha de folhas às 20:58, sem os cortes, e criou `src\arvores.js`: árvores geradas em metros, com 16 espécies ou formas, de capim a uma emergente de 42 m. Baixou duas cascas de árvore do Poly Haven.

| Folhas, 20:46 | Folhas, 20:58 |
|---|---|
| ![Prancha com cortes](imagens/natureza_2046_atlas_folhas.jpg) | ![Prancha refeita](imagens/natureza_2058_atlas_folhas.jpg) |

---

## Rodada 5 — 21:06

**Coordenador.** Terminou a subida pela tempestade: a cor, quase apagada dentro da nuvem, volta quando a nave sai para a luz (`src/cenas/nuvem.js`, 21:02). Em seguida criou a Lua: `src/lua.js` às 21:09 e a primeira foto às 21:11. O manto de poeira jogado pelo impacto ainda saiu branco estourado, com cara de gesso.

![Primeira foto da Lua, 21:11](imagens/coord_2111_lua1.jpg)

**Jato.** Últimos acertos: o tremor do ar atrás do motor passou a depender da raiz da pressão, e o reforço de brilho em grande altitude mudou de curva. Às 21:10 montou a prancha de antes e depois; às 21:11 testou o fogo sobre a Lua, copiada do coordenador, e parou de mexer nos arquivos.

![Fogo antigo e fogo novo, lado a lado](imagens/jato_2110_antes_depois_bancada.jpg)

**Avião.** Ligou a pele nova à nave. O casco passou a ser montado em três trechos porque, segundo o comentário no código, com colunas soltas as paredes íngremes serrilhavam. Vieram junto a bolha da cabine, rótulos técnicos, lascas na pintura e telhas térmicas na barriga. Às 21:04 os textos da deriva saíram espelhados; às 21:06 estavam certos.

| Pele nova de perto, 21:04 | Texto da deriva: certo, espelhado, corrigido |
|---|---|
| ![Pele nova](imagens/aviao_2104_pele_closes.jpg) | ![Deriva](imagens/obs_deriva_espelhada.jpg) |

Às 21:11 nasceu `src\turbina.js`, com ventoinha de 24 pás e borrão de rotação calculado.

![Entrada do motor, 21:11](imagens/aviao_2111_motor.jpg)

**Natureza.** Reescreveu a mata (`mata.js`, `cenas/floresta.js`): quatro níveis de detalhe conforme a distância, mata alagada, cipós, raízes e clareiras, tudo movido pelo mesmo vento.

| Mata antes, 20:40 | Mata nova, 21:06 |
|---|---|
| ![Mata antes](imagens/natureza_2040_antes_mata.jpg) | ![Mata nova](imagens/natureza_2106_dossel.jpg) |

---

## Rodada 6 — 21:13

**Coordenador.** Às 21:13:24 trouxe o fogo novo do jato (`fogo.js` e `nave.js`). Comparei os arquivos: ficaram idênticos aos da frente. No mesmo minuto fez os planos do canhão e do tiro, com o impacto acelerado 60 vezes. A primeira versão tinha dois defeitos visíveis: a barriga inteira ficava laranja ao disparar e a chama no vácuo aparecia em bolas roxas.

| Tiro, 21:13 | Defeito: casco laranja |
|---|---|
| ![Tiro](imagens/coord_2113_tiro2.jpg) | ![Casco laranja](imagens/obs_casco_laranja.jpg) |

**Avião.** Criou `src\voo.js`: atmosfera padrão de 1976, inclinação da nave tirada da própria trajetória e força do estampido sônico. Criou também `ferramentas\voo.teste.mjs`, que confere essas contas sem usar a placa. Rodei o teste e ele passou.

**Natureza.** Trocou o mar. As ondas agora seguem o espectro de Elfouhaily, com fundo raso, espuma ligada ao vento e esteira da nave.

| Mar antes, 20:41 | Mar novo, 21:14 |
|---|---|
| ![Mar antes](imagens/natureza_2041_antes_oceano.jpg) | ![Mar novo](imagens/natureza_2114_oceano_a.jpg) |

---

## Rodada 7 — 21:24

**Coordenador.** Corrigiu o casco laranja às 21:18 e refez o clarão do impacto: no lugar de um anel, uma bola de vapor; no lugar de um projétil, um feixe azul. Depois criou os planos `chega` (queda, giro de 180° e freada), `mira` (o visor trava o alvo) e `cratera` (sobrevoo do piso derretido, 12 horas depois).

| Tiro corrigido, 21:19 | Canhão, 21:19 |
|---|---|
| ![Tiro corrigido](imagens/coord_2119_tiro4.jpg) | ![Canhão](imagens/coord_2119_canhao2.jpg) |

| Mira, 21:23 | Cratera, primeira versão, 21:24 |
|---|---|
| ![Mira](imagens/coord_2123_mira1.jpg) | ![Cratera](imagens/coord_2124_cratera1.jpg) |

Na primeira versão de `chega` a nave quase sumia contra o céu preto.

**Avião.** A nave ganhou uma luz que volta do chão para a barriga (`solo`, em `nave.js`). Nasceu a barreira do som: `src\sonico.js` e `src\cenas\sonico.js`. Entre 21:18 e 21:20 tirou uma série de fotos de "antes" em seis cenas, para comparar.

**Natureza.** Acertou árvores, borrifo, mata e mar às 21:21 e testou de novo. O espelho d'água ficou bom; a espuma do mar ainda saía em manchas brancas chapadas.

| Espelho d'água, 21:24 | Mar aberto, 21:24 |
|---|---|
| ![Espelho d'água](imagens/natureza_2124_n5_b.jpg) | ![Espuma chapada](imagens/natureza_2124_o4_b.jpg) |

---

## Rodada 8 — 21:29

**Coordenador.** Três mudanças, todas às 21:28:18:
- **Câmera de `chega`** passou para o lado iluminado e a nave deixou de sumir;
- **jatos de controle** trocaram as partículas por cones de gás lisos, em `src/base.js`;
- **feixe do canhão** foi redesenhado (`Tracos`, agora em `src/particulas.js`). Às 21:19 ele saía torto em relação ao cano. Não vi foto nova desse plano.

| Chegada, 21:23 | Chegada, 21:29 |
|---|---|
| ![Chegada antes](imagens/coord_2123_chegada_lua.jpg) | ![Chegada depois](imagens/coord_2129_chegada3.jpg) |

A cratera ganhou crosta escura e degraus menos regulares na parede.

![Cratera, 21:28](imagens/coord_2128_cratera3.jpg)

**Junção do avião.** Às 21:29:53 o coordenador trouxe a nave nova, a pele, a turbina, o voo e a barreira do som. Havia dois trechos em conflito com o jato, no material de metal e no bocal; ele somou as duas versões nos dois. As fotos das 21:30 e 21:31 saíram boas.

| Estratosfera com a nave nova, 21:30 | Chegada à Lua com a nave nova, 21:31 |
|---|---|
| ![Junção 1](imagens/coord_2130_junta1.jpg) | ![Junção 2](imagens/coord_2131_junta2.jpg) |

**Avião.** Publicou os pares de antes e depois e três versões da barreira do som em quatro minutos. Na primeira, a nuvem de baixo parecia uma lâmina solta. Na segunda, o borrifo levantado pelo choque virou uma massa de algodão. Na terceira, a nuvem ficou simétrica e o borrifo, discreto.

| Recife: antes (em cima) e depois | Cabine: antes (em cima) e depois |
|---|---|
| ![Par recife](imagens/aviao_2126_par_recife.jpg) | ![Par cabine](imagens/aviao_2126_par_cabine.jpg) |

| Som, versão 1, 21:27 | Versão 2, 21:29 | Versão 3, 21:30 |
|---|---|---|
| ![Som 1](imagens/aviao_2127_som_a.jpg) | ![Som 2](imagens/aviao_2129_som_b.jpg) | ![Som 3](imagens/aviao_2130_som_c.jpg) |

Fez também a curva de 6 g, com vapor sobre as asas e riscos nas pontas. Às 21:31 começou a mexer na cabine e nas telas: o painel passou a mostrar o número de Mach.

![Curva de 6 g, 21:29](imagens/aviao_2129_curva_a.jpg)

**Natureza.** A espuma do mar melhorou. Testou a mata nova em São Paulo sem quebrar nada, e refez o contorno dos tufos de folha, que pareciam guarda-chuvas vistos de perto.

| Mar aberto, 21:27 | Recife, 21:27 |
|---|---|
| ![Mar aberto](imagens/natureza_2127_o5_a.jpg) | ![Recife](imagens/natureza_2127_o5_b.jpg) |

| Copas de perto, 21:28 | Copas de perto, 21:30 |
|---|---|
| ![Copas redondas](imagens/natureza_2128_k3_a.jpg) | ![Copas irregulares](imagens/natureza_2130_k4_a.jpg) |

![Mata nova em 4K, 21:30](imagens/natureza_2130_k4_c.jpg)

**Jato.** Sem mudança desde 21:11:43.

---

## Rodada 9 — 21:40

**Coordenador.** A foto das 21:36 confirma o conserto do feixe: agora ele sai no rumo do cano.

| Feixe torto, 21:19 | Feixe alinhado, 21:36 |
|---|---|
| ![Feixe torto](imagens/obs_feixe_torto.jpg) | ![Feixe alinhado](imagens/coord_2136_can3_t474.jpg) |

Mesmo assim ele decidiu refazer tudo. Às 21:40 o canhão ganhou um arquivo próprio, `src\canhao.js`: treze bobinas de cobre num carro que recua 52 cm ao disparar, berço com freio de recuo e bobinas que ficam em brasa e esfriam. Antes era um par de trilhos dentro de `nave.js`. Às 21:43 nasceu `src\tiro.js`: no lugar do feixe reto, um fio de plasma que se torce e se rompe, gás saindo em cone e gotas de metal que perdem brilho ao esfriar. Ainda sem foto.

**Avião.** A cabine foi refeita: couro com grão e costura afundada, tinta gasta nas quinas, marcas de dedo nas telas, riscos finos no vidro que só acendem em volta do Sol e o painel refletido na janela. Na primeira versão as lascas da moldura estavam fortes demais; dois minutos depois ficaram discretas.

| Cabine, 21:34 | Cabine, 21:36 |
|---|---|
| ![Lascas fortes](imagens/aviao_2134_cabine_b.jpg) | ![Lascas discretas](imagens/aviao_2136_cabine_c.jpg) |

![Painel de perto, 21:38](imagens/aviao_2138_cabine_p.jpg)

Fechou também as comparações da nave inteira. Os rebites grandes e iguais deram lugar a chapas finas, com desgaste na borda da deriva e turbina de verdade na entrada de ar.

| Antes | Depois |
|---|---|
| ![Nave antes](imagens/aviao_2140_nave_antes.jpg) | ![Nave depois](imagens/aviao_2141_nave_depois.jpg) |
| ![Deriva antes](imagens/aviao_2138_antes_e8.jpg) | ![Deriva depois](imagens/aviao_2138_depois_e8.jpg) |

Na barreira do som, os choques do nariz e da cauda aparecem como duas linhas finas até a água. O borrifo tinha virado manchas marrons às 21:35; às 21:36:30 ele o trocou por gotas menores e mais transparentes. Às 21:42:18 acrescentou um passe que evita sombrear o que o casco esconde, para ganhar velocidade *(dedução pelo comentário no código)*.

![Barreira do som, 21:35](imagens/aviao_2135_som_d.jpg)

Por fim, testou se o mesmo instante sai igual sozinho e no meio de outros. Comparei as duas fotos: idênticas.

**Natureza.** Entre 21:31 e 21:36 caçou um defeito difícil de ver: o mesmo instante da floresta saía diferente conforme a ordem das fotos. Medi nas fotos dela:

| Mesmo instante (3 s), tirado em ordens diferentes | Diferença média | Pixels que mudaram |
|---|---|---|
| Antes, 21:31 | 1,47 em 255 | 8,4% |
| Depois, 21:35 | 0 | 0% |

A causa: o céu refletido era capturado no estado em que o quadro anterior tinha parado. Agora ela sempre parte do mesmo estado. As cenas do coordenador ainda têm esse risco (item A7 de `OBSERVACOES.md`).

Às 21:40:45 ela fez o mar novo aceitar os nomes antigos que a barreira do som usa. Era o que impedia juntar as duas frentes. O vento da floresta subiu de 5 para 7 m/s, e às 21:42 saíram as fotos finais.

| Floresta, 21:42 | Rio, 21:42 |
|---|---|
| ![Floresta](imagens/natureza_2142_f15_v0.jpg) | ![Rio](imagens/natureza_2142_f15_v2.jpg) |

| Mar aberto, 21:42 | Recife, 21:42 |
|---|---|
| ![Mar aberto](imagens/natureza_2142_o15_v0.jpg) | ![Recife](imagens/natureza_2142_o15_v1.jpg) |

![Nave passando rente às copas, 21:37](imagens/natureza_2137_sp.jpg)

**Jato.** Sem mudança desde 21:11:43.

---

## Rodada 10 — 21:47

**Coordenador.** Saíram as primeiras fotos do canhão novo. A câmera passa por baixo da nave e termina olhando ao longo do cano, com a Lua à frente. O cano sai dobrado da barriga e se estica em telescópio. As bobinas acendem da culatra para a boca, e o disparo vem aos 5 s: clarão branco, gás violeta e um fio laranja que se rompe em faíscas.

| 2,6 s: canhão fora | 4,9 s: bobinas acesas |
|---|---|
| ![Canhão fora](imagens/coord_2147_can6_t26.jpg) | ![Bobinas acesas](imagens/coord_2147_can6_t49.jpg) |

| 5,03 s: disparo | 5,7 s: o fio se rompe |
|---|---|
| ![Disparo](imagens/coord_2147_can6_t503.jpg) | ![Fio rompido](imagens/coord_2147_can6_t57.jpg) |

O plano do canhão passou de 4,75 para 6,1 s, e o do tiro encolheu de 10 para 8,5 s.

A mesma leva mostrou um defeito: aos 0,3 s, o jatinho que gira a nave parecia um holofote. Às 21:47:55 e às 21:50:09 ele o deixou menor e mais fraco. Ainda sem foto do resultado.

![Jatinho parecendo holofote](imagens/obs_rcs_holofote.jpg)

Às 21:48:48 a nuvem do impacto virou línguas de vapor incandescente e ganhou uma onda que corre pelo chão a 3,4 km/s, mostrada 60 vezes mais rápido. Às 21:50 o vapor passou a sumir mais cedo, para sobrar a cortina de rocha.

| 1,6 s: vapor e onda no chão | 2,5 s: sobra a rocha |
|---|---|
| ![Vapor e onda](imagens/coord_2150_tiro6_t16.jpg) | ![Cortina de rocha](imagens/coord_2150_tiro6_t25.jpg) |

**Avião.** Entre 21:42 e 21:45 cuidou da velocidade: juntou peças que eram desenhadas uma a uma e simplificou a leitura da sujeira, que custava 6 ms por amostra em 4K segundo o comentário do código. Depois voltou à pele: chapas trocadas, escorridos mais fortes e rebites que aparecem de mais longe.

Às 21:49 fotografou de perto um vão na ponta do nariz. Às 21:50:22 uma ponta de metal o fechou. Entraram também tomadas de ar embutidas e riscos mais fortes.

| Vão no nariz, 21:49 | Ponta de metal, 21:50 |
|---|---|
| ![Nariz aberto](imagens/aviao_2149_nariz_aberto.jpg) | ![Nariz fechado](imagens/aviao_2150_pB0.jpg) |

A foto de trás das 21:48 mostra que a cauda continua aberta (item A3 de `OBSERVACOES.md`).

![Cauda aberta, 21:48](imagens/aviao_2148_pA5.jpg)

**Natureza.** Tratou o brilho do Sol na água: às 21:45 ele passou a borrar com o movimento, no rio, e às 21:47 perdeu força no centro, no mar. Às 21:47:45 saiu a floresta final em 4K. Comparei o mesmo instante em duas ordens: praticamente igual (0,00% dos pixels acima de 4 em 255).

![Floresta em 4K, 21:47](imagens/natureza_2147_final_v0.jpg)

O borrifo atrás da nave parecia bolinhas de algodão. Às 21:50 ficou mais transparente e em riscos.

| Borrifo, 21:42 | Borrifo, 21:50 |
|---|---|
| ![Bolinhas](imagens/natureza_2142_f15_v2.jpg) | ![Riscos](imagens/natureza_2150_e3f_t3.jpg) |

**Jato.** Sem mudança desde 21:11:43.

---

## Rodada 11 — 21:55

**Coordenador.** Refez o interior da cratera entre 21:53 e 21:55. A parede desce em degraus, as rachaduras têm vários tamanhos e há poças de lava.

| Cratera, 21:28 | Cratera, 21:54 |
|---|---|
| ![Cratera antes](imagens/coord_2128_cratera3_t3.jpg) | ![Cratera depois](imagens/coord_2154_cratv5_t3.jpg) |

No fim do plano a Terra encosta na borda de cima e sai cortada (item B19).

![Fim do plano da cratera, 21:54](imagens/coord_2154_cratv5_t75.jpg)

**Avião.** Consertou a junta entre o motor e a asa, onde os rebites saíam borrados e tortos. *(A ordem antes/depois é dedução: a foto não tem legenda.)*

![Junta do motor, 21:55](imagens/aviao_2155_emendas.jpg)

A turbina ficou mais leve: "5 vezes menos vértices", diz o comentário, e o miolo só é desenhado quando a câmera está à frente da entrada. Girando, as pás viram um disco; de perto, sobrava uma trama de pontos no borrão.

![Turbina girando e parada, 21:54](imagens/aviao_2154_motD.jpg)

![Detalhes da nave, 21:55](imagens/aviao_2155_depoisC.jpg)

**Natureza.** Tirou a série final para comparar com o começo. Também conferiu se cada foto sai igual sozinha e no meio da série: a do rio sai.

Às 21:54 e às 21:56 mexeu na espuma do mar. Ela agora mede na própria textura quanto do mar ficou coberto, para bater com a fórmula usada (Monahan). Ao longe, onde a renda da espuma não se resolve, usa a cobertura média.

**Jato.** Sem mudança desde 21:11:43.

---

## Rodada 12 — 21:58

**Coordenador.** Começou a reentrada, que faltava no filme. Nasceu `src\plasma.js` às 21:57:20. Ele desenha a nave vista de onde vem o ar e tira desse mapa a onda de choque colada no casco e a esteira de gás quente. Às 21:57:39 `cenas\terra.js` ganhou dois planos:

- `reentra`, 8 s: a nave desce de 82 para 73 km, de barriga, inclinada 38°, rumo ao pôr do sol;
- `blecaute`, 6 s: o mesmo momento visto da cabine, com o aviso "Sem sinal de rádio".

Com eles, o filme passa de cerca de 155 para cerca de 169 s.

A primeira foto, às 21:59:40, saiu clara demais: a barriga virou uma mancha branca. Um minuto depois ele baixou o brilho e as faixas de gás ganharam contraste.

| Primeira tentativa, 21:59 | Segunda, 22:00 |
|---|---|
| ![Reentrada clara demais](imagens/coord_2159_ree1_mosaico.jpg) | ![Reentrada corrigida](imagens/coord_2200_ree2_mosaico.jpg) |

**Avião.** Fechou os pares de antes e depois em seis cenas (o de cima é o antigo). Na cabine, o painel passou a mostrar o número de Mach, calculado com a temperatura do ar naquela altitude.

| Cabine nas nuvens | Estratosfera |
|---|---|
| ![Par da cabine](imagens/aviao_2158_par_cab.jpg) | ![Par da estratosfera](imagens/aviao_2158_par_ter.jpg) |

Às 22:00:44 ele atacou a trama da turbina: em vez de sortear qual cópia da pá cada ponto mostra, distribui as cópias em passos regulares ao longo das amostras.

**Natureza.** O mar final saiu em 4K. Comparei o mesmo instante em duas ordens: idêntico, diferença zero.

| Recife em 4K, 21:58 | Mar aberto em 4K, 21:58 |
|---|---|
| ![Recife](imagens/natureza_2158_final_o_v0.jpg) | ![Mar aberto](imagens/natureza_2158_final_o_v1.jpg) |

Depois ela montou as comparações com o começo do trabalho:

| Rio | Espelho d'água |
|---|---|
| ![Rio antes e depois](imagens/natureza_2200_mosaico_rio.jpg) | ![Espelho antes e depois](imagens/natureza_2200_mosaico_espelho.jpg) |
| ![Mar aberto antes e depois](imagens/natureza_2200_mosaico_aberto.jpg) | ![Recife antes e depois](imagens/natureza_2200_mosaico_recife.jpg) |

Às 21:59 pôs a mata antiga de volta por um minuto, só para fotografar São Paulo com as duas matas; às 22:00:20 a nova voltou. Essas fotos revelaram outra coisa: no plano `chegada`, o mesmo instante sai diferente conforme a ordem, com a mata nova e com a antiga. Os prédios mudam de claridade; o céu, não (item A7).

![À direita, em claro, o que mudou entre duas fotos do mesmo instante](imagens/obs_ordem_cidade.jpg)

**Jato.** Sem mudança desde 21:11:43.

---

## Rodada 13 — 22:06

**Coordenador.** Às 22:01:31 o calor no casco deixou de ser um laranja chapado: agora cada chapa brilha conforme encara o vento, e a barriga ganhou variação. Entraram também faíscas que se soltam e correm pela esteira.

| Reentrada, 22:00 | Reentrada, 22:02 |
|---|---|
| ![Barriga chapada](imagens/coord_2200_ree2_05.jpg) | ![Barriga com variação e faíscas](imagens/coord_2202_ree3_26.jpg) |

Às 22:04 saiu o plano `blecaute`. Riscos de gás passam pelo vidro inteiro, e o visor avisa "Sem sinal de rádio".

![Apagão do rádio visto da cabine, 22:04](imagens/coord_2204_bla1_2.jpg)

Nessas fotos achei um erro: a força g no painel cai de 2,4 para 0,0 no meio da queda, e o tremor para. A linha que faz isso foi escrita para outro plano, o do corte do motor (item M24 de `OBSERVACOES.md`).

![Aos 3,6 s o painel marca 0,0 g](imagens/obs_blecaute_painel.jpg)

**Avião.** A trama de pontos da turbina sumiu nas fotos das 22:05. Na comparação dele, a coluna da esquerda é a antiga *(dedução)*.

![Turbina girando, antes e depois, 22:05](imagens/aviao_2205_malhas.jpg)

Às 22:02:28 desvirou o texto das fitas do Bonfim penduradas na cabine, que estava de cabeça para baixo.

![Fitas antes do conserto, 22:02](imagens/aviao_2202_fita.jpg)

Refez a foto da barreira do som às 22:02, para ver se nada tinha quebrado, e às 22:05 fotografou a nave na versão do começo, para a comparação final *(dedução: a entrada de ar ainda tem o cone antigo)*.

![Barreira do som, 22:02](imagens/aviao_2202_sonE.jpg)

**Natureza.** Entre 22:02 e 22:03 testou quanto o borrifo devia aparecer. Escolheu metade da força no rio (0,03) em relação ao mar (0,06) e refez as comparações às 22:05.

![Espelho d'água, antes e depois, 22:05](imagens/natureza_2205_mosaico_espelho.jpg)

![Copa das árvores, antes e depois, 22:05](imagens/natureza_2205_mosaico_dossel.jpg)

**Jato.** Sem mudança desde 21:11:43.

---

## Rodada 14 — 22:09 a 22:16

**Três frentes que eu não estava acompanhando.** O pedido falava em quatro pastas. Às 22:11, ao procurar a causa das fotos pretas, encontrei outras três: `E:\nave-bocal` e `E:\nave-moveis`, criadas às 21:32, e `E:\nave-reentrada`, das 22:05. O que elas fizeram antes das 22:11 está resumido aqui pelas datas dos arquivos.

**Bocal.** Refaz o bocal dos motores com peças de verdade: 18 pétalas por anel, bielas, dois anéis que correm para abrir a garganta e a saída, e a câmara do pós-combustor lá dentro. A abertura segue uma lei de potência, velocidade e altitude. O teste de contas passou quando o rodei, às 22:13.

| Marcha lenta até o vácuo, 22:04 | De perto, 22:06 |
|---|---|
| ![Seis momentos da abertura do bocal](imagens/bocal_ciclo.jpg) | ![Mecanismo do bocal visto de seis ângulos](imagens/bocal_2206_dia.jpg) |

**Superfícies móveis.** Recorta do próprio casco os elevons, os flapes do bordo de ataque, os lemes, o freio, o flape de corpo e as portas. O ângulo de cada peça sai da manobra que a nave está fazendo. O teste de contas também passou.

| Antes, 21:37 | Em voo, 22:08 | Peças abertas, 22:08 |
|---|---|---|
| ![A nave sem peças móveis](imagens/moveis_2137_antes.jpg) | ![Flapes e elevons em voo](imagens/moveis_2208_voo.jpg) | ![Cada peça na posição aberta](imagens/moveis_2208_closes.jpg) |

**Coordenador.** Entre 22:06:45 e 22:10:21 mexeu em quatro pontos que eu tinha apontado. Parece estar seguindo o `OBSERVACOES.md` *(dedução)*:
- Todo quadro parte do mesmo estado, para sair igual sozinho ou em sequência (`src/nucleo.js` e `src/base.js`).
- O voo da cabine nas nuvens ficou mais suave: a força vai de 0,2 a 1,8 g pela conta, antes ia de −3 a +5,3 g.
- O disparo do canhão parte da posição que a boca tinha no instante do tiro.
- O gás dos jatos de controle ficou mais curto e mais fraco.

As fotos novas da Lua mostram uma onda só no chão, no lugar de anéis, e a Terra inteira no quadro.

| Impacto, 22:06 | Canhão, 22:07 | Cratera, 22:08 |
|---|---|---|
| ![Uma onda de choque no chão](imagens/coord_2206_tiro7_18.jpg) | ![Canhão saindo da barriga](imagens/coord_2207_can8_095.jpg) | ![A Terra inteira sobre a cratera](imagens/coord_2208_cratv6_76.jpg) |

Às 22:15:44 fez a **segunda junção do avião**: cabine, telas, turbina, pele, cena da barreira do som e o `nave.js` somado à mão. No mesmo passo subiu o aviso do visor, que saía cortado.

**Avião.** Fotografou a comparação final entre a nave das 20:36 e a de agora, e depois começou a medir quanto a cabine pesa na memória da placa.

![Antes e depois: nave, traseira, nariz, dorso, turbina, recife, cabine e barreira do som, 22:07](imagens/aviao_2207_antes_depois.jpg)

**Natureza.** Passou a tirar cada plano sozinho, para provar que ele sai igual ao da série. `dossel` e `espelho` passaram: diferença máxima de 2 em 255 no `espelho`.

**Fotos pretas.** A do `rio`, às 22:08:01, saiu preta. Das 22:09:54 às 22:11:22 todas as fotos de quatro frentes saíram pretas, e às 22:11:24 a trava da placa ficou presa, o que parou a fila até as 22:16. Os detalhes estão nos itens A8 e A9 de `OBSERVACOES.md`.

**Jato.** Sem mudança desde 21:11:43.

---

## Rodada 15 — 22:16 a 22:21

**Coordenador.** Às 22:16:57 nasceu a **montagem**: `src/roteiro.js` traz os 24 cortes do filme, casados com uma música de um compasso a cada 4 segundos. `src/montagem.js` e `projeto/index.html` ligam isso ao HyperFrames, e `ferramentas/quadro.mjs` tira quadros do filme já montado. A linha do tempo tem 188 s.

A primeira prévia, das 22:17 às 22:18, mostrou os 40 segundos iniciais. **O mar de nuvens da abertura não apareceu.** A floresta é a antiga, porque a nova ainda não foi juntada.

![Prévia dos primeiros 40 segundos, 22:18](imagens/coord_2218_animatic.jpg)

**Reentrada.** Refez o plasma. A esteira de riscos paralelos virou gás turbulento que afunila atrás da nave, e o casco ganhou placas chamuscadas, cada uma com a sua temperatura. A primeira tentativa (22:16) estourou de tão clara; um minuto depois estava no ponto.

| 22:07, como veio do coordenador | 22:16, primeira tentativa | 22:17 |
|---|---|---|
| ![Riscos paralelos e barriga lisa](imagens/reent_2207_base_26.jpg) | ![Clara demais](imagens/reent_2216_r1_26.jpg) | ![Esteira turbulenta e placas chamuscadas](imagens/reent_2217_r2_26.jpg) |

**Natureza.** A foto avulsa do `rio` foi refeita às 22:17:19. Não saiu preta, mas saiu errada: sem folhas, sem nuvens e sem borrifo.

![O mesmo instante às 22:05 e às 22:17](imagens/obs_memoria_rio.jpg)

**Bocal.** Mediu o custo de antes e depois em 1920 e em 4K, com fotos boas às 22:18.

**Jato e avião.** Sem código novo.

---

## Rodada 16 — 22:21 a 22:31

**Coordenador.** O filme ganhou a camada de textos. Às 22:21:30 nasceu `ferramentas/discos.py`, que monta a Terra e a Lua do mapa com as imagens da NASA. Às 22:24:39, `src/grafico.js` deixou de ser vazio: passou a desenhar título, letreiros presos às peças, corte do motor, régua de altitude, mapa em escala, perfil da cratera e créditos. A lista de créditos revela a música escolhida: "Discovery", de Scott Buckley.

![Terra e Lua do mapa, 22:22](imagens/coord_2222_discos.jpg)

Para o letreiro não descolar da nave, o núcleo passou a guardar a posição da câmera e da nave no meio da exposição.

![Primeira prévia com letreiros, de 4 a 40 s, 22:26](imagens/coord_2226_gA.jpg)

**O mar de nuvens da abertura voltou** nessa prévia. Às 22:18 ele tinha sumido.

Daí até as 22:31 foram quatro prévias, cada uma seguida de correção:

| Hora | O que a prévia mostrava | O que mudou |
|---|---|---|
| 22:28:23 | "Visor" e "Capivara" sobrepostos na cabine; última linha dos créditos cortada; trinta Terras por cima da Lua | letreiros em sequência, créditos mais altos, fila refeita |
| 22:30:50 | "MASP" e "Modo foguete" saindo pela borda de baixo; nome da linha de Kármán apagado | letreiros em outro lugar; altura em número grande no alto |

![Mapa e créditos antes da correção, 22:25](imagens/coord_2225_g2d.jpg)

![Prévia da subida, 22:30](imagens/coord_2230_gC.jpg)

**Reentrada.** Às 22:28:07 refez a vista da cabine no apagão do rádio. Línguas de gás sobem do nariz e passam por cima do vidro, a nave voa inclinada 50 graus e o peso voltou: a capivara pende e o painel marca de 3,1 a 3,8 g. Por fora, as cidades viraram uma rede de ruas acesas.

| 22:10, sem peso | 22:29, com peso |
|---|---|
| ![Força g em zero no meio da reentrada](imagens/reent_2210_b0_28.jpg) | ![Línguas de plasma e 3,1 a 3,8 g](imagens/reent_2229_blecaute.jpg) |

![Reentrada vista de fora, 22:29](imagens/reent_2229_reentra.jpg)

**Superfícies móveis.** Às 22:18 os vãos ganharam lábio, paredes e lâminas de borracha; às 22:25:48 a junta de uma tampa fechada passou a ficar escura. Às 22:28 saiu o teste em 4K.

![Teste das superfícies em 4K, 22:28](imagens/moveis_2228_4k.jpg)

**Bocal.** Mediu o custo em 1920 e em 4K. Às 22:25:41 virou a ordem dos pontos de três peças, o que muda o lado de fora delas, e passou a escolher por conta própria o nível de detalhe das texturas.

**Natureza.** As fotos avulsas voltaram a sair certas: `recife` (22:22:24) e `rio` (22:23:55) iguais aos da série. O `aberto`, às 22:22:14, ainda saiu preto. Às 22:30:29 a frente voltou de propósito ao mar antigo, para medir o custo dos dois.

**Jato e avião.** Sem código novo.

---

## Rodada 17 — 22:31 a 22:37, a última

**Coordenador.** Às 22:33:07 refez dois desenhos. No canhão, o projétil agora percorre o cano devagar, duas vezes, com as bobinas acendendo à frente dele, antes do tiro de verdade. O perfil da cratera foi para o alto da tela, à direita.

![Canhão, cratera e régua, só a camada 2D, 22:33](imagens/coord_2233_g2e.jpg)

**Reentrada.** Às 22:33:05 escureceu o alto da vista da cabine. O plasma agora se abre e deixa ver as estrelas e a borda da Terra.

| 22:29 | 22:33 |
|---|---|
| ![Plasma cobrindo o vidro inteiro](imagens/reent_2229_blecaute.jpg) | ![Plasma embaixo, estrelas em cima](imagens/reent_2233_blecaute.jpg) |

**Superfícies móveis.** Testou as portas novas na cena da Lua, com o canhão descendo. Às 22:36:03 ainda ajustava o código.

![Portas do canhão novas em `lua.canhao`, 22:33](imagens/moveis_2233_lua_canhao.jpg)

**Natureza.** Devolveu o mar novo às 22:32:33, depois da medição. Às 22:36:41 trocou de novo, agora o mar e a floresta, para medir os dois. Os arquivos novos ficam guardados em `tmp\guarda`.

**Bocal.** Às 22:31:32 acrescentou os suportes do anel de fora.

**Jato e avião.** Sem código novo.

---

## Como estava cada frente no fim da observação

Parei perto do limite de duas horas, com cinco frentes ainda trabalhando.

| Frente | Último código | Situação |
|---|---|---|
| Coordenador | 22:33:07 | montagem e letreiros prontos para prévia; faltam o plano final, o som e as junções |
| Jato | 21:11:43 | terminado e junto |
| Avião | 22:02:28 | terminado e junto às 22:15:44 |
| Natureza | 22:32:33 | código pronto, medindo memória; às 22:36:52 a pasta estava com a versão antiga no lugar (ver item A2). Falta juntar |
| Bocal | 22:31:32 | em ajuste fino; falta juntar |
| Superfícies móveis | 22:36:03 | em ajuste fino; falta juntar |
| Reentrada | 22:36:38 | em ajuste fino; falta juntar |

---

## Madrugada de 22/12: juntar, conferir e consertar

**Tudo junto.** Bocal, superfícies móveis, natureza, reentrada, cockpit, canhão e inspeção entraram em `E:\nave\src`. As pastas `nave-*` ficaram só como arquivo.

**Marcas do dono do filme.** Logo e nome Real Oficial nas duas caudas, X e @Algumporali2 nos motores e nas asas.

**Som.** Tudo do ElevenLabs. A trilha mede -14,1 LUFS, pico real de -1,6 dBTP.

**Primeira conferência do Gemini (39 fotos).** Quase tudo entre 7 e 8. As piores: cratera (3 a 4), explosão e cortina de poeira (5), reflexos no fundo do mar (6 a 7). O render que tinha começado às 02:32 foi parado para consertar:

| O que estava ruim | O que mudou |
|---|---|
| Lava borrada, como tinta | crosta em placas de três tamanhos, com rachaduras acesas entre 1400 e 1885 K |
| Paredes e pico lisos | mais duas escalas de rocha no relevo |
| Explosão com raios retos | dedos turbulentos em quatro escalas |
| Cortina de poeira listrada | ruído preso ao material que voa, e não à tela |
| Chão da Lua mole de perto | exposição mais curta (1/240 e 1/250) |
| Reflexos do fundo do mar repetidos | segunda leitura girada, em manchas |
| Redemoinho no vidro durante o plasma | eram os arranhões finos do vidro com luz demais; caiu para 30% |
| Fitinhas retas e soltas | nó, argola e gancho no arco da cabine |
| Textos fracos e rótulo do bocal em cima da marca | sombra mais forte e rótulo mais alto |
| Visor dizia "sem sinal" depois do bipe de volta | o aviso muda junto com o som, aos 170,45 s |

**Segunda conferência do Gemini.** O render das 03:02 foi parado depois do primeiro trecho: em 4K, ponto a ponto, a cortina de rocha parecia tecido esticado, e os jatos repetiam um "X".

| O que estava ruim | O que mudou |
|---|---|
| Cortina de rocha com cara de pano | saiu a nuvem calculada por raio; entraram 10 milhões de grãos em parábola, com iluminação do sol e sombra da própria cortina |
| Anel liso no pé da cortina | os grãos que caem escorregam distâncias diferentes e param em alturas diferentes |
| Faixa preta na frente da cortina | a sombra usava a ondulação da cortina antiga; agora segue os grãos |
| Losangos do jato em forma de "X" | luz concentrada no losango inteiro, mais fraca a cada repetição |
| Cone de vapor liso | fibras finas e borda rasgada; linhas de choque bem mais fracas |
| Sol de frente no plano do tiro | sol a 235 graus, de lado, para dar volume à cortina |
| Caneta passando atrás de "começa o espaço" | agora flutua entre o visor e a capivara |

**Terceira conferência do Gemini (fotos em 4K, ponto a ponto).** Foi a mais dura. Também abri os recortes em tamanho real e concordei com a maior parte:

| O que estava ruim | O que mudou |
|---|---|
| Nuvem da explosão borrada e toda da mesma cor | mais duas escalas de turbulência; a cor vai do branco quente ao vermelho conforme a densidade; ao esfriar, a nuvem abre vãos |
| Cortina com cara de vidro no começo | os primeiros grãos saem derretidos e rareiam para cima, sem borda cortada |
| Sombra da cortina preta demais no chão | sombra mais clara e presa aos grãos |
| Nave sem luz da explosão | clarão laranja pela frente, à direita, por meio segundo |
| "imagem acelerada 60 vezes" em cima da cortina clara | foi para o bloco de baixo, à direita |
| Losangos do jato como bolas de luz | dois cones de luz encostados, com ponta, ligados por um fio de fogo |
| Cone de vapor sem forma de cone | frente inclinada desde o corpo, traseira a prumo no choque, igual em cima e embaixo |
| Risco solto na frente do nariz | era a linha de choque; saiu |
| Cone de cauda liso | juntas, rebites, tom por chapa e ponta de metal nu |
| Estrelas grandes nas luzes de navegação | 25% menores |
| Mata e água em degraus aos 39 s | 18 amostras por quadro, no lugar de 14 |
| Caneta sobre o texto, régua de altitude sobre o painel, orelha da capivara solta | corrigidos |

Ficaram como estavam, por decisão: o borrão do mar a Mach 1 (é o movimento real naquela exposição), o tamanho dos parafusos da cabine, o reflexo vermelho no vidro e as linhas do raio X do motor, que somem enquanto saem de cena.

**Disco.** O HyperFrames guardava o histórico do projeto em `%USERPROFILE%\.cache\hyperframes\history` (2,5 GB). Foi para `E:\nave\tmp\hf-historico`, e `render.mjs` aponta para lá com `HYPERFRAMES_HISTORY_ROOT`.

**Conferência dos trechos já renderizados.** Com a cabine e a Lua prontas em 4K, olhei tudo de novo, quadro a quadro. Estes planos voltaram para a fila:

| O que estava ruim | O que mudou |
|---|---|
| Cabine na reentrada: o horizonte ficava parado, inclinado 53 graus, e parecia um risco roxo no vidro | a nave rola de 15 a 55 graus durante o plano e o horizonte gira na janela |
| Painel dos motores: câmara acesa com empuxo zero | a chama do desenho apaga junto com o motor (planos da linha de Kármán e da reentrada) |
| Raio X do motor por cima do nome na deriva | a deriva da frente agora é recortada do painel escuro |
| "Ventoinha" em cima da cabine por uns 2 segundos | o rótulo subiu e ficou livre sobre a mata |
| "Pós-combustor" encostado no nariz, com a linha cruzando a logo da deriva | o rótulo foi para a direita, ao lado do jato |
| "Cumulus" por cima da cauda quando a nave sai da nuvem | o texto foi para o canto direito |
| Texto da órbita encostado na ponta da asa | quebrado em três linhas curtas, no canto direito |
| Ponta laranja da cauda solta no céu preto da órbita | o topo da cauda é preto e some ali; a ponta fica escondida só nesse plano |
| Avenida do MASP vista em 4K: carros em blocos com as laterais da cor do sol, luminárias estouradas em serrilhado e pedestres de boneco | carro novo para quem está a menos de 130 m (`src/carro.js`: lataria curva, vidros, rodas, placa, faróis), luz do céu tapada pelos prédios, carcaça na luminária e corpo de gente nos pedestres |
| Vidro da cabine nítido e escuro no meio da nuvem, por uns 8 quadros, na abertura | o vidro é desenhado depois das nuvens e não recebia a neblina; agora ele some junto com a nave (`uVis` em `src/capota.js`, valor calculado em `src/base.js`) |
| Linha do "Bocal" cruzando a logo da outra cauda por quase 3 segundos | o rótulo foi para a esquerda e a linha passa entre as duas caudas |
| Chegada à Lua: riscos finos nas asas enquanto a nave gira rápido | 42 amostras por quadro no lugar de 14 (`src/roteiro.js`) |
| Pontilhado fino na nuvem colada na câmera, visível com zoom no quadro 4K da abertura | a sequência que espalha as amostras das nuvens era multiplicada por 1,7 e deixava de ser uniforme: sobrava um desenho fixo, com qualquer número de amostras. Agora cada pixel recebe N posições iguais entre si (`src/nucleo.js`, `src/ceu.js`). Medido em 4K: de 10% a 45% menos pontilhado, brilho médio igual, custo zero |
| A sombra dos textos terminava num corte reto logo abaixo da linha, visível sobre nuvem e céu claros | o recorte que esconde a linha antes de ela subir também cortava a sombra. Agora a borda desce quando a linha assenta (`tx` em `src/grafico.js`). Nos trechos já prontos de cabine, linha de Kármán, sem rádio e créditos, só a parte que faltava da sombra foi aplicada por cima (diferença fora do texto: 45 a 54 dB) |
| Borda de nuvem muito perto da câmera com linhas repetidas, por uns 10 quadros aos 7,7 s | a nuvem andava uns 10 pixels entre uma subamostra e a seguinte. Agora cada pixel olha a nuvem num instante próprio dentro da subamostra e a borda vira borrão de movimento (`uCamD` em `src/ceu.js`, `nuvemRapida` em `src/cenas/nuvem.js`). Não custa tempo de render |
| Mancha cinza atrás do título na abertura, com cara de sujeira no céu claro | sombreado pela metade (`abre` em `src/grafico.js`) e 18 amostras por quadro no lugar de 12 |
| Altura errada na avenida do MASP: o painel e o visor marcavam 155 a 162 m com a nave na altura do quarto andar | o chão da avenida fica 118 m acima do zero da cena; a altura mostrada agora desconta isso e dá de 39 a 44 m (`SOBRE` em `src/cenas/cidade.js`) |
| Nomes "Terra" e "Lua" em alturas diferentes no mapa | mesma linha de base |
| "Onda de choque" a 19 pixels da borda esquerda na reentrada | três linhas curtas; a distância passou de 100 pixels |
| "Efeito solo" a 14 pixels da borda direita por meio segundo | três linhas curtas |
| Mancha escura atrás de "Cumulus", "Visor", "Capivara" e "Motores" nas nuvens lisas, pior no clarão do raio | sombreado em 40% a 45% do que era. Nos trechos já prontos, só o sombreado foi clareado por cima, com máscara das letras e sem mexer na imagem em volta |
| Mapa Terra e Lua quase imóvel por perto de 1 s, com só a rota se desenhando | avanço lento e contínuo durante os 8 s do plano, com as estrelas andando um terço disso (`mapa` em `src/grafico.js`) |

## 22/12, 10:21: filme fechado

- `final/carcara-4k.mp4`: 3840×2160, 30 quadros por segundo, 5.640 quadros, 188,0 s, 77 Mbps, 1,82 GB. Os 51 trechos entram sem recompressão.
- `final/carcara-1080p.mp4`: 222 MB, para ver no computador e no celular.
- Som: −14,2 LUFS integrados, faixa de 10,0 LU, pico verdadeiro de −1,5 dBTP.
- `confere_final.py`: 51 trechos, 5.640 quadros, nenhum travado, nenhuma piscada, nenhum salto nas emendas.
- `qa_video.py` acusa 2,2 s "congelados" no mapa Terra e Lua. É o fundo preto: a diferença média entre quadros fica abaixo do limite do teste, mas o plano se move o tempo todo (nenhum trecho parado com limite de 0,1%).
- Tempo de placa das versões finais: 3 h 59 min, 2,5 s por quadro em 4K. Os trechos refeitos depois de um conserto somaram mais 2 h 06 min.
