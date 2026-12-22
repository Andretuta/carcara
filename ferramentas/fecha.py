"""Fecha o filme: junta os trechos em 4K, põe a trilha e gera a cópia leve em 1080p, tudo na placa. Uso: python -X utf8 ferramentas/fecha.py [pasta=E:/nave/final]"""
import glob, os, subprocess, sys
P = next(iter(sys.argv[1:]), 'E:/nave/final'); TOTAL = 5640; fim = 0
arq = sorted(f.replace('\\', '/') for f in glob.glob(P + '/[0-9]*_*.mp4') if '.parte.' not in f)
for f in arq:
    a, b = map(int, os.path.basename(f).split('_')[0].split('-')); assert a == fim, f'buraco ou sobra antes de {f}: esperava {fim}'; fim = b
assert fim == TOTAL, f'parou em {fim}'
open(P + '/lista.txt', 'w', encoding='utf-8').write(''.join(f"file '{f}'\n" for f in arq))
ff = lambda *a: subprocess.run(['ffmpeg', '-y', '-v', 'error', *a], check=True)
g, l = P + '/carcara-4k.mp4', P + '/carcara-1080p.mp4'
ff('-f', 'concat', '-safe', '0', '-i', P + '/lista.txt', '-i', 'E:/nave/projeto/assets/som/trilha.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '384k', '-ar', '48000', '-t', str(TOTAL / 30), '-movflags', '+faststart', g)
ff('-hwaccel', 'cuda', '-hwaccel_output_format', 'cuda', '-i', g, '-vf', 'scale_cuda=1920:1080:interp_algo=lanczos', '-c:v', 'h264_nvenc', '-preset', 'p7', '-tune', 'hq', '-multipass', 'fullres', '-rc', 'vbr', '-b:v', '9M', '-maxrate', '20M', '-bufsize', '30M', '-spatial-aq', '1', '-temporal-aq', '1', '-rc-lookahead', '32', '-bf', '3', '-g', '60', '-c:a', 'copy', '-movflags', '+faststart', l)
for f in (g, l):
    n = subprocess.run(['ffprobe', '-v', 'error', '-count_packets', '-select_streams', 'v', '-show_entries', 'stream=width,height,avg_frame_rate,nb_read_packets,color_space,color_transfer,color_primaries,duration', '-of', 'csv=p=0', f], capture_output=True, text=True).stdout.strip(); print(f, f'{os.path.getsize(f) / 1e6:.0f} MB', n); assert str(TOTAL) in n
