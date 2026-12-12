# Villa photoréaliste — Blender Cycles (à lancer sur le PC à carte graphique)

Le script n'a pas encore tourné en entier : le serveur cloud n'a ni carte graphique ni Blender. Les corrections ont été faites en relisant le code.

1. Installer Blender 4.2 LTS ou plus récent (gratuit), ou `pip install bpy` (Python 3.13).
2. Télécharger les ressources CC0 Poly Haven : `python assets.py C:\ZAHR-rendu\ph`
3. Alléger les modèles lourds (pins de 17 M de triangles) : `python lighten.py -- C:\ZAHR-rendu\ph`
4. Image test : `set PH=C:\ZAHR-rendu\ph` puis `python villa_bl.py -- test.png 50 32 hero`
5. Production : `python villa_bl.py -- hero.png 100 192 hero` (plans : hero, pool, living, aerial).

La console doit afficher `CARTE GRAPHIQUE OPTIX : NVIDIA GeForce RTX 4070`. Sinon, mettre à jour le pilote NVIDIA.
Avec `set REQUIRE_GPU=1`, le script s'arrête au lieu de calculer sur le processeur.

Réglages facultatifs (variables d'environnement) :
- `HDRI` : nom du ciel (`fouriesburg_mountain_cloudy` par défaut, `dikhololo_sunset`, `kloofendal_48d_partly_cloudy_puresky`)
- `SKY` : intensité du ciel (0.55) ; `SKYROT` : rotation du ciel en degrés (200)
- `GRASS` : densité d'herbe (1 = défaut ; 0.5 si la carte manque de mémoire)
- `TEXLIMIT` : taille maximale des textures au rendu (4096 ; 2048 pour économiser la mémoire)
- `SEED` : tirage de la forêt (7)
