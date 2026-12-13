# Villa photoréaliste — Blender Cycles (à lancer sur le PC à carte graphique)

Testé de bout en bout sur Blender 5.3, Windows, RTX 4070 (OptiX) : plan hero 1920×1080 à 128 échantillons en 24 s.

Python n'a pas besoin d'être installé : Blender fournit le sien. Dans PowerShell, avec
`$b = "C:\Program Files\Blender Foundation\Blender 5.3"` :

1. Installer Blender 4.2 LTS ou plus récent (gratuit).
2. Télécharger les ressources CC0 Poly Haven (2 Go) : `& "$b\5.3\python\bin\python.exe" assets.py C:\ZAHR-rendu\ph`
3. Alléger les modèles lourds (pins de 17 M de triangles, 10 min) : `& "$b\blender.exe" -b -P lighten.py -- C:\ZAHR-rendu\ph`
4. Image test : `$env:PH = "C:\ZAHR-rendu\ph"` puis `& "$b\blender.exe" -b -P villa_bl.py -- test.png 50 32 hero`
5. Production : `& "$b\blender.exe" -b -P villa_bl.py -- hero.png 100 256 hero` (plans : hero, pool, living, aerial).

La console doit afficher `CARTE GRAPHIQUE OPTIX : NVIDIA GeForce RTX 4070`. Sinon, mettre à jour le pilote NVIDIA.
Avec `$env:REQUIRE_GPU = "1"`, le script s'arrête au lieu de calculer sur le processeur.

Réglages facultatifs (variables d'environnement) :
- `HDRI` : nom du ciel (`kloofendal_48d_partly_cloudy_puresky` par défaut, `fouriesburg_mountain_cloudy`, `dikhololo_sunset`)
- `SKY` : intensité du ciel (0.9) ; `SKYROT` : rotation du ciel en degrés (60)
- `SUN` : force du soleil (3 ; 0 = sans) ; `SUNALT` : hauteur en degrés (46) ; `SUNAZ` : azimut (-28)
- `LUM` : multiplicateur des lumières intérieures (1) ; `EXPO` : exposition (0) ; `FOG` : brume (1 ; 0 = sans)
- `GRASS` : densité de la végétation semée (1 ; 0.5 si la carte manque de mémoire)
- `TEXLIMIT` : taille maximale des textures au rendu (4096 ; 2048 pour économiser la mémoire)
- `SEED` : tirage de la forêt (7) ; `SAVE` : chemin d'un .blend à enregistrer ; `DEBUG` : affiche le nombre d'instances

Ce que fait le script : matières scannées triplanaires avec salissures, arêtes arrondies, verre et eau qui laissent
passer la lumière, 300 pins instanciés, herbe, cailloux et fougères semés par nœuds de géométrie (densité plus forte
près de la caméra), mur végétal intérieur, brume volumétrique, profondeur de champ, étalonnage AgX.
