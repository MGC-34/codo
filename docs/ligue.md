# Mettre en place la ligue en ligne

La ligue permet à tes amis de comparer leur XP de la semaine. Elle utilise
[Firebase](https://firebase.google.com) (Google), gratuit dans la formule **Spark**
sans carte bancaire. Pour un groupe d'amis, on reste très loin des limites gratuites
(50 000 lectures et 20 000 écritures par jour).

Codo n'utilise que deux services de Firebase :

- **Authentication**, en mode **anonyme** : chaque appareil reçoit un identifiant
  aléatoire. Il n'y a ni e-mail ni mot de passe.
- **Cloud Firestore**, la base de données qui contient une fiche par joueur : son pseudo,
  sa couleur, son XP et sa série.

Tant que `js/config.js` est vide, la ligue est simplement désactivée. Le reste de
l'appli fonctionne normalement.

## 1. Créer le projet

1. Va sur <https://console.firebase.google.com> et connecte-toi avec un compte Google.
2. Clique sur **Créer un projet**. Nomme-le par exemple `codo`, puis accepte les conditions.
3. Quand on te le propose, **désactive Google Analytics** (inutile ici), puis clique sur
   **Créer le projet**.

## 2. Activer la connexion anonyme

1. Dans le menu de gauche, ouvre **Créer** (« Build ») → **Authentication** → **Commencer**.
2. Onglet **Mode de connexion** (« Sign-in method ») → **Anonyme** → active l'interrupteur
   → **Enregistrer**.

## 3. Créer la base de données

1. Menu de gauche : **Créer** → **Firestore Database** → **Créer une base de données**.
2. Si on te demande une édition, garde l'édition **Standard**. Laisse l'identifiant
   `(default)` et choisis un emplacement en Europe, par exemple `eur3 (Europe)` ou
   `europe-west9 (Paris)`. Ce choix est définitif.
3. Choisis **Démarrer en mode production**, puis **Créer**.
4. Ouvre l'onglet **Règles**. Remplace tout le contenu par celui du fichier
   [`firestore.rules`](../firestore.rules) de ce dépôt, puis clique sur **Publier**.

Ces règles garantissent que chacun peut lire le classement mais ne peut modifier que sa
propre fiche, avec des valeurs valides. Elles sont vérifiées par `tools/league-test.js`.

## 4. Récupérer les deux valeurs de configuration

1. Clique sur la roue dentée à côté de **Vue d'ensemble du projet** → **Paramètres du projet**.
2. Dans l'onglet **Général**, note :
   - l'**ID du projet** (par exemple `codo-1a2b3`) ;
   - la **Clé API Web**, qui commence par `AIza…`.

   Si aucune clé API Web n'apparaît, descends jusqu'à **Vos applications**, clique sur
   l'icône **`</>`** (Web), donne un nom (« Codo ») et clique sur **Enregistrer
   l'application**, sans cocher Firebase Hosting. La clé apparaît alors dans le bloc
   `firebaseConfig` (`apiKey`) avec l'ID du projet (`projectId`).

Ces deux valeurs **ne sont pas secrètes**. Elles servent seulement à désigner le projet
et finissent de toute façon dans le code de la page. La sécurité vient des règles de
l'étape 3.

## 5. Brancher Codo

Remplis `js/config.js` :

```js
Codo.config = {
  firebase: {
    apiKey: "AIza…",
    projectId: "codo-1a2b3",
  },
};
```

Pousse la modification sur `main` : le site se met à jour tout seul. Ouvre ensuite
l'onglet **Ligue** de l'appli, choisis un pseudo et clique sur **Rejoindre la ligue**.

## Bon à savoir

- **Une fiche par appareil.** Le compte anonyme est lié au navigateur. Sur le téléphone
  et l'ordinateur, on apparaît donc deux fois. Il en va de même après avoir effacé les
  données du navigateur.
- **Une seule ligue.** Tous ceux qui ont l'adresse du site jouent dans la même ligue.
  Pour retirer quelqu'un, supprime sa fiche dans la console : **Firestore Database** →
  collection `players`.
- **Quitter la ligue.** Depuis son profil, chacun peut quitter la ligue, ce qui supprime
  sa fiche.

## Compteur d'appareils

La même base compte les appareils. Chacun ajoute un document **vide**, nommé par un identifiant
tiré au hasard et sans lien avec la ligue :

- dans `opened`, à la première visite ;
- dans `installed`, au premier lancement de l'appli **installée**.

Le total s'affiche dans l'appli : bas du *Profil* → *Voir le compteur*. Toute personne qui a
l'adresse du site peut le voir.

Si ta base date d'avant le compteur, publie à nouveau les règles : **Firestore Database** →
**Règles** → remplace tout par le contenu de [`firestore.rules`](../firestore.rules) → **Publier**.
En attendant, la ligue marche normalement et les appareils sont comptés à leur prochaine visite.

Le chiffre est une bonne estimation, pas un compte exact :

- effacer les données du navigateur ou jouer en navigation privée recrée un appareil ;
- sur iPhone, Safari et l'appli installée ont chacun leur mémoire : l'appareil compte alors
  deux fois dans les ouvertures ;
- une installation n'est comptée qu'au premier lancement avec internet, et une désinstallation
  ne se voit pas.

## Tester les règles en local

Les émulateurs Firebase rejouent tout sans toucher au vrai projet. Il faut Java et Node :

```sh
npx firebase-tools emulators:exec --only auth,firestore --project demo-codo "node tools/league-test.js"
npx firebase-tools emulators:exec --only auth,firestore --project demo-codo "node tools/ui-test.js"
```
