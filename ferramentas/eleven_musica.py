"""Compõe a música do filme no Eleven Music (music_v2_5) por um plano de trechos que troca de clima nos cortes.
Uso: python -I -X utf8 eleven_musica.py <nome da tomada>  → baixados/eleven/musica_<nome>.mp3 e .json (id da música, custo). A chave nunca é mostrada."""
import json, os, sys, urllib.request, urllib.error
sys.path.insert(0, 'E:/nave/ferramentas'); from eleven import chave, PASTA
SEM = ['vocals', 'singing', 'choir words', 'spoken word', 'lo-fi', 'abrupt tempo change']
# (segundos, seção, estilos). A 120 BPM cada compasso dura 2 s: todo trecho tem número par de compassos, senão a virada atrasa.
# A virada em 60 cai junto do segundo estrondo (59,93). O silêncio 138-140 e a parada em 98 são feitos na montagem (som.py).
T = [
 (16, 'Intro', ['instrumental cinematic orchestral film score', 'epic space adventure', 'warm lush string pad and analog synths', 'slow noble four note french horn melody', 'sense of wonder above the clouds', 'spacious hall reverb', '120 BPM', 'D minor', 'full and warm from the first second', 'great production quality']),
 (24, 'Instrumental Verse', ['pulsing sixteenth note string ostinato', 'light analog arpeggio', 'soft low taiko pulse', 'the four note horn melody returns', 'steady forward motion', 'adventurous', 'gradually growing']),
 (16, 'Instrumental Theme', ['broad soaring string melody', 'bright and open', 'full string section', 'warm brass harmony', 'ocean adventure', 'driving pulse continues']),
 (4, 'Instrumental Build', ['fast rising orchestral crescendo', 'snare roll', 'riser', 'tension about to explode']),
 (20, 'Instrumental Drop', ['powerful hybrid orchestral drop from the first beat', 'huge cinematic drums', 'driving synth bass', 'heroic brass melody', 'fast string ostinato', 'maximum energy']),
 (16, 'Instrumental Climb', ['darker and stormy', 'pounding low drums', 'rising chromatic strings', 'dramatic brass swells', 'climbing higher and higher']),
 (8, 'Instrumental Break', ['one last huge orchestral hit at the start', 'everything stops', 'long reverb tail fading into silence', 'single high sustained violin note', 'weightless']),
 (16, 'Instrumental Interlude', ['floating ambient', 'soft felt piano plays the four note melody', 'glassy shimmering synth pads', 'no drums', 'calm and infinite']),
 (20, 'Instrumental Tension', ['ominous low drone', 'ticking clock pulse', 'slowly rising dissonant strings', 'suspense building to the breaking point', 'louder and louder']),
 (16, 'Instrumental Climax', ['gigantic orchestral hit at the very start', 'massive low brass chords', 'thunderous taiko drums', 'majestic slow epic strings', 'awe inspiring', 'full orchestra']),
 (16, 'Instrumental Action', ['urgent fast string ostinato', 'relentless pounding drums', 'aggressive brass stabs', 'danger', 'peak intensity']),
 (16, 'Outro', ['sudden peaceful release', 'warm strings and solo piano play the four note melody slowly', 'golden sunset', 'emotional resolution in D major', 'soft final chord that rings out', 'gentle ending']),
]
if __name__ == '__main__':
    nome = sys.argv[1]; assert sum(t[0] for t in T) == 188
    plano = {'chunks': [{'text': f'[{s}]', 'duration_ms': d * 1000, 'positive_styles': e, 'negative_styles': SEM, 'context_adherence': 'medium' if s in ('Instrumental Climax', 'Outro') else 'high'} for d, s, e in T]}
    q = urllib.request.Request('https://api.elevenlabs.io/v1/music?output_format=mp3_48000_192', data=json.dumps({'composition_plan': plano, 'model_id': 'music_v2_5'}).encode(), headers={'xi-api-key': chave(), 'Content-Type': 'application/json'})
    try:
        r = urllib.request.urlopen(q, timeout=580); b = r.read(); open(f'{PASTA}musica_{nome}.mp3', 'wb').write(b)
        c = {k: v for k, v in r.headers.items() if k.lower() in ('song-id', 'character-cost', 'content-type')}; json.dump({**c, 'plano': plano}, open(f'{PASTA}musica_{nome}.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1); print(nome, len(b), 'bytes', c)
    except urllib.error.HTTPError as e: print('erro', e.code, e.read().decode()[:900]); sys.exit(1)
