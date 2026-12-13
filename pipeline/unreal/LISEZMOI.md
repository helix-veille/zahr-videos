# Villa dans Unreal Engine 5 (voie « réalisme »)

La villa est décrite une seule fois, dans `pipeline/blender/villa_bl.py`. Unreal la reprend telle quelle.

```powershell
# 1. Exporter la villa, le terrain, la description de scène et les modèles Poly Haven (Blender, sans interface)
$env:PH = "C:\ZAHR-rendu\ph"; $env:EXPORT = "C:\ZAHR-rendu\ue_export"
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b -P pipeline\blender\villa_bl.py
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b -P pipeline\blender\export_ue.py

# 2. Construire la scène dans le projet Unreal (import, matières, lumières, caméras, 1,3 M de plantes instanciées)
$env:ZAHR_EXPORT = "C:\ZAHR-rendu\ue_export"; $env:ZAHR_PH = "C:\ZAHR-rendu\ph"; $env:ZAHR_QUIT = "1"
& "C:\Program Files\Epic Games\UE_5.9\Engine\Binaries\Win64\UnrealEditor.exe" C:\ZAHR-rendu\ZahrVilla\ZahrVilla.uproject -ExecutePythonScript="pipeline/unreal/build_scene.py"

# 3. Images fixes (hero, pool, living, aerial) : variables ZAHR_SHOTS, ZAHR_EV, ZAHR_OUT
& "...\UnrealEditor.exe" C:\ZAHR-rendu\ZahrVilla\ZahrVilla.uproject -ExecCmds="py <chemin>/pipeline/unreal/render_stills.py"

# 4. Vidéo : séquence de 9 plans + Movie Render Queue (passes « real » et « clay » = maquette blanche)
& "...\UnrealEditor.exe" C:\ZAHR-rendu\ZahrVilla\ZahrVilla.uproject -ExecCmds="py <chemin>/pipeline/unreal/render_video.py"

# 5. Montage (accroche, maquette blanche -> réel, carton de fin ZAHR)
.\pipeline\unreal\montage.ps1 -Frames C:\ZAHR-rendu\rendus\video -Out videos\zahr-villa-unreal.mp4
```

Le projet Unreal (`ZahrVilla.uproject`) active : Python, Movie Render Queue, Interchange, Lumen + ray tracing matériel,
Nanite (ligne `+D3D12TargetedShaderFormats=PCD3D_SM6` obligatoire dans `Config/DefaultEngine.ini`, sinon les arbres perdent leurs feuilles).

Automatisé : export, import, matières, lumières, végétation, caméras, rendu, montage.
Manuel : connexion Epic, ajout des ressources Fab au projet (fenêtre Fab de l'éditeur).