"""Gera efeitos no ElevenLabs (som v3) uma vez só: arquivo que já existe não é refeito. Uso: python -I -X utf8 eleven.py [nome ...]
A chave vem da variável de ambiente ELEVENLABS_API_KEY e nunca é mostrada."""
import json, os, sys, urllib.request, urllib.error
PASTA = 'E:/nave/baixados/eleven/'
# nome: (segundos, emenda sem fim, influência do texto, texto)
P = {
 'disparo': (4, 0, .5, 'Massive electromagnetic railgun firing once at the very start, explosive metallic slam with violent recoil, deep bass shockwave, then ringing metal hull resonance fading out. Cinematic, realistic, no music'),
 'jato_perto': (20, 1, .5, 'Military fighter jet afterburner at full power recorded thirty meters behind the engine, constant deep thunderous roar with tearing crackle, perfectly steady level, real airbase field recording, no voices, no music'),
 'jato_voo': (15, 1, .5, 'Fighter jet cruising at low altitude recorded from a chase plane flying right beside it, sustained powerful jet roar with rushing wind, steady, realistic field recording, no voices, no music'),
 'turbina': (12, 1, .5, 'Close-up of a jet engine air intake running at high speed, piercing turbine whine with powerful suction of air, steady, realistic recording, no music'),
 'passagem': (7, 0, .5, 'Fighter jet low pass at very high speed: distant whistle approaching for two seconds, screaming past extremely close, then long tearing afterburner roar moving away. Real airshow recording, no crowd, no music'),
 'vai_embora': (14, 0, .5, 'Fighter jet flies directly overhead right at the start and then flies away over the open ocean, the deep roar slowly fading into the far distance for many seconds, realistic recording, no music'),
 'estrondo': (4, 0, .5, 'Extremely loud double sonic boom from a supersonic fighter jet passing very close, two sharp explosive cracks in quick succession, then deep rolling echo over the sea. Real recording, no music'),
 'rompe_nuvem': (4, 0, .4, 'Fighter jet bursting upward out of a thick cloud toward the camera, muffled rumble building fast and suddenly opening into a bright powerful roar with a huge rush of air. Cinematic, no music'),
 'cabine': (15, 1, .5, 'Inside a fighter jet cockpit in level flight, muffled engines, smooth airflow hissing over the canopy, faint electronic hum, steady, no voices, no beeps, no music'),
 'turbulencia': (8, 0, .5, 'Inside an aircraft cockpit flying through a dense storm cloud, heavy buffeting, shaking and rattling panels, ice crystals pelting the glass canopy, no voices, no music'),
 'trovao1': (6, 0, .5, 'Lightning strike extremely close, violent thunder crack at the very start followed by long deep rolling rumble, inside a storm cloud, no rain, no music'),
 'trovao2': (6, 0, .5, 'Close thunderclap with a sharp tearing crack and heavy low rumble rolling away, huge storm, no rain, no music'),
 'foguete': (10, 1, .5, 'Inside a spacecraft during rocket ascent, deep powerful structural rumble and vibration of the engines through the hull, steady, no voices, no music'),
 'corta_motor': (4, 0, .5, 'Inside a spacecraft, the rocket engine rumble stops abruptly at the start with a dull thump, metal structure creaks and settles, then near silence. No voices, no music'),
 'controle': (1.5, 0, .5, 'Spacecraft attitude thruster firing one short burst heard from inside the hull, dull valve clunk and muffled pressurized gas hiss, no music'),
 'freio_lua': (6, 0, .5, 'Spacecraft main engine burn in space heard only through the metal hull, very deep muffled low frequency rumble, steady, no music'),
 'portas': (3, 0, .5, 'Heavy weapon bay doors opening on a spacecraft, strong hydraulic servo motor whirring for two seconds, ending with a solid metal locking clunk, no music'),
 'carga': (3, 0, .5, 'Giant railgun capacitors charging up, rising electric whine with crackling high voltage energy growing more and more intense until maximum, no shot, no release, no music'),
 'impacto': (12, 0, .5, 'Colossal asteroid impact at the very start, apocalyptic sub bass explosion, enormous shockwave, then a very long deep rumbling decay with falling debris. Cinematic, realistic, no music'),
 'reentrada': (12, 0, .5, 'Spacecraft atmospheric reentry seen from outside, roaring plasma fire growing stronger and stronger, violent turbulent burning airflow with deep rumble, realistic, no voices, no music'),
 'apagao': (10, 0, .5, 'Inside a space capsule during violent atmospheric reentry, extreme shaking, rattling metal panels and loose parts, roaring plasma outside, no voices, no alarms, no music'),
 'estatica': (7, 0, .5, 'Aircraft radio losing signal, harsh static noise with broken bursts of interference and dropouts, no words, no music'),
 'folhas': (8, 1, .5, 'Jet wash blasting through a dense jungle canopy, thousands of leaves and branches thrashing in violent wind, steady, no engine, no music'),
 'spray': (8, 1, .5, 'Violent jet blast tearing across the ocean surface, hissing water spray and mist, steady, no engine, no music'),
 'mar': (15, 1, .5, 'Open ocean swell at sunset, soft rolling waves far from the shore, gentle wind, calm, realistic field recording, no birds, no music'),
 'floresta': (15, 1, .5, 'Amazon rainforest at early morning, dense insects, exotic birds and distant howler monkeys, realistic field recording, no music'),
 'cidade': (10, 1, .5, 'Huge city in the late afternoon heard from a rooftop, distant dense traffic, car horns, motorcycles and buses, realistic field recording, no music, no voices close'),
 'vento_alto': (10, 1, .5, 'Strong steady wind above the clouds at high altitude, airy and wide, realistic, no music'),
 # segunda leva: tomadas refeitas porque a primeira soava como outra coisa, e os sons curtos da camada 2D
 'turbina2': (12, 1, .7, 'Jet engine turbine whine, high pitched steady whistle of a fighter jet idling on the tarmac, recorded very close to the air intake, real airport recording'),
 'apagao2': (10, 0, .7, 'Violent turbulence inside a small metal capsule: loud rattling of loose metal panels, buckles and equipment, roaring fire outside, chaotic irregular shaking, raw field recording'),
 'controle2': (1, 0, .6, 'One short burst of pressurized gas from a valve, pssht, muffled, with a soft mechanical click at the start'),
 'carga2': (3, 0, .6, 'Electric charge up: low hum turning into a high pitched whine that keeps climbing in pitch and loudness during the whole three seconds, loudest at the very end, crackling electricity'),
 'spray2': (8, 1, .6, 'Continuous rushing water: powerful speedboat wake with white water spray and hissing foam, steady, recorded close to the surface'),
 'floresta2': (15, 1, .6, 'Tropical rainforest dawn chorus, cicadas and crickets buzzing, toucans and parrots calling, frogs, clear nature recording, no rumble, no vehicles'),
 'turbulencia2': (8, 1, .6, 'Airplane cabin during heavy turbulence, strong wind roar outside, plastic panels creaking and rattling continuously, realistic recording'),
 'disparo2': (4, 0, .6, 'One huge cannon shot, a single violent explosion bang at the very start, heavy metal recoil clank, then a short deep echo. Realistic artillery recording, no music, no drone, no riser'),
 'estalo1': (3, 0, .6, 'One single sonic boom from a supersonic jet, an extremely sharp explosive crack at the very start, then a short deep rolling echo outdoors'),
 'estalo2': (3, 0, .6, 'Single supersonic boom crack, very close, thunderous bang at the very start with deep bass and an open air echo'),
 'casco': (5, 0, .6, 'Huge metal ship hull struck once at the very start, deep metallic resonance and vibration slowly fading away for five seconds'),
 'predios': (8, 1, .6, 'Fast car driving past pillars in a tunnel with the window open, rhythmic air whooshes passing close on the left and right, steady speed, no engine'),
 'cabine_espaco': (12, 1, .6, 'Quiet spacecraft cabin interior in orbit, soft ventilation fans and faint electrical hum, calm and steady, no beeps, no voices'),
 'tique': (.5, 0, .6, 'One single very soft short interface tick, clean and subtle'),
 'bipe': (.5, 0, .6, 'One single short electronic radar targeting beep'),
 'trava': (1.2, 0, .6, 'Fighter jet missile lock tone, one steady electronic tone'),
 'sinal': (1.5, 0, .6, 'Radio static suddenly clears and two soft clean confirmation beeps follow'),
 'sopro': (1, 0, .6, 'Short soft airy whoosh, subtle transition, very quick'),
 'sopro_grave': (3, 0, .6, 'Deep slow low pitched whoosh passing by, airy and smooth'),
 'titulo': (5, 0, .6, 'Single deep soft sub bass boom at the very start with a long airy tail, elegant and subtle'),
 'tique2': (.5, 0, .6, 'Single soft wooden click, close and dry, very short'),
 'tique3': (.5, 0, .6, 'Single quiet camera autofocus confirmation beep, short'),
 'chicote': (3, 0, .6, 'Jet fighter flyby extremely fast and close, sudden loud whoosh with ripping air at one second, then quickly gone'),
 'gelo': (6, 1, .6, 'Fine hail and ice crystals pelting a glass windshield, dense light ticking, steady, no wind, no rumble'),
 'alarme': (2, 0, .6, 'Two soft low electronic cockpit confirmation beeps, clean, quiet room'),
}
def chave(): return os.environ['ELEVENLABS_API_KEY']
def gera(nome, fmt='wav_48000'):
    d, laco, inf, txt = P[nome.split('@')[0]]; arq = PASTA + nome.replace('@', '_') + ('.wav' if fmt.startswith('wav') else '.mp3')
    if os.path.exists(arq): return print(nome, 'já existe')
    q = urllib.request.Request('https://api.elevenlabs.io/v1/sound-generation?output_format=' + fmt, data=json.dumps({'text': txt, 'duration_seconds': d, 'loop': bool(laco), 'prompt_influence': inf, 'model_id': 'eleven_text_to_sound_v3'}).encode(), headers={'xi-api-key': chave(), 'Content-Type': 'application/json'})
    try:
        r = urllib.request.urlopen(q, timeout=180); b = r.read(); open(arq, 'wb').write(b); print(nome, len(b), 'bytes', 'custo', r.headers.get('character-cost'), r.headers.get('content-type'))
    except urllib.error.HTTPError as e:
        m = e.read().decode()[:400]; print(nome, fmt, 'erro', e.code, m)
        if fmt.startswith('wav'): return gera(nome, 'mp3_44100_128')
if __name__ == '__main__':
    os.makedirs(PASTA, exist_ok=True)
    for n in sys.argv[1:] or P: gera(n)
