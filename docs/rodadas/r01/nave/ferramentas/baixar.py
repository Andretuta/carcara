"""Baixa os assets gratuitos do filme (Poly Haven CC0, ambientCG CC0, NASA dominio publico, OSM ODbL).

uso: python -I baixar.py modelos|texturas|facades-previa|facades <ids...>|nasa|osm
Pula o que ja existe. Cada grupo vai para a sua pasta em E:/nave/baixados.
"""
import json, os, sys, time, urllib.request, urllib.parse, zipfile
from concurrent.futures import ThreadPoolExecutor

RAIZ = "E:/nave/baixados"
UA = {"User-Agent": "asset-fetch/1.0", "Accept": "*/*"}


def abrir(url, dados=None, tent=4):
    for i in range(tent):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, data=dados, headers=UA), timeout=180)
        except Exception as e:
            erro = e
            time.sleep(3 * (i + 1))
    raise RuntimeError(f"{url}: {erro}")


def baixar(url, destino):
    if os.path.exists(destino) and os.path.getsize(destino) > 0:
        return destino
    os.makedirs(os.path.dirname(destino), exist_ok=True)
    tmp = destino + ".parcial"
    with abrir(url) as r, open(tmp, "wb") as f:
        while b := r.read(1 << 20):
            f.write(b)
    os.replace(tmp, destino)
    print(f"{os.path.getsize(destino) / 1e6:8.1f} MB {destino}", flush=True)
    return destino


def js(url):
    with abrir(url) as r:
        return json.load(r)


def modelo(mid, res="4k"):
    f = js(f"https://api.polyhaven.com/files/{mid}")["gltf"]
    g = f.get(res) or f[sorted(f)[-1]]
    g = g["gltf"]
    baixar(g["url"], f"{RAIZ}/modelos/{mid}/{mid}.gltf")
    for rel, info in g["include"].items():
        if ".." in rel:
            continue
        baixar(info["url"], f"{RAIZ}/modelos/{mid}/{rel}")


def textura(tid, res="4k", mapas=("Diffuse", "nor_gl", "Rough", "AO", "Displacement")):
    f = js(f"https://api.polyhaven.com/files/{tid}")
    for m in mapas:
        if m not in f:
            continue
        r = f[m].get(res) or f[m][sorted(f[m])[-1]]
        e = r.get("jpg") or r.get("png")
        baixar(e["url"], f"{RAIZ}/texturas/{tid}/{m.lower()}.{e['url'].rsplit('.', 1)[1]}")


def ambient(aid, res="4K-JPG"):
    d = f"{RAIZ}/ambientcg/{aid}"
    if os.path.isdir(d) and os.listdir(d):
        return
    z = baixar(f"https://ambientcg.com/get?file={aid}_{res}.zip", f"{RAIZ}/ambientcg/{aid}.zip")
    os.makedirs(d, exist_ok=True)
    with zipfile.ZipFile(z) as zz:
        for n in zz.namelist():
            if n.lower().endswith((".jpg", ".png")) and "/" not in n and ".." not in n:
                with zz.open(n) as a, open(f"{d}/{n}", "wb") as b:
                    b.write(a.read())
    os.remove(z)


def em_paralelo(fn, itens, n=6):
    with ThreadPoolExecutor(n) as p:
        for it, fut in [(i, p.submit(fn, i)) for i in itens]:
            try:
                fut.result()
            except Exception as e:
                print("FALHOU", it, e, flush=True)


MODELOS = ["jacaranda_tree", "island_tree_02", "pachira_aquatica_01", "fern_02",
           "moon_rock_01", "moon_rock_02", "moon_rock_05", "boulder_01"]
TEXTURAS = ["forest_ground_04", "brown_mud_rocks_01", "aerial_grass_rock",
            "aerial_beach_01", "coast_sand_rocks_02", "coral_ground_02",
            "asphalt_02", "concrete_pavement", "tarred_gravel", "grey_roof_01", "dirty_concrete",
            "moon_01", "moon_02", "moon_dusted_01", "moon_meteor_01", "metal_plate"]
SVS = "https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a004700/a004720/"
EO = "https://assets.science.nasa.gov/content/dam/science/esd/eo/images/"
NASA = {
    "lua_cor_16k.tif": SVS + "lroc_color_16bit_srgb_16k.tif",
    "lua_relevo_64.tif": SVS + "ldem_64_uint.tif",
    "terra_21k.jpg": EO + "bmng/bmng-topography-bathymetry/august/world.topo.bathy.200408.3x21600x10800.jpg",
    "terra_B2_500m.jpg": EO + "bmng/bmng-topography-bathymetry/august/world.topo.bathy.200408.3x21600x21600.B2.jpg",
    "terra_noite.jpg": EO + "imagerecords/144000/144898/BlackMarble_2016_3km.jpg",
    "lua_cor_27k.tif": SVS + "lroc_color_poles.tif",
    "nuvens_8k.jpg": "https://www.solarsystemscope.com/textures/download/8k_earth_clouds.jpg",
    "via_lactea_8k.jpg": "https://www.solarsystemscope.com/textures/download/8k_stars_milky_way.jpg",
}


def osm():
    """Sao Paulo em volta da Paulista: predios, ruas, parques e arvores, em ladrilhos."""
    s, w, n, e = -23.605, -46.705, -23.525, -46.605
    k = 4
    for i in range(k):
        for j in range(k):
            dest = f"{RAIZ}/osm/sp_{i}_{j}.json"
            if os.path.exists(dest):
                continue
            b = f"{s + (n - s) * i / k},{w + (e - w) * j / k},{s + (n - s) * (i + 1) / k},{w + (e - w) * (j + 1) / k}"
            q = (f"[out:json][timeout:170];(way[building]({b});relation[building]({b});way[highway]({b});"
                 f"way[leisure]({b});way[natural]({b});way[landuse=grass]({b});node[natural=tree]({b});"
                 f"way[man_made]({b});node[man_made]({b}););out tags geom;")
            for srv in ("https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter") * 3:
                try:
                    with abrir(srv, urllib.parse.urlencode({"data": q}).encode(), 1) as r:
                        d = json.load(r)
                    os.makedirs(os.path.dirname(dest), exist_ok=True)
                    json.dump(d["elements"], open(dest, "w"))
                    print(dest, len(d["elements"]), flush=True)
                    break
                except Exception as ex:
                    print("tentando de novo", i, j, str(ex)[:120], flush=True)
                    time.sleep(12)


cmd, *ids = sys.argv[1:]
if cmd == "modelos":
    em_paralelo(modelo, ids or MODELOS, 3)
elif cmd == "texturas":
    em_paralelo(textura, ids or TEXTURAS, 5)
elif cmd == "facades":
    em_paralelo(ambient, ids, 3)
elif cmd == "nasa":
    em_paralelo(lambda n: baixar(NASA[n], f"{RAIZ}/nasa/{n}"), ids or list(NASA), 4)
elif cmd == "osm":
    osm()
elif cmd == "facades-previa":
    d = js("https://ambientcg.com/api/v2/full_json?q=" + urllib.parse.quote(ids[0]) + "&limit=60&type=Material&include=imageData")
    for a in d["foundAssets"]:
        u = (a.get("previewImage") or {}).get("512-JPG-FFFFFF") or next(iter((a.get("previewImage") or {}).values()), None)
        if u:
            baixar(u, f"{RAIZ}/previas/{ids[0]}/{a['assetId']}.jpg")
print("fim", cmd, flush=True)
