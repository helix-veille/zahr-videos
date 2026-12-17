"""Rend les plans fixes de la villa (une image par caméra Cam_*) puis ferme Unreal.
Lancement : UnrealEditor.exe <projet> -ExecutePythonScript="render_stills.py"
Variables : ZAHR_OUT (dossier), ZAHR_WAIT (secondes d'attente pour la compilation des shaders, 120), ZAHR_SHOTS (ex. hero,pool),
ZAHR_RES (ex. 1920x1080), ZAHR_KEEP=1 pour laisser l'éditeur ouvert."""
import unreal, os, time
OUT = os.environ.get('ZAHR_OUT', r'C:\ZAHR-rendu\rendus\ue').replace('\\', '/'); os.makedirs(OUT, exist_ok=True)
W, H = (int(v) for v in os.environ.get('ZAHR_RES', '1920x1080').split('x'))
def log(*a): unreal.log('ZAHR ' + ' '.join(str(x) for x in a))
unreal.get_editor_subsystem(unreal.LevelEditorSubsystem).load_level('/Game/Villa/Maps/Villa')
eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
cams = {a.get_actor_label()[4:]: a for a in eas.get_all_level_actors() if isinstance(a, unreal.CineCameraActor)}
want = [s for s in os.environ.get('ZAHR_SHOTS', ','.join(cams)).split(',') if s in cams]
log('caméras', sorted(cams), 'à rendre', want)
for c in ('r.ScreenPercentage 100', 'r.Lumen.ScreenProbeGather.ScreenTraces 1', 'r.Shadow.Virtual.SMRT.RayCountDirectional 16',
          'r.Shadow.Virtual.SMRT.SamplesPerRayDirectional 8', 'foliage.LODDistanceScale 5', 'r.ViewDistanceScale 5', 'r.Streaming.PoolSize 6000'):
    unreal.SystemLibrary.execute_console_command(None, c)
for a in eas.get_all_level_actors():   # réglages rapides sans reconstruire le niveau : ZAHR_EV (exposition), ZAHR_SUN (soleil, lux), ZAHR_SKY
    if isinstance(a, unreal.PostProcessVolume) and os.environ.get('ZAHR_EV'):
        s = a.settings; s.set_editor_property('auto_exposure_bias', float(os.environ['ZAHR_EV'])); s.set_editor_property('override_auto_exposure_bias', True); a.set_editor_property('settings', s)
    if isinstance(a, unreal.DirectionalLight) and os.environ.get('ZAHR_SUN'): a.light_component.set_intensity(float(os.environ['ZAHR_SUN']))
    if isinstance(a, unreal.SkyLight) and os.environ.get('ZAHR_SKY'): a.light_component.set_intensity(float(os.environ['ZAHR_SKY']))
S = dict(t=time.time(), i=-1, wait=float(os.environ.get('ZAHR_WAIT', '120')))
def tick(dt):
    if time.time() - S['t'] < S['wait']: return
    if S.get('shot'):
        n = S.pop('shot'); S['t'] = time.time(); S['wait'] = float(os.environ.get('ZAHR_GAP', '30'))
        world = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world()
        unreal.SystemLibrary.execute_console_command(world, f'HighResShot {W}x{H} filename="{OUT}/{n}.png"'); log('HighResShot', n); return
    S['i'] += 1; S['t'] = time.time(); S['wait'] = float(os.environ.get('ZAHR_GAP', '30'))
    if S['i'] < len(want):
        n = want[S['i']]; log('capture', n)
        les = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem); les.pilot_level_actor(cams[n]); les.editor_set_game_view(True)
        S['shot'] = n; S['wait'] = 8   # laisse la vue se stabiliser, puis capture
    elif False: pass
    else:
        unreal.unregister_slate_post_tick_callback(HANDLE); log('FIN rendu')
        if not os.environ.get('ZAHR_KEEP'): unreal.SystemLibrary.quit_editor()
HANDLE = unreal.register_slate_post_tick_callback(tick)
