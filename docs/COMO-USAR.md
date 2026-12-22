# Como usar: fotos, render e conferência

Guia prático do filme da nave Carcará. Os comandos são de **PowerShell**, menos onde está escrito Bash.

- **Atualizado:** 22/12/2026, 10:30, com o filme pronto em `E:\nave\final` (`carcara-4k.mp4` e `carcara-1080p.mp4`).

## Resumo

| Quero | Comando |
|---|---|
| Uma foto rápida | `node E:\nave\ferramentas\foto.mjs cidade 3 --js "cena.plano='avenida'"` |
| Uma foto em 4K | acrescente `--l 3840 --n 32` |
| Vários instantes numa folha só | `node E:\nave\ferramentas\foto.mjs terra 0,2.4,5,7.9 --mosaico --col 2` |
| Testar as contas do voo, sem usar a placa | `node E:\nave\ferramentas\voo.teste.mjs` |
| Mudar uma cena do filme pronto | veja [Mudar uma cena](#mudar-uma-cena) |

## Antes de começar

O Chrome escreve muitos arquivos temporários. Para eles não encherem o disco do Windows, mande tudo para a pasta do projeto em cada janela nova do PowerShell:

```powershell
$env:TEMP = $env:TMP = 'E:\nave\tmp'
```

## Tirar fotos

```powershell
node E:\nave\ferramentas\foto.mjs <cena> <tempos> [opções]
```

Exemplo com quatro instantes de um plano e uma folha com todos:

```powershell
node E:\nave\ferramentas\foto.mjs terra 0,2.4,5,7.9 --l 1920 --n 9 --nome est3 --js "cena.plano='estrato'" --mosaico --col 2 --ml 960
```

| Opção | Para que serve | Padrão |
|---|---|---|
| `<cena>` | `nuvem`, `floresta`, `oceano`, `cidade`, `terra`, `lua`, `sonico`; `estudio` e `nuvens` são de teste | obrigatória |
| `<tempos>` | segundos dentro do plano, separados por vírgula | `0` |
| `--l` | largura em pixels; a altura sai em 16:9 | 1920 |
| `--n` | amostras por quadro: 4 para ver a composição, 9 para avaliar, 32 para o final | 4 |
| `--nome` | começo do nome do arquivo | nome da cena |
| `--js "..."` | código que roda antes de cada foto; enxerga `f` (filme), `cena` e `t` | vazio |
| `--vars "a;;b"` | tira a mesma foto com cada trecho de código, separados por `;;` | vazio |
| `--mosaico` | junta as fotos numa folha | desligado |
| `--col`, `--ml` | colunas do mosaico e largura de cada foto nele | 3 e 960 |

- **Escolher o plano:** use `--js "cena.plano='nome'"`. Os nomes e as durações estão em [ARQUITETURA.md](ARQUITETURA.md).
- **Onde saem:** `E:\nave\fotos\<nome>_<tempo>.png`, com hífen no lugar do ponto (`est3_2-4.png`). Com `--vars`, o final vira `_v0`, `_v1` e assim por diante. A folha é `<nome>_mosaico.jpg`.
- **Fotos com o mesmo nome são sobrescritas.** Troque o `--nome` para guardar o antes e o depois.
- **`--tela` aparece na ajuda, mas não existe no código.**

### Ler o resultado

```text
est3_2-4.png preparo 17.4s | quadro 1.20s (9 amostras) | tris 1.86M/amostra | tex 55
```

- **preparo:** carregar a cena, cerca de 17 a 19 s na primeira foto.
- **quadro:** tempo de desenhar. Em 1080p com 9 amostras ficou entre 0,1 e 3,5 s.
- **tris** e **tex:** triângulos por amostra e texturas na placa.
- **`[pag]`** é aviso da página. **`[erro]`** e **`[falha]`** são erros, e o comando termina com código 1.

### Se der errado

| O que aparece | O que fazer |
|---|---|
| O comando fica parado sem escrever nada | Outra foto está usando a placa. Espere. Se um processo morreu, a trava `E:\nave\tmp\gpu.lock` vence sozinha em 10 minutos |
| `[erro]` com `Shader Error` ou `VALIDATE_STATUS` | Um trecho de shader não compilou. A mensagem mostra a linha |
| Foto toda preta, branca ou da cor do fundo; no registro, `Context Lost` | Faltou memória ao Chrome *(dedução)*. Feche o que estiver aberto e repita. O comando termina com código 0 mesmo assim |
| Árvores sem folha ou céu sem nuvem numa cena que já estava certa | Mesma causa provável. **Não há aviso nenhum**: compare com uma foto antiga do mesmo plano |
| `too many texture image units` ou parecido | Passou de 16 texturas no mesmo shader (ver o item M1 de [OBSERVACOES.md](OBSERVACOES.md)) |
| Erro do esbuild antes de abrir o Chrome | Erro de escrita num `.js`. A mensagem traz arquivo e linha |
| O Chrome não abre | O caminho dele está fixo em `ferramentas/foto.mjs:11`, com o número da versão. Se o HyperFrames baixar outra, atualize essa linha |

### Testes de contas, sem a placa

```powershell
node E:\nave\ferramentas\voo.teste.mjs
node E:\nave\ferramentas\bocal.teste.mjs
node E:\nave\ferramentas\superficies.teste.mjs
node E:\nave\ferramentas\baia.teste.mjs
```

Se alguma conta falhar, o comando para com `AssertionError`.

## Quadros do filme montado

`ferramentas\quadro.mjs` tira quadros pela linha do tempo do filme, já com a camada 2D, sem passar pelo HyperFrames:

```powershell
cd E:\nave
node ferramentas\quadro.mjs 0.5,12,45 --l 1920 --n 4 --nome previa --jpg --mosaico
node ferramentas\quadro.mjs 0:40:4 --nome inicio --jpg --mosaico
node ferramentas\quadro.mjs 113,115.5,119.3,180 --so2d --nome texto --mosaico
```

- Os tempos são os do filme. `0:40:4` quer dizer de 4 em 4 segundos, de 0 até antes de 40.
- `--n 0` usa as amostras do roteiro. `--so2d` desenha só a camada 2D e não entra na fila da placa.
- **Olhe os quadros um por um.** Com pouca memória livre, um quadro pode sair sem nuvens ou sem o mar e o comando não avisa (item A8 de [OBSERVACOES.md](OBSERVACOES.md)).

## Mudar uma cena

O filme final é feito de 51 trechos em `E:\nave\final`. Para mudar uma cena, basta refazer os trechos dela e juntar tudo de novo:

```powershell
cd E:\nave
$env:TEMP = $env:TMP = 'E:\nave\tmp'
node ferramentas\quadro.mjs 150,153 --nome teste --jpg          # 1. veja a mudança em fotos
node ferramentas\render.mjs cratera --refaz                     # 2. refaça o plano (os nomes estão em src\roteiro.js)
python -X utf8 ferramentas\confere_final.py --folhas            # 3. quadros vazios, parados, piscadas, emendas e folhas para olhar
python -X utf8 ferramentas\fecha.py                             # 4. junta, põe a trilha e gera os dois vídeos (menos de 2 minutos)
```

- **Só um pedaço do plano:** `node ferramentas\render.mjs 148:152 --refaz`, em segundos do filme.
- **Use sempre o passo de 4 segundos, que é o padrão.** Trechos de tamanhos diferentes na mesma pasta se sobrepõem, e o `fecha.py` recusa.
- **Não tire fotos com `quadro.mjs` durante o render:** ele reescreve `projeto\build\montagem.js`.
- **O filme inteiro** (`node ferramentas\render.mjs --refaz`) tem 5.640 quadros a uns 2,3 s cada: perto de 4 horas numa RTX 3060.
- **Cada Chrome reserva perto de 9 GB da memória do Windows.** Por isso o render usa um processo só.
- **30 quadros por segundo.** A turbina e o grão do filme foram feitos para 30.
- **O som não muda sozinho.** Se um plano mudar de duração ou de instante, rode `ferramentas\distancias.mjs` e `ferramentas\som.py` antes do `fecha.py`.

## Conferir

### O quadro sai sempre igual?

O filme só fica sem pulos se um instante sair idêntico sozinho ou no meio da sequência. O teste é tirar o mesmo instante duas vezes, com outro no meio:

```powershell
npx hyperframes snapshot --at 4,0,4 --no-end
```

Os dois quadros de 4 s precisam ser iguais byte a byte. Com a ferramenta de fotos dá para fazer o mesmo antes da montagem:

```powershell
node E:\nave\ferramentas\foto.mjs floresta 3 --nome soz --js "cena.plano='dossel'"
node E:\nave\ferramentas\foto.mjs floresta 5,3 --nome seq --js "cena.plano='dossel'"
```

Compare `soz_3.png` com `seq_3.png`. A natureza achou um defeito real desse jeito às 21:32 (ver [DIARIO.md](DIARIO.md)).

### O vídeo pronto

```powershell
# tamanho, quadros por segundo e duração
ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames:format=duration -of default=nw=1 E:\nave\final\carcara-4k.mp4

# volume: procure I = -14 LUFS e Peak abaixo de -1 dBFS
ffmpeg -hide_banner -nostats -i E:\nave\final\carcara-4k.mp4 -af ebur128=peak=true -f null -

# folha com um quadro a cada 5 segundos
ffmpeg -hwaccel cuda -v error -y -i E:\nave\final\carcara-4k.mp4 -vf "fps=1/5,scale=480:-2,tile=6x6" -frames:v 1 E:\nave\final\folha.jpg

# trechos pretos ou congelados
ffmpeg -hide_banner -nostats -i E:\nave\final\carcara-4k.mp4 -vf "blackdetect=d=0.5:pix_th=0.02,freezedetect=n=0.001:d=1" -an -f null -
```

Preto no espaço é normal. Trecho congelado não é. Depois dos números, assista ao filme inteiro.

### Créditos

Antes de publicar, confira se a descrição ou os letreiros trazem os textos obrigatórios de [CREDITOS.md](CREDITOS.md).

## Disco e placa

### Disco

- `npx hyperframes clean --dry-run` lista o que renders interrompidos deixaram para trás. Sem `--dry-run`, ele limpa.
- As fotos 4K somam rápido. Apague as que não servem mais em `fotos\`, nunca em `projeto\assets`.

### Trava da placa

- Fotos e render usam a mesma trava, a pasta `E:\nave\tmp\gpu.lock`. Só um por vez usa a placa.
- Ela vence em 10 minutos, mas uma foto pode durar até 15. Uma foto 4K muito longa pode ter a placa tomada por outra.
- Só apague a trava à mão se não houver nenhum `chrome-headless-shell` aberto.

## Refazer os dados

Só é preciso se `projeto\assets` se perder. Os originais ficam em `E:\nave\baixados`.

| Script em `ferramentas\` | O que faz |
|---|---|
| `baixar.py` | baixa texturas, modelos, mapas e imagens da NASA |
| `mapas.py`, `mapas2.py`, `mapas3.py` | Terra: relevo, satélite, nuvens, Grande São Paulo e luzes noturnas |
| `mapa.py` | mapa do Brasil do painel |
| `lua.py` | cor e relevo da Lua |
| `sp.py`, `osm_olha.py`, `fachadas.py` | São Paulo: prédios, ruas e fachadas |
| `mata.py`, `folhas.py` | árvores e folhas em uso |
| `folhagem.py` | folhas da mata |
| `verde.py` | mata do Trianon e gramados do Ibirapuera, em `projeto\assets-inspecao` |
| `discos.py` | Terra e Lua do mapa em escala |
| `marcas.py` | logo, X e nome pintados na nave |
| `eleven.py`, `eleven_musica.py`, `som.py` | efeitos, música e trilha final; os dois primeiros gastam créditos do ElevenLabs e pedem a chave na variável `ELEVENLABS_API_KEY` |
| `gltf.mjs` | converte os modelos baixados |

Três pastas foram baixadas à mão e **nenhum script as refaz**: `baixados\nasa\ciclone`, `baixados\nasa\noite` e `baixados\s2`. Os endereços estão em [CREDITOS.md](CREDITOS.md).

## Manter esta documentação

Os arquivos de `docs\` citam linhas do código, que mudam. Para atualizar os números depois de editar o filme:

```powershell
python -X utf8 E:\nave\docs\rodadas\linhas.py
```

Ele lista o que não achou. Os trechos procurados estão em `docs\rodadas\ancoras.tsv`.
