"""Exporte chaque variante des modèles Poly Haven en .glb recentré (pied à l'origine), pour Unreal Engine.
Usage : blender -b -P export_ue.py -- <dossier ph> <dossier de sortie>
Les noms <modèle>_<n>.glb suivent le même ordre que les variantes de villa_bl.py (scene.json)."""
import bpy, os, sys
from mathutils import Vector
ARGS = sys.argv[sys.argv.index('--') + 1:]
PH, OUT = ARGS[0].replace('\\', '/').rstrip('/'), ARGS[1].replace('\\', '/').rstrip('/')
PART = {'potted_plant_02': lambda n: '', 'pachira_aquatica_01': lambda n: n[-1]}
os.makedirs(OUT, exist_ok=True)
for a in sorted(os.listdir(f'{PH}/mod')):
    p = f'{PH}/mod/{a}/{a}_lite.glb'
    if not os.path.exists(p): p = f'{PH}/mod/{a}/{a}.gltf'
    if not os.path.exists(p) or os.path.exists(f'{OUT}/{a}_0.glb'): continue
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=p); bpy.context.view_layer.update()
    groups = {}
    for r in [o for o in bpy.data.objects if o.parent is None]:
        groups.setdefault(PART[a](r.name) if a in PART else r.name, []).append(r)
    n = 0
    for roots in groups.values():
        kids = [k for r in roots for k in [r] + list(r.children_recursive)]
        mn = Vector((1e9,) * 3); mx = -mn
        for o in kids:
            if o.type == 'MESH':
                for v in o.bound_box:
                    w = o.matrix_world @ Vector(v); mn = Vector(map(min, mn, w)); mx = Vector(map(max, mx, w))
        if mx.z <= mn.z: continue
        for r in roots: r.location -= Vector(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))
        bpy.ops.object.select_all(action='DESELECT')
        meshes = [o for o in kids if o.type == 'MESH']
        for o in meshes: o.select_set(True)
        bpy.context.view_layer.objects.active = meshes[0]
        bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        if len(meshes) > 1: bpy.ops.object.join()
        bpy.context.view_layer.objects.active.name = f'{a}_{n}'
        bpy.ops.export_scene.gltf(filepath=f'{OUT}/{a}_{n}.glb', use_selection=True, export_format='GLB')
        s = mx - mn; print('VARIANTE', f'{a}_{n}', f'{s.x:.2f} {s.y:.2f} {s.z:.2f}'); n += 1
