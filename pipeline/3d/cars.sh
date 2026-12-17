#!/usr/bin/env bash
# Télécharge les voitures (Sketchfab, licence CC Attribution) dans $WORK/cars si absentes. La clé Sketchfab est ajoutée par le proxy.
# Crédits : Lamborghini Revuelto — AnatolianStudios ; Porsche 911 GT3 — ChevroletSS ; BMW M4 F82 — BlackSnow02 ; BMW M140i — ddiaz-design.
set -u; D="${WORK:-/tmp/zahr-work}/cars"; mkdir -p "$D"
for pair in revuelto:099b60042519463ead19ce054d479724 porsche911:78d5c47ab2554c2592b7e499179a0792 m4:8e87379f40fd40dcac0a751e22c1a188 serie1:24f09cc46773424fb2a3922427f1c37d; do
  n=${pair%%:*}; u=${pair#*:}; [ -s "$D/$n.glb" ] && continue
  url=$(curl -s "https://api.sketchfab.com/v3/models/$u/download" | python3 -c "import json,sys;print((json.load(sys.stdin).get('glb') or {}).get('url',''))" 2>/dev/null)
  if [ -n "$url" ]; then curl -sL -o "$D/$n.glb" "$url" && echo "voiture $n téléchargée"; else echo "⚠ voiture $n indisponible (la vidéo sortira sans elle)"; fi
done
