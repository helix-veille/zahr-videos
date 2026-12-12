# Villa photoréaliste — Blender Cycles (à lancer sur le PC à carte graphique)

Testé en partie seulement (le serveur cloud n'a pas de carte graphique et manque de mémoire pour la forêt complète).

1. Installer Blender 4.x ou plus (gratuit) ou `pip install bpy` (Python 3.13).
2. Télécharger les ressources CC0 Poly Haven : `python assets.py C:\ZAHR-rendu\ph`
3. Alléger les modèles lourds (pins de 17 M de triangles) : `python lighten.py -- C:\ZAHR-rendu\ph`
4. Image test : `set PH=C:\ZAHR-rendu\ph` puis `python villa_bl.py -- villa.png 100 128 hero`
   (plans : hero, pool, living, aerial ; la carte NVIDIA est détectée automatiquement, OptiX en priorité).
