# NEON ECHO — Protocole Zéro

Jeu d’action-aventure en vue de dessus, dans une ville cyberpunk sous la pluie, **100 % dans le navigateur** :
exploration, donjons, objets qui ouvrent de nouveaux passages, énigmes, boss et sauvegarde dans le `localStorage`.

> **Jeu original.** Il reprend les grands principes du genre des action-aventures 2D classiques
> (monde à explorer, donjons, outils qui débloquent la suite, boss), mais l’univers, les personnages,
> les graphismes, la musique et les niveaux sont entièrement originaux et générés par le code.
> Ce n’est pas une copie d’un jeu existant.

## Lancer le jeu

Ouvrez simplement **`index.html`** dans un navigateur récent (Chrome, Edge, Firefox…). Aucun serveur, aucune
installation, aucune dépendance. Si votre navigateur bloque le stockage local sur les fichiers `file://`
(le jeu l’indique alors sur l’écran de sauvegarde), servez le dossier avec n’importe quel serveur statique,
par exemple `python -m http.server`.

## Application installable (PWA) et mode hors ligne

Le dépôt inclut un manifeste (`manifest.webmanifest`), un service worker (`sw.js`), un favicon et un jeu
complet d’icônes (`icons/`). Servi en `https://` ou depuis `http://localhost` / `127.0.0.1` (par exemple
avec `python -m http.server 8000`), le jeu peut être **installé** comme application autonome sur ordinateur
ou mobile et fonctionne intégralement **hors ligne** après le premier chargement. En ouverture directe
`file://`, le service worker est ignoré automatiquement afin d’éviter toute erreur.

Lors d’une mise à jour des fichiers statiques, incrémentez `CACHE_NAME` dans `sw.js` pour renouveler le
cache client.

## Histoire

Meridian-7, 3 h 47 du matin, sous la pluie. Vous êtes **Vex**, coureur des Bas-Fonds, avec **ECHO**, une IA
de bord sèche et protectrice, dans l’oreille. Le Consortium Helix vient de lancer le **Protocole Zéro** :
chaque implant neural de la ville est aspiré, un par un, pour nourrir **ZÉRO**, son intelligence centrale.
La Tour Helix est verrouillée par trois clés quantiques, chacune gardée par une machine.

## Commandes

| Action | Clavier | Manette / tactile |
| --- | --- | --- |
| Se déplacer | `ZQSD` / `WASD` ou flèches | stick / joystick virtuel |
| Lame (maintenir = attaque tourbillon) | `Espace` ou `J` | bouton LAME |
| Utiliser l’objet équipé | `K` ou `X` | bouton OBJET |
| Changer d’objet | `C`, `Tab` ou `1`–`4` | bouton ⇄ |
| Interagir / parler / valider | `E`, `Entrée` ou `L` | bouton ACTION |
| Propulseurs (dash) | `Maj` | bouton DASH |
| Carte | `M` | bouton MENU, onglet CARTE |
| Pause / menu | `Échap` ou `P` | bouton MENU |

Les menus se pilotent aussi à la souris ou au doigt. L’interface tactile apparaît dès le premier toucher.

## Équipement et progression

- **Disrupteur** (tirs à distance), **bombes EMP** (murs fissurés), **propulseurs** (franchir les gouffres
  étroits et les sols électrifiés), **grappin magnétique** (balises jaunes) et **module hack** (pirater les
  terminaux, émettre une impulsion EMP qui désactive les machines et les relais).
- 3 donjons : **Égouts** (CRAWLER-09), **Datacenter Orion** (ORACLE-ŒIL), **Skyline** (KESTREL-X). Chacun
  donne une clé quantique et une cellule d’énergie supplémentaire.
- Avec les 3 clés, la **Tour Helix** s’ouvre : le Directeur, puis ZÉRO.
- 4 fragments de cellule = 1 cellule d’énergie (cœur) en plus. Le **Journal** (menu pause) rappelle
  l’objectif en cours.
- Les **bornes de sauvegarde** (anneaux cyan) soignent et enregistrent.

## Sauvegarde

Tout est enregistré dans le `localStorage` du navigateur :

- **3 emplacements** manuels + **1 emplacement automatique** (à chaque changement de zone et après chaque
  boss, désactivable dans les options), clés `neonecho.v1.save.slot1` à `slot3` et `neonecho.v1.save.auto` ;
- **Réglages** (volumes, filtre CRT, bloom, pluie…) dans `neonecho.v1.settings` ;
- **Exporter / importer un code** (menu pause → Système, ou écran titre) pour transférer une partie vers un
  autre navigateur ;
- la sauvegarde manuelle est désactivée pendant un combat de boss.

Pour repartir de zéro : effacer les données du site, ou supprimer les clés `neonecho.v1.*` dans les outils de
développement.

## Technique

HTML + JavaScript « vanilla » sur un `<canvas>`, sans bibliothèque, sans image ni son externes :

- graphismes en pixel art **générés par le code** (tuiles, sprites, éclairage néon, pluie, bloom, CRT) ;
- musique et effets **synthétisés** avec WebAudio ;
- scripts classiques (`<script>`), donc jouable directement depuis un fichier local.

```
index.html · manifest.webmanifest · sw.js · favicon.ico · icons/
js/  core · audio · gfx · tiles · world · sprites · entities · props · enemies
     ui · menus · pause · game · maps_city · maps_dungeons · scripts · main · pwa
```

### Outils de debug (console du navigateur)

`NE.debug.go('meridian', 'start')`, `NE.debug.all()` (tout l’équipement), `NE.debug.god(true)`,
`NE.debug.warp(...)`, `NE.debug.validate()` (contrôle de cohérence des cartes).
