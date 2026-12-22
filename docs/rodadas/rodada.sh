#!/bin/bash
# Fotografa o estado das quatro frentes (só leitura delas): guarda aqui os arquivos que diferem da cópia de partida
# e mostra o que mudou desde a rodada anterior. Uso: bash rodada.sh r02 [r01]
cd "$(dirname "$0")" || exit 1
R=$1; ANT=$2; BASE=/e/nave/tmp/base-src; G="git -c core.autocrlf=false -c core.safecrlf=false --no-pager diff --no-index"
mkdir -p $R; date '+%Y-%m-%d %H:%M:%S' | tee $R/hora.txt
for f in nave nave-jato nave-aviao nave-natureza; do
  echo "################ $f"
  (cd /e/$f && find src ferramentas -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.py' -o -name '*.html' -o -name '*.glsl' \)) | sort | while read -r a; do
    o=/e/$f/$a; case $a in src/*) b=$BASE/${a#src/};; *) b=/e/nave/$a; [ $f = nave ] && b=/nada;; esac
    if [ $f = nave ] && [[ $a == ferramentas/* ]] || ! cmp -s "$o" "$b"; then mkdir -p "$R/$f/$(dirname $a)"; cp -p "$o" "$R/$f/$a"; fi
  done
  $G --stat $BASE /e/$f/src 2>/dev/null | tail -20
  if [ -n "$ANT" ]; then echo "--- desde $ANT:"; mkdir -p "$ANT/$f" "$R/$f"; $G --stat "$ANT/$f" "$R/$f" 2>/dev/null | tail -20; echo "--- fotos novas:"; find /e/$f/fotos -type f -newer "$ANT/hora.txt" -printf '%TH:%TM %s %P\n' | sort; fi
done
