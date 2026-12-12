# Production de nuit — 4 vidéos TikTok ZAHR

Rappel des règles du kit (validé par Redha le 12/12/2026) : 16:9 1920×1080, 10–15 s, style « morph », voix Charlie
(ElevenLabs), bruitages Earshot, fin sur ZAHR + zahr.fr. Pas de promesse non prouvable, pas de faux avis, pas de faux chiffres
présentés comme réels. Ne jamais écrire de clé dans un fichier, une vidéo ou une légende (les clés sont fournies par
l'environnement).

## Étapes (jour J = la date du jour à Paris au moment du lancement, 2 h 47 : les vidéos sortent le jour même)

1. `git pull`. Si `videos/J/` contient déjà 4 `.mp4` **et** que Metricool a déjà 4 posts TikTok ce jour-là, ne rien refaire.
2. Lire `videos/*/` des 6 derniers jours pour ne pas répéter un sujet, une accroche ou un site trop tôt.
3. Écrire 4 scripts `videos/J/N-sujet.json` (N = 1..4 → 10 h, 13 h, 17 h, 20 h), 4 sujets **différents** pris dans :
   sites (hôtel, spa, mode, restaurant, Shining Cars), la 3D de zahr.fr, réservation en ligne, veille prospects,
   ZAHR Pilote (tableau de bord), rappels/notifications, avant/après d'un vieux site.
4. `bash pipeline/nightly.sh J` (installe Earshot si besoin, capture zahr.fr, fabrique les vidéos + couvertures `.jpg`).
5. Regarder 3 ou 4 images par vidéo (`PREVIEW=1.5 node pipeline/make_video.js …` ne consomme pas de voix) ; corriger un
   texte qui déborde ou un plan vide.
6. `git add videos/J pipeline/usage.json && git commit && git push` sur la branche de travail.
7. Programmer chaque vidéo dans Metricool (voir plus bas), puis vérifier avec `getScheduledPosts`.

## Format d'un script

```json
{"id":"J-1-sujet","subject":"sites","slot":"10:00",
 "voice":"Texte lu par Charlie, 70 à 85 caractères maximum.",
 "beats":[ {"type":"title","text":"Accroche avec un *mot en vert"}, … 3 à 5 plans … ],
 "caption":"Légende TikTok, une ou deux phrases vraies.",
 "hashtags":["#siteinternet","#zahr", "… 5 à 7 au total"]}
```

Plans disponibles (`pipeline/engine.html`), images = fichiers du dossier de travail :
- `title` {text, sub} — accroche, `*mot` = mot en vert
- `site` {img:"s_x.png", name, url, meta:[[titre, valeur | "ok:valeur"]]} — carte du site
- `big` {img:"l_x.png" ou "s_x.png", url} — capture en GRAND dans un navigateur, défilement
- `phone` {img:"m_x.png", img2?, label, sub} — version mobile (m_ existe pour zahr, restaurant, mode, shining)
- `notif` {items:[{title, sub, time}]} — 1 à 3 notifications (rappels, réservations)
- `ring` {small, title, value, pct, side:[…]} — anneau du tableau de bord
- `dash` {title, kpis:[[libellé, valeur]], bars:[0..1], menu, active} — ZAHR Pilote (marqué « données d'exemple »)
- `list` {small, title, rows:[[type de commerce, ville, signal]]} — veille prospects (jamais de vrai nom de commerce)
- `prompt` {q, text, chips} — saisie tapée
- `compare` {img} — avant (vieux site fictif) / après (capture)
- `button` {text} — bouton final ; `nav` {items, cta}
Captures : s_zahr, s_restaurant, s_mode, s_hotel, s_spa, s_shining (+ l_ et m_ selon disponibilité).

## Quota voix
Offre gratuite ElevenLabs : 10 000 caractères / mois. 4 vidéos × 31 jours × 80 caractères ≈ 9 900 : rester entre 70 et
80 caractères par voix. `pipeline/usage.json` compte les caractères du mois. Si ElevenLabs refuse (quota), la vidéo
sort sans voix (bruitages seuls) : le signaler dans le compte rendu.

## Metricool
- Marque zahr.digital : blogId `8268061`, fuseau `Europe/Paris`, réseau `tiktok`.
- Média : `https://raw.githubusercontent.com/helix-veille/zahr-videos/<branche>/videos/J/N-sujet.mp4` (dépôt public).
- `createScheduledPost` : date `J T HH:00:00+01:00` (heure d'hiver ; +02:00 en été), info =
  `{"autoPublish":true,"draft":false,"text":"<caption>\n\n<hashtags séparés par des espaces>","providers":[{"network":"tiktok"}],
    "media":["<url mp4>"],"videoCoverMilliseconds":2400,"publicationDate":{"dateTime":"J THH:00:00","timezone":"Europe/Paris"},
    "tiktokData":{"title":"<titre court, obligatoire>","privacyOption":"PUBLIC_TO_EVERYONE","isAigc":true,"disableComment":false,"disableDuet":false,"disableStitch":false,
    "commercialContentOwnBrand":true,"commercialContentThirdParty":false,"autoAddMusic":false}}`
- `isAigc: true` car la voix est générée par IA ; `commercialContentOwnBrand: true` car la vidéo fait la promotion de ZAHR.
