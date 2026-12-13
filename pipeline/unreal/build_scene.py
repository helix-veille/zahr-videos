"""Construit la villa ZAHR dans Unreal Engine 5 à partir de l'export Blender (villa.glb, scene.json, mod/*.glb).
Lancement : UnrealEditor.exe <projet> -ExecutePythonScript="build_scene.py" (variables : ZAHR_EXPORT, ZAHR_PH, ZAHR_QUIT=1).
Tout est écrit dans /Game/Villa ; le niveau est /Game/Villa/Maps/Villa."""
import unreal, json, math, os, random, time, traceback

EXP = os.environ.get('ZAHR_EXPORT', r'C:\ZAHR-rendu\ue_export').replace('\\', '/')
PH = os.environ.get('ZAHR_PH', r'C:\ZAHR-rendu\ph').replace('\\', '/')
ROOT = '/Game/Villa'
at = unreal.AssetToolsHelpers.get_asset_tools(); eal = unreal.EditorAssetLibrary; mel = unreal.MaterialEditingLibrary
def log(*a): unreal.log('ZAHR ' + ' '.join(str(x) for x in a))
def step(name, fn):
    t = time.time()
    try: r = fn(); log('OK', name, round(time.time() - t, 1), 's'); return r
    except Exception: log('ECHEC', name, traceback.format_exc().replace('\n', ' | '))

# ---------------------------------------------------------------- import
def imp(files, dest):
    tasks = []
    for f in files:
        t = unreal.AssetImportTask(); t.set_editor_property('filename', f); t.set_editor_property('destination_path', dest)
        t.set_editor_property('automated', True); t.set_editor_property('save', True); t.set_editor_property('replace_existing', True); tasks.append(t)
    at.import_asset_tasks(tasks)

def meshes_in(path):
    out = []
    for p in eal.list_assets(path, recursive=True):
        a = eal.load_asset(p)
        if isinstance(a, unreal.StaticMesh): out.append(a)
    return out

def nanite(sm):
    try:
        s = sm.get_editor_property('nanite_settings'); s.set_editor_property('enabled', True)
        unreal.get_editor_subsystem(unreal.StaticMeshEditorSubsystem).set_nanite_settings(sm, s, True)
    except Exception as e: log('nanite indisponible', sm.get_name(), e)

SCENE = json.load(open(f'{EXP}/scene.json'))
MESH = {}
def import_models():
    need = {f"{p['a']}_{p['v']}" for p in SCENE['put']} | {s for sc in SCENE['scatter'] for s in sc['src']}
    todo = [n for n in sorted(need) if not meshes_in(f'{ROOT}/Mod/{n}')]
    for n in todo: imp([f'{EXP}/mod/{n}.glb'], f'{ROOT}/Mod/{n}')
    for n in sorted(need):
        ms = meshes_in(f'{ROOT}/Mod/{n}')
        if not ms: log('modèle absent', n); continue
        MESH[n] = ms[0]
        if n in todo and n.startswith(('pine_tree', 'fir_tree', 'jacaranda', 'island_tree', 'boulder', 'namaqualand', 'shrub')): nanite(ms[0])
    log('modèles', len(MESH), 'importés', len(todo))
    # feuillages : l'import glTF les met en transparence « Blend » (non rendue par Nanite) -> découpe « Mask » ; herbe reverdie
    n_fix = 0
    for p in eal.list_assets(f'{ROOT}/Mod', recursive=True):
        if '/Materials/' not in p and 'MaterialInstances' not in p and not p.split('/')[-1].split('.')[0].islower(): pass
        a = eal.load_asset(p)
        if not isinstance(a, unreal.MaterialInstanceConstant): continue
        par = a.get_editor_property('parent'); pn = par.get_path_name() if par else ''
        if 'Blend' in pn:
            mask = eal.load_asset(pn.split('.')[0].replace('Blend', 'Mask'))
            if mask: mel.set_material_instance_parent(a, mask); n_fix += 1
            else: log('pas de parent Mask pour', pn)
        if 'grass' in a.get_name(): mel.set_material_instance_vector_parameter_value(a, 'BaseColorFactor', unreal.LinearColor(.4, .66, .27, 1))
        mel.update_material_instance(a); eal.save_loaded_asset(a)
    log('matières de feuillage corrigées', n_fix)

def import_villa():
    for n in ('villa', 'terrain'):
        if eal.does_directory_exist(f'{ROOT}/Arch/{n}'): eal.delete_directory(f'{ROOT}/Arch/{n}')
        imp([f'{EXP}/{n}.glb'], f'{ROOT}/Arch/{n}')
    v = meshes_in(f'{ROOT}/Arch/villa')[0]; b = v.get_bounding_box()
    log('villa bornes', b.min, b.max, 'matières', [str(m.material_slot_name) for m in v.static_materials])
    t = meshes_in(f'{ROOT}/Arch/terrain')[0]
    nanite(t)
    for sm in (v,):   # géométrie exacte : pas de Nanite ni de simplification sur l'architecture
        try:
            s = sm.get_editor_property('nanite_settings'); s.set_editor_property('enabled', False)
            unreal.get_editor_subsystem(unreal.StaticMeshEditorSubsystem).set_nanite_settings(sm, s, True)
        except Exception as e: log('nanite', e)
    log('nanite villa', v.get_editor_property('nanite_settings').enabled, 'triangles', v.get_num_triangles(0), 'LOD', v.get_num_lods())
    return v, t

# ---------------------------------------------------------------- matières
def texture(name, kind):
    p = f'{ROOT}/Tex/{name}_{kind}'
    if not eal.does_asset_exist(p):
        src = f'{PH}/tex/{name}/{kind}.jpg'
        if not os.path.exists(src): return None
        t = unreal.AssetImportTask(); t.set_editor_property('filename', src); t.set_editor_property('destination_path', f'{ROOT}/Tex')
        t.set_editor_property('destination_name', f'{name}_{kind}'); t.set_editor_property('automated', True); t.set_editor_property('save', True)
        at.import_asset_tasks([t]); tx = eal.load_asset(p)
        if kind == 'nor':
            tx.set_editor_property('compression_settings', unreal.TextureCompressionSettings.TC_NORMALMAP); tx.set_editor_property('srgb', False)
        elif kind != 'diff': tx.set_editor_property('srgb', False)
        eal.save_asset(p)
    return eal.load_asset(p)

def new_mat(key):
    p = f'{ROOT}/Mat/M_{key}'
    if eal.does_asset_exist(p): eal.delete_asset(p)
    return at.create_asset(f'M_{key}', f'{ROOT}/Mat', unreal.Material, unreal.MaterialFactoryNew())
E = lambda m, cls, x, y: mel.create_material_expression(m, getattr(unreal, 'MaterialExpression' + cls), x, y)
C = mel.connect_material_expressions
P = lambda e, out, prop: mel.connect_material_property(e, out, getattr(unreal.MaterialProperty, prop))
def const(m, v, y):
    if isinstance(v, (int, float)): e = E(m, 'Constant', -300, y); e.set_editor_property('r', v)
    else: e = E(m, 'Constant3Vector', -300, y); e.set_editor_property('constant', unreal.LinearColor(v[0], v[1], v[2], 1))
    return e

def pbr(key, tex, tile, tint=(1, 1, 1), rmul=1.0, radd=0.0, invert=False, disp=0.0, desat=0.0):
    m = new_mat(key); uv = E(m, 'TextureCoordinate', -1100, 0); uv.set_editor_property('u_tiling', 1 / tile); uv.set_editor_property('v_tiling', 1 / tile)
    def ts(kind, y, sampler):
        t = texture(tex, kind)
        if not t: return None
        e = E(m, 'TextureSample', -850, y); e.set_editor_property('texture', t); e.set_editor_property('sampler_type', sampler); C(uv, '', e, 'UVs'); return e
    ST = unreal.MaterialSamplerType
    d = ts('diff', 0, ST.SAMPLERTYPE_COLOR); src, out = d, 'RGB'
    if invert: om = E(m, 'OneMinus', -600, 0); C(d, 'RGB', om, ''); src, out = om, ''
    mu = E(m, 'Multiply', -450, 0); C(src, out, mu, 'A'); C(const(m, tint, 120), '', mu, 'B')
    if desat:   # bois Poly Haven trop orange : on retire une partie de la saturation
        dz = E(m, 'Desaturation', -300, 0); C(mu, '', dz, ''); C(const(m, desat, 220), '', dz, 'Fraction'); P(dz, '', 'MP_BASE_COLOR')
    else: P(mu, '', 'MP_BASE_COLOR')
    r = ts('rough', 300, ST.SAMPLERTYPE_LINEAR_COLOR)
    if r:
        a = E(m, 'Multiply', -600, 300); C(r, 'R', a, 'A'); a.set_editor_property('const_b', rmul)
        b = E(m, 'Add', -450, 300); C(a, '', b, 'A'); b.set_editor_property('const_b', radd); P(b, '', 'MP_ROUGHNESS')
    n = ts('nor', 600, ST.SAMPLERTYPE_NORMAL)
    if n: P(n, 'RGB', 'MP_NORMAL')
    ao = ts('ao', 900, ST.SAMPLERTYPE_LINEAR_COLOR)
    if ao: P(ao, 'R', 'MP_AMBIENT_OCCLUSION')
    dp = ts('disp', 1200, ST.SAMPLERTYPE_LINEAR_COLOR) if disp else None
    if dp:   # relief réel (tessellation Nanite) : seulement sur les maillages Nanite opaques
        try:
            P(dp, 'R', 'MP_DISPLACEMENT'); m.set_editor_property('enable_tessellation', True)
            ds = m.get_editor_property('displacement_scaling'); ds.set_editor_property('magnitude', disp); ds.set_editor_property('center', .5); m.set_editor_property('displacement_scaling', ds)
        except Exception as e: log('relief indisponible', key, e)
    mel.recompile_material(m); eal.save_loaded_asset(m); return m

def plain(key, col, rough=.5, metal=0.0, emit=None, estr=0.0):
    m = new_mat(key); P(const(m, col, 0), '', 'MP_BASE_COLOR'); P(const(m, rough, 150), '', 'MP_ROUGHNESS'); P(const(m, metal, 250), '', 'MP_METALLIC')
    if emit:
        mu = E(m, 'Multiply', -150, 400); C(const(m, emit, 400), '', mu, 'A'); mu.set_editor_property('const_b', estr); P(mu, '', 'MP_EMISSIVE_COLOR')
    mel.recompile_material(m); eal.save_loaded_asset(m); return m

def clear(key, col, opa_min, opa_max, rough=.02):   # verre et eau : translucide, reflets Lumen, opacité selon l'angle de vue
    m = new_mat(key); m.set_editor_property('blend_mode', unreal.BlendMode.BLEND_TRANSLUCENT); m.set_editor_property('two_sided', True)
    try: m.set_editor_property('translucency_lighting_mode', unreal.TranslucencyLightingMode.TLM_SURFACE_PER_PIXEL_LIGHTING)
    except Exception as e: log('mode translucide', e)
    P(const(m, col, 0), '', 'MP_BASE_COLOR'); P(const(m, rough, 150), '', 'MP_ROUGHNESS'); P(const(m, 1.0, 250), '', 'MP_SPECULAR')
    f = E(m, 'Fresnel', -600, 400); f.set_editor_property('exponent', 3.0); f.set_editor_property('base_reflect_fraction', 0.0)
    l = E(m, 'LinearInterpolate', -300, 400); l.set_editor_property('const_a', opa_min); l.set_editor_property('const_b', opa_max); C(f, '', l, 'Alpha'); P(l, '', 'MP_OPACITY')
    mel.recompile_material(m); eal.save_loaded_asset(m); return m

MS = lambda ms, ph: ('ms_' + ms) if os.path.isdir(f'{PH}/tex/ms_{ms}') else ph
def materials():
    return dict(
        plaster=pbr('plaster', MS('plaster', 'rough_plaster_03'), 3.0, (.2, .2, .21) if MS('plaster', '') else (.085, .085, .09), .8, .15),
        rock=pbr('rock', MS('rock', 'dark_rock'), 3.5, (.55, .55, .57) if MS('rock', '') else (.4, .4, .42), .9, .05),
        soffit=pbr('soffit', MS('planks', 'wood_planks'), 3.0, (.8, .72, .64) if MS('planks', '') else (.62, .5, .42), .8, .1, desat=0 if MS('planks', '') else .5),
        parquet=pbr('parquet', MS('parquet', 'wood_floor'), 3.0, (.75, .68, .6) if MS('parquet', '') else (.6, .5, .42), .5 if MS('parquet', '') else .3, .04, desat=0 if MS('parquet', '') else .55),
        marble=pbr('marble', 'ms_marble', 2.4, (1, 1, 1), .6, .02) if MS('marble', '') else pbr('marble', 'marble_01', 2.0, (.32, .32, .33), .15, .03, invert=True),
        lawn=pbr('lawn', MS('ground', 'leafy_grass'), 4.0, (.7, .75, .6) if MS('ground', '') else (.13, .2, .075), disp=6.0),
        tiles=pbr('tiles', 'large_grey_tiles', 1.5, (.2, .5, .5), .3),
        deck=pbr('deck', MS('planks', 'wood_planks'), 2.6, (.6, .54, .48) if MS('planks', '') else (.5, .42, .36), .9, .1, desat=0 if MS('planks', '') else .5),
        frame=plain('frame', (.02, .02, .022), .35, .8),
        kitchen=plain('kitchen', (.014, .014, .015), .3),
        led=plain('led', (0, 0, 0), .5, 0, (.7, .95, 1.0), 6),
        warm=plain('warm', (0, 0, 0), .5, 0, (1, .68, .4), 5),
        spot=plain('spot', (0, 0, 0), .5, 0, (1, .8, .6), 12),
        flame=plain('flame', (0, 0, 0), 1, 0, (1, .36, .06), 7),
        stucco=pbr('stucco', MS('plaster', 'rough_plaster_03'), 2.5, (1.1, 1.05, .98) if MS('plaster', '') else (.8, .78, .74), .9, .1),
        fabric=pbr('fabric', 'rough_linen', .5, (.8, .74, .65)),
        linen=pbr('linen', 'rough_linen', .6, (1.1, 1.08, 1.04)),
        rug=pbr('rug', 'knitted_fleece', .8, (1.0, .97, .92)),
        cove=plain('cove', (0, 0, 0), .5, 0, (1, .72, .45), 2.2),
        glow=plain('glow', (0, 0, 0), .5, 0, (1, .72, .45), .55),
        felt=pbr('felt', 'rough_linen', .3, (.1, .2, .16)),
        rain=plain('rain', (.6, .7, .75), .1, 0, (.75, .9, 1), .3),
        bottle=plain('bottle', (.015, .04, .025), .08), amber=plain('amber', (.22, .08, .015), .08),
        glass=clear('glass', (.02, .025, .025), .06, .75),
        water=clear('water', (.01, .09, .09), .55, .95, .03),
    )

# ---------------------------------------------------------------- niveau
eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem); les = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
V = lambda x, y, z: unreal.Vector(x * 100, -y * 100, z * 100)   # Blender (m, Y vers l'arrière) -> Unreal (cm, Y inversé)
def spawn(cls, loc=(0, 0, 0), rot=(0, 0, 0), label=None):
    a = eas.spawn_actor_from_class(cls, V(*loc), unreal.Rotator(roll=rot[0], pitch=rot[1], yaw=rot[2]))
    if label: a.set_actor_label(label)
    return a
def comp(a, cls): return a.get_component_by_class(cls)
def setp(o, **kw):
    for k, v in kw.items():
        try: o.set_editor_property(k, v)
        except Exception as e: log('propriété refusée', type(o).__name__, k, e)

def level(villa, terrain, M):
    path = f'{ROOT}/Maps/Villa'
    if eal.does_asset_exist(path): eal.delete_asset(path)
    les.new_level(path)
    for sm in (villa, terrain):
        for i, s in enumerate(sm.static_materials):
            k = str(s.material_slot_name).split('_0')[0]   # Blender suffixe les doublons (led_001)
            if k in M: sm.set_material(i, M[k])
            else: log('matière sans équivalent', k)
        eal.save_loaded_asset(sm)
        a = eas.spawn_actor_from_object(sm, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0)); a.set_actor_label(sm.get_name())
    # lumière naturelle : soleil voilé, ciel physique, nuages, brume volumétrique
    sun = spawn(unreal.DirectionalLight, (0, 0, 50), (0, -24, -58), 'Soleil'); c = sun.light_component
    setp(c, intensity=7.0, light_color=unreal.Color(255, 226, 190, 255), atmosphere_sun_light=True, light_source_angle=3.0, cast_shadows=True, mobility=unreal.ComponentMobility.MOVABLE)
    sky = spawn(unreal.SkyLight, (0, 0, 60), label='Ciel'); setp(sky.light_component, real_time_capture=True, intensity=1.0, mobility=unreal.ComponentMobility.MOVABLE)
    spawn(unreal.SkyAtmosphere, label='Atmosphère'); spawn(unreal.VolumetricCloud, label='Nuages')
    fog = spawn(unreal.ExponentialHeightFog, (0, 0, 2), label='Brume')
    setp(comp(fog, unreal.ExponentialHeightFogComponent), fog_density=.02, fog_height_falloff=.05, enable_volumetric_fog=True, volumetric_fog_scattering_distribution=.35)
    pp = spawn(unreal.PostProcessVolume, label='Etalonnage'); setp(pp, unbound=True); s = pp.settings
    for k, v in dict(auto_exposure_method=unreal.AutoExposureMethod.AEM_MANUAL, auto_exposure_bias=0.0, auto_exposure_apply_physical_camera_exposure=False,
                     bloom_intensity=.35, vignette_intensity=.25, lumen_final_gather_quality=3.0, lumen_scene_detail=2.0, lumen_reflection_quality=3.0,
                     film_slope=.92, film_toe=.5, film_shoulder=.3, color_saturation=unreal.Vector4(1.05, 1.05, 1.05, 1), color_contrast=unreal.Vector4(1.06, 1.06, 1.06, 1)).items():
        try:
            s.set_editor_property(k, v); s.set_editor_property('override_' + k, True)
        except Exception as e: log('étalonnage', k, e)
    pp.set_editor_property('settings', s)
    # lumières artificielles chaudes
    def lamp(cls, loc, lm, rot=(0, 0, 0), **kw):
        a = spawn(cls, loc, rot); c = a.light_component
        setp(c, **{**dict(intensity_units=unreal.LightUnits.LUMENS, intensity=lm, use_temperature=True, temperature=3900.0, attenuation_radius=900.0, mobility=unreal.ComponentMobility.MOVABLE), **kw})
        return a
    for sp in SCENE['spots']:
        lamp(unreal.SpotLight, (sp['x'], sp['y'], sp['z'] - .08), sp['w'] * .11, (0, -90, 0), outer_cone_angle=math.degrees(sp['size']) / 2, inner_cone_angle=12.0, source_radius=4.0)
    lamp(unreal.PointLight, (2.6, -8.7, 1.1), 160, temperature=1900.0, source_radius=15.0)
    lamp(unreal.RectLight, (-7.4, 7.2, 3.5), 280, (0, -50, -90), source_width=1100.0, source_height=25.0, temperature=3400.0)
    # caméras
    for name, (cp, tg, lens, fstop) in SCENE['shots'].items():
        a = spawn(unreal.CineCameraActor, cp, label='Cam_' + name)
        a.set_actor_rotation(unreal.MathLibrary.find_look_at_rotation(V(*cp), V(*tg)), False); c = a.get_cine_camera_component()
        fb = c.get_editor_property('filmback'); fb.set_editor_property('sensor_width', 36.0); fb.set_editor_property('sensor_height', 20.25); c.set_editor_property('filmback', fb)
        fs = c.get_editor_property('focus_settings'); fs.set_editor_property('focus_method', unreal.CameraFocusMethod.MANUAL)
        fs.set_editor_property('manual_focus_distance', 100 * math.dist(cp, tg) * .95); c.set_editor_property('focus_settings', fs)
        setp(c, current_focal_length=float(lens), current_aperture=float(fstop))

# ---------------------------------------------------------------- végétation (instances)
def foliage_type(n):
    p = f'{ROOT}/Foliage/FT_{n}'
    if eal.does_asset_exist(p): return eal.load_asset(p)
    ft = at.create_asset(f'FT_{n}', f'{ROOT}/Foliage', unreal.FoliageType_InstancedStaticMesh, unreal.FoliageType_InstancedStaticMeshFactory())
    ft.set_editor_property('mesh', MESH[n]); eal.save_loaded_asset(ft); return ft

def plant(by_mesh):
    world = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world(); total = 0
    for n, trs in by_mesh.items():
        if n not in MESH or not trs: continue
        try:
            unreal.InstancedFoliageActor.add_instances(world, foliage_type(n), trs); total += len(trs)
        except Exception as e:
            log('feuillage indisponible, acteurs à la place', n, e)
            for t in trs[:40]:
                a = eas.spawn_actor_from_object(MESH[n], t.translation, t.rotation.rotator()); a.set_actor_scale3d(t.scale3d)
    log('instances', total)

def vegetation():
    random.seed(7); by = {}
    T = lambda x, y, z, yaw, s, roll=0.0: unreal.Transform(V(x, y, z), unreal.Rotator(roll=roll, pitch=0, yaw=yaw), unreal.Vector(*s))
    for p in SCENE['put']:
        by.setdefault(f"{p['a']}_{p['v']}", []).append(T(p['x'], p['y'], p['z'], -math.degrees(p['rot']), (p['k'] * p['sx'], p['k'] * p['sx'], p['k'])))
    for sc in SCENE['scatter']:
        zs = sc['zone']; xs = [v[0] for v in zs]; ys = [v[1] for v in zs]; zz = [v[2] for v in zs]
        if sc['wall']:   # mur végétal : plantes couchées, la tête vers la pièce
            n = int((max(xs) - min(xs)) * (max(zz) - min(zz)) * sc['near'])
            for i in range(n):
                s = random.uniform(sc['smin'], sc['smax'])
                by.setdefault(random.choice(sc['src']), []).append(T(random.uniform(min(xs), max(xs)), ys[0], random.uniform(min(zz), max(zz)), random.uniform(-25, 25), (s, s, s), roll=-90.0))
            continue
        fixed = sc['r0'] > 1e3; peak = sc['near'] if fixed else min(sc['near'], 60)   # densité autour de la villa, pas de la caméra
        x0, x1, y0, y1 = max(min(xs), -130), min(max(xs), 130), max(min(ys), -130), min(max(ys), 130)
        for i in range(int((x1 - x0) * (y1 - y0) * peak)):
            x, y = random.uniform(x0, x1), random.uniform(y0, y1)
            if not fixed:
                d = math.hypot(x, y + 6); k = min(1, max(0, (d - 50) / 60)); dens = peak + (sc['far'] - peak) * k
                if random.random() > dens / peak: continue
            s = random.uniform(sc['smin'], sc['smax'])
            by.setdefault(random.choice(sc['src']), []).append(T(x, y, zz[0], random.uniform(0, 360), (s, s, s)))
    # tapis d'herbe rase, sapins touffus derrière et sur les côtés, reliefs lointains noyés dans la brume
    lawn = [n for n in MESH if n.startswith('grass_bermuda')]
    for i in range(260000 if lawn else 0):
        a, r = random.uniform(0, 6.283), 62 * math.sqrt(random.random()); x, y = r * math.cos(a), r * math.sin(a) - 6
        if -15 < x < 15 and -24 < y < 10: continue
        s = random.uniform(1.4, 2.6); by.setdefault(random.choice(lawn), []).append(T(x, y, 0, random.uniform(0, 360), (s, s, s * .8)))
    firs = [n for n in MESH if n.startswith('fir_tree')]
    for i in range(170 if firs else 0):
        a, r = random.uniform(0, 6.283), random.uniform(19, 125); x, y = r * math.cos(a), r * math.sin(a)
        if (y < 13 and abs(x) < 26) or (y < -4 and abs(x) < 60): continue
        s = random.uniform(.8, 1.5); by.setdefault(random.choice(firs), []).append(T(x, y, -.2, random.uniform(0, 360), (s, s, s)))
    front = [n for n in MESH if n.startswith(('pine_tree', 'fir_tree'))]   # forêt en fond de vue, face à la villa (derrière les caméras extérieures)
    for i in range(260 if front else 0):
        x, y = random.uniform(-150, 150), random.uniform(-150, -64); n = random.choice(front); bb = MESH[n].get_bounding_box()
        s = random.uniform(22, 34) * 100 / max(100.0, bb.max.z - bb.min.z) if n.startswith('pine') else random.uniform(.9, 1.6)
        by.setdefault(n, []).append(T(x, y, -.2, random.uniform(0, 360), (s, s, s)))
    for n in ('namaqualand_boulder_02_0', 'boulder_01_0'):
        if n not in MESH: continue
        bb = MESH[n].get_bounding_box(); h = max(1.0, bb.max.z - bb.min.z)
        for i in range(13):
            a = random.uniform(0, 6.283); r = random.uniform(470, 680); ht = random.uniform(45, 105); s = ht * 100 / max(h, (bb.max.x - bb.min.x) * .5)
            m = eas.spawn_actor_from_object(MESH[n], V(r * math.cos(a), r * math.sin(a), -ht * .2), unreal.Rotator(0, 0, random.uniform(0, 360)))
            m.set_actor_scale3d(unreal.Vector(s * 2.6, s * 2.6, s * .75)); m.set_actor_label('Relief')
    plant(by)
def main():
    step('modèles', import_models); va = step('villa', import_villa); M = step('matières', materials)
    if va and M:
        step('niveau', lambda: level(va[0], va[1], M)); step('végétation', vegetation)
        step('enregistrement', lambda: (les.save_current_level(), eal.save_directory(ROOT)))
    log('FIN')
    if os.environ.get('ZAHR_QUIT'): unreal.SystemLibrary.quit_editor()
main()
