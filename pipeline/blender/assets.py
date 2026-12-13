"""Télécharge les ressources Poly Haven (CC0) : textures scannées, ciels HDRI, plantes, rochers, meubles.
Usage : python3 assets.py <dossier>   (déjà présent = ignoré)"""
import json, os, sys, time, urllib.request
UA = {'User-Agent': 'zahr-pipeline/1.0'}
def op(u): return urllib.request.urlopen(urllib.request.Request(u, headers=UA))
D = sys.argv[1] if len(sys.argv) > 1 else '/tmp/zahr-work/ph'
TEX = ['dark_rock', 'rock_face_03', 'wood_floor', 'wood_planks', 'marble_01', 'rough_plaster_03', 'concrete_floor_02',
       'leafy_grass', 'forest_ground_04', 'gravel_ground_01', 'large_grey_tiles', 'pine_bark', 'black_painted_planks',
       'wool_boucle', 'rough_linen', 'knitted_fleece']
HDR = ['fouriesburg_mountain_cloudy', 'dikhololo_sunset', 'kloofendal_48d_partly_cloudy_puresky']
MOD = ['pine_tree_01', 'fir_tree_01', 'fern_02', 'grass_medium_01', 'grass_medium_02', 'grass_bermuda_01', 'shrub_01', 'shrub_02',
       'shrub_04', 'rock_moss_set_01', 'rock_moss_set_02', 'namaqualand_boulder_02', 'boulder_01', 'pachira_aquatica_01', 'potted_plant_02',
       'calathea_orbifolia_01', 'jacaranda_tree', 'island_tree_01', 'modern_arm_chair_01', 'mid_century_lounge_chair',
       'modern_coffee_table_01', 'sofa_03', 'bar_chair_round_01', 'modern_ceiling_lamp_01', 'stone_fire_pit', 'planter_box_01', 'moss_01',
       'ceramic_vase_01', 'ceramic_vase_03', 'brass_vase_02', 'decorative_book_set_01', 'wooden_bowl_01']
def get(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 0: return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    for t in range(4):
        try: open(path + '.part', 'wb').write(op(url).read()); os.replace(path + '.part', path); return
        except Exception as e: print('  nouvel essai', url, e); time.sleep(5)
def files(a): return json.load(op('https://api.polyhaven.com/files/' + a))
for a in TEX:
    try:
        f = files(a)
        for m, key in [('diff', 'Diffuse'), ('nor', 'nor_gl'), ('rough', 'Rough'), ('disp', 'Displacement'), ('ao', 'AO')]:
            if key in f: get(f[key]['2k']['jpg']['url'] if 'jpg' in f[key]['2k'] else f[key]['2k']['png']['url'], f'{D}/tex/{a}/{m}.jpg')
        print('texture', a)
    except Exception as e: print('⚠ texture', a, e)
for a in HDR:
    try: get(files(a)['hdri']['4k']['hdr']['url'], f'{D}/hdri/{a}.hdr'); print('ciel', a)
    except Exception as e: print('⚠ ciel', a, e)
for a in MOD:
    try:
        g = files(a)['gltf']['2k']['gltf']; get(g['url'], f'{D}/mod/{a}/{a}.gltf')
        for p, inc in g.get('include', {}).items(): get(inc['url'], f'{D}/mod/{a}/{p}')
        print('modèle', a)
    except Exception as e: print('⚠ modèle', a, e)
