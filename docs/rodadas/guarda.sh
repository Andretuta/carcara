#!/bin/bash
# Copia leve de uma foto (JPG, no máximo 1920 px de largura; sem placa de vídeo). Uso: guarda.sh origem nome_destino [largura]
L=${3:-1920}
ffmpeg -nostdin -v error -y -i "$1" -vf "scale='min($L,iw)':-2:flags=lanczos,format=yuvj420p" -frames:v 1 -q:v 3 "/e/nave/docs/imagens/$2.jpg" && ls -la "/e/nave/docs/imagens/$2.jpg" | awk '{print $5,$9}'
