"""Villa ZAHR photoréaliste — Blender Cycles (testé sur Blender 5.3, RTX 4070, OptiX).
Usage : blender -b -P villa_bl.py -- <sortie.png> [pourcentage=50] [échantillons=32] [plan=hero]
        (ou python villa_bl.py -- ... avec le module bpy)
Ressources : assets.py puis lighten.py (Poly Haven, CC0) dans $PH (défaut C:\\ZAHR-rendu\\ph).
Plans : hero, pool, living, aerial. Réglages : voir LISEZMOI.md."""
import bpy, json, math, os, random, sys, time, warnings
from mathutils import Vector

warnings.filterwarnings('ignore', category=DeprecationWarning)
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
OUT = os.path.abspath(ARGS[0] if ARGS else 'villa.png')
PCT = int(ARGS[1]) if len(ARGS) > 1 else 50
SPP = int(ARGS[2]) if len(ARGS) > 2 else 32
SHOT = ARGS[3] if len(ARGS) > 3 else 'hero'
PH = os.environ.get('PH') or (r'C:\ZAHR-rendu\ph' if os.name == 'nt' else '/tmp/zahr-work/ph')
PH = PH.replace('\\', '/').rstrip('/')
if not os.path.isdir(f'{PH}/tex'): sys.exit(f'Ressources introuvables dans {PH} : lancer assets.py puis définir PH')
ENV = lambda k, d: float(os.environ.get(k, d))
SEED = int(ENV('SEED', 7)); random.seed(SEED)
GRASS, LUM, FOG = ENV('GRASS', 1), ENV('LUM', 1), ENV('FOG', 1)

SHOTS = {  # position caméra, cible, focale, ouverture
    'hero': ((7, -35, 2.7), (0, -3, 4.0), 28, 5.6),
    'pool': ((-11, -19.5, 1.2), (3, -3, 3.4), 21, 4),
    'living': ((-12.6, 6.6, 1.55), (-3, -9, 0.9), 17, 4),
    'aerial': ((31, -45, 25), (0, -4, 1), 27, 8),
}
CAM, TGT, LENS, FSTOP = SHOTS[SHOT]

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
REC = dict(put=[], spots=[], scatter=[], shots=SHOTS)   # description de la scène pour Unreal (EXPORT=<dossier>)
LIB = bpy.data.collections.new('LIB'); sc.collection.children.link(LIB)
bpy.context.view_layer.layer_collection.children['LIB'].exclude = True

# ---------------------------------------------------------------- matières scannées + imperfections
def sock(n, name, typ, out=False):  # plusieurs prises portent le même nom (nombre, vecteur, couleur)
    return next(s for s in (n.outputs if out else n.inputs) if s.name == name and s.type == typ)

def newmat(name):
    m = bpy.data.materials.new(name)
    if not m.node_tree: m.use_nodes = True
    return m, m.node_tree, m.node_tree.nodes['Principled BSDF']

def tex_node(nt, path, color=True):
    n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(path, check_existing=True)
    if not color: n.image.colorspace_settings.name = 'Non-Color'
    n.projection = 'BOX'; n.projection_blend = .25; return n

def pbr(name, tex, tile=2.0, tint=None, rough_mul=1.0, rough_add=0.0, bump=.4, invert=False, metal=0.0, dirt=.18):
    """Matière PBR triplanaire en mètres (tile = taille d'un motif) + variations de teinte et de brillance."""
    if not os.path.exists(f'{PH}/tex/{tex}/diff.jpg'):
        print('⚠ texture manquante', tex); return plain(name, tint or (.5, .5, .5), .6)
    m, nt, b = newmat(name); L = nt.links.new
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / tile,) * 3
    L(tc.outputs['Object'], mp.inputs['Vector'])
    d = f'{PH}/tex/{tex}/'
    col = tex_node(nt, d + 'diff.jpg'); L(mp.outputs[0], col.inputs[0]); out = col.outputs[0]
    if invert:
        inv = nt.nodes.new('ShaderNodeInvert'); L(out, inv.inputs[1]); out = inv.outputs[0]
    def mul(out, b_col=None, b_link=None):
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1
        L(out, sock(mx, 'A', 'RGBA'))
        if b_link: L(b_link, sock(mx, 'B', 'RGBA'))
        else: sock(mx, 'B', 'RGBA').default_value = (*b_col, 1)
        return sock(mx, 'Result', 'RGBA', True)
    if tint: out = mul(out, tint)
    # salissures : grand bruit qui fait varier la teinte et la brillance d'une zone à l'autre
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = .35; nz.inputs['Detail'].default_value = 6; nz.inputs['Roughness'].default_value = .65
    L(tc.outputs['Object'], nz.inputs['Vector'])
    if dirt > 0:
        mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = 1 - 2 * dirt; mr.inputs['To Max'].default_value = 1 + dirt * .4
        L(nz.outputs[0], mr.inputs['Value']); out = mul(out, b_link=mr.outputs[0])
    L(out, b.inputs['Base Color'])
    if os.path.exists(d + 'rough.jpg'):
        r = tex_node(nt, d + 'rough.jpg', False); L(mp.outputs[0], r.inputs[0])
        ma = nt.nodes.new('ShaderNodeMath'); ma.operation = 'MULTIPLY_ADD'; ma.inputs[1].default_value = rough_mul; ma.inputs[2].default_value = rough_add
        L(r.outputs[0], ma.inputs[0])
        mb = nt.nodes.new('ShaderNodeMath'); mb.operation = 'MULTIPLY_ADD'; mb.inputs[1].default_value = dirt * .5; L(nz.outputs[0], mb.inputs[0]); L(ma.outputs[0], mb.inputs[2])
        L(mb.outputs[0], b.inputs['Roughness'])
    if os.path.exists(d + 'nor.jpg'):
        n = tex_node(nt, d + 'nor.jpg', False); L(mp.outputs[0], n.inputs[0])
        nm = nt.nodes.new('ShaderNodeNormalMap'); L(n.outputs[0], nm.inputs['Color']); nrm = nm.outputs[0]
        if os.path.exists(d + 'disp.jpg') and bump > 0:
            dp = tex_node(nt, d + 'disp.jpg', False); L(mp.outputs[0], dp.inputs[0])
            bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .02 * tile
            L(dp.outputs[0], bp.inputs['Height']); L(nrm, bp.inputs['Normal']); nrm = bp.outputs[0]
        L(nrm, b.inputs['Normal'])
    b.inputs['Metallic'].default_value = metal
    return m

def plain(name, col, rough=.5, metal=0., trans=0., emit=None, estr=0., ior=1.45):
    m, nt, b = newmat(name)
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    b.inputs['Transmission Weight'].default_value = trans; b.inputs['IOR'].default_value = ior
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = estr
    return m

def see_through(m, col=(1, 1, 1)):
    """Le verre et l'eau laissent passer la lumière (ombres transparentes) : sans cela l'intérieur et le bassin restent noirs."""
    nt = m.node_tree; b = nt.nodes['Principled BSDF']; o = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
    lp = nt.nodes.new('ShaderNodeLightPath'); tr = nt.nodes.new('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value = (*col, 1)
    mx = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(lp.outputs['Is Shadow Ray'], mx.inputs[0]); nt.links.new(b.outputs[0], mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], o.inputs['Surface']); return m

M = dict(
    plaster=pbr('crépi noir', 'rough_plaster_03', 2.5, tint=(.085, .085, .09), rough_mul=.6, rough_add=.3, bump=.6),
    rock=pbr('roche noire', 'dark_rock', 3.0, tint=(.4, .4, .42), rough_mul=.7, rough_add=.1, bump=1.0),
    soffit=pbr('sous-face bois', 'wood_planks', 3.0, tint=(.85, .55, .38), rough_mul=.6, rough_add=.15, bump=.25, dirt=.1),
    parquet=pbr('parquet vernis', 'wood_floor', 2.5, tint=(.8, .52, .36), rough_mul=.22, rough_add=.02, bump=.1, dirt=.08),
    marble=pbr('marbre noir', 'marble_01', 2.0, invert=True, tint=(.32, .32, .33), rough_mul=.15, rough_add=.03, bump=0, dirt=.1),
    lawn=pbr('pelouse', 'leafy_grass', 3.0, tint=(.3, .5, .16), bump=.5),
    tiles=pbr('carrelage bassin', 'large_grey_tiles', 1.5, tint=(.2, .5, .5), rough_mul=.3, bump=.2),
    deck=pbr('terrasse bois', 'wood_planks', 2.2, tint=(.6, .42, .3), rough_mul=.7, rough_add=.15, bump=.4),
    frame=plain('menuiserie', (.02, .02, .022), .35, .8),
    glass=see_through(plain('verre', (1, 1, 1), 0, 0, 1, ior=1.5), (.92, .95, .94)),
    led=plain('led', (1, 1, 1), .5, emit=(.7, .95, 1.0), estr=14),
    warm=plain('ruban chaud', (1, 1, 1), .5, emit=(1, .68, .4), estr=10),
    spot=plain('spot', (1, 1, 1), .5, emit=(1, .8, .6), estr=40),
    kitchen=plain('façades cuisine', (.014, .014, .015), .3),
)
w = see_through(plain('eau', (.5, .82, .8), 0.02, 0, 1, ior=1.33), (.6, .9, .88)); nt = w.node_tree  # eau + vaguelettes
nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 5; nz.inputs['Detail'].default_value = 5
bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .06; nt.links.new(nz.outputs[0], bp.inputs['Height'])
nt.links.new(bp.outputs[0], nt.nodes['Principled BSDF'].inputs['Normal']); M['water'] = w

def box(x0, y0, z0, x1, y1, z1, mat, name='bloc', bevel=.008):
    bpy.ops.mesh.primitive_cube_add(location=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
    o = bpy.context.object; o.name = name; o.scale = ((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2)
    bpy.ops.object.transform_apply(scale=True); o.data.materials.append(mat)
    if bevel and min(x1 - x0, y1 - y0, z1 - z0) > 4 * bevel:   # arêtes arrondies : accrochent la lumière
        bv = o.modifiers.new('arête', 'BEVEL'); bv.width = bevel; bv.segments = 2
    return o

def quad(x0, y0, x1, y1, z=0.0, name='zone'):  # plan en coordonnées monde (pour les semis)
    me = bpy.data.meshes.new(name); me.from_pydata([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], [], [(0, 1, 2, 3)])
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o

# ---------------------------------------------------------------- modèles Poly Haven (variantes instanciées)
VAR = {}
PART = {'potted_plant_02': lambda n: '', 'pachira_aquatica_01': lambda n: n[-1]}  # modèles en plusieurs morceaux
def load(a):
    if a in VAR: return VAR[a]
    p = f'{PH}/mod/{a}/{a}_lite.glb'
    if not os.path.exists(p): p = f'{PH}/mod/{a}/{a}.gltf'
    if not os.path.exists(p): print('⚠ modèle manquant', a); VAR[a] = []; return []
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=p); bpy.context.view_layer.update()
    groups = {}
    for r in [o for o in bpy.data.objects if o not in before and o.parent is None]:
        groups.setdefault(PART[a](r.name) if a in PART else r.name, []).append(r)
    out = []
    for roots in groups.values():
        kids = [k for r in roots for k in [r] + list(r.children_recursive)]
        mn = Vector((1e9,) * 3); mx = -mn
        for o in kids:
            if o.type == 'MESH':
                for v in o.bound_box:
                    wv = o.matrix_world @ Vector(v); mn = Vector(map(min, mn, wv)); mx = Vector(map(max, mx, wv))
        if mx.z <= mn.z: continue
        for r in roots: r.location -= Vector(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))  # pied au centre, au sol
        out.append((kids, mx - mn))
    bpy.context.view_layer.update()   # matrices à jour avant de sortir les objets de la scène
    res = []
    for kids, size in out:
        c = bpy.data.collections.new(f'{a}_{len(res)}'); LIB.children.link(c)
        for o in kids:
            for uc in list(o.users_collection): uc.objects.unlink(o)
            c.objects.link(o)
        res.append((c, size))
    VAR[a] = res; return res

def put(a, x, y, h=None, rot=None, var=None, sx=1.0, z=0.0):
    vs = load(a)
    if not vs: return None
    vi = var % len(vs) if var is not None else random.randrange(len(vs)); c, size = vs[vi]
    e = bpy.data.objects.new(a, None); e.instance_type = 'COLLECTION'; e.instance_collection = c
    k = (h / size.z) if h else 1.0
    e.scale = (k * sx, k * sx, k); e.location = (x, y, z)
    e.rotation_euler = (0, 0, rot if rot is not None else random.uniform(0, 6.283))
    REC['put'].append(dict(a=a, v=vi, x=x, y=y, z=z, rot=e.rotation_euler[2], k=k, sx=sx))
    sc.collection.objects.link(e); return e

def bank(name, models, keep=None):
    """Collection de maillages recentrés (transformations figées) : source des semis par nœuds de géométrie."""
    c = bpy.data.collections.new(name); LIB.children.link(c); c['src'] = []
    for a in models:
        for vi, (vc, size) in enumerate(load(a)):
            for o in vc.objects:
                if o.type != 'MESH' or (keep and not keep(o.name, size)): continue
                me = o.data.copy(); me.transform(o.matrix_world); c.objects.link(bpy.data.objects.new('b_' + o.name, me))
                c['src'] = list(c['src']) + [f'{a}_{vi}']
    return c

def scatter(zone, coll, near, far=None, r0=12, r1=70, smin=.7, smax=1.3, wall=False, seed=0):
    """Sème les maillages de `coll` sur `zone` : densité `near` (par m²) près de la caméra, `far` au loin."""
    n_var = len(coll.objects)
    if not n_var: return
    far = near if far is None else far
    REC['scatter'].append(dict(zone=[list(zone.matrix_world @ v.co) for v in zone.data.vertices], src=list(coll['src']), near=near, far=far, r0=r0, r1=r1, smin=smin, smax=smax, wall=wall))
    g = bpy.data.node_groups.new('semis', 'GeometryNodeTree'); N = g.nodes.new; L = g.links.new
    g.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    g.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    gi, go = N('NodeGroupInput'), N('NodeGroupOutput')
    pos = N('GeometryNodeInputPosition'); ds = N('ShaderNodeVectorMath'); ds.operation = 'DISTANCE'; ds.inputs[1].default_value = CAM
    L(pos.outputs[0], ds.inputs[0])
    mr = N('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = r0; mr.inputs['From Max'].default_value = r1
    mr.inputs['To Min'].default_value = near * GRASS; mr.inputs['To Max'].default_value = far * GRASS; L(ds.outputs['Value'], mr.inputs['Value'])
    dp = N('GeometryNodeDistributePointsOnFaces'); dp.distribute_method = 'RANDOM'; dp.inputs['Seed'].default_value = SEED + seed
    sd = N('GeometryNodeSubdivideMesh'); sd.inputs['Level'].default_value = 0 if r0 > 1e3 else 7   # la densité se calcule aux sommets : il en faut assez
    L(gi.outputs[0], sd.inputs[0]); L(sd.outputs[0], dp.inputs[0]); L(mr.outputs[0], dp.inputs['Density'])
    ci = N('GeometryNodeCollectionInfo'); ci.inputs['Collection'].default_value = coll
    ci.inputs['Separate Children'].default_value = True; ci.inputs['Reset Children'].default_value = True
    ip = N('GeometryNodeInstanceOnPoints'); ip.inputs['Pick Instance'].default_value = True
    L(dp.outputs['Points'], ip.inputs['Points']); L(ci.outputs[0], ip.inputs['Instance'])
    ri = N('FunctionNodeRandomValue'); ri.data_type = 'INT'; sock(ri, 'Min', 'INT').default_value = 0; sock(ri, 'Max', 'INT').default_value = n_var - 1
    L(sock(ri, 'Value', 'INT', True), ip.inputs['Instance Index'])
    rs = N('FunctionNodeRandomValue'); rs.data_type = 'FLOAT'; sock(rs, 'Min', 'VALUE').default_value = smin; sock(rs, 'Max', 'VALUE').default_value = smax
    rs.inputs['Seed'].default_value = 3; L(sock(rs, 'Value', 'VALUE', True), ip.inputs['Scale'])
    if wall: L(dp.outputs['Rotation'], ip.inputs['Rotation'])       # les plantes poussent perpendiculairement au mur
    else:
        rr = N('FunctionNodeRandomValue'); rr.data_type = 'FLOAT_VECTOR'; sock(rr, 'Max', 'VECTOR').default_value = (.08, .08, 6.283)
        sock(rr, 'Min', 'VECTOR').default_value = (-.08, -.08, 0); rr.inputs['Seed'].default_value = 5; L(sock(rr, 'Value', 'VECTOR', True), ip.inputs['Rotation'])
    L(ip.outputs[0], go.inputs[0])
    zone.modifiers.new('semis', 'NODES').node_group = g

TINTED = set()
def tint(coll, col):
    """Reverdit (ou éclaircit) les matières d'une banque de modèles : multiplie leur couleur de base."""
    for o in coll.objects:
        for m in o.data.materials:
            if not m or m.name in TINTED or not m.node_tree: continue
            TINTED.add(m.name); nt = m.node_tree; b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
            if not b or not b.inputs['Base Color'].links: continue
            src = b.inputs['Base Color'].links[0].from_socket
            mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.clamp_result = False; mx.inputs['Factor'].default_value = 1
            nt.links.new(src, sock(mx, 'A', 'RGBA')); sock(mx, 'B', 'RGBA').default_value = (*col, 1); nt.links.new(sock(mx, 'Result', 'RGBA', True), b.inputs['Base Color'])

# ---------------------------------------------------------------- la villa (x : façade, y : profondeur, z : haut)
H1, H2 = 3.6, 3.3
Z2, Z3 = H1 + .45, H1 + .45 + H2
box(-14, -2, -.3, 14, 9, 0, M['parquet'], 'dalle rez')
box(-14, 8.6, 0, 14, 9, H1, M['plaster'], 'mur arrière')
box(-14.6, -2, 0, -13.8, 9, H1, M['rock'], 'mur de roche ouest', .03)
box(-1.0, -1.2, 0, .6, 9, H1, M['rock'], 'refend roche', .03)
box(-14.6, -2.6, H1, 6, 9.4, H1 + .45, M['plaster'], 'dalle étage')
box(-14.6, -2.6, H1 - .02, 6, 9.4, H1, M['soffit'], 'sous-face', 0)
for x0, x1 in [(-13.8, -1.0), (.6, 13.6)]:   # grandes baies
    box(x0, -1.95, 0, x1, -1.9, H1 - .05, M['glass'], 'baie', 0)
    n = int((x1 - x0) / 2.6)
    for i in range(n + 1):
        xx = x0 + i * (x1 - x0) / n; box(xx - .03, -2.0, 0, xx + .03, -1.85, H1, M['frame'], 'montant', .003)
box(13.6, -2, 0, 14.2, 9, H1, M['plaster'], 'pignon est')
box(6, -2.6, H1, 14.6, 9.4, H1 + .3, M['plaster'], 'toit cuisine')
box(6, -2.6, H1 - .02, 14.6, 9.4, H1, M['soffit'], 'sous-face cuisine', 0)
box(1, -2.55, H1 + .02, 14.2, -2.5, H1 + .06, M['warm'], 'ruban lumineux', 0)
box(-13.7, 8.5, H1 - .14, 13.5, 8.58, H1 - .1, M['warm'], 'gorge lumineuse', 0)
# étage : boîte creuse en porte-à-faux au-dessus de la piscine
box(-6, -6.5, H1, 6, -2.6, Z2, M['plaster'], 'porte-à-faux')
box(-6, -6.5, H1 - .02, 6, -2.6, H1, M['soffit'], 'sous-face porte-à-faux', 0)
box(-6, 5.7, Z2, 6, 6, Z3, M['plaster'], 'mur arrière étage')
box(-6, -6.5, Z2, -5.7, 5.7, Z3, M['rock'], 'mur ouest étage', .03)
box(5.7, -6.5, Z2, 6, 5.7, Z3, M['plaster'], 'mur est étage')
box(-5.7, 5.62, Z2 + .3, 5.7, 5.7, Z3 - .32, M['soffit'], 'panneau bois étage', 0)
box(-5.7, -6.5, Z3 - .3, 5.7, -6.2, Z3, M['plaster'], 'linteau étage')
box(-5.7, -6.5, Z2, 5.7, -6.2, Z2 + .3, M['plaster'], 'allège étage')
box(-5.7, -6.4, Z2 + .3, 5.7, -6.36, Z3 - .3, M['glass'], 'baie étage', 0)
box(-5.7, -6.2, Z2, 5.7, 5.7, Z2 + .3, M['parquet'], 'sol étage')
box(-5.7, -6.2, Z3 - .32, 5.7, 5.7, Z3 - .3, M['soffit'], 'plafond étage', 0)
box(-6.05, -6.6, Z3 - .3, 6.05, -6.5, Z3 - .25, M['warm'], 'ruban étage', 0)
box(-6, -6.5, Z3, 6, 6, Z3 + .15, M['plaster'], 'toit étage')
box(-6, -6.5, Z3 + .15, 6, -6.45, Z3 + 1.25, M['glass'], 'garde-corps', 0)
box(-5.6, -6.0, Z3 + .15, 5.6, 5.6, Z3 + .18, M['lawn'], 'toit végétal', 0)
box(-14, -3, -.12, 14, -2, 0, M['deck'], 'terrasse bois', .004)

# piscine à débordement, marches lumineuses, îlot braséro
PX0, PX1, PY0, PY1 = -13, 12, -15, -3
for a in [(PX0 - .4, PY0 - .4, PX1 + .4, PY0), (PX0 - .4, PY1, PX1 + .4, PY1 + .4),
          (PX0 - .4, PY0, PX0, PY1), (PX1, PY0, PX1 + .4, PY1)]:
    box(a[0], a[1], -.25, a[2], a[3], 0, M['marble'], 'margelle')
box(PX0, PY0, -1.7, PX1, PY1, -1.6, M['tiles'], 'fond bassin', 0)
for a in [(PX0, PY0, PX1, PY0 + .1), (PX0, PY1 - .1, PX1, PY1), (PX0, PY0, PX0 + .1, PY1), (PX1 - .1, PY0, PX1, PY1)]:
    box(a[0], a[1], -1.6, a[2], a[3], -.25, M['tiles'], 'paroi bassin', 0)
box(PX0 + .1, PY0 + .1, -1.6, PX1 - .1, PY1 - .1, -.06, M['water'], 'eau', 0)
for i in range(5):
    box(PX0 + .3, PY1 - .6 - i * .5, -1.6, PX0 + 6, PY1 - .1 - i * .5, -.2 - i * .28, M['tiles'], 'marche', 0)
    box(PX0 + .3, PY1 - .62 - i * .5, -.23 - i * .28, PX0 + 6, PY1 - .6 - i * .5, -.2 - i * .28, M['led'], 'marche led', 0)
box(PX0 - .45, PY0 - .45, -.03, PX1 + .45, PY0 - .4, 0, M['led'], 'liseré', 0)
box(-.5, -10.5, -1.6, 4.5, -7, .12, M['marble'], 'îlot', .015)
put('stone_fire_pit', 2.6, -8.7, h=.4, z=.12)
bpy.ops.mesh.primitive_uv_sphere_add(radius=.2, location=(2.6, -8.7, .72)); f = bpy.context.object; f.scale = (1, 1, 1.9)
f.data.materials.append(plain('flamme', (1, .5, .1), 1, emit=(1, .42, .1), estr=45)); f.visible_shadow = False
bpy.ops.object.light_add(type='POINT', location=(2.6, -8.7, 1.1)); l = bpy.context.object.data; l.energy = 1500 * LUM; l.color = (1, .55, .25); l.shadow_soft_size = .3
put('pachira_aquatica_01', .4, -9.7, h=2.8, z=.12, var=3); put('fern_02', 0.3, -7.6, h=.9, z=.12); put('fern_02', 4.0, -7.5, h=.8, z=.12)

# intérieur : mobilier, spots encastrés visibles, mur végétal
put('sofa_03', -8, 4, h=.85, rot=math.pi); put('modern_coffee_table_01', -8, 2.6, h=.4, rot=math.pi / 2)
put('modern_arm_chair_01', -5, 1.5, h=.95, rot=2.4); put('mid_century_lounge_chair', -11.5, 1.6, h=1.0, rot=-2.3)
put('potted_plant_02', -12.8, 6.8, h=1.6); put('potted_plant_02', 12.6, .2, h=1.4)
for i in range(4): put('bar_chair_round_01', 5 + i * 1.1, 2.2, h=.78, rot=math.pi)
box(4.5, 3, 0, 9.5, 4, .95, M['marble'], 'îlot cuisine', .01)
box(1, 8.2, 0, 13.5, 8.6, 2.4, M['kitchen'], 'cuisine', .004)
def spot(x, y, z, watts, size=1.5):
    bpy.ops.object.light_add(type='SPOT', location=(x, y, z - .06)); l = bpy.context.object.data
    l.energy = watts * LUM; l.color = (1, .74, .5); l.spot_size = size; l.spot_blend = .8; l.shadow_soft_size = .04
    REC['spots'].append(dict(x=x, y=y, z=z, w=watts, size=size))
    bpy.ops.mesh.primitive_cylinder_add(radius=.045, depth=.01, location=(x, y, z - .012)); d = bpy.context.object
    d.data.materials.append(M['spot']); d.visible_shadow = False
for x in (-12, -9.5, -7, -4.5, -2, 2, 4.5, 7, 9.5, 12):
    for y in (-.6, 2.6, 5.8): spot(x, y, H1 - .02, 700)
for x in (-4, -1.5, 1, 3.5):
    for y in (-5, -1.5, 2): spot(x, y, Z3 - .32, 300)
for x in (-11, -6, -1, 4, 9): spot(x, -2.3, H1 - .02, 350, 1.2)     # débord de toit sur la terrasse
put('modern_arm_chair_01', -2.5, -4.5, h=.95, z=Z2 + .3, rot=.4); put('modern_arm_chair_01', -.8, -4.6, h=.95, z=Z2 + .3, rot=-.3)
PLANTS = bank('plantes murales', ['fern_02', 'calathea_orbifolia_01'])
mv = quad(0, 0, 1, 1, 0, 'mur végétal'); mv.data.clear_geometry()   # panneau vertical devant le mur arrière du salon
mv.data.from_pydata([(-13.4, 8.5, .25), (-1.4, 8.5, .25), (-1.4, 8.5, 3.35), (-13.4, 8.5, 3.35)], [], [(3, 2, 1, 0)])
scatter(mv, PLANTS, 55, r0=1e4, r1=2e4, smin=.6, smax=1.3, wall=True, seed=11)
bpy.ops.object.light_add(type='AREA', location=(-7.4, 7.2, H1 - .1)); l = bpy.context.object; l.data.shape = 'RECTANGLE'
l.data.size = 11; l.data.size_y = .25; l.data.energy = 900 * LUM; l.data.color = (1, .85, .7); l.rotation_euler = (math.radians(-40), 0, 0)

# ---------------------------------------------------------------- paysage : forêt de pins, cyprès, herbe, fougères, rochers
for z in [(-300, -300, 300, -15.4), (-300, -2.6, 300, 300), (-300, -15.4, -13.4, -2.6), (12.4, -15.4, 300, -2.6)]:   # sol troué à l'emplacement du bassin
    quad(*z, z=-.02, name='terrain').data.materials.append(M['lawn'])
def free(x, y, m=0.0): return not (-15.5 - m < x < 15.5 + m and -16.5 - m < y < 10.5 + m)   # hors maison et piscine
cnt = 0
while cnt < 300:   # grands pins : serrés derrière la maison, plus rares sur les côtés
    x, y = random.uniform(-90, 90), random.uniform(-30, 110)
    if not free(x, y, 2) or (y < 12 and abs(x) < 26) or (y < 12 and random.random() < .8): continue
    put('pine_tree_01', x, y, h=random.uniform(24, 36)); cnt += 1
for i in range(34):   # cyprès élancés
    x = random.choice([-1, 1]) * random.uniform(17, 40); y = random.uniform(-30, 20)
    put('fir_tree_01', x, y, h=random.uniform(7, 12), sx=.3)
for i in range(22):   # buissons et gros rochers en lisière
    x = random.choice([-1, 1]) * random.uniform(16.5, 34); y = random.uniform(-26, 12)
    put('shrub_02', x, y, h=random.uniform(1.0, 2.2))
for i in range(12):
    while True:
        x, y = random.uniform(-34, 34), random.uniform(-40, -17.5)
        if (Vector((x, y)) - Vector(CAM[:2])).length > 6: break
    put(random.choice(['rock_moss_set_01', 'namaqualand_boulder_02', 'boulder_01']), x, y, h=random.uniform(.5, 1.2))
HERBE = bank('herbe', ['grass_medium_01', 'grass_medium_02'], lambda n, s: 'tall' not in n)
HAUTE = bank('herbe haute', ['grass_medium_02'], lambda n, s: s.z > .2)
CAILLOUX = bank('cailloux', ['rock_moss_set_02', 'namaqualand_boulder_02', 'boulder_01'])
FOUGERES = bank('fougères', ['fern_02'])
tint(HERBE, (.5, 1.0, .38)); tint(HAUTE, (.5, 1.0, .38))   # l'herbe scannée est sèche : on la reverdit
ZONES = [(-110, -110, 110, -16.6), (-110, -16.6, -15.6, 10.6), (15.6, -16.6, 110, 10.6), (-110, 10.6, 110, 120)]
for i, z in enumerate(ZONES):
    scatter(quad(*z), HERBE, 110, 3, 12, 80, .9, 1.7, seed=i)
    scatter(quad(*z), HAUTE, 1.2, .2, 12, 80, 1.6, 2.8, seed=20 + i)       # touffes plus hautes, irrégulières
    scatter(quad(*z), CAILLOUX, .3, .06, 15, 90, .12, .4, seed=40 + i)   # cailloux moussus
    scatter(quad(*z), FOUGERES, .12, .03, 15, 90, 1.0, 2.2, seed=60 + i)
for z in [(-16.4, -17.4, 13.4, -15.7), (-15.4, -15.6, -13.6, 9), (12.6, -15.6, 15.4, -2.2), (14.3, -2.2, 15.4, 10), (-15.5, 9.1, 15.4, 10.4)]:
    scatter(quad(*z), FOUGERES, 1.6, r0=1e4, r1=2e4, smin=1.0, smax=2.0, seed=80)   # fougères au pied des murs et du bassin
    scatter(quad(*z), HAUTE, 14, r0=1e4, r1=2e4, smin=1.5, smax=3.0, seed=81)
scatter(quad(-5.6, -6.0, 5.6, 5.6, Z3 + .18), HERBE, 40, r0=1e4, r1=2e4, smin=.8, smax=1.5, seed=90)   # toit végétal

if os.environ.get('EXPORT'):   # export pour Unreal : un seul maillage (UV en mètres) + description de la scène
    D = os.environ['EXPORT'].replace('\\', '/'); os.makedirs(D, exist_ok=True)
    for k, m in M.items(): m['key'] = k
    bare = {}
    objs = [o for o in sc.collection.objects if o.type == 'MESH' and not o.name.startswith(('zone', 'mur végétal', 'brume'))]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
        for s in o.material_slots:
            k = s.material.get('key', 'flame'); s.material = bare.setdefault(k, bpy.data.materials.new(k))
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.convert(target='MESH')
    for o in objs:
        me = o.data; uv = me.uv_layers.active or me.uv_layers.new(); R = o.matrix_world.to_3x3()
        for p in me.polygons:
            n = R @ p.normal; ax = max(range(3), key=lambda i: abs(n[i]))
            for li in p.loop_indices:
                w = o.matrix_world @ me.vertices[me.loops[li].vertex_index].co
                uv.data[li].uv = (w.y, w.z) if ax == 0 else (w.x, w.z) if ax == 1 else (w.x, w.y)
    for name, grp in (('terrain', [o for o in objs if o.name.startswith('terrain')]), ('villa', [o for o in objs if not o.name.startswith('terrain')])):
        bpy.ops.object.select_all(action='DESELECT')   # le terrain à part : un maillage de 600 m fausse la précision de la villa dans Unreal
        for o in grp: o.select_set(True)
        bpy.context.view_layer.objects.active = grp[0]; bpy.ops.object.join()
        bpy.ops.export_scene.gltf(filepath=f'{D}/{name}.glb', use_selection=True, export_format='GLB', export_image_format='NONE')
    json.dump(REC, open(f'{D}/scene.json', 'w'), indent=1); print('EXPORT', len(objs), 'objets ->', D); sys.exit(0)

# ---------------------------------------------------------------- ciel HDRI, brume, caméra, rendu
wd = bpy.data.worlds.new('ciel'); sc.world = wd
if not wd.node_tree: wd.use_nodes = True
nt = wd.node_tree
HDRI = f"{PH}/hdri/{os.environ.get('HDRI', 'kloofendal_48d_partly_cloudy_puresky')}.hdr"
if not os.path.exists(HDRI): sys.exit(f'Ciel HDRI introuvable : {HDRI}')
env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(HDRI)
mp = nt.nodes.new('ShaderNodeMapping'); tc = nt.nodes.new('ShaderNodeTexCoord'); mp.inputs['Rotation'].default_value[2] = math.radians(ENV('SKYROT', 60))
nt.links.new(tc.outputs['Generated'], mp.inputs[0]); nt.links.new(mp.outputs[0], env.inputs[0])
nt.links.new(env.outputs[0], nt.nodes['Background'].inputs[0]); nt.nodes['Background'].inputs[1].default_value = ENV('SKY', .9)
if FOG > 0:   # légère brume : les pins lointains se fondent dans l'air
    fg = box(-300, -300, -3, 300, 300, 70, plain('brume', (1, 1, 1)), 'brume', 0); nt = fg.data.materials[0].node_tree
    for n in list(nt.nodes):
        if n.type != 'OUTPUT_MATERIAL': nt.nodes.remove(n)
    v = nt.nodes.new('ShaderNodeVolumePrincipled'); v.inputs['Density'].default_value = .0009 * FOG; v.inputs['Anisotropy'].default_value = .35
    v.inputs['Color'].default_value = (.86, .9, .95, 1)
    nt.links.new(v.outputs[0], next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL').inputs['Volume'])

if ENV('SUN', 3) > 0:   # soleil voilé : donne du relief aux troncs, à la façade et à l'herbe
    bpy.ops.object.light_add(type='SUN'); s = bpy.context.object; s.data.energy = ENV('SUN', 3); s.data.angle = math.radians(6); s.data.color = (1, .93, .82)
    s.rotation_euler = (math.radians(90 - ENV('SUNALT', 46)), 0, math.radians(ENV('SUNAZ', -28)))
if os.environ.get('DEBUG'):
    dg = bpy.context.evaluated_depsgraph_get(); cnt = {}
    for i in dg.object_instances:
        if i.is_instance: cnt[i.parent.name] = cnt.get(i.parent.name, 0) + 1
    print('INSTANCES', sum(cnt.values()), sorted(cnt.items(), key=lambda kv: -kv[1])[:14])
bpy.ops.object.camera_add(location=CAM); cam = bpy.context.object; sc.camera = cam
cam.rotation_euler = (Vector(TGT) - Vector(CAM)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = LENS; cam.data.clip_end = 2000
cam.data.dof.use_dof = True; cam.data.dof.focus_distance = (Vector(TGT) - Vector(CAM)).length * (.6 if SHOT in ('pool', 'living') else .95)
cam.data.dof.aperture_fstop = FSTOP

sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.samples = SPP; cy.use_denoising = True; cy.use_adaptive_sampling = True
cy.max_bounces = 8; cy.diffuse_bounces = 3; cy.glossy_bounces = 4; cy.transmission_bounces = 8; cy.transparent_max_bounces = 32; cy.volume_bounces = 0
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
sc.view_settings.view_transform = 'AgX'; sc.view_settings.exposure = ENV('EXPO', 0)
looks = [i.identifier for i in sc.view_settings.bl_rna.properties['look'].enum_items]
sc.view_settings.look = next((l for l in looks if 'Medium High' in l), 'None')
sc.render.filepath = OUT; sc.render.image_settings.file_format = 'PNG'
if os.environ.get('SAVE'): bpy.ops.wm.save_as_mainfile(filepath=os.environ['SAVE'])
t = time.time(); bpy.ops.render.render(write_still=True); print('RENDU', SHOT, round(time.time() - t, 1), 's', OUT)
