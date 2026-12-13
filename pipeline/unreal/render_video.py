"""Vidéo de la villa : crée la séquence (plans de caméra lents) puis la rend avec Movie Render Queue.
Lancement : UnrealEditor.exe <projet> -ExecCmds="py .../render_video.py"
Variables : ZAHR_OUT (dossier des images), ZAHR_RES (1920x1080), ZAHR_EV (exposition), ZAHR_RANGE (ex. 0-60 pour un essai),
ZAHR_PASS (real, clay ou real,clay), ZAHR_TS (échantillons temporels, 4), ZAHR_KEEP=1 pour laisser l'éditeur ouvert.
Coordonnées des plans en mètres, repère Blender (x : façade, y : profondeur, z : haut), comme villa_bl.py."""
import unreal, math, os, traceback
OUT = os.environ.get('ZAHR_OUT', r'C:\ZAHR-rendu\rendus\video').replace('\\', '/')
W, H = (int(v) for v in os.environ.get('ZAHR_RES', '1920x1080').split('x'))
FPS = 30
ROOT = '/Game/Villa'; MAP = f'{ROOT}/Maps/Villa'; SEQ = f'{ROOT}/Seq/Film'
def log(*a): unreal.log('ZAHR ' + ' '.join(str(x) for x in a))
V = lambda p: unreal.Vector(p[0] * 100, -p[1] * 100, p[2] * 100)

# (nom, durée s, caméra départ, caméra arrivée, cible départ, cible arrivée, focale mm)
Z2 = 4.05
SHOTS = [
    ('accroche', 2.5, (-13, -22, 0.9), (-8, -18, 1.1), (3, -3, 3.2), (3, -3, 3.2), 21),
    ('maquette', 7.0, (2, -8, 78), (30, -46, 24), (0, -4, 0), (0, -4, 2), 30),
    ('facade', 3.5, (8, -40, 2.7), (5, -29, 2.4), (0, -3, 4.0), (0, -3, 4.0), 28),
    ('bassin', 3.5, (-17, -8.5, 1.3), (-10, -12.5, 1.3), (4, -5, 2.5), (5, -4, 2.5), 24),
    ('brasero', 3.0, (12.5, -19, 1.5), (9.5, -16.5, 1.7), (1.5, -6, 1.6), (1.5, -6, 1.6), 30),
    ('salon', 3.5, (-12.6, 6.8, 1.55), (-9.6, 5.4, 1.55), (-3, -9, 0.9), (-1, -9, 0.9), 17),
    ('cuisine', 3.0, (12, 6.5, 1.5), (9.5, 4.8, 1.5), (0, -8, 1.0), (-2, -8, 1.0), 18),
    ('etage', 3.0, (-3.8, 3.5, Z2 + 1.9), (-2.2, 0.8, Z2 + 1.9), (2, -22, 3), (1, -22, 2.5), 18),
    ('final', 6.5, (-26, -32, 5), (-36, -46, 24), (0, -3, 3), (0, -4, 2), 24),
]
ease = lambda t: t * t * (3 - 2 * t)

def build_sequence():
    eal = unreal.EditorAssetLibrary; eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    cam = next((a for a in eas.get_all_level_actors() if a.get_actor_label() == 'Cam_video'), None)
    if not cam:
        cam = eas.spawn_actor_from_class(unreal.CineCameraActor, unreal.Vector(0, 0, 300), unreal.Rotator(0, 0, 0)); cam.set_actor_label('Cam_video')
    cc = cam.get_cine_camera_component(); fb = cc.get_editor_property('filmback')
    fb.set_editor_property('sensor_width', 36.0); fb.set_editor_property('sensor_height', 36.0 * H / W); cc.set_editor_property('filmback', fb)
    fs = cc.get_editor_property('focus_settings'); fs.set_editor_property('focus_method', unreal.CameraFocusMethod.DISABLE); cc.set_editor_property('focus_settings', fs)
    if eal.does_asset_exist(SEQ): eal.delete_asset(SEQ)
    seq = unreal.AssetToolsHelpers.get_asset_tools().create_asset('Film', f'{ROOT}/Seq', unreal.LevelSequence, unreal.LevelSequenceFactoryNew())
    total = sum(int(round(s[1] * FPS)) for s in SHOTS)
    seq.set_display_rate(unreal.FrameRate(FPS, 1)); seq.set_playback_start(0); seq.set_playback_end(total)
    b = seq.add_possessable(cam); bc = seq.add_possessable(cc)
    tt = b.add_track(unreal.MovieScene3DTransformTrack); ts = tt.add_section(); ts.set_range(0, total); ch = ts.get_all_channels()
    ft = bc.add_track(unreal.MovieSceneFloatTrack); ft.set_property_name_and_path('CurrentFocalLength', 'CurrentFocalLength')
    fsec = ft.add_section(); fsec.set_range(0, total); fch = fsec.get_all_channels()[0]
    cut = seq.add_track(unreal.MovieSceneCameraCutTrack)
    LIN, CST = unreal.MovieSceneKeyInterpolation.LINEAR, unreal.MovieSceneKeyInterpolation.CONSTANT
    f0 = 0; marks = []
    for name, dur, c0, c1, t0, t1, lens in SHOTS:
        n = int(round(dur * FPS)); last_yaw = None
        cs = cut.add_section(); cs.set_range(f0, f0 + n); cs.set_camera_binding_id(seq.get_binding_id(b))
        fch.add_key(unreal.FrameNumber(f0), float(lens), interpolation=CST)
        for i in range(n):
            k = ease(i / max(1, n - 1)) if name not in ('maquette', 'final') else (i / max(1, n - 1)) ** 1.0
            p = [c0[j] + (c1[j] - c0[j]) * k for j in range(3)]; t = [t0[j] + (t1[j] - t0[j]) * k for j in range(3)]
            r = unreal.MathLibrary.find_look_at_rotation(V(p), V(t)); yaw = r.yaw
            if last_yaw is not None:   # pas de saut de 360° entre deux images
                while yaw - last_yaw > 180: yaw -= 360
                while yaw - last_yaw < -180: yaw += 360
            last_yaw = yaw; v = V(p)
            for c, val in zip(ch[:6], (v.x, v.y, v.z, 0.0, r.pitch, yaw)): c.add_key(unreal.FrameNumber(f0 + i), val, interpolation=LIN)
        marks.append((name, f0, f0 + n)); f0 += n
    eal.save_loaded_asset(seq); unreal.get_editor_subsystem(unreal.LevelEditorSubsystem).save_current_level()
    log('séquence', total, 'images', marks); return total, marks

def render(total):
    sub = unreal.get_editor_subsystem(unreal.MoviePipelineQueueSubsystem); q = sub.get_queue(); q.delete_all_jobs()
    rng = os.environ.get('ZAHR_RANGE')
    for mode in os.environ.get('ZAHR_PASS', 'real').split(','):
        job = q.allocate_new_job(unreal.MoviePipelineExecutorJob); job.job_name = mode
        job.sequence = unreal.SoftObjectPath(SEQ); job.map = unreal.SoftObjectPath(MAP); cfg = job.get_configuration()
        o = cfg.find_or_add_setting_by_class(unreal.MoviePipelineOutputSetting)
        o.output_directory = unreal.DirectoryPath(f'{OUT}/{mode}'); o.output_resolution = unreal.IntPoint(W, H)
        o.file_name_format = 'f.{frame_number}'; o.zero_pad_frame_numbers = 5; o.override_existing_output = True
        if mode == 'clay' or rng:
            a, b = (int(x) for x in rng.split('-')) if rng else (int(SHOTS[0][1] * FPS), int((SHOTS[0][1] + 5.2) * FPS))
            o.use_custom_playback_range = True; o.custom_start_frame = a; o.custom_end_frame = b
        cfg.find_or_add_setting_by_class(unreal.MoviePipelineDeferredPass_LightingOnly if mode == 'clay' else unreal.MoviePipelineDeferredPassBase)
        cfg.find_or_add_setting_by_class(unreal.MoviePipelineImageSequenceOutput_JPG)
        aa = cfg.find_or_add_setting_by_class(unreal.MoviePipelineAntiAliasingSetting)
        aa.spatial_sample_count = 1; aa.temporal_sample_count = int(os.environ.get('ZAHR_TS', '4'))
        aa.engine_warm_up_count = 48; aa.render_warm_up_count = 32; aa.use_camera_cut_for_warm_up = False
        cv = cfg.find_or_add_setting_by_class(unreal.MoviePipelineConsoleVariableSetting)
        for k, v in {'r.ScreenPercentage': 100, 'foliage.LODDistanceScale': 5, 'r.ViewDistanceScale': 5, 'r.MotionBlurQuality': 4,
                     'r.Lumen.ScreenProbeGather.DownsampleFactor': 8, 'r.Shadow.Virtual.SMRT.RayCountDirectional': 16,
                     'r.Shadow.Virtual.SMRT.SamplesPerRayDirectional': 8, 'r.Lumen.Reflections.MaxRoughnessToTrace': 0.5, 'r.Streaming.PoolSize': 6000}.items():
            cv.add_or_update_console_variable(k, float(v))
    def done(ex, ok):
        log('FIN vidéo', ok)
        if not os.environ.get('ZAHR_KEEP'): unreal.SystemLibrary.quit_editor()
    global EXE
    EXE = sub.render_queue_with_executor(unreal.MoviePipelinePIEExecutor); EXE.on_executor_finished_delegate.add_callable_unique(done)
    log('rendu lancé', [j.job_name for j in q.get_jobs()])

try:
    unreal.get_editor_subsystem(unreal.LevelEditorSubsystem).load_level(MAP)
    for a in unreal.get_editor_subsystem(unreal.EditorActorSubsystem).get_all_level_actors():
        if isinstance(a, unreal.PostProcessVolume) and os.environ.get('ZAHR_EV'):
            s = a.settings; s.set_editor_property('auto_exposure_bias', float(os.environ['ZAHR_EV'])); s.set_editor_property('override_auto_exposure_bias', True); a.set_editor_property('settings', s)
    total, marks = build_sequence(); render(total)
except Exception:
    log('ECHEC vidéo', traceback.format_exc().replace('\n', ' | '))
    if not os.environ.get('ZAHR_KEEP'): unreal.SystemLibrary.quit_editor()
