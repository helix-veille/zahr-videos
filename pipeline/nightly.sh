#!/usr/bin/env bash
# Production d'une journée : bash pipeline/nightly.sh AAAA-MM-JJ
# Prérequis : les 4 scripts videos/AAAA-MM-JJ/N-sujet.json sont écrits (voir pipeline/NUIT.md).
set -euo pipefail
DAY="$1"; ROOT="$(cd "$(dirname "$0")/.." && pwd)"; cd "$ROOT"
command -v earshot >/dev/null || pip install -q "earshot @ git+https://github.com/Leonxlnx/earshot"
[ -d pipeline/3d/node_modules/three ] || (cd pipeline/3d && npm install --silent)
WORK="${WORK:-/tmp/zahr-work}"; mkdir -p "$WORK"; cp pipeline/assets/*.png "$WORK/"
node pipeline/capture.js "$WORK" || echo "captures : on garde les images du kit"
WORK="$WORK" bash pipeline/3d/cars.sh; WORK="$WORK" bash pipeline/3d/furn.sh
for f in videos/"$DAY"/*.json; do
  out="videos/$DAY/$(basename "$f" .json).mp4"
  [ -s "$out" ] && { echo "déjà fait : $out"; continue; }
  node pipeline/make_video.js "$f" "$WORK" "$out"
done
ls -la videos/"$DAY"
