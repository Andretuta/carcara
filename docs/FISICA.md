# Física do filme

Cada lei usada, a fórmula, onde está no código, a fonte e o que foi inventado. As fontes foram abertas e lidas em 21/12/2026. Quando não consegui confirmar um número na fonte, está escrito **não conferido**.

Como ler a coluna "Situação":
- **Física:** a fórmula e os números batem com a fonte.
- **Aproximação:** a forma está certa, mas algum número foi ajustado.
- **Licença:** escolha artística. Não use como dado científico.

Os números de linha são os da última leitura. Para atualizar depois de uma mudança no código: `python E:\nave\docs\rodadas\linhas.py`.

---

## 1. Ar, céu e nuvens

| Lei | Fórmula no filme | Onde | Fonte | Situação |
|---|---|---|---|---|
| **Espalhamento de Rayleigh**: o ar espalha mais o azul que o vermelho | β = (5,802; 13,558; 33,1)·10⁻⁶ por metro, caindo com e^(−h/8 km); fase 3/16π·(1+cos²θ) | `src/ceu.js:39`, `src/ceu.js:216` | [Hillaire 2020](https://sebh.github.io/publications/egsr2020.pdf) | Física |
| **Espalhamento de Mie**: névoa e poeira, claras em volta do Sol | espalha 3,996·10⁻⁶ e apaga 4,44·10⁻⁶ por metro, caindo com e^(−h/1,2 km) | `src/ceu.js:40` | espalhamento: [Hillaire 2020](https://sebh.github.io/publications/egsr2020.pdf); extinção: [Bruneton 2017](https://ebruneton.github.io/precomputed_atmospheric_scattering/) | Física, com a quantidade de névoa (`mie`) escolhida por plano |
| **Ozônio**: deixa o zênite azul no pôr do sol | absorve (0,650; 1,881; 0,085)·10⁻⁶ por metro; camada em triângulo centrada em 25 km | `src/ceu.js:49` | [Hillaire 2020](https://sebh.github.io/publications/egsr2020.pdf) | Física |
| **Lei de Beer–Lambert**: a luz cai em exponencial ao atravessar matéria | T = e^(−∫σ·ds), guardada em tabela de 256×64 | `src/ceu.js:92` | [Hillaire 2020](https://sebh.github.io/publications/egsr2020.pdf) | Física |
| **Espalhamento múltiplo**: luz que quica várias vezes no ar | tabela de 32×32 somada ao espalhamento simples | `src/ceu.js:69` | [Hillaire 2020](https://sebh.github.io/publications/egsr2020.pdf) | Aproximação do próprio artigo |
| **Massa de ar**: quanto ar a luz do Sol atravessa conforme a altura dele | m = 1 / (sen h + 0,15·(h + 3,885)^(−1,253)) | `src/base.js:26` | Kasten 1966, como está em [pvlib](https://pvlib-python.readthedocs.io/en/stable/_modules/pvlib/atmosphere.html) | Física |
| **Tamanho do Sol no céu** | raio de 0,00465 rad (0,27°) | `src/ceu.js:302` | raio e distância em [NASA, Sun Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html) | Física |
| **Curvatura da Terra**: o horizonte cai | queda = d² / (2·6371 km) | `src/oceano.js:190`, `src/base.js:42` | [NASA, Earth Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html) | Física |
| **Luz dentro da nuvem**: gota joga a luz para a frente (borda prateada) | função de Henyey–Greenstein com dois lobos, g = 0,82 e −0,25 | `src/ceu.js:245` | [PBR Book](https://pbr-book.org/4ed/Volume_Scattering/Phase_Functions) | Aproximação |
| **Luz que quica dentro da nuvem** | 4 oitavas, cada uma mais fraca, mais rasa e menos direcional (×0,62; ×0,33; ×0,55) | mesma linha | [Wrenninge, Kulla e Lundqvist 2013](https://fpsunflower.github.io/ckulla/data/oz_volumes.pdf) | Aproximação; os fatores são ajuste do filme |
| **Forma das nuvens** | ruído 3D recortado por altura e cobertura | `src/ceu.js:135` | [Guerrilla 2015](https://www.guerrilla-games.com/read/the-real-time-volumetric-cloudscapes-of-horizon-zero-dawn) | Licença: não há dinâmica de nuvem |
| **Luminescência noturna do ar** (faixa verde) | camada fina centrada em 95 km | `src/planeta.js:60` | [NASA Earth Observatory](https://science.nasa.gov/earth/earth-observatory/airglow-over-the-indian-ocean-147367/), que dá 95 a 100 km | Física na altura; brilho é licença |

**Licenças desta parte**
- A altura e a direção do Sol são escolhidas por plano, pela composição. Não saem de data e hora.
- O relâmpago da subida pisca em instantes escritos à mão (0,55 s, 0,68 s, 1,9 s…).
- O raio da Terra usado é 6371 km. O artigo de origem usa 6360 km. Não faz diferença visível.

## 2. Jato dos motores

| Lei | Fórmula no filme | Onde | Fonte | Situação |
|---|---|---|---|---|
| **Expansão no bocal**: gás sai mais rápido quanto maior a pressão de dentro contra a de fora | M² = 2/(γ−1)·(RP^((γ−1)/γ) − 1), com γ = 1,3 (no código: 6,667 e 0,2308) | `src/fogo.js:99` | [NASA, bocal](https://www.grc.nasa.gov/www/k-12/airplane/nozzle.html) | Física; a razão de pressão do motor é inventada |
| **Discos de choque** (Prandtl–Pack): as contas brilhantes são ondas de pressão que batem na borda do jato e voltam | comprimento da célula = 1,306·D·√(M²−1); no código dá 1,276 | `src/fogo.js:21` | [Pack 1950, citado aqui](https://arxiv.org/pdf/2110.04914); [√(M²−1)](https://arxiv.org/pdf/2608.18923) | Física, 2% mais curto |
| **Formato das células** | soma de 24 modos de Bessel J₀; os modos finos morrem primeiro, por isso as células amaciam rio abaixo | mesma linha | idem | Aproximação; o "+0,6" na fase é ajuste para o X se repetir |
| **Jato no vácuo**: sem ar em volta, o gás abre e some | raio cresce como logaritmo da distância; a borda desaparece | `src/fogo.js:8` | a ideia está em [NASA, bocal](https://www.grc.nasa.gov/www/k-12/airplane/nozzle.html); a curva não tem fonte | Licença na curva |
| **Ar quente que treme** | desvio proporcional a √pressão; zero no vácuo | `src/fogo.js:108` | não achei fonte para a raiz | Aproximação: o efeito real cresce com a densidade do ar |
| **Cor** | laranja no modo que respira ar, azul-violeta no modo foguete | `src/fogo.js:106` | nenhuma | Licença |

**Licença importante:** no vácuo a pluma real quase não aparece. O filme multiplica o brilho por até 9 (`1 + 8·(1−pressão)⁴`, `src/fogo.js:103`) e assume isso no comentário: "como a exposição da câmera faria".

### Bocal variável (frente do bocal, em teste às 22:20)

| Lei | Fórmula no filme | Onde | Fonte | Situação |
|---|---|---|---|---|
| **Saída do tamanho certo**: o gás rende mais quando sai na mesma pressão do ar de fora | A₉/A₈ = (1/M)·[(1 + 0,15·M²)/1,15]^(2,3/0,6), com γ = 1,3 | `src/bocal.js:20` | [NASA, relação de áreas](https://www.grc.nasa.gov/www/k-12/airplane/astar.html) | Física |
| **A garganta abre com o pós-combustor**: gás mais quente ocupa mais espaço | A₈ cresce com √(T₈/T₇), mais 23% de ajuste | `src/bocal.js:27` | a raiz vem da vazão máxima, na mesma página da NASA | Física na raiz. O total de 1,81 vezes, "medido no F404" segundo o comentário, **não tem fonte no código** |
| **Dois anéis que movem as pétalas**, um para a garganta e outro para a saída | posição de cada biela por trigonometria | `src/bocal.js:48` | [patente US4994660, da GE](https://patents.google.com/patent/US4994660A/en) | Mecanismo real, simplificado: o da patente também desvia o jato, o do filme não |
| **Demora para abrir** | curso inteiro em 1,2 s | `src/bocal.js:35` | nenhuma | Licença |

## 3. Turbina

Trabalho da frente do avião, em `E:\nave` desde as 21:29:53.

| Lei | Fórmula no filme | Onde | Fonte | Situação |
|---|---|---|---|---|
| **Velocidade da ponta da pá** | v = ω·r: 540 rad/s × 0,7965 m = 430 m/s (5156 rotações por minuto) | `src/turbina.js:9` | conta conferida; 430 m/s não tem fonte no código | Física na conta |
| **Empuxo e rotação** | empuxo ∝ rotação², com marcha lenta em 27% | `src/turbina.js:11` | não conferido | Aproximação |
| **Inércia do rotor** | atraso exponencial de 0,9 s | `src/turbina.js:13` | não conferido | Licença no valor |
| **Perfil da pá** | NACA de 4 dígitos: y = 5t·(0,2969√x − 0,126x − 0,3516x² + 0,2843x³ − 0,1036x⁴) | `src/turbina.js:22` | [NACA airfoil](https://en.wikipedia.org/wiki/NACA_airfoil) e [arXiv 2611.39252](https://arxiv.org/pdf/2611.39252): o 0,1036 fecha o bordo de fuga | Física; perfil de asa antigo, não de ventoinha moderna |
| **Borrão das pás** | 8 cópias espalhadas no arco que a pá varre em cada amostra | `src/turbina.js:99` | nenhuma, é técnica de imagem | Aproximação |


## 4. Voo

Módulo `voo.js`, feito pela frente do avião e em `E:\nave` desde as 21:29:53. Rodei o teste que veio com ele (`node ferramentas/voo.teste.mjs`) às 21:22 e passou.

| Lei | Fórmula no filme | Onde | Fonte | Situação |
|---|---|---|---|---|
| **Atmosfera padrão de 1976**: temperatura, pressão e som por altitude | camadas com gradiente fixo até 86 km; pressão cai pela equação hidrostática | `src/voo.js:9` | [U.S. Standard Atmosphere, 1976](https://ntrs.nasa.gov/citations/19770009539) | Física |
| **Número de Mach** | M = v / √(γ·R·T) | `src/voo.js:14` | [NASA, Mach](https://www.grc.nasa.gov/www/BGH/mach.html) | Física |
| **Curva coordenada**: o avião deita para curvar | tan φ = v²/(g·R); força g = 1/cos φ | `src/voo.js:28` | dedução das leis de Newton; testada no arquivo | Física |
| **Sustentação** | n·m·g = q·S·C_L; inclinação por alongamento, enflechamento e Mach | `src/voo.js:20` | fórmula do tipo DATCOM: **não conferida** | Aproximação |
| **Efeito solo**: perto do chão a asa rende mais | fator (16h/b)² / (1 + (16h/b)²) | `src/voo.js:35` | **não conferido** | Aproximação |

Massa (24 t), área da asa (155 m²) e envergadura (17,2 m) são da nave inventada.

### Superfícies móveis (frente dos móveis, em teste às 22:20)

| Lei | No filme | Onde | Fonte | Situação |
|---|---|---|---|---|
| **Até onde e com que rapidez cada peça gira** | elevon ±25° a 60°/s; leme ±30° a 120°/s; flape do bordo de ataque 0 a 25° a 25°/s; freio 0 a 60° a 24°/s | `src/superficies.js:18` | [F-16XL, NASA TP-2004-212046](https://ntrs.nasa.gov/citations/20040040334); [F-16, NASA TP-1538](https://ntrs.nasa.gov/citations/19800005879); [F/A-18, NASA TM-107601](https://ntrs.nasa.gov/citations/19920024293) | Dados reais, juntando três aviões. Conferi os números no texto dos relatórios. O elevon do F-16XL vai a ±30°; o da nave para em 25° para não bater na asa |
| **Flape do bordo de ataque** abre com o ângulo de ataque e fecha com a velocidade | 1,38·α − 9,05·q/p + 1,45, em graus | `src/superficies.js:42` | NASA TP-1538 | Física de avião real |
| **Quanto cada peça precisa girar** | o giro que a trajetória pede, dividido pela força da superfície | `src/superficies.js:20` | nenhuma: o comentário diz que são valores estimados | Aproximação |

## 5. Barreira do som

A nave acelera de Mach 0,90 a 1,065 em 5,4 s, a 14,5 m do mar (`src/cenas/sonico.js:12`).

| Lei | Fórmula no filme | Onde | Fonte | Situação |
|---|---|---|---|---|
| **Cone de Mach** | sen μ = 1/M | `src/voo.js:51` | [NASA, ângulo de Mach](https://www.grc.nasa.gov/www/k-12/airplane/machang.html) | Física |
| **Estrondo sônico** (onda em N) | Δp = K_R·√(p_voo·p_chão)·(M²−1)^(1/8)·d^(−3/4)·L^(3/4)·K_S; duração = 3,42/a·M/(M²−1)^(3/8)·d^(1/4)·L^(3/4)·K_S | mesma função | [Carlson 1978, NASA TP-1122](https://ntrs.nasa.gov/citations/19780012135), equações 1 e 2 ([texto](https://www.pdas.com/refs/tp1122.pdf)) | Física longe da nave. Perto demais, a fórmula sai da faixa de validade |
| **Pico do choque na água** | limitado a 6.900 Pa | `src/cenas/sonico.js:34` | recorde medido: 7.000 Pa, de um F-4 a cerca de 30 m do chão ([Sonic boom](https://en.wikipedia.org/wiki/Sonic_boom)) | Limite correto: a 14 m a fórmula de Carlson daria 17.000 Pa |
| **Nuvem de condensação**: o ar se expande, esfria abaixo do ponto de orvalho e vira gotículas | queda de temperatura = 26·e^(−((M−1)/0,046)²) °C. A nuvem existe onde a queda passa de (1 − umidade)·20 °C | `src/sonico.js:10`, `src/sonico.js:9` | 1 °C para cada 5 pontos de umidade: [Lawrence 2005](https://doi.org/10.1175/BAMS-86-2-225), válido acima de 50% ([resumo](https://iridl.ldeo.columbia.edu/dochelp/QA/Basic/dewpoint.html)). O fenômeno: [Vapor cone](https://en.wikipedia.org/wiki/Vapor_cone) | Física na causa. Os 26 °C e o tamanho da nuvem foram ajustados no olho, e o código diz isso |
| **Ar que esfria ao se expandir** | ΔT = T·(1 − (1 − Δp/p)^0,2857) | `src/sonico.js:11` | 0,2857 = (γ−1)/γ: [NASA, escoamento isentrópico](https://www.grc.nasa.gov/www/k-12/airplane/isentrop.html) | Física |
| **Vapor nas pontas das asas** em curva forte | giro Γ = L/(ρ·V·b·π/4); queda no núcleo 0,87·ρ·v² | `src/sonico.js:12` | Γ sai da sustentação de uma asa elíptica; o 0,87 **não foi conferido** | Física na forma. Núcleo de 18 cm: escolha |

**Cuidados ao narrar**
- A nuvem em cone não é "a barreira do som quebrando". Ela aparece também abaixo de Mach 1, quando o ar está úmido.
- "Prandtl–Glauert" é o nome popular da nuvem, não a explicação dela.
- `src/cenas/sonico.js` exporta `SONS`, com o instante de cada choque, a pressão e os decibéis: serve para sincronizar o áudio.

## 6. Mar e rio

O mar do filme usa o espectro de Elfouhaily.

| Lei | Fórmula no filme | Onde | Fonte | Situação |
|---|---|---|---|---|
| **Dispersão**: onda longa anda mais rápido | ω² = g·k·(1 + k²/370²) | `src/oceano.js:12` | [Tessendorf](https://people.computing.clemson.edu/~jtessen/reports/papers_files/coursenotes2004.pdf); 370 rad/m em [Elfouhaily 1997](https://archimer.ifremer.fr/doc/00091/20226/) | Física |
| **Dispersão em água rasa** | a mesma, vezes tanh(k·profundidade) | `src/oceano.js:12` | [Horvath 2015](https://cdn.shopify.com/s/files/1/0134/1131/9867/files/EmpiricalDirectionalWaveSpectra_DigiPro2015_Jun20_2015_Optimized.pdf), eq. 8 | Física |
| **Espectro de Elfouhaily**: do vagalhão à ondinha de 1,7 cm | idade da onda pela pista, pico realçado, cauda de capilares pelo atrito do vento | `src/oceano.js:108` | [Elfouhaily 1997](https://archimer.ifremer.fr/doc/00091/20226/) | Física; conferi o pico de 370 rad/m e a faixa de idade 0,84 a 5, não cada coeficiente |
| **Inclinação média do mar** | 0,003 + 0,00512·U | `src/oceano.js:113` | [Cox e Munk 1954](https://opg.optica.org/josa/abstract.cfm?uri=josa-44-11-838) | Física |
| **Reflexo na água** (Fresnel): espelha mais de raspão | 2% de frente, subindo até 100%; expoente reduzido pela rugosidade | `src/oceano.js:207` | [Bruneton 2010](https://inria.hal.science/inria-00443630v3): autor certo, coeficientes **não conferidos** | Aproximação |
| **Refração** (lei de Snell) | índice da água 1,33 (razão 0,752) | `src/oceano.js:222` | índice de uso geral, sem fonte aberta | Física |
| **Desenho de luz no fundo** (cáusticas) | luz concentrada = área antes ÷ área depois da refração | `src/oceano.js:92` | dedução da conservação de energia | Física |
| **Cor da água** | absorve (0,35; 0,070; 0,046) por metro | `src/oceano.js:176` | água pura absorve cem vezes menos no azul: [Pope e Fry 1997](https://omlc.org/spectra/water/abs/pope97.html) | Licença: água costeira, ajustada no olho |
| **Quanto do mar vira espuma** | W = 3,84·10⁻⁶·U^3,41 | `src/oceano.js:127` | [Monahan e O'Muircheartaigh 1980, citado aqui](https://acp.copernicus.org/articles/16/13725/2016/acp-16-13725-2016.pdf) | Física |
| **Vida da espuma** | some em 3,85 s | `src/oceano.js:144` | **não conferido** | — |

## 7. Vento e mata


| Lei | Fórmula no filme | Onde | Fonte | Situação |
|---|---|---|---|---|
| **Vento cresce com a altura** (perfil logarítmico) | U(z) = u*/0,4·ln((z−d)/z₀), com d = 0,7·h e z₀ = 0,1·h sobre a mata | `src/vento.js:8` | citação a Raupach 1994 no código: **não conferida** | Física na forma |
| **Rajadas viajam em ondas sobre as copas** | espaçadas de 8,1 vezes a escala de cisalhamento | mesma função | [Raupach, Finnigan e Brunet 1996](https://link.springer.com/doi/10.1007/BF00120941): o 8,1 confere; a velocidade de 1,8 vezes o vento da copa **não** foi conferida | Física |
| **Balanço da árvore**: alta e fina balança devagar | f = 0,0766 + 3,12·(diâmetro/altura²) | `src/vento.js:43` | [Moore e Maguire 2004](https://doi.org/10.1007/s00468-003-0295-6): o resumo confirma a proporção; os coeficientes **não** foram conferidos | Física na forma |
| **Força do vento** | cresce com o quadrado da velocidade | `src/vento.js:44` | lei geral do arrasto | Física |
| **Atrito do vento no mar** | z₀ = 0,0145·u*²/g | `src/vento.js:6` | citação a Charnock 1955: **não conferida** | — |
| **Gota de borrifo** | desce até a velocidade terminal, com atraso τ = v/g | `src/borrifo.js:9` | dedução do arrasto linear | Aproximação |

## 8. Subida e órbita

| Lei | Fórmula no filme | Onde | Fonte | Situação |
|---|---|---|---|---|
| **Linha de Kármán** | 100 km | `src/cenas/terra.js:15` | [FAI](https://www-2025.fai.org/news/statement-about-karman-line). Nos EUA usa-se 80 km | Convenção |
| **Camadas da atmosfera** no painel | troposfera, estratosfera, mesosfera, termosfera | `src/telas.js:34` | [NOAA](https://www.noaa.gov/jetstream/atmosphere/layers-of-atmosphere) | Física |
| **Velocidade orbital** | √(GM/r) = 7,67 km/s a 400 km; o filme usa 7,7 | `src/cenas/terra.js:19` | GM em [NASA, Earth Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html) | Física |
| **Sem peso com motor desligado** | a força g cai de 2,4 a 0 no corte; a capivara de feltro solta a linha e boia | `src/cabine.js:198`, `src/cenas/terra.js:17` | queda livre | Física |

**Licenças desta parte**
- No plano `estrato` a nave vai de 10 a 120 km em 8 s. No fim seriam 37 km/s, cinco vezes a velocidade orbital, com mais de mil vezes a gravidade. É tempo comprimido. O painel não aparece nesse plano, então nada desmente a imagem.
- No plano `karman` a altitude freia 60 m/s², mas a cabine marca 0 g. Em queda livre a freada seria de no máximo 9,5 m/s². Ninguém vai notar na tela; o número existe no código.

## 9. Lua, tiro e cratera

### A Lua e a cratera

| Lei | Fórmula no filme | Onde | Fonte | Situação |
|---|---|---|---|---|
| **Gravidade e tamanho** | 1,62 m/s²; raio de 1737,4 km | `src/lua.js:6` | [NASA, Moon Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/moonfact.html) | Física |
| **Velocidade em órbita baixa** | o visor marca 1.640 m/s em `lua.mira` | `src/cenas/lua.js:25` | √(GM/r) a 58 km de altura dá 1.652 m/s, com o GM da mesma página | Física |
| **Brilho da poeira lunar** (Lunar–Lambert): a Lua cheia não escurece na borda | L·2μ₀/(μ₀+μ) + (1−L)·μ₀, com L caindo com o ângulo | `src/lua.js:166` | [McEwen 1996](https://www.lpi.usra.edu/meetings/lpsc1996/pdf/1421.pdf) | Física na forma; os três coeficientes **não** estão no texto que li |
| **Realce de oposição**: com o Sol às costas o chão clareia | +45% nos últimos 4° | mesma linha | [Buratti, Hillier e Wang 1996](https://ntrs.nasa.gov/citations/19990098019): "mais de 40%" entre 4° e 0° | Física |
| **Velocidade do material lançado** | v = 0,62·√(g·R)·k^(−1/0,45)·(1−k)^0,25, com k = distância ao centro ÷ raio | `src/lua.js:265` | forma de Housen e Holsapple 2011, [citada aqui](https://arxiv.org/pdf/2006.00732) | Física na forma; expoentes ajustados |
| **Voo balístico sem ar** | parábola com a gravidade lunar; por isso a cortina sobe em cone limpo, sem cogumelo; são 10 milhões de grãos, cada um na sua parábola, e pequenas diferenças de velocidade viram os filamentos | `src/lua.js` (`trajetorias`, `Graos`) | leis de Newton | Física |
| **Tempo de abertura da cratera** | 0,8·√(R/g) = 119 s | `src/lua.js:264` | **não conferido** | — |
| **Tamanho final** | cavidade de 72 km que desaba e vira cratera de 120 km com pico central | `src/lua.js:44` | pela equação 27 de [Collins, Melosh e Marcus 2005](https://articles.adsabs.harvard.edu/pdf/2005M%26PS...40..817C), 72 km dariam cerca de 100 km | Aproximação, 20% maior |
| **Brilho da rocha derretida** (lei de Planck) | três faixas de cor entre 1040 e 1960 K | `src/lua.js:124` | conta conferida para 610, 549 e 468 nm | Física na cor; brilho ajustado |
| **Nuvem de vapor do impacto** | raio = 7 + 215·t^0,8 km, com t em segundos de tela | `src/cenas/lua.js:47` | o expoente **não tem fonte** | Dá de 3 a 6 km/s no tempo real, valor plausível. Cor, línguas e brilho são licença |
| **Tremor que corre no chão** | anéis a 3,4 km/s, onda de 15 km, que enfraquece com a raiz da distância | `src/cenas/lua.js:48` | a raiz é a conservação de energia numa superfície. Para a velocidade: na Lua as ondas de cisalhamento andam a menos de 2 km/s nos primeiros 2 km e aceleram rápido até 5 km ([Corchete 2025](https://www.frontiersin.org/journals/astronomy-and-space-sciences/articles/10.3389/fspas.2025.1433697/full)) | Ordem de grandeza certa; 3,4 km/s **não conferido**. A poeira branca em anéis regulares é licença |

### O canhão e o disparo

| Lei | Fórmula no filme | Onde | Fonte | Situação |
|---|---|---|---|---|
| **Canhão de bobinas**: as bobinas ligam uma depois da outra e a onda magnética empurra o projétil | 13 bobinas; a luz corre da culatra para a boca | `src/canhao.js:24` | [Turman, laboratório Sandia](https://www.osti.gov/servlets/purl/5039) | Física no princípio |
| **Recuo** | o cano recua 52 cm em 0,045 s e volta até 1,5 s | `src/canhao.js:94` | conservação do movimento | Física na ideia; valores escolhidos |
| **Plasma que se torce e se rompe em contas** (instabilidades "kink" e "sausage") | hélice que abre com o tempo e brilho que se separa em nós | `src/tiro.js:13` | [kink](https://en.wikipedia.org/wiki/Kink_instability) e [pinch](https://en.wikipedia.org/wiki/Pinch_(plasma_physics)) | Forma inspirada na física; a curva é desenhada |
| **Gás da boca no vácuo** | um cone para a frente e quatro jatos do freio de boca, que crescem e somem | `src/tiro.js:60` | sem ar em volta, nada segura o gás | Aproximação; brilho é licença |
| **Gotas de metal que esfriam só por radiação** (Stefan–Boltzmann) | T = T₀ / (1 + 3·K·T₀³·t)^(1/3), com K = 4,05·10⁻¹¹·0,3/raio em mm | `src/tiro.js:63` | [Lei de Stefan–Boltzmann](https://en.wikipedia.org/wiki/Stefan%E2%80%93Boltzmann_law). Refiz a conta: vale para metal entre o cobre e o aço, com emissividade 0,3 | Física. Uma gota de 0,18 mm cai de 2.700 K a 1.580 K em 1 s |
| **Cor das gotas** (lei de Planck) | três faixas em 0,62, 0,54 e 0,46 µm | `src/tiro.js:64` | conta refeita, confere | Física. As mais quentes partem de 3.400 K, acima da fervura do [cobre](https://en.wikipedia.org/wiki/Copper) (2.835 K): licença |

**Licenças desta parte**
- **A energia é impossível.** Pela equação 21 de Collins e colegas, uma cavidade de 72 km na Lua pede cerca de 1,35·10²³ J, uns 32 milhões de megatons (conta minha, supondo projétil de rocha a 272 km/s). Nenhuma nave de 24 t carrega isso.
- **O projétil é rápido demais.** Ele cruza 340 km em 1,25 s: 272 km/s, 115 vezes a velocidade de escape da Lua. Um lançador de 14 estágios da Sandia levou uma placa de 160 g a 1 km/s em 1988 ([relatório](https://www.osti.gov/servlets/purl/7154222)).
- **O rastro dura demais.** No vácuo o plasma se espalha em instantes; no filme o fio brilha por até 3 s.
- **O tempo do impacto corre 60 vezes mais rápido** que o da nave (`src/cenas/lua.js:13`). Em tempo real a cratera levaria uns dois minutos para abrir.
- **A nave fica parada no espaço** durante o disparo e o impacto. Em órbita ela andaria 1,6 km a cada segundo.
- **A nave não é atingida.** Na vida real, os primeiros detritos a mais de 1 km/s passariam por ela.
- **O fundo da cratera ainda brilha 12 horas depois**, no plano `cratera`. Para uma cratera desse tamanho é plausível, mas não achei número confiável.
- A Terra vista da Lua tem raio de 1,0° no filme; o valor real é 0,95°. A posição dela no céu foi escolhida pela composição.

## 10. Reentrada

São dois planos: `reentra`, visto de fora, e `blecaute`, visto da cabine. O gás está em `src/plasma.js`. A cena nasceu às 21:57 e ainda mudava às 22:01.

| Lei | No filme | Onde | Fonte | Situação |
|---|---|---|---|---|
| **Forma da onda de choque** em volta de um corpo rombudo | r² = 1,3·x: o choque abre com a raiz da distância | `src/plasma.js:5` | [Lees, Caltech, 1956](https://authors.library.caltech.edu/records/thz0z-vee29): R/d cresce com (x/d)^(1/2) no corpo de revolução | Física na forma; a constante foi escolhida. O estudo vale "não muito perto do nariz", e o filme usa a curva ali também |
| **Velocidade de quem volta da Lua** | 11 km/s por fora; o painel vai de 9,8 a 8,4 km/s | `src/cenas/terra.js:22` | [Diário de voo da Apollo 11](https://apollojournals.org/afj/ap11fj/26day9-approach-earth.html): 11.032 m/s a 122 km de altura | Física |
| **Descer de barriga** para frear mais | nariz erguido 38° em relação ao vento | `src/cenas/terra.js:22` | [NASA](https://www.nasa.gov/aeronautics/aeronautics-stem/bga/spacecraft-re-entry/): o ônibus espacial entrava com ângulo de ataque alto | Física na ideia. A página não dá o número |
| **Ar que vira plasma na barriga** e deixa o dorso quase livre | camada quente só do lado que encara o vento; o resto escapa pelas bordas | `src/plasma.js:49` | [NASA TM-2010-216220](https://ntrs.nasa.gov/citations/20100008938) | Física na ideia; brilho e turbulência são desenhados |
| **Apagão do rádio** | aviso "Sem sinal de rádio" entre 71 e 63 km | `src/cenas/terra.js:25` | mesmo relatório. Na Apollo 11 o apagão previsto ia de 18 s depois dos 122 km até 3 min 31 s mais tarde | Física |
| **Casco em brasa** | o brilho cresce com o quanto a chapa encara o vento, com um reforço onde ela está de frente | `src/nave.js:349` | ver a nota abaixo | Aproximação |
| **Sol que nasce no oeste** | a nave vai para oeste mais rápido que a Terra gira e alcança o Sol que já tinha se posto | `src/cenas/terra.js:22` | conta minha: a 11 km/s o Sol subiria 0,10° por segundo | Física no princípio; no filme sobe 0,19° por segundo |

**Nota sobre o calor.** A conta usual diz que ele cresce com o cubo da velocidade e com a raiz da densidade do ar dividida pelo raio do nariz ([Sutton e Graves 1971, NASA TR R-376](https://ntrs.nasa.gov/citations/19720003329)). Confirmei o relatório, **não** essa forma simplificada no texto. O filme não faz essa conta: o brilho é um número escolhido por plano.

**Licenças desta parte**
- **As cores.** O gás vai do laranja ao vermelho por uma tabela desenhada (`src/plasma.js:22`), sem calcular temperatura.
- **A direção do vento no casco é fixa**, para 38° de ataque. Se o ângulo do plano mudar, a brasa fica no lugar errado.
- **O painel não fecha com ele mesmo:** a velocidade cai 240 m/s a cada segundo, o que daria 24 g, e o mostrador vai de 2,4 g a zero (ver M24 em `OBSERVACOES.md`). Na Apollo 11 o máximo previsto era 6,12 g.
- **O tempo corre um pouco mais rápido:** a nave desce 1,1 km por segundo; a 11 km/s e 4,5° de mergulho seriam 0,86.
- **A esteira é cortada a 210 m** atrás da nave.

### Plasma e calor novos (frente da reentrada, ainda mudando às 22:20)

| Lei | No filme | Onde | Fonte | Situação |
|---|---|---|---|---|
| **O calor diminui ao longo do casco** | cai com a raiz da distância que o ar já correu desde a borda, e cresce com a inclinação da chapa | `src/nave.js:353` | **não conferida** | Aproximação. O comentário diz "seno do ângulo"; o código usa o seno elevado a 1,5 |
| **A chapa brilha até perder o calor que recebe** | temperatura cresce com a raiz quarta do calor | `src/nave.js:357` | consequência da lei de Stefan–Boltzmann | Física |
| **Cor da brasa** | lei de Planck em 620, 540 e 460 nm | mesma linha | a mesma das gotas de metal, na seção 9 | Física |
| **Placas com temperaturas diferentes, cunhas quentes e fuligem** | sorteio fixo por placa | `src/nave.js:354` | nenhuma | Licença, inspirada no ônibus espacial *(dedução)* |
| **Nave inclinada na descida**: virar de lado muda para onde a sustentação aponta e ajusta a rota sem mudar o ângulo contra o vento | de 15 a 55 graus durante o plano da cabine, com um balanço lento de 1 grau | `src/cenas/terra.js`, `blecaute.rol` | [NASA, relatório 20000032921](https://ntrs.nasa.gov/citations/20000032921): o ônibus espacial invertia a inclinação com até 90 graus | Física |

## 11. Câmera

| Lei | No filme | Onde | Situação |
|---|---|---|---|
| **Borrão de movimento** | cada quadro soma N imagens espalhadas no tempo em que o obturador fica aberto, 1/60 s por padrão | `src/nucleo.js:170` | Física de câmera |
| **Serrilhado** | cada amostra é deslocada menos de um ponto (sequência de Halton) | `src/nucleo.js:172` | Técnica de imagem |
| **Revelação** (AgX) | luz forte perde cor aos poucos, como em filme | `src/nucleo.js:56` | Licença |
| **Halo em volta de luz forte** | 8 níveis de borrão somados | `src/nucleo.js:200` | Licença |

## 12. Números escritos na tela

Os letreiros nasceram às 22:24:39, em `src/grafico.js`. Conferi cada número por conta própria ou em fonte aberta.

| Letreiro | Conta ou fonte | Confere? |
|---|---|---|
| Amazônia, "cerca de 390 bilhões de árvores" | estimativa de 2013 a partir de 1.170 áreas medidas ([Field Museum](https://www.fieldmuseum.org/blog/how-many-trees-are-there-amazon)) | sim, é estimativa |
| "uns 20 bilhões de toneladas de vapor por dia" | valor de Antonio Nobre, do INPE ([TED](https://www.ted.com/ideas/this-airborne-river-may-be-the-largest-river-on-earth/)) | sim, é estimativa |
| Abrolhos, "o maior conjunto de recifes do Atlântico Sul" | "the largest and richest coral reef complex in the South Atlantic" ([artigo na PLOS ONE](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0054260)) | sim |
| São Paulo, "11,4 milhões de pessoas" | [Censo 2022](https://servicodados.ibge.gov.br/api/v3/agregados/4709/periodos/2022/variaveis/93?localidades=N6[3550308]): 11.451.999; [estimativa de 2026](https://servicodados.ibge.gov.br/api/v3/agregados/6579/periodos/-1/variaveis/9324?localidades=N6[3550308]): 11.911.337 | **não**: 11,5 pelo Censo, 11,9 hoje |
| MASP, "74 metros de vão livre" | [Revista Arquitetura e Lugar](https://revistas.editora.ufcg.edu.br/index.php/arql/article/download/6321/3863/12134) | sim |
| "um quilômetro de nuvem pesa umas 500 toneladas" | 1 km³ × 0,5 g de água por m³ = 500 t ([Serviço Geológico dos EUA](https://www.usgs.gov/media/images/how-much-does-a-cloud-weigh)) | sim, mas falta "cúbico" |
| "o ar acabou" (Modo foguete) | o letreiro entra a 22 km de altura, onde ainda resta cerca de 5% do ar do nível do mar | simplificação |
| "7,7 km/s" e "92 minutos", a 400 km | v = √(μ/r) = 7,67 km/s; T = 2πr/v = 92,4 min | sim |
| "384.400 km" e "cabem trinta Terras" | 384.400 ÷ 12.742 = 30,2, de centro a centro. Entre as superfícies cabem 29,5; o desenho encolhe as Terras em 1,6% para fechar 30 | sim, arredondado |
| "treze ímãs" | o canhão tem 13 bobinas (`src/canhao.js:24`) | sim |
| "imagem acelerada 60 vezes" | é o fator do código (`src/cenas/lua.js:13`) | sim |
| "só com um asteroide de uns 8 km" | equações 21 e 27 de [Collins, Melosh e Marcus 2005](https://articles.adsabs.harvard.edu/pdf/2005M%26PS...40..817C), com a gravidade da Lua, rocha, 45 graus e 17 a 20 km/s: de 7,9 a 8,6 km | sim |
| "4,4 km de fundo" | lei de Pike, 1,044·D^0,301 = 4,41 km para 120 km, da borda ao fundo ([equação 2 daqui](https://arxiv.org/pdf/2103.00291)) | o número, sim. O desenho mede da planície e soma 1,1 km de borda: dá 5,5 km |
| "sete cidades de São Paulo no buraco" | π·60² = 11.310 km² ÷ [1.521 km²](https://servicodados.ibge.gov.br/api/v3/agregados/4714/periodos/2022/variaveis/6318?localidades=N6[3550308]) = 7,4 | sim |
| "o da cápsula Orion aguentou uns 2.760 °C" | a NASA previa ["around 5,000 degrees Fahrenheit"](https://www.nasa.gov/humans-in-space/after-15-years-1000-tests-orions-heat-shield-ready-to-take-the-heat/), que são 2.760 °C. Depois do voo com tripulação, relatou ["exceeding 4,000 degrees"](https://www.nasa.gov/missions/artemis/artemis-2/rigorous-analysis-confirms-nasas-artemis-ii-heat-shield-performance/), acima de 2.200 °C | é previsão, não medida |

## 13. O que não consegui confirmar

- Coeficientes da refletância lunar de McEwen.
- A página oficial de Abrolhos. A frase "maior conjunto de recifes do Atlântico Sul" veio de um artigo científico, não do ICMBio.
- Tempo de abertura da cratera (0,8·√(R/g)) e expoentes da ejeção.
- Expoente 0,8 da nuvem de vapor e os 3,4 km/s do tremor na Lua.
- Fórmula de sustentação e fator de efeito solo de `voo.js`.
- As 1,81 vezes da garganta do F404, citadas em `bocal.js`, e a lei do calor pela raiz da distância, em `src/nave.js`.
- O fator 0,87 da queda de pressão no núcleo do vórtice, em `sonico.js`.
- Charnock 1955, Raupach 1994 e os 1,8 vezes de Raupach 1996, todos citados em `vento.js`.
- Vida de 3,85 s da espuma.
- Coeficientes do Fresnel rugoso de Bruneton 2010.
