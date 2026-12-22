# Carcará

[Read in English](README.md)

Uma nave sai de uma nuvem na Amazônia, voa rente ao mar e à Avenida Paulista, sobe até a Lua, abre uma cratera com um tiro e volta para casa. São 3 minutos e 8 segundos de 3D escrito em código, com three.js. Nada foi filmado.

https://github.com/user-attachments/assets/bb62a1db-430c-4635-9341-244257867109

O player começa sem som: ligue no ícone do alto-falante. O GitHub aceita no máximo 10 MB por vídeo na página, então esse é o filme inteiro numa cópia leve. Com toda a qualidade:

- [4K, 962 MB](../../releases/download/v1.0/carcara-4k.mp4)
- [1080p, 222 MB](../../releases/download/v1.0/carcara-1080p.mp4)

Ou em 1080p aqui na página, um trecho por vez:

<details>
<summary><b>O filme em 1080p, em dez trechos</b></summary>

**0:00 Dentro da nuvem**

https://github.com/user-attachments/assets/39c82036-bfb0-4cbf-9275-8d79d58d7417

**0:16 Amazônia**

https://github.com/user-attachments/assets/58117487-4191-471a-9e8a-a6ff4f403097

**0:40 Mar e recifes de Abrolhos**

https://github.com/user-attachments/assets/70b9d9f5-e7f9-4dfd-89cc-468be5b672bc

**0:56 Velocidade do som e São Paulo**

https://github.com/user-attachments/assets/a4fdb182-a7b1-4b9e-bfad-9e7faf9ac32b

**1:20 Subida pela tempestade**

https://github.com/user-attachments/assets/2b3009cb-611a-4bee-a5b7-d2bfb735043a

**1:36 Começo do espaço e órbita**

https://github.com/user-attachments/assets/d619aa62-99fc-464e-9835-1897843bb6bb

**1:52 O caminho até a Lua**

https://github.com/user-attachments/assets/bc6cf628-66d4-4a03-a683-282afab81fba

**2:13 O tiro e a cratera**

https://github.com/user-attachments/assets/863fdd26-bae1-4a55-bebe-c7313a8eded3

**2:36 A volta pela atmosfera**

https://github.com/user-attachments/assets/aa6eba2d-65c0-494a-93f6-5bd1e96d7bba

**2:52 Pôr do sol no mar**

https://github.com/user-attachments/assets/162ab193-65f3-4df6-9090-d556d04dff88

</details>

## Quanto tempo levou

Do primeiro arquivo ao filme pronto foram **16 h 18 min**, das 18h03 de 21/12/2026 às 10h21 do dia seguinte:

| Fase | Horário | Tempo |
|---|---|---|
| Primeira versão inteira, já com som | 18h03 às 23h25 | 5 h 22 min |
| Alterações depois de ver essa prévia | 23h25 às 2h32 | 3 h 07 min |
| Render em 4K, parando para consertar | 2h32 às 10h21 | 7 h 49 min |

**Render.** Os 5.640 quadros que estão no filme levaram **3 h 59 min** numa RTX 3060, cerca de 2,5 segundos cada um. Os trechos refeitos depois de um conserto somaram mais 2 h 06 min de placa, sem contar as tentativas interrompidas.

**Alterações.** Este é o tempo entre o pedido e a peça pronta. Muitas andaram juntas, então a soma passa do total:

| Alteração | Tempo |
|---|---|
| Mata, água e vento com física | 2 h 48 min |
| Cabine nova, combinando com a fuselagem | 2 h 05 min |
| Compartimento e portas do canhão | 2 h 01 min |
| Bocal do motor que abre e fecha | 1 h 46 min |
| Flapes e outras partes móveis | 1 h 46 min |
| Barriga da nave, água e peças fora do lugar | 1 h 41 min |
| Textura fina, turbinas e barreira do som | 1 h 38 min |
| Reentrada e Terra vista do alto | 1 h 21 min |
| Chama do jato | 1 h 03 min |
| Logo e @ na pintura | 43 min |
| Música e efeitos no ElevenLabs | 27 min |
| Voo de abertura mais estável | 11 min |

## Etapas

A [primeira prévia do filme inteiro](../../releases/download/v1.0/primeira-previa.mp4), das 23h25, mostra como estava no meio do caminho. Estas são as primeiras versões ao lado do que entrou no filme:

| Primeira versão | No filme |
|---|---|
| ![Nave lisa, no estúdio](docs/imagens/pares/nave-antes.jpg) | ![Nave com chapas, rebites e marcas, em órbita](docs/imagens/pares/nave-filme.jpg) |
| ![Mata em manchas, com o jato em bolhas](docs/imagens/pares/mata-antes.jpg) | ![Mata com árvores separadas e neblina no rio](docs/imagens/pares/mata-filme.jpg) |
| ![Mar com espuma em blocos de fumaça](docs/imagens/pares/mar-antes.jpg) | ![Mar com ondas, espuma e reflexo do sol](docs/imagens/pares/mar-filme.jpg) |
| ![Cabine de moldura reta](docs/imagens/pares/cabine-antes.jpg) | ![Cabine com arco, visor e telas, na Avenida Paulista](docs/imagens/pares/cabine-filme.jpg) |
| ![Impacto na Lua em raios retos](docs/imagens/pares/impacto-antes.jpg) | ![Impacto na Lua com 10 milhões de grãos](docs/imagens/pares/impacto-filme.jpg) |
| ![Cratera clara, com a lava como tinta](docs/imagens/pares/cratera-antes.jpg) | ![Cratera escura, com rachaduras acesas](docs/imagens/pares/cratera-filme.jpg) |
| ![Reentrada com riscos paralelos](docs/imagens/pares/reentrada-antes.jpg) | ![Reentrada com gás turbulento e casco em brasa](docs/imagens/pares/reentrada-filme.jpg) |

1. **Dados.** Texturas, relevo, imagens de satélite e o mapa de São Paulo, tudo de fontes abertas.
2. **Cenas.** Nuvens, nave, mar, cabine, mata, cidade, planeta, Lua e reentrada, cada uma num arquivo de `src/cenas`.
3. **Detalhe.** Jato calculado, bocal com pétalas que abrem e fecham, flapes, turbina, vento e ondas. As fórmulas e as fontes estão em [Física](docs/FISICA.md).
4. **Montagem.** 24 planos numa música com um compasso a cada 4 segundos, com letreiros em 2D por cima.
5. **Som.** Música e efeitos gerados no ElevenLabs e mixados em `ferramentas/som.py`.
6. **Conferência.** Três revisões com fotos em 4K. O render final parou duas vezes para consertar o que apareceu nelas.
7. **Render.** 5.640 quadros em 4K, divididos em 51 trechos: 3 h 59 min numa RTX 3060.

O passo a passo está nestes documentos:

| Documento | O que tem |
|---|---|
| [Diário](docs/DIARIO.md) | linha do tempo com fotos de cada rodada |
| [Observações](docs/OBSERVACOES.md) | defeitos achados durante o trabalho |
| [Inspeção](docs/ACHADOS-INSPECAO.md) | consertos da revisão final |
| [Arquitetura](docs/ARQUITETURA.md) | como um quadro é desenhado, do dado ao pixel |
| [Física](docs/FISICA.md) | cada fórmula, de onde veio e o que foi inventado |
| [Como usar](docs/COMO-USAR.md) | tirar fotos, renderizar e conferir |
| [Créditos](docs/CREDITOS.md) | fontes e licenças |
| [Rodadas](docs/rodadas) | o código como estava em cada uma das 18 rodadas |

## Como funciona

- Cada quadro é a média de 10 a 42 amostras, tiradas em instantes um pouco diferentes. É isso que dá o borrão de movimento e as bordas lisas.
- Nuvens, neblina, jato e plasma são volumes calculados por pixel.
- São Paulo vem do OpenStreetMap, e a Lua, do relevo medido pela sonda LRO. A cratera de 120 km é inventada.
- Tudo depende só do instante pedido. O [HyperFrames](https://hyperframes.heygen.com) pede um quadro por vez e grava o vídeo na placa.

## Rodar no seu computador

As texturas ficaram de fora: são 2,8 GB vindos de outros sites. Os scripts de `ferramentas` baixam e preparam quase tudo; três pastas foram baixadas à mão, e os endereços estão nos [créditos](docs/CREDITOS.md). Os sons também não estão aqui, porque os termos do ElevenLabs só deixam circular os efeitos misturados a outro material.

Precisa de Windows, placa NVIDIA de 12 GB, Node, ffmpeg e Python com numpy, scipy, Pillow e fontTools. Os caminhos estão fixos em `E:/nave`:

```powershell
git clone https://github.com/Andretuta/carcara.git E:/nave
cd E:/nave
npm install
node ferramentas/voo.teste.mjs   # confere as contas do voo, sem textura e sem placa
```

Com as texturas no lugar, siga [Como usar](docs/COMO-USAR.md).

## Créditos

- São Paulo: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), dados sob licença ODbL.
- Brasil e São Paulo vistos do alto: [EOxCloudless](https://cloudless.eox.at) by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Mapa de nuvens da Terra: [Solar System Scope](https://www.solarsystemscope.com/textures/) (INOVE), CC BY 4.0, imagem modificada.
- Relevo de São Paulo: [Terrain Tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) (Tilezen); global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey; ETOPO1 terrain data U.S. National Oceanic and Atmospheric Administration.
- Terra, luzes noturnas, ciclone e Lua: NASA (Blue Marble, Black Marble, GIBS/Worldview e [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720)). A NASA não patrocina nem endossa este vídeo.
- Mapa do painel: Made with [Natural Earth](https://www.naturalearthdata.com).
- Modelos e texturas: [Poly Haven](https://polyhaven.com/license) e [ambientCG](https://docs.ambientcg.com/license/), CC0.
- Fontes: Barlow Condensed, B612 e Instrument Sans, SIL Open Font License 1.1.
- Música e efeitos: gerados no [ElevenLabs](https://elevenlabs.io).

As marcas Real Oficial e X, pintadas na nave, pertencem às empresas delas. O código ainda não tem licença aberta.
