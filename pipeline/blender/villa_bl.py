"""Villa ZAHR photoréaliste — Blender Cycles.
Usage : python villa_bl.py -- <sortie.png> [pourcentage=50] [échantillons=32] [plan=hero]
Ressources : pipeline/blender/assets.py (Poly Haven, CC0) dans $PH (défaut /tmp/zahr-work/ph).
Tourne tel quel sur un CPU (images tests) ou sur une carte NVIDIA (OptiX) pour la production."""
import bpy, math, os, random, sys, time
from mathutils import Vector, Euler

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
OUT = os.path.abspath(ARGS[0] if ARGS else 'villa.png')
PCT = int(ARGS[1]) if len(ARGS) > 1 else 50
SPP = int(ARGS[2]) if len(ARGS) > 2 else 32
SHOT = ARGS[3] if len(ARGS) > 3 else 'hero'
PH = os.environ.get('PH') or (r'C:\ZAHR-rendu\ph' if os.name == 'nt' else '/tmp/zahr-work/ph')
PH = PH.replace('\\', '/').rstrip('/')
if not os.path.isdir(f'{PH}/tex'): sys.exit(f'Ressources introuvables dans {PH} : lancer assets.py puis définir PH')
SEED = int(os.environ.get('SEED', '7')); random.seed(SEED)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
LIB = bpy.data.collections.new('LIB'); sc.collection.children.link(LIB)
bpy.context.view_layer.layer_collection.children['LIB'].exclude = True

# ---------------------------------------------------------------- matières scannées
def tex_node(nt, path, color=True):
    n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(path, check_existing=True)
    if not color: n.image.colorspace_settings.name = 'Non-Color'
    n.projection = 'BOX'; n.projection_blend = .25; return n

def sock(n, name, typ, out=False):  # le nœud Mix a plusieurs entrées « A » (nombre, vecteur, couleur)
    return next(s for s in (n.outputs if out else n.inputs) if s.name == name and s.type == typ)

def pbr(name, tex, tile=2.0, tint=None, rough_mul=1.0, rough_add=0.0, bump=.4, invert=False, metal=0.0):
    """Matière PBR à projection triplanaire en mètres (tile = taille d'un motif en m)."""
    if not os.path.exists(f'{PH}/tex/{tex}/diff.jpg'):
        print('⚠ texture manquante', tex); return plain(name, tint or (.5, .5, .5), .6)
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / tile,) * 3
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    d = f'{PH}/tex/{tex}/'
    col = tex_node(nt, d + 'diff.jpg'); nt.links.new(mp.outputs[0], col.inputs[0]); out = col.outputs[0]
    if invert:
        inv = nt.nodes.new('ShaderNodeInvert'); nt.links.new(out, inv.inputs[1]); out = inv.outputs[0]
    if tint:
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1
        nt.links.new(out, sock(mx, 'A', 'RGBA')); sock(mx, 'B', 'RGBA').default_value = (*tint, 1); out = sock(mx, 'Result', 'RGBA', True)
    nt.links.new(out, b.inputs['Base Color'])
    if os.path.exists(d + 'rough.jpg'):
        r = tex_node(nt, d + 'rough.jpg', False); nt.links.new(mp.outputs[0], r.inputs[0])
        ma = nt.nodes.new('ShaderNodeMath'); ma.operation = 'MULTIPLY_ADD'; ma.inputs[1].default_value = rough_mul; ma.inputs[2].default_value = rough_add
        nt.links.new(r.outputs[0], ma.inputs[0]); nt.links.new(ma.outputs[0], b.inputs['Roughness'])
    if os.path.exists(d + 'nor.jpg'):
        n = tex_node(nt, d + 'nor.jpg', False); nt.links.new(mp.outputs[0], n.inputs[0])
        nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = 1.0; nt.links.new(n.outputs[0], nm.inputs['Color'])
        nrm = nm.outputs[0]
        if os.path.exists(d + 'disp.jpg') and bump > 0:
            dp = tex_node(nt, d + 'disp.jpg', False); nt.links.new(mp.outputs[0], dp.inputs[0])
            bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .02 * tile
            nt.links.new(dp.outputs[0], bp.inputs['Height']); nt.links.new(nrm, bp.inputs['Normal']); nrm = bp.outputs[0]
        nt.links.new(nrm, b.inputs['Normal'])
    b.inputs['Metallic'].default_value = metal
    return m

def plain(name, col, rough=.5, metal=0., trans=0., emit=None, estr=0., ior=1.45):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    b.inputs['Transmission Weight'].default_value = trans; b.inputs['IOR'].default_value = ior
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = estr
    return m

M = dict(
    plaster=pbr('crépi noir', 'rough_plaster_03', 2.5, tint=(.09, .09, .095), rough_mul=.6, rough_add=.35, bump=.6),
    rock=pbr('roche noire', 'dark_rock', 3.0, tint=(.35, .35, .37), rough_mul=.7, rough_add=.15, bump=1.0),
    soffit=pbr('sous-face bois', 'wood_planks', 3.0, tint=(.8, .55, .4), rough_mul=.6, rough_add=.2, bump=.2),
    parquet=pbr('parquet vernis', 'wood_floor', 2.5, tint=(.85, .6, .45), rough_mul=.25, rough_add=.02, bump=.1),
    marble=pbr('marbre noir', 'marble_01', 2.0, invert=True, tint=(.35, .35, .36), rough_mul=.15, rough_add=.02, bump=0),
    lawn=pbr('pelouse', 'leafy_grass', 3.0, tint=(.75, .85, .7), bump=.5),
    ground=pbr('sous-bois', 'forest_ground_04', 4.0, bump=.6),
    tiles=pbr('carrelage bassin', 'large_grey_tiles', 1.5, tint=(.25, .45, .45), rough_mul=.3, bump=.2),
    frame=plain('menuiserie', (.02, .02, .022), .35, .8),
    glass=plain('verre', (1, 1, 1), 0, 0, 1, ior=1.5),
    led=plain('led', (1, 1, 1), .5, emit=(.75, .95, 1.0), estr=18),
    warm=plain('ruban chaud', (1, 1, 1), .5, emit=(1, .72, .45), estr=12),
)
# eau : verre d'eau + vaguelettes
w = plain('eau', (.55, .8, .8), 0.02, 0, 1, ior=1.33); nt = w.node_tree
nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 6; nz.inputs['Detail'].default_value = 4
bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .08; nt.links.new(nz.outputs[0], bp.inputs['Height'])
nt.links.new(bp.outputs[0], nt.nodes['Principled BSDF'].inputs['Normal']); M['water'] = w

def box(x0, y0, z0, x1, y1, z1, mat, name='bloc'):
    bpy.ops.mesh.primitive_cube_add(location=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
    o = bpy.context.object; o.name = name; o.scale = ((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2)
    bpy.ops.object.transform_apply(scale=True); o.data.materials.append(mat)
    return o

# ---------------------------------------------------------------- modèles Poly Haven (variantes instanciées)
VAR = {}
def load(a):
    if a in VAR: return VAR[a]
    p = f'{PH}/mod/{a}/{a}_lite.glb'
    if not os.path.exists(p): p = f'{PH}/mod/{a}/{a}.gltf'
    if not os.path.exists(p): VAR[a] = []; return []
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=p); bpy.context.view_layer.update()
    new = [o for o in bpy.data.objects if o not in before]
    roots = [o for o in new if o.parent is None]
    out = []
    for r in roots:
        c = bpy.data.collections.new(f'{a}_{len(out)}'); LIB.children.link(c)
        kids = [r] + list(r.children_recursive)
        for o in kids:
            for uc in list(o.users_collection): uc.objects.unlink(o)
            c.objects.link(o)
        mn = Vector((1e9,) * 3); mx = -mn
        for o in kids:
            if o.type == 'MESH':
                for v in o.bound_box:
                    wv = o.matrix_world @ Vector(v); mn = Vector(map(min, mn, wv)); mx = Vector(map(max, mx, wv))
        if mx.z <= mn.z: continue
        r.location -= Vector(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))  # pied au centre, au sol
        out.append((c, mx - mn))
    VAR[a] = out; return out

def put(a, x, y, h=None, rot=None, var=None, sx=1.0, z=0.0):
    vs = load(a)
    if not vs: return None
    c, size = vs[var % len(vs)] if var is not None else random.choice(vs)
    e = bpy.data.objects.new(a, None); e.instance_type = 'COLLECTION'; e.instance_collection = c
    k = (h / size.z) if h else 1.0
    e.scale = (k * sx, k * sx, k); e.location = (x, y, z)
    e.rotation_euler = (0, 0, rot if rot is not None else random.uniform(0, 6.283))
    sc.collection.objects.link(e); return e

# ---------------------------------------------------------------- la villa (x : façade, y : profondeur, z : haut)
H1, H2 = 3.6, 3.3
# rez : salon vitré + cuisine, mur de roche, dalle
box(-14, -2, -.3, 14, 9, 0, M['parquet'], 'dalle rez')
box(-14, 8.6, 0, 14, 9, H1, M['plaster'], 'mur arrière')
box(-14.6, -2, 0, -13.8, 9, H1, M['rock'], 'mur de roche ouest')
box(-1.0, -1.2, 0, .6, 9, H1, M['rock'], 'refend roche')
box(-14.6, -2.6, H1, 6, 9.4, H1 + .45, M['plaster'], 'dalle étage')
box(-14.6, -2.6, H1 - .02, 6, 9.4, H1, M['soffit'], 'sous-face')
for x0, x1 in [(-13.8, -1.0), (.6, 13.6)]:   # grandes baies
    box(x0, -1.95, 0, x1, -1.9, H1 - .05, M['glass'], 'baie')
    for i in range(int((x1 - x0) / 2.6) + 1):
        xx = x0 + i * (x1 - x0) / int((x1 - x0) / 2.6); box(xx - .03, -2.0, 0, xx + .03, -1.85, H1, M['frame'], 'montant')
box(13.6, -2, 0, 14.2, 9, H1, M['plaster'], 'pignon est')
box(6, -2.6, H1, 14.6, 9.4, H1 + .3, M['plaster'], 'toit cuisine')
box(6, -2.6, H1 - .02, 14.6, 9.4, H1, M['soffit'], 'sous-face cuisine')
box(1, -2.55, H1 + .02, 14.2, -2.5, H1 + .06, M['warm'], 'ruban lumineux')
# étage : boîte en porte-à-faux sur la piscine
# boîte creuse (murs, plancher, vitrage) pour voir l'intérieur éclairé
Z2, Z3 = H1 + .45, H1 + .45 + H2
box(-6, -6.5, H1, 6, -2.6, Z2, M['plaster'], 'porte-à-faux')
box(-6, -6.5, H1 - .02, 6, -2.6, H1, M['soffit'], 'sous-face porte-à-faux')
box(-6, 5.7, Z2, 6, 6, Z3, M['plaster'], 'mur arrière étage')
box(-6, -6.5, Z2, -5.7, 5.7, Z3, M['plaster'], 'mur ouest étage')
box(5.7, -6.5, Z2, 6, 5.7, Z3, M['plaster'], 'mur est étage')
box(-5.7, -6.5, Z3 - .3, 5.7, -6.2, Z3, M['plaster'], 'linteau étage')
box(-5.7, -6.5, Z2, 5.7, -6.2, Z2 + .3, M['plaster'], 'allège étage')
box(-5.7, -6.4, Z2 + .3, 5.7, -6.36, Z3 - .3, M['glass'], 'baie étage')
box(-5.7, -6.2, Z2, 5.7, 5.7, Z2 + .3, M['parquet'], 'sol étage')
box(-5.7, -6.2, Z3 - .32, 5.7, 5.7, Z3 - .3, M['soffit'], 'plafond étage')
box(-6.05, -6.6, H1 + .45 + H2 - .3, 6.05, -6.5, H1 + .45 + H2 - .25, M['warm'], 'ruban étage')
box(-6, -6.5, H1 + .45 + H2, 6, 6, H1 + .6 + H2, M['plaster'], 'toit étage')
box(2, -1, H1 + .6 + H2, 6, 6, H1 + .63 + H2, M['lawn'], 'toit végétal')
# garde-corps verre du toit-terrasse
box(-6, -6.5, H1 + .6 + H2, 6, -6.45, H1 + 1.7 + H2, M['glass'], 'garde-corps')

# piscine à débordement devant + îlot braséro
PX0, PX1, PY0, PY1 = -13, 12, -15, -3
for a in [(PX0 - .4, PY0 - .4, PX1 + .4, PY0), (PX0 - .4, PY1, PX1 + .4, PY1 + .4),
          (PX0 - .4, PY0, PX0, PY1), (PX1, PY0, PX1 + .4, PY1)]:
    box(a[0], a[1], -.25, a[2], a[3], 0, M['marble'], 'margelle')
box(PX0, PY0, -1.7, PX1, PY1, -1.6, M['tiles'], 'fond bassin')
for a in [(PX0, PY0, PX1, PY0 + .1), (PX0, PY1 - .1, PX1, PY1), (PX0, PY0, PX0 + .1, PY1), (PX1 - .1, PY0, PX1, PY1)]:
    box(a[0], a[1], -1.6, a[2], a[3], -.25, M['tiles'], 'paroi bassin')
box(PX0 + .1, PY0 + .1, -1.6, PX1 - .1, PY1 - .1, -.06, M['water'], 'eau')
for i in range(5): box(PX0 + .3, PY1 - .6 - i * .5, -.2 - i * .28, PX0 + 6, PY1 - .58 - i * .5, -.17 - i * .28, M['led'], 'marche led')
box(PX0 - .45, PY0 - .45, -.02, PX1 + .45, PY0 - .4, 0, M['led'], 'liseré')
box(-.5, -10.5, -.24, 4.5, -7, .25, M['marble'], 'îlot')
put('stone_fire_pit', 2.6, -8.7, h=.4)
bpy.ops.mesh.primitive_uv_sphere_add(radius=.22, location=(2.6, -8.7, .65)); f = bpy.context.object; f.scale = (1, 1, 1.8)
f.data.materials.append(plain('flamme', (1, .5, .1), 1, emit=(1, .45, .12), estr=60)); f.visible_shadow = False
bpy.ops.object.light_add(type='POINT', location=(2.6, -8.7, 1.0)); bpy.context.object.data.energy = 900; bpy.context.object.data.color = (1, .55, .25); bpy.context.object.data.shadow_soft_size = .3
put('pachira_aquatica_01', .5, -9.6, h=2.6); put('fern_02', 0.4, -7.6, h=1.1); put('fern_02', 4.2, -7.5, h=.9)

# intérieur : mobilier + lumières chaudes
put('sofa_03', -8, 4, h=.85, rot=math.pi); put('modern_coffee_table_01', -8, 2.6, h=.4, rot=math.pi / 2)
put('modern_arm_chair_01', -5, 1.5, h=.95, rot=2.4); put('mid_century_lounge_chair', -11.5, 1.6, h=1.0, rot=-2.3)
put('potted_plant_02', -13, 7.5, h=1.6); put('calathea_orbifolia_01', -1.6, 7.8, h=1.0)
for i in range(4): put('bar_chair_round_01', 5 + i * 1.1, 2.2, h=.78, rot=math.pi)
box(4.5, 3, 0, 9.5, 4, .95, M['marble'], 'îlot cuisine')
box(1, 8.2, 0, 13.5, 8.6, 2.4, plain('façades cuisine', (.015, .015, .016), .3), 'cuisine')
for x in (-11, -8, -5, 3, 7, 11):
    for y in (1.0, 5.5):
        bpy.ops.object.light_add(type='SPOT', location=(x, y, H1 - .05)); l = bpy.context.object
        l.data.energy = 160; l.data.color = (1, .76, .52); l.data.spot_size = 1.6; l.data.spot_blend = .8; l.data.shadow_soft_size = .05
for x in (-3, 0, 3):
    bpy.ops.object.light_add(type='SPOT', location=(x, -1, H1 + .45 + H2 - .05)); l = bpy.context.object
    l.data.energy = 140; l.data.color = (1, .74, .5); l.data.spot_size = 1.7; l.data.spot_blend = .8
put('modern_arm_chair_01', -2.5, -4.5, h=.95, z=H1 + .75, rot=.4); put('modern_arm_chair_01', -.8, -4.6, h=.95, z=H1 + .75, rot=-.3)

# ---------------------------------------------------------------- paysage : pelouse, forêt de pins, cyprès, rochers, herbes
bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, -.02)); g = bpy.context.object; g.data.materials.append(M['lawn'])
def free(x, y):  # hors maison et piscine
    return not (-15.5 < x < 15.5 and -16 < y < 10.5)
cnt = 0
while cnt < 70:
    x, y = random.uniform(-70, 70), random.uniform(-10, 90)
    if not free(x, y) or (abs(x) < 26 and y < 14): continue
    put('pine_tree_01', x, y, h=random.uniform(24, 34)); cnt += 1
for i in range(18):
    x = random.choice([-1, 1]) * random.uniform(17, 34); y = random.uniform(-25, 16)
    put('fir_tree_01', x, y, h=random.uniform(7, 11), sx=.32)          # cyprès élancés
for i in range(10): put(random.choice(['rock_moss_set_01', 'rock_moss_set_02', 'namaqualand_boulder_02', 'boulder_01']),
                        random.uniform(-28, 28), random.uniform(-40, -18), h=random.uniform(.4, 1.1))
for i in range(14): put(random.choice(['shrub_02', 'fern_02', 'shrub_01']), random.choice([-1, 1]) * random.uniform(15.5, 26), random.uniform(-22, 8), h=random.uniform(.8, 1.8))
# herbe dense : un semis de touffes par particules (instances, léger en mémoire)
gv = load('grass_medium_02') + load('grass_medium_01')
if gv:
    gc = bpy.data.collections.new('herbes'); LIB.children.link(gc)
    for c, _ in gv:
        for o in c.all_objects:
            if o.parent is None:
                e = bpy.data.objects.new('touffe', None); e.instance_type = 'COLLECTION'; e.instance_collection = c; gc.objects.link(e)
    # zones de semis hors piscine, maison et terrasses (x0, y0, x1, y1, densité / m²)
    for x0, y0, x1, y1, dens in [(-70, -70, 70, -19, 3.0), (-70, -19, -16, 14, 2.0), (16, -19, 70, 14, 2.0)]:
        bpy.ops.mesh.primitive_plane_add(size=1, location=((x0 + x1) / 2, (y0 + y1) / 2, 0)); pz = bpy.context.object
        pz.scale = (x1 - x0, y1 - y0, 1); bpy.ops.object.transform_apply(scale=True); pz.name = 'zone herbe'
        ps = pz.modifiers.new('herbe', 'PARTICLE_SYSTEM').particle_system; st = ps.settings; ps.seed = SEED
        st.type = 'HAIR'; st.use_advanced_hair = True; st.count = int((x1 - x0) * (y1 - y0) * dens * float(os.environ.get('GRASS', '1')))
        st.hair_length = 1; st.render_type = 'COLLECTION'
        st.instance_collection = gc; st.use_collection_pick_random = True; st.particle_size = .55; st.size_random = .6
        st.use_rotations = True; st.rotation_mode = 'GLOB_Z'; st.phase_factor_random = 2.0
        pz.show_instancer_for_render = False

# ---------------------------------------------------------------- ciel HDRI, caméra, rendu
wd = bpy.data.worlds.new('ciel'); sc.world = wd; wd.use_nodes = True; nt = wd.node_tree
HDRI = f"{PH}/hdri/{os.environ.get('HDRI', 'fouriesburg_mountain_cloudy')}.hdr"
if not os.path.exists(HDRI): sys.exit(f'Ciel HDRI introuvable : {HDRI}')
env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(HDRI)
mp = nt.nodes.new('ShaderNodeMapping'); tc = nt.nodes.new('ShaderNodeTexCoord'); mp.inputs['Rotation'].default_value[2] = math.radians(float(os.environ.get('SKYROT', '200')))
nt.links.new(tc.outputs['Generated'], mp.inputs[0]); nt.links.new(mp.outputs[0], env.inputs[0])
nt.links.new(env.outputs[0], nt.nodes['Background'].inputs[0]); nt.nodes['Background'].inputs[1].default_value = float(os.environ.get('SKY', '.55'))

SHOTS = {  # position caméra, cible, focale
    'hero': ((3, -46, 1.6), (0, 0, 5.5), 24),
    'pool': ((-9, -17.5, .5), (4, -4, 2.6), 18),
    'living': ((-13, -1.2, 1.5), (2, 5, 1.2), 16),
    'aerial': ((30, -48, 26), (0, 0, 2), 24),
}
cp, tg, lens = SHOTS[SHOT]
bpy.ops.object.camera_add(location=cp); cam = bpy.context.object; sc.camera = cam
cam.rotation_euler = (Vector(tg) - Vector(cp)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens
cam.data.dof.use_dof = SHOT in ('pool', 'living'); cam.data.dof.focus_distance = (Vector(tg) - Vector(cp)).length * .6; cam.data.dof.aperture_fstop = 4

sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.samples = SPP; cy.use_denoising = True; cy.use_adaptive_sampling = True
cy.max_bounces = 8; cy.diffuse_bounces = 3; cy.glossy_bounces = 4; cy.transmission_bounces = 8; cy.transparent_max_bounces = 24
cy.caustics_reflective = False; cy.caustics_refractive = False; cy.blur_glossy = 1.0
GPU = None  # carte graphique si présente (OptiX > CUDA), sinon CPU
try:
    pr = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA'):
        try:
            pr.compute_device_type = kind
            (pr.refresh_devices if hasattr(pr, 'refresh_devices') else pr.get_devices)()
            devs = [d for d in pr.devices if d.type == kind]
            if devs:
                for d in pr.devices: d.use = d.type == kind
                cy.device = 'GPU'; GPU = kind; print('CARTE GRAPHIQUE', kind, ':', ', '.join(d.name for d in devs)); break
        except Exception as e: print('  pas de', kind, e)
except Exception as e: print('  préférences Cycles indisponibles', e)
if GPU == 'OPTIX': cy.denoiser = 'OPTIX'
if not GPU:
    print('⚠ AUCUNE CARTE NVIDIA DÉTECTÉE : rendu sur processeur (lent). Vérifier le pilote NVIDIA.')
    if os.environ.get('REQUIRE_GPU'): sys.exit(1)
sc.render.use_persistent_data = False; cy.texture_limit_render = os.environ.get('TEXLIMIT', '4096')
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1920, 1080, PCT
sc.view_settings.view_transform = 'AgX'
looks = [i.identifier for i in sc.view_settings.bl_rna.properties['look'].enum_items]
sc.view_settings.look = next((l for l in looks if 'Medium High' in l), 'None')
sc.render.filepath = OUT; sc.render.image_settings.file_format = 'PNG'
t = time.time(); bpy.ops.render.render(write_still=True); print('RENDU', SHOT, round(time.time() - t, 1), 's', OUT)
