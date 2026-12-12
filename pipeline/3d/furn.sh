#!/usr/bin/env bash
# Télécharge le mobilier et la végétation (Sketchfab, CC Attribution, voir CREDITS.md) dans $WORK/furn si absents.
set -u; D="${WORK:-/tmp/zahr-work}/furn"; mkdir -p "$D"
for pair in sectional:1680cc4638ba4902ada718b8b03f6a4b sofa:ac92f6e97eaa43c4ad6cb8f7c65ac43f lounger_arm:e9d9d87c32f144e2873765e66814f727 coffee:49e5ede6a16d4dd39386d6aa705fdbeb dining2:fc73e8d591ba45f8a3b369596593dcf5 bed:97e361e8beda4112ac5b1b5bcd388cdf officechair:aee7ef0361b848d6b66bd3588fc2190c olive:6328df8a0f214143a880a72b86db2ab4 cypress:249d8cb553a8469e9d645713f8e96ed1 palmpot:92f75abd656049608248cf76a8c88136 monstera:1ab9bf841df04c07b1819be596327629 gardenpot:2d9b113dfa1b4b288c1708bf3ea60b91 pendant:4b3ae3b8744d429a8a4aa1b5b5cb4f7c floorlamp:33eb258d9873435690254cfbb0ea46ec bookcase:368eb8336aa74795805178f3b0062357 loungeset:6a6c0f882e0e444c9d95dee1b0cadda1; do
  n=${pair%%:*}; u=${pair#*:}; [ -s "$D/$n.glb" ] && continue; url=""
  for try in 1 2 3 4 5; do url=$(curl -s "https://api.sketchfab.com/v3/models/$u/download" | python3 -c "import json,sys;print((json.load(sys.stdin).get('glb') or {}).get('url',''))" 2>/dev/null); [ -n "$url" ] && break; sleep 45; done
  if [ -n "$url" ]; then curl -sL -o "$D/$n.glb" "$url" && echo "modèle $n téléchargé"; else echo "⚠ modèle $n indisponible (version dessinée utilisée)"; fi; sleep 15
done
