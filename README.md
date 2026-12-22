# Carcará

[Leia em português](README.pt-BR.md)

A spaceship comes out of a cloud over the Amazon, skims the sea and Avenida Paulista in São Paulo, climbs to the Moon, blasts a crater into it with one shot and flies back home. It is 3 minutes and 8 seconds of 3D written in code, with three.js. Nothing was filmed.

https://github.com/user-attachments/assets/bb62a1db-430c-4635-9341-244257867109

The player starts muted: click the speaker icon to hear it. GitHub takes at most 10 MB per video on the page, so this is the whole film in a light copy. In full quality:

- [4K, 962 MB](../../releases/download/v1.0/carcara-4k.mp4)
- [1080p, 222 MB](../../releases/download/v1.0/carcara-1080p.mp4)

Or in 1080p right here, one part at a time:

<details>
<summary><b>The film in 1080p, in ten parts</b></summary>

**0:00 Inside the cloud**

https://github.com/user-attachments/assets/39c82036-bfb0-4cbf-9275-8d79d58d7417

**0:16 The Amazon**

https://github.com/user-attachments/assets/58117487-4191-471a-9e8a-a6ff4f403097

**0:40 The sea and the Abrolhos reefs**

https://github.com/user-attachments/assets/70b9d9f5-e7f9-4dfd-89cc-468be5b672bc

**0:56 The speed of sound and São Paulo**

https://github.com/user-attachments/assets/a4fdb182-a7b1-4b9e-bfad-9e7faf9ac32b

**1:20 Climbing through the storm**

https://github.com/user-attachments/assets/2b3009cb-611a-4bee-a5b7-d2bfb735043a

**1:36 The edge of space and orbit**

https://github.com/user-attachments/assets/d619aa62-99fc-464e-9835-1897843bb6bb

**1:52 The way to the Moon**

https://github.com/user-attachments/assets/bc6cf628-66d4-4a03-a683-282afab81fba

**2:13 The shot and the crater**

https://github.com/user-attachments/assets/863fdd26-bae1-4a55-bebe-c7313a8eded3

**2:36 Back through the atmosphere**

https://github.com/user-attachments/assets/aa6eba2d-65c0-494a-93f6-5bd1e96d7bba

**2:52 Sunset over the sea**

https://github.com/user-attachments/assets/162ab193-65f3-4df6-9090-d556d04dff88

</details>

## How long it took

From the first file to the finished film it took **16 h 18 min**, from 18:03 on 21 December 2026 to 10:21 the next day:

| Phase | From and to | Time |
|---|---|---|
| First full version, already with sound | 18:03 to 23:25 | 5 h 22 min |
| Changes after watching that preview | 23:25 to 02:32 | 3 h 07 min |
| 4K render, stopping for fixes | 02:32 to 10:21 | 7 h 49 min |

**Rendering.** The 5,640 frames in the film took **3 h 59 min** on an RTX 3060, about 2.5 seconds each. The parts rendered again after a fix added another 2 h 06 min of GPU time, not counting interrupted attempts.

**Changes.** This is the time between the request and the finished piece. Many ran side by side, so they add up to more than the total:

| Change | Time |
|---|---|
| Forest, water and wind with physics | 2 h 48 min |
| New cockpit, matching the fuselage | 2 h 05 min |
| Cannon bay and its doors | 2 h 01 min |
| Engine nozzle that opens and closes | 1 h 46 min |
| Flaps and other moving parts | 1 h 46 min |
| Ship's belly, water and misplaced parts | 1 h 41 min |
| Fine texture, turbines and the sound barrier | 1 h 38 min |
| Reentry and Earth seen from above | 1 h 21 min |
| Jet flame | 1 h 03 min |
| Logo and @ on the paintwork | 43 min |
| Music and sound effects in ElevenLabs | 27 min |
| Steadier opening flight | 11 min |

## Stages

The [first preview of the whole film](../../releases/download/v1.0/primeira-previa.mp4), from 23:25, shows how it looked halfway through. These are the first versions next to what made it into the film:

| First version | In the film |
|---|---|
| ![Smooth ship in the studio](docs/imagens/pares/nave-antes.jpg) | ![Ship with panels, rivets and markings, in orbit](docs/imagens/pares/nave-filme.jpg) |
| ![Blotchy forest, with the jet made of blobs](docs/imagens/pares/mata-antes.jpg) | ![Forest with separate trees and mist on the river](docs/imagens/pares/mata-filme.jpg) |
| ![Sea with foam in blocks of smoke](docs/imagens/pares/mar-antes.jpg) | ![Sea with waves, foam and the sun's reflection](docs/imagens/pares/mar-filme.jpg) |
| ![Cockpit with a straight frame](docs/imagens/pares/cabine-antes.jpg) | ![Cockpit with an arch, a visor and screens, on Avenida Paulista](docs/imagens/pares/cabine-filme.jpg) |
| ![Impact on the Moon in straight rays](docs/imagens/pares/impacto-antes.jpg) | ![Impact on the Moon with 10 million grains](docs/imagens/pares/impacto-filme.jpg) |
| ![Pale crater, with lava that looks like paint](docs/imagens/pares/cratera-antes.jpg) | ![Dark crater with glowing cracks](docs/imagens/pares/cratera-filme.jpg) |
| ![Reentry with parallel streaks](docs/imagens/pares/reentrada-antes.jpg) | ![Reentry with turbulent gas and a red-hot hull](docs/imagens/pares/reentrada-filme.jpg) |

1. **Data.** Textures, terrain, satellite images and the map of São Paulo, all from open sources.
2. **Scenes.** Clouds, ship, sea, cockpit, forest, city, planet, Moon and reentry, each in its own file in `src/cenas`.
3. **Detail.** A computed jet, a nozzle with petals that open and close, flaps, turbine, wind and waves. The formulas and their sources are in [Physics](docs/FISICA.md).
4. **Editing.** 24 shots cut to music with one bar every 4 seconds, with 2D titles on top.
5. **Sound.** Music and effects generated in ElevenLabs and mixed in `ferramentas/som.py`.
6. **Review.** Three reviews using 4K stills. The final render stopped twice to fix what they turned up.
7. **Render.** 5,640 frames in 4K, split into 51 parts: 3 h 59 min on an RTX 3060.

The step by step is in these documents, which are in Portuguese:

| Document | What is in it |
|---|---|
| [Diary](docs/DIARIO.md) | timeline with pictures from each round |
| [Notes](docs/OBSERVACOES.md) | defects found along the way |
| [Inspection](docs/ACHADOS-INSPECAO.md) | fixes from the final review |
| [Architecture](docs/ARQUITETURA.md) | how a frame is drawn, from data to pixel |
| [Physics](docs/FISICA.md) | each formula, where it came from and what was made up |
| [How to use](docs/COMO-USAR.md) | taking stills, rendering and checking |
| [Credits](docs/CREDITOS.md) | sources and licences |
| [Rounds](docs/rodadas) | the code as it was in each of the 18 rounds |

## How it works

- Each frame is the average of 10 to 42 samples, taken at slightly different instants. That is where the motion blur and the smooth edges come from.
- Clouds, mist, jet and plasma are volumes computed per pixel.
- São Paulo comes from OpenStreetMap, and the Moon from terrain measured by the LRO probe. The 120 km crater is made up.
- Everything depends only on the instant requested. [HyperFrames](https://hyperframes.heygen.com) asks for one frame at a time and encodes the video on the GPU.

## Running it on your computer

The textures were left out: they are 2.8 GB from other sites. The scripts in `ferramentas` download and prepare almost all of them; three folders were downloaded by hand, and the addresses are in the [credits](docs/CREDITOS.md). The sounds are not here either, because the ElevenLabs terms only allow the effects to be shared when mixed with other material.

You need Windows, a 12 GB NVIDIA card, Node, ffmpeg and Python with numpy, scipy, Pillow and fontTools. The paths are fixed to `E:/nave`:

```powershell
git clone https://github.com/Andretuta/carcara.git E:/nave
cd E:/nave
npm install
node ferramentas/voo.teste.mjs   # checks the flight maths, no textures or GPU needed
```

With the textures in place, follow [How to use](docs/COMO-USAR.md).

## Credits

- São Paulo: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), data under the ODbL licence.
- Brazil and São Paulo from above: [EOxCloudless](https://cloudless.eox.at) by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Earth's cloud map: [Solar System Scope](https://www.solarsystemscope.com/textures/) (INOVE), CC BY 4.0, modified image.
- São Paulo terrain: [Terrain Tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) (Tilezen); global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey; ETOPO1 terrain data U.S. National Oceanic and Atmospheric Administration.
- Earth, night lights, cyclone and Moon: NASA (Blue Marble, Black Marble, GIBS/Worldview and [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720)). NASA does not sponsor or endorse this video.
- Dashboard map: Made with [Natural Earth](https://www.naturalearthdata.com).
- Models and textures: [Poly Haven](https://polyhaven.com/license) and [ambientCG](https://docs.ambientcg.com/license/), CC0.
- Fonts: Barlow Condensed, B612 and Instrument Sans, SIL Open Font License 1.1.
- Music and effects: generated in [ElevenLabs](https://elevenlabs.io).

The Real Oficial and X trademarks painted on the ship belong to their companies. The code does not have an open licence yet.
