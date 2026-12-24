# Codo

Une appli pour apprendre à coder par petites leçons interactives, sur le modèle de Mimo.
Elle est **en français et en anglais**, fonctionne dans le navigateur (ordinateur ou téléphone), sans compte à créer.

**👉 Jouer : <https://mgc-34.github.io/codo/>**

> 🇬🇧 **In English:** Codo teaches you to code with short interactive lessons (Python, JavaScript,
> HTML & CSS, SQL). Open the link above and press **English** on the first screen. You can switch
> languages at any time in *Profile → Settings*; your progress is kept.

## Changer de langue

Le français est la langue par défaut. Pour passer en anglais (ou revenir au français), appuyer sur
**English** dès l'écran d'accueil, ou plus tard dans *Profil → Réglages → Langue*. Tout change :
l'interface, les leçons, les exemples de code et la base SQL. La progression, elle, reste la même.

## Installer l'appli

Codo s'utilise directement sur le site, mais on peut aussi l'installer comme une vraie appli.
Elle s'ouvre alors dans sa propre fenêtre, avec son icône, et fonctionne **sans internet**.
Rien d'autre n'est à télécharger, et les mises à jour arrivent toutes seules.

| Appareil | Comment faire |
|----------|---------------|
| **Ordinateur, avec Chrome** | Ouvrir le site, puis cliquer sur l'icône d'installation à droite de la barre d'adresse. On peut aussi passer par le menu ⋮ → *Caster, enregistrer et partager* → *Installer la page en tant qu'application*. |
| **Ordinateur, avec Edge** | Menu … → *Applications* → *Installer ce site en tant qu'application*. |
| **Mac, avec Safari** | Menu *Fichier* → *Ajouter au Dock*. |
| **Android, avec Chrome** | Menu ⋮ → *Ajouter à l'écran d'accueil*, puis *Installer*. |
| **iPhone / iPad, avec Safari** | Bouton *Partager* → *Sur l'écran d'accueil*. |

Firefox sur ordinateur ne sait pas installer ce type d'appli : on y joue simplement dans un onglet.

**Ligue entre amis** : dans l'onglet *Ligue*, choisir un pseudo puis *Rejoindre la ligue*.
Le bouton *Inviter des amis* envoie le lien du site.

**À savoir** : la progression est enregistrée dans le navigateur de chaque appareil. Elle ne passe
pas du téléphone à l'ordinateur, et elle disparaît si on efface les données du navigateur.

## Ce qu'il y a dedans

- **4 cours, 38 leçons, plus de 250 étapes** : Python (14 leçons), JavaScript (10), HTML & CSS (8), SQL (6).
- **Exercices variés**, comme dans Mimo : explications avec code exécutable, QCM, code à trous avec
  jetons à placer, réponses à écrire, lignes à remettre dans l'ordre, et **défis de code** où
  l'on écrit un vrai programme, vérifié en l'exécutant.
- **Gamification** : XP, objectif quotidien, série de jours (🔥), vies qui se rechargent avec le temps,
  gemmes, 14 succès, certificat de fin de cours.
- **Ligue entre amis** : classement en ligne de l'XP de la semaine et depuis le début,
  avec le vainqueur de la semaine précédente (Firebase, gratuit ; voir [docs/ligue.md](docs/ligue.md)).
- **Terrain de jeu** : projets libres en Python (avec `input()`), JavaScript, page web
  (HTML/CSS/JS avec aperçu en direct) et SQL (base d'exemple d'une boutique), enregistrés sur l'appareil.
- **Deux langues** : français et anglais, au choix.
- **Hors ligne** : installable comme une appli (PWA), tout fonctionne sans connexion.

Le code s'exécute réellement dans le navigateur :

| Langage    | Moteur                                                                 |
|------------|------------------------------------------------------------------------|
| Python     | [Skulpt](https://skulpt.org) 1.2.0 (`vendor/skulpt*.js`, licence MIT)   |
| SQL        | [sql.js](https://sql.js.org) 1.10.3 — SQLite compilé en JS (`vendor/sql-asm.js`, licence MIT) |
| JavaScript | Web Worker isolé, arrêté au bout de 4 s (boucles infinies)             |
| HTML/CSS   | `iframe` isolée (`sandbox="allow-scripts"`)                             |

La progression est enregistrée dans le `localStorage` du navigateur. Seuls les joueurs qui
rejoignent la ligue publient une fiche en ligne : pseudo, couleur, XP et série.

**Compteur** : Codo compte les appareils qui l'ont ouvert et ceux qui ont lancé l'appli installée,
avec un identifiant tiré au hasard, sans nom ni pseudo. Le résultat se lit en bas du *Profil* →
*Voir le compteur*, ou sur <https://mgc-34.github.io/codo/#/count>.

## Lancer l'appli en local

Les fichiers sont statiques : il suffit de les servir avec n'importe quel serveur web.

```sh
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

Ouvrir `index.html` directement (double-clic) fonctionne aussi, sauf le mode hors ligne.
Le site est publié par GitHub Pages depuis la branche `main`, à la racine du dépôt : chaque push sur
`main` le met à jour en une à deux minutes.

## Organisation

```
.
├── index.html            point d'entrée
├── css/app.css           thème (sombre par défaut, clair en option) et composants
├── js/
│   ├── util.js           langue, DOM, icônes, sons, confettis, modales, stockage
│   ├── highlight.js      coloration syntaxique (Python, JS, HTML, CSS, SQL)
│   ├── config.js         configuration de la ligue en ligne (projet Firebase)
│   ├── state.js          progression, XP, série, vies, succès
│   ├── courses/*.js      contenu des cours en français
│   ├── courses/en/*.js   les mêmes cours en anglais
│   ├── runtimes.js       exécution du code
│   ├── editor.js         éditeur de code (indentation, paires, barre de symboles)
│   ├── lesson.js         lecteur de leçon et types d'exercices
│   ├── playground.js     terrain de jeu
│   ├── online.js         ligue en ligne et compteur d'appareils (Firestore, via REST)
│   └── app.js            navigation et écrans
├── vendor/               Skulpt et sql.js
├── tools/                vérifications automatiques
├── docs/ligue.md         mise en place de la ligue en ligne
├── firestore.rules       règles de sécurité de la base (ligue et compteur)
├── sw.js, manifest.webmanifest, manifest.en.webmanifest, icon.svg
```

## Ajouter une leçon

Chaque cours est un fichier de `js/courses/`, avec sa version anglaise dans `js/courses/en/`.
Une leçon est une liste d'étapes :

```js
{ t: "learn",  md: "Texte avec **gras** et `code`", code: `print("Salut")`, out: "Salut" },
{ t: "choice", q: "Question ?", options: ["Bonne", "Fausse"], answer: 0 },
{ t: "fill",   q: "Complète.", code: `⟦print⟧("Salut")`, extra: ["echo", "show"] },
{ t: "type",   q: "Écris la réponse.", code: `n = ⟦int⟧(input())` },
{ t: "order",  q: "Remets dans l'ordre.", lines: ["a = 1", "b = a + 1", "print(b)"] },
{ t: "code",   md: "Défi…", start: "", solution: `print(42)`, tests: [{ re: /print/, msg: "Utilise print()." }] },
```

Les blancs des exercices s'écrivent `⟦réponse⟧` (plusieurs réponses acceptées : `⟦a|b⟧`).
Un défi compare la sortie du programme de l'apprenant à celle de `solution` ; `free: true`
accepte n'importe quelle sortie, `dom` vérifie la présence d'éléments HTML.

La version anglaise doit garder les mêmes identifiants et les mêmes étapes, dans le même ordre :
c'est ce qui permet de changer de langue sans perdre sa progression. Dans l'interface, chaque texte
s'écrit dans les deux langues au même endroit : `L("Continuer", "Continue")`.

## Vérifications

```sh
node tools/check-content.js   # les deux langues : structure, sorties annoncées, réponses, solutions, alignement
node tools/ui-test.js shots/  # joue les 38 leçons dans Chromium (Playwright) et prend des captures
CODO_LANG=en node tools/ui-test.js shots-en/  # la même chose en anglais, et signale tout texte resté en français
```

Avec les émulateurs Firebase (Java requis), on teste aussi la ligue, sans toucher au vrai projet :

```sh
npx firebase-tools emulators:exec --only auth,firestore --project demo-codo "node tools/league-test.js"
npx firebase-tools emulators:exec --only auth,firestore --project demo-codo "node tools/ui-test.js"
```
