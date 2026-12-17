"""Allège les modèles trop lourds (> LIMIT triangles par variante) : mod/<a>/ -> mod/<a>/<a>_lite.glb, une fois.
Usage : python lighten.py [dossier ph]"""
import bpy, os, sys
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
PH = (ARGS[0] if ARGS else None) or os.environ.get('PH') or (r'C:\ZAHR-rendu\ph' if os.name == 'nt' else '/tmp/zahr-work/ph')
PH = PH.replace('\\', '/').rstrip('/')
LIMIT = 350_000
for a in sorted(os.listdir(f'{PH}/mod')):
    src, dst = f'{PH}/mod/{a}/{a}.gltf', f'{PH}/mod/{a}/{a}_lite.glb'
    if os.path.exists(dst) or not os.path.exists(src): continue
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in meshes)
    roots = [o for o in bpy.context.scene.objects if o.parent is None]
    if tris <= LIMIT * max(1, len(roots)): continue
    for o in meshes:
        t = sum(len(p.vertices) - 2 for p in o.data.polygons); r = min(1, LIMIT * max(1, len(roots)) / tris)
        if r < 1:  # sans opérateur : marche aussi sur les maillages partagés entre plusieurs objets
            m = o.modifiers.new('d', 'DECIMATE'); m.ratio = r
            dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
            o.modifiers.clear(); o.data = me
    bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB')
    print('allégé', a, tris, '->', sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in meshes))
