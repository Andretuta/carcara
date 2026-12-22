# Créditos e licenças

Tudo o que entrou no filme e não foi feito pela equipe: dados, imagens, modelos, texturas, fontes e programas. As licenças foram lidas na página oficial de cada fonte em 21/12/2026, não de memória. O que não consegui confirmar está na última seção.

## Texto pronto para a descrição do vídeo

As quatro primeiras linhas são **obrigatórias**. As outras são cortesia ou boa prática.

> São Paulo: © OpenStreetMap contributors, dados sob licença ODbL. https://www.openstreetmap.org/copyright
>
> Brasil e São Paulo vistos do alto: EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016), licença CC BY 4.0, https://creativecommons.org/licenses/by/4.0/
>
> Mapa de nuvens da Terra: Solar System Scope (INOVE), licença CC BY 4.0, imagem modificada. https://www.solarsystemscope.com/textures/
>
> Relevo de São Paulo: Terrain Tiles (Tilezen); global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey; ETOPO1 terrain data U.S. National Oceanic and Atmospheric Administration.
>
> Terra, luzes noturnas, ciclone e Lua: NASA (Blue Marble, Black Marble, GIBS/Worldview e CGI Moon Kit). A NASA não patrocina nem endossa este vídeo.
>
> Mapa do painel: Made with Natural Earth.
>
> Música e efeitos sonoros: gerados no ElevenLabs.
>
> Modelos e texturas: Poly Haven e ambientCG (CC0). Fontes: Barlow Condensed, B612 e Instrument Sans (SIL Open Font License 1.1).

## O que é obrigatório e o que não é

| Fonte | Licença | Crédito | Uso comercial |
|---|---|---|---|
| OpenStreetMap | ODbL 1.0 | **obrigatório** | sim |
| EOX Sentinel-2 sem nuvens, **2016** | CC BY 4.0 | **obrigatório, com link** | sim |
| Solar System Scope | CC BY 4.0 | **obrigatório** | sim |
| Terrain Tiles (relevo) | por fonte | **obrigatório** | sim |
| Música e efeitos, ElevenLabs (plano pago) | termos do serviço | dispensado no plano pago | sim, menos cinema, TV, rádio e jogo de estúdio |
| NASA | sem direito autoral, em geral | pedido como boa prática | sim, sem sugerir endosso |
| Natural Earth | domínio público | dispensado | sim |
| Poly Haven | CC0 | dispensado | sim |
| ambientCG | CC0 1.0 | dispensado | sim |
| Barlow Condensed, B612, Instrument Sans | SIL OFL 1.1 | dispensado no vídeo | sim |

**Atenção:** a EOX tem mosaicos de vários anos. Os de 2016 e 2017 são CC BY; de 2019 em diante são CC BY-NC-SA, que **proíbe uso comercial**. O filme usa a camada `s2cloudless`, sem ano, que é a de 2016. Não troque sem ler a licença de novo.

**A tela final não substitui a descrição.** Os créditos desenhados em `src/grafico.js` citam todas as fontes obrigatórias, mas sem os links das licenças, que só cabem na descrição.

---

## Música e efeitos sonoros

Todo o som do filme foi gerado no ElevenLabs em 21/12/2026. Nenhuma gravação de terceiros entrou na trilha.

- **Música:** modelo `music_v2_5`, com plano de composição por trechos. Script `ferramentas/eleven_musica.py`; das três versões, ficou a `b`.
- **Efeitos e jato:** 53 sons do modelo `eleven_text_to_sound_v3`. Script `ferramentas/eleven.py`; os pedidos de cada som estão no próprio script.
- **Arquivos:** `baixados\eleven\`. A mixagem é `ferramentas/som.py`, que grava `projeto\assets\som\trilha.wav`.
- **Regras da música no plano usado**, lidas em 22/12/2026 nos [termos da música](https://elevenlabs.io/music-terms):
  - uso comercial liberado na internet e fora dela, **menos cinema, TV, rádio e jogo de estúdio**;
  - crédito não é exigido;
  - não pode publicar a música sozinha em Spotify e parecidos, nem revender como banco de trilhas;
  - quem publica segue a regra da rede sobre aviso de conteúdo feito com IA.
- **Regras dos efeitos:** podem entrar em vídeo, filme e propaganda com plano pago, sempre misturados a outro material. Não podem ser vendidos soltos. [Termos dos efeitos](https://elevenlabs.io/sound-effects-terms).

## Dados de lugar

### OpenStreetMap
- **O que é:** prédios, ruas, parques e árvores de São Paulo, em volta da Avenida Paulista.
- **Arquivos:** `baixados\osm\` (16 JSON), viram `projeto\assets\sp\`.
- **Autor:** colaboradores do OpenStreetMap.
- **Licença:** Open Database License (ODbL). https://www.openstreetmap.org/copyright
- **Exigência:** mostrar "© OpenStreetMap contributors" e deixar claro que os dados estão sob a ODbL.
- **Mudança feita:** prédios sem altura no mapa receberam altura sorteada (`ferramentas/sp.py:46`).

### Relevo de São Paulo: Terrain Tiles
- **Arquivos:** `baixados\relevo\` (ladrilhos de nível 13).
- **Autor:** projeto Tilezen, hospedado pela AWS. Para esta região os dados vêm de SRTM e GMTED2010 (USGS) e ETOPO1 (NOAA).
- **Licença:** cada fonte tem a sua, todas com atribuição. https://github.com/tilezen/joerd/blob/master/docs/attribution.md

### Natural Earth
- **O que é:** contorno de países, estados, rios e lagos do mapa no painel da cabine.
- **Arquivos:** `baixados\ne\` (4 arquivos, escala 1:10 milhões), viram `projeto\assets\mapas\`.
- **Autores:** Tom Patterson, Nathaniel Vaughn Kelso e colaboradores.
- **Licença:** domínio público. https://www.naturalearthdata.com/about/terms-of-use/

## Imagens da Terra

### NASA
| Arquivo | O que é | Endereço |
|---|---|---|
| `terra_21k.jpg` | Blue Marble Next Generation, agosto de 2004, com relevo e fundo do mar | https://visibleearth.nasa.gov/collection/1484/blue-marble |
| `terra_B2_500m.jpg` | o mesmo mosaico, ladrilho B2 (América do Sul), 500 m por ponto | idem |
| `terra_noite.jpg` | Black Marble 2016, luzes noturnas, 3 km por ponto | https://visibleearth.nasa.gov/images/144898/earth-at-night-black-marble-2016-color-maps |
| `baixados\nasa\ciclone\` | ciclone real de 16/06/2023, satélite Suomi NPP, câmera VIIRS | https://worldview.earthdata.nasa.gov/ |
| `baixados\nasa\noite\` | luzes noturnas do Brasil, camada `VIIRS_Black_Marble` de 2016 | idem |

- **Licença:** material da NASA em geral não tem direito autoral nos Estados Unidos. Ela pede para ser citada como fonte e proíbe sugerir endosso. https://www.nasa.gov/nasa-brand-center/images-and-media/
- **Texto pedido para as imagens do Worldview/GIBS:** "We acknowledge the use of imagery provided by services from NASA's Global Imagery Browse Services (GIBS), part of NASA's Earth Science Data and Information System (ESDIS)." https://www.earthdata.nasa.gov/engage/open-data-services-software-policies/data-use-guidance

### EOX, Sentinel-2 sem nuvens
- **O que é:** o Brasil e São Paulo vistos do alto, sem nuvens.
- **Arquivos:** `baixados\s2\`, viram `sp.jpg`, `sp10.jpg` e parte de `brasil.jpg`.
- **Autor:** EOX IT Services GmbH, com dados Copernicus Sentinel modificados, 2016.
- **Licença:** CC BY 4.0. Texto exigido no próprio serviço: https://tiles.maps.eox.at/wmts/1.0.0/WMTSCapabilities.xml

### Solar System Scope
| Arquivo | O que é | Uso |
|---|---|---|
| `nuvens_8k.jpg` | mapa mundial de nuvens | em uso (`projeto\assets\terra\nuvens.jpg`), na Terra vista do alto e na Terra vista da Lua |
| `via_lactea_8k.jpg` | Via Láctea | preparado (`via.jpg`), ainda sem uso na última leitura |

- **Autor:** INOVE, Solar System Scope.
- **Licença:** CC BY 4.0, com uso comercial. https://www.solarsystemscope.com/textures/
- **Cuidado:** em `ferramentas/baixar.py:100` estes arquivos estão na lista chamada `NASA`. **Não são da NASA.**

### Discos do mapa em escala
`projeto\assets\arte\terra.png` e `lua.png` foram montados por `ferramentas/discos.py` com imagens já listadas aqui: Blue Marble e LRO, da NASA, e o mapa de nuvens da Solar System Scope. Não pedem crédito a mais.

## Lua

- **O que é:** cor da superfície (câmera LROC WAC) e altura do terreno (altímetro LOLA), da sonda Lunar Reconnaissance Orbiter.
- **Arquivos:** `lua_cor_27k.tif`, `lua_cor_16k.tif`, `lua_relevo_64.tif`, viram `projeto\assets\lua\`.
- **Autores:** CGI Moon Kit, NASA Scientific Visualization Studio: Ernie Wright (USRA) e Noah Petro (NASA/GSFC).
- **Licença:** NASA, uso livre com crédito à fonte. https://svs.gsfc.nasa.gov/4720
- **Mudança feita:** a cratera do impacto e as crateras menores são inventadas pelo filme, por cima do relevo real.

## Modelos do Poly Haven (CC0)

Licença: https://polyhaven.com/license. Página de cada item: `https://polyhaven.com/a/<nome>`.

| Item | O que é | Autores |
|---|---|---|
| `jacaranda_tree`, `island_tree_02`, `pachira_aquatica_01`, `fern_02` | árvores e samambaia; as folhas também alimentam a prancha nova da mata | Rob Tuytel e Rico Cilliers |
| `boulder_01` | pedra | Rico Cilliers |
| `moon_rock_01` | pedra lunar | Greg Zaal, Rico Cilliers, Jenelle van Heerden e Dario Barresi |
| `moon_rock_02`, `moon_rock_05` | pedras lunares | Greg Zaal, Rico Cilliers e Jenelle van Heerden |

## Texturas do Poly Haven (CC0)

| Item | Autores |
|---|---|
| `aerial_beach_01`, `aerial_grass_rock`, `asphalt_02`, `brown_mud_rocks_01`, `coast_sand_rocks_02`, `coral_ground_02`, `dirty_concrete`, `grey_roof_01`, `metal_plate` | Rob Tuytel |
| `forest_ground_04` | Rob Tuytel e Rico Cilliers |
| `concrete_pavement`, `japanese_hackberry_bark`, `jolcham_oak_bark_01` | Charlotte Baglioni |
| `tarred_gravel` | Dimitrios Savva |
| `moon_01`, `moon_02`, `moon_dusted_01` | Greg Zaal, Rico Cilliers, Jenelle van Heerden e Dario Barresi |
| `moon_meteor_01` | Greg Zaal, Rico Cilliers e Jenelle van Heerden |

As duas cascas (`japanese_hackberry_bark` e `jolcham_oak_bark_01`) entraram às 20:50 pela frente da natureza e estão em `projeto\assets\natureza\` como `casca1` e `casca2`.

## Texturas do ambientCG (CC0 1.0)

Licença: https://docs.ambientcg.com/license/. Página de cada item: `https://ambientcg.com/a/<nome>`. Texto sugerido pelo site: "Created using <nome> from ambientCG.com, licensed under the Creative Commons CC0 1.0 Universal License."

| Onde aparece | Itens |
|---|---|
| Fachadas de São Paulo | `Facade001`, `Facade006`, `Facade018B`, `Facade020B`, `Facade021B`, `Facade023B`, `Facade024A` |
| Baixadas e fora de uso | `Facade018A`, `Facade020A`, `Facade021A`, `Facade023A` |
| Cabine | `Leather034A`, `Fabric061` |
| Nave | `Metal009`, `Metal046A`, `PaintedMetal004`, `Scratches004`, `SurfaceImperfections003`, `SurfaceImperfections012` |
| Prédios | `PaintedPlaster006`, `PaintedPlaster017` |

## Fontes

| Fonte | Onde aparece | Autor | Licença |
|---|---|---|---|
| Barlow Condensed | pintura da nave | Jeremy Tribby, © 2017 The Barlow Project Authors | SIL OFL 1.1, https://github.com/jpt/barlow |
| B612 e B612 Mono | telas da cabine | © 2012 The B612 Project Authors (Airbus) | SIL OFL 1.1, https://github.com/polarsys/b612 |

A licença permite usar no vídeo sem crédito. Só exige manter o texto da licença se os arquivos das fontes forem distribuídos.

## Programas

| Programa | Versão | Licença |
|---|---|---|
| three.js | 0.188.0 | MIT, https://github.com/mrdoob/three.js |
| HyperFrames (HeyGen) | 0.10.59 | Apache 2.0, https://hyperframes.heygen.com |
| GSAP | 3.15.1 | "No Charge" da Webflow, livre inclusive para uso comercial, https://gsap.com/community/standard-license/ |
| esbuild | 0.28.2 | MIT |
| puppeteer-core | 26.3.0 | Apache 2.0 |

Todo o resto (nave, cabine, jato, nuvens, oceano, árvores novas, crateras e cidade montada) é geometria e código escritos para o filme.

## O que não consegui confirmar

- **Worldview:** o site da NASA é só programa e não mostra o texto de crédito na página. A frase "We acknowledge the use of imagery from the NASA Worldview application" circula em páginas de terceiros; usei o texto oficial do GIBS, que serve as mesmas imagens.
- **Blue Marble e Black Marble:** as páginas foram migradas para science.nasa.gov e as que abri não trazem o nome dos autores. O crédito "NASA" cobre os dois.
- **ambientCG:** o nome da pessoa por trás do site não aparece nas páginas que li. Como é CC0, não é exigido.
- **EOX 2018:** não li a licença desse ano. O filme não usa.

## Marcas pintadas na nave

- **Real Oficial**, nas duas aletas: pedido do dono do vídeo em 22/12/2026. O desenho é o arquivo original do site, https://cdn.realoficial.com.br/logo_rofc.svg, sem alteração de forma. O nome usa Instrument Sans Bold, a mesma fonte do site. A marca pertence à empresa, e o uso dela depende da autorização da empresa.
- **X** e **@Algumporali2**, nas asas e nas naceles: perfil do dono do vídeo. O símbolo vem do pacote simple-icons (arquivo em CC0; a marca é da X Corp.) e aqui só identifica a rede do perfil.
- `ferramentas/marcas.py` gera `src/marcas.js` a partir dos dois SVG guardados em `baixados/realoficial/`.
