# Production de nuit — 4 TikTok ZAHR en 3D

Demande de Redha (12/12/2026, mise à jour le 13/12 : plus de téléphone ni d'objets, voir « Modèles motion ») : uniquement des vidéos **3D + motion design** dans l'esprit de sa référence (téléphone 3D sur
table en bois, faible profondeur de champ, caméra rasante, traînée néon, cartes qui sortent de l'écran, logo dessiné au
néon), avec une **accroche dès la première image**, pour **vendre** les offres ZAHR. Sujets : tout l'univers ZAHR, pas
seulement les sites. Moteur : `pipeline/3d/scene.js` (Three.js), lancé par `make_video.js` quand `"engine":"3d"`.

Règles : 16:9 1920×1080, **30 à 45 s** (demande du 12/12 : « trop rapide, pas de détails »), 8 à 12 plans posés,
voix Charlie (ElevenLabs) **rare** (accroche, bascule, fin), bande-son synthétisée (`music.py`) + bruitages Earshot. Rien d'inventé : uniquement les faits
ci-dessous (relire `zahr.fr` si un doute). Pas de faux avis, pas de faux chiffres présentés comme réels (les écrans de
démonstration portent « données d'exemple »). Jamais de clé dans un fichier, une vidéo ou une légende.

## Étapes (jour J = date du jour à Paris au lancement, 2 h 47 : les vidéos sortent le jour même)

1. `git pull`. Si Metricool a déjà 4 posts TikTok le jour J, ne rien refaire.
2. Lire les scripts des 6 derniers jours (`videos/*/`) : ne pas répéter une accroche, un angle ou un enchaînement de plans.
3. Écrire les scripts `videos/J/N-sujet.json` (N = 1..4 → 10 h, 13 h, 17 h, 20 h), 4 angles **différents**.
   Le créneau « projet immobilier » est pris par une vidéo Unreal en attente (voir plus bas). Pour **chaque autre vidéo**,
   tirer son modèle visuel : `python3 pipeline/pick_style.py J <nombre>` → une ligne JSON par vidéo (`format`, `engine`,
   `palette`, `variant`, `seed`), notée dans `videos/formats-log.json`. **Règle de Redha (13/12) : jamais deux fois le
   même modèle ni la même vidéo** — ne jamais réécrire le journal à la main, ne jamais reprendre une accroche.
   Puis `python3 pipeline/pick_style.py --check videos/J/N-sujet.json` pour chaque script (refuse une accroche déjà vue).
4. `bash pipeline/nightly.sh J` (installe Earshot et three.js si besoin, capture zahr.fr, rend les vidéos).
5. Vérifier 4 images par vidéo (`ffmpeg -ss T -i v.mp4 -frames:v 1`) : accroche lisible, pas de halo blanc, textes non coupés.
6. `git add videos/J pipeline/usage.json && git commit && git push` sur la branche de travail.
7. Programmer chaque vidéo dans Metricool (voir plus bas), puis vérifier avec `getScheduledPosts`.

## Villas en Unreal Engine (décision de Redha, 13/12) — remplace le format « villa » Three.js
Les vidéos 3D immobilières doivent avoir la qualité de `videos/zahr-villa-unreal.mp4` (Unreal Engine 5, Lumen, Megascans,
rendu sur la RTX 4070 de Redha). Ce rendu ne peut se faire que sur son PC (`pipeline/unreal/LISEZMOI.md`), pas sur le serveur cloud.
- Le PC dépose chaque vidéo prête dans `videos/unreal/AAAA-MM-JJ-sujet.mp4` avec un `AAAA-MM-JJ-sujet.json` à côté
  (`title`, `caption`, `hashtags`, `posted:false`).
- La nuit : s'il existe une vidéo Unreal avec `posted:false`, elle prend le créneau « projet immobilier » (on ne rend
  **plus** de villa Three.js), puis on passe `posted:true` et on committe. S'il n'y en a pas, on fait 4 vidéos motion
  (moteur `3d`) et on le signale dans le compte rendu.
- Média Metricool : utiliser l'URL par commit (`raw.githubusercontent.com/helix-veille/zahr-videos/<sha>/…`), l'URL par
  branche peut rester en cache 404 quelques minutes après le push.

## Modèles motion (`"engine":"motion"`, scène `3d/motion.html`) — décision du 13/12
Inspirés de ce qui marche en motion design 3D publicitaire : typographie 3D géante, interfaces en verre, logo ZAHR en pétales.
Le style tiré par `pick_style.py` se recopie tel quel :
`{"engine":"motion","format":"<format>","style":{"palette":"<palette>","seed":<seed>,"variant":"<variant>"}, …}`.
- `typo` : un mot géant en 3D par plan, posé sur un sol miroir ; les lettres arrivent (chute, bascule, profondeur,
  éclatement, montée) et la caméra traverse jusqu'au mot suivant. Idéal pour les accroches, les prix, les délais.
- `glass` : panneaux d'interface en verre en orbite autour du logo ZAHR ; la caméra vole de
  panneau en panneau (le logo en pétales tourne au centre). Idéal pour ZAHR Pilote, les automatisations, les tableaux de bord.
- `petal` : le logo ZAHR géant ; à chaque plan un pétale se détache et porte le message (mot 3D, interface,
  pastilles). Idéal pour la marque, les offres, la méthode.
**Règle de Redha (13/12) : aucun objet 3D inventé (bâtiment, voiture, téléphone, sphère…) ; le seul objet est le logo
ZAHR en pétales.** Le diorama `iso` et le téléphone (`"engine":"3d"`) ne sont plus utilisés.
Palettes : sombres (nuit, ambre, magenta, citron, emeraude) et claires (sauge, sable, ocean, lilas) — textes et
interfaces s'adaptent seuls.

Script : 6 à 8 plans de 3,5 à 4,5 s (30 à 40 s avec la fin), champs par plan :
- `word` (obligatoire) : 1 à 3 mots affichés en 3D (`|` = retour à la ligne, `*mot` = couleur d'accent). Court : ≤ 14 lettres par ligne.
- `cap` : sous-titre motion design ; `say` : phrase lue (voix rare, mêmes quotas qu'avant).
- au plus un des trois : `panel` (interface `{app,title,sub,kpis,rows,example}`), `cards` (1 à 2 pastilles
  `{title,sub}`), `steps` (3 à 4 étapes `[titre, détail]`).
- `hook`, `endSay`, `cta`, `title`, `caption`, `hashtags` comme pour les autres formats. Exemple de plans : `videos/motion-test/iso-garage.json` (diorama retiré depuis, mêmes champs).

## Faits ZAHR (source : zahr.fr, décembre 2026)

- Redha, agence web dans le Var : Toulon, Hyères, La Crau, Brignoles, Puget-Ville. Un seul interlocuteur, du premier message
  à la mise en ligne. Devis gratuit, réponse dans la semaine. WhatsApp, contact.zahrdigital@gmail.com, Instagram @zahr.digital.
- zahr.fr est une **maison à visiter à 360°, une pièce par métier** : le hall (accueil), la galerie (sites internet),
  le bureau (outil de gestion), l'observatoire (automatisations), l'atelier (identité de marque), le garage (tarifs),
  le jardin (méthode et contact).
- Sites internet : 24 sites exemples (du burger au cabinet dentaire), pensés d'abord pour le téléphone, visibles sur Google,
  réservation ou contact en un geste. **En ligne en une semaine. Dès 1 200 €, payés une seule fois.**
- Offres : **Essentiel 1 200 €** (une page soignée) · **Signature 1 690 €** (site complet en 3D, réservation sur WhatsApp) ·
  **Prestige 2 490 €** (votre produit ou votre lieu modélisé en 3D, plusieurs pages). Puis 100 €/an (hébergement, sécurité,
  suivi). Acompte de 30 %.
- **ZAHR Pilote** (outil de gestion) : devis, factures et clients au même endroit ; relances, banque et trésorerie,
  TVA et URSSAF, suivi de chaque projet.
- **Automatisations** : veille et alertes, rappels clients la veille d'un rendez-vous, devis et relances pré-remplis, avis
  Google demandés au bon moment. Sur mesure : 2 000 à 2 500 €, puis 100 €/an.
- **Identité de marque** : logo, couleurs, kit Instagram, cartes de visite avec QR code et puce NFC.
- **3D** : lieux et produits modélisés en 3D (offre Prestige), plans d'architecte montés en 3D, pubs 3D (motion design).
- Réalisations montrables : zahr.fr, Shining Cars (détailing auto, Var), exemples hôtel, spa, mode, restaurant.

## Écrire un script qui vend

- `hook` : 3 à 6 mots, question ou promesse forte, visible dès l'image 0 (`|` = retour à la ligne, `*mot` = mot en néon).
  Angles possibles : « Votre site peut-il *faire ça ? », « Votre agenda se remplit *tout seul ? », « Un site en ligne en
  *une semaine », « Vos clients oublient leurs *rendez-vous ? », « Votre lieu, *en 3D ». Jamais deux fois la même.
- `voice` : 70–80 caractères, commence par l'accroche, finit par une offre ou « C'est ZAHR. ».
- Une seule idée par vidéo, un bénéfice client clair, un prix ou un délai réel quand ça aide (« dès 1 200 € », « en une semaine »).
- `cta` (bouton final) : `zahr.fr ↗`, `Devis gratuit ↗` ou `Visitez la maison ↗`.
- `caption` : 1–2 phrases vraies + appel à l'action ; `title` (obligatoire pour TikTok) ; 5–7 hashtags.

## Format d'un script 3D

```json
{"engine":"3d","id":"J-1-sujet","hook":"Votre site|peut-il *faire ça ?",
 "voice":"Votre site peut-il faire ça ? Une maison en 3D, des automatisations. C'est ZAHR.",
 "beats":[ … 3 à 5 plans … ], "cta":"zahr.fr ↗",
 "title":"…","caption":"…","hashtags":["#siteinternet","#zahr","…"]}
```

Plans (`shot`) — chaque plan peut avoir `cap` (sous-titre motion design, `|` = retour à la ligne) :
- `intro` : descente sur le téléphone posé sur la table, contour néon. `screen` = ce qu'affiche l'écran.
- `skim` : caméra rasante sur l'écran, la ligne active s'allume en néon.
- `cards` : `cards:[{title,sub,value?}]` (1 à 3) sortent de l'écran en 3D.
- `screen` : vue de dessus de l'écran.
- `plan` : plan d'architecte tracé au néon, les murs montent, étiquettes des pièces. `rooms:[[nom, rôle]…]` (6 max ;
  par défaut les pièces de la maison ZAHR).
- `flow` : `steps:[[titre, détail]…]` (3 à 5 tuiles) reliées par le néon — automatisations, méthode, étapes d'un projet.
- Fin automatique : traînée néon → logo ZAHR dessiné au néon + bouton `cta`.

Écran (`screen`) : soit `{"img":"m_zahr.png","scroll":0.3}` (capture mobile : m_zahr, m_restaurant, m_mode, m_shining),
soit une interface `{"app":"ZAHR Pilote","title":"…","sub":"…","kpis":[[l,v]…],"rows":[[titre, détail, valeur?]…],"example":true}`.

## Format long piloté par l'image (obligatoire depuis le 12/12)
Chaque plan a une durée `dur` (3 à 5 s). Une phrase `say` (facultative) est lue au début de son plan ; le plan s'allonge
si la phrase est plus longue. 3 ou 4 phrases par vidéo au plus. Quota : villa ≤ 115 caractères de voix, téléphone
≤ 65 (+ `endSay` compris). Pour le moteur téléphone : 8 à 10 plans (on peut réutiliser `skim`, `cards`, `screen`,
`flow`, `plan` avec des écrans et des cartes différents), `endSay` = phrase de la carte de fin, la carte de fin
(3,6 s) est ajoutée automatiquement.

## Format « villa » (`"engine":"villa"`, scène `3d/villa.html`) — LE format immobilier
Plans disponibles, dans cet ordre de préférence (garder `top` en premier, `reveal` au milieu, `end` à la fin) :
`top` (plan masse, la maquette se construit, accroche) · `roofOff` (les toits s'envolent : plan meublé, étiquettes) ·
`axo` (orbite axonométrique, étude d'ombres) · `detail` (porte-à-faux en maquette) · `reveal` (vague de lumière :
maquette → réel, heure bleue) · `arrival` (la Lamborghini Revuelto arrive dans la cour, phares allumés) · `garage`
(galerie : Porsche 911 et BMW M4) · `hall` (double hauteur, escalier suspendu) · `living` (séjour, baie sur la piscine)
· `suite` (suite dans le porte-à-faux, coucher de soleil) · `pool` (piscine à débordement, façade qui se reflète) · `end`.
Textes : `kicker` / `title` (`|` = ligne) / `sub` ; jetons remplacés automatiquement : `{cant}` (porte-à-faux en m),
`{L}` (longueur de la baie), `{pool}` (longueur du bassin), `{name}`, `{place}`. Options : `seed`, `name`, `place`,
`palette` (0 travertin, 1 béton, 2 basalte), `cars` (couleurs : `{"revuelto":null,"porsche911":"#d9d3c5","m4":"#1d2b45","serie1":"#e8e8e4"}`).
Exemple complet : `videos/3d-test/3-villa.json`. Rendu : environ 30 à 40 min par villa.
Voitures : modèles Sketchfab CC Attribution, logos des marques masqués (`pipeline/3d/cars.sh` les télécharge).

## Règle de Redha : un vrai modèle 3D d'abord (12/12)
Pour **tout** élément qu'on veut mettre dans une scène (meuble, plante, objet, voiture, lampe, décor), chercher d'abord
un modèle existant sur Sketchfab avant de le dessiner par code :
`curl -s "https://api.sketchfab.com/v3/search?type=models&downloadable=true&sort_by=-likeCount&max_face_count=80000&q=<mots>"`
(clé ajoutée par le proxy). Garder uniquement CC Attribution ou CC0 (jamais NonCommercial / NoDerivs / Standard), moins
de ~80 000 faces (rendu logiciel), puis l'ajouter à `3d/furn.sh` (téléchargement) et à `3d/CREDITS.md`, le vérifier sur
une image test (taille, orientation) et le placer avec `place(clé, x, y, z, angle, {h|w|d}, groupe)` dans `villa.js`.
Sketchfab limite le rythme (erreur 429) : espacer les téléchargements. Si un modèle manque, la version dessinée sert.

## Synchro voix / image (ancien format court)
Ne plus écrire `voice` d'un bloc : chaque plan porte sa phrase dans `say`. `make_video.js` assemble la voix et fait
commencer chaque plan quand sa phrase commence (horodatage ElevenLabs). L'accroche reste à l'écran exactement le temps
de la première phrase. Une phrase = ce qu'on voit à l'image à ce moment-là.

## Format « projet immobilier » (`"engine":"immo"`, scène `3d/immo.html`)
Plan vu d'en haut en maquette blanche (style SketchUp, étiquettes et cotes) → la caméra plonge dans la galerie d'arches
→ un rideau de lumière traverse le bâtiment et le rend réel (noyer, pierre, LED 2 700 K, ville de nuit) → lobby → suite
→ fin « On donne vie à vos projets ». Cible : promoteurs, architectes, agences, hôtels. Une vidéo de ce type par nuit
au plus, avec une accroche et des textes différents à chaque fois.
```json
{"engine":"immo","id":"J-2-immo","hookKicker":"Plan · éch. 1:100","hook":"Ce projet|n'existe *pas *encore.",
 "beats":[{"shot":"top","say":"Ce projet n'existe pas encore."},
  {"shot":"reveal","say":"Et pourtant, vous y êtes déjà.","kicker":"Et pourtant","title":"vous y êtes|déjà.","sub":"Éch. 1:1"},
  {"shot":"lobby","say":"La matière, la lumière,","kicker":"01 · Le lobby","title":"la matière","sub":"Noyer · Pierre"},
  {"shot":"suite","say":"la vue… avant même les travaux.","kicker":"02 · La suite","title":"la vue","sub":"42e étage"},
  {"shot":"end","say":"ZAHR donne vie à vos projets immobiliers.","title":"On donne vie|à vos *projets *immobiliers."}],
 "cta":"zahr.fr","title":"…","caption":"…","hashtags":["#immobilier","#3d","#architecture","…"]}
```
Plans possibles : `top` (toujours en premier), `reveal` (toujours en deuxième : c'est la transition), `lobby`, `suite`,
`pool` (spa), `end` (toujours en dernier). Voix totale : 100 caractères au plus pour tenir le quota.

## Quota voix
Offre gratuite ElevenLabs : 10 000 caractères / mois ≈ 80 caractères par vidéo. `pipeline/usage.json` compte le mois.
Les voix sont gardées en cache (`<travail>/voices/`) : un nouveau rendu ne reconsomme rien. Si ElevenLabs refuse
(quota), la vidéo sort sans voix : le signaler dans le compte rendu.

## Metricool
- Marque zahr.digital : blogId `8268061`, fuseau `Europe/Paris`, réseau `tiktok`.
- Média : `https://raw.githubusercontent.com/helix-veille/zahr-videos/<branche>/videos/J/N-sujet.mp4` (dépôt public).
- `createScheduledPost` : date `J THH:00:00+01:00` (heure d'hiver ; +02:00 en été), info =
  `{"autoPublish":true,"draft":false,"text":"<caption>\n\n<hashtags>","providers":[{"network":"tiktok"}],
    "media":["<url mp4>"],"videoCoverMilliseconds":900,"publicationDate":{"dateTime":"J THH:00:00","timezone":"Europe/Paris"},
    "tiktokData":{"title":"<title>","privacyOption":"PUBLIC_TO_EVERYONE","isAigc":true,"disableComment":false,"disableDuet":false,
    "disableStitch":false,"commercialContentOwnBrand":true,"commercialContentThirdParty":false,"autoAddMusic":false}}`
- Couverture à 0,9 s : l'accroche est à l'écran.
