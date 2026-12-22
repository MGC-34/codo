/* Codo — cours SQL. Les requêtes des explications (run: true) s'exécutent pour de vrai
   sur la base d'exemple de la boutique : produits, clients, commandes. */
Codo.courses.register({
  id: "sql",
  title: "SQL",
  badge: "SQL",
  color: "#2bc5a4",
  ink: "#062a22",
  lang: "sql",
  level: "Débutant",
  tagline: "Interroge des bases de données comme un·e analyste.",
  chapters: [
    {
      id: "interroger",
      title: "Interroger une table",
      desc: "Lire, filtrer et trier des données.",
      lessons: [
        {
          id: "select",
          title: "Lire une table avec SELECT",
          desc: "Tes premières requêtes.",
          steps: [
            { t: "learn", md: "Une **base de données** range les informations dans des **tables** : des tableaux avec des colonnes et des lignes. Dans ce cours, tu explores la base d'une petite boutique en ligne, avec trois tables : `produits`, `clients` et `commandes`.\n\n`SELECT` choisit les colonnes à lire, `FROM` indique la table.", code: `SELECT nom, prix FROM produits;`, run: true },
            { t: "learn", md: "L'étoile `*` sélectionne **toutes** les colonnes.", code: `SELECT * FROM clients;`, run: true, tip: "On écrit souvent les mots-clés SQL en majuscules pour mieux les repérer, mais `select` fonctionne aussi." },
            { t: "choice", q: "Quelle requête affiche le prénom et la ville de chaque client ?", options: ["SELECT prenom, ville FROM clients;", "SELECT clients FROM prenom, ville;", "GET prenom, ville FROM clients;"], answer: 0, mono: true },
            { t: "fill", q: "Complète pour lire toutes les colonnes de la table produits.", code: `⟦SELECT⟧ ⟦*⟧ FROM produits;`, extra: ["ALL", "GET", "TABLE"] },
            { t: "choice", q: "Combien de lignes renvoie `SELECT * FROM clients;` ?", options: ["6", "4", "1"], answer: 0, explain: "La table `clients` contient 6 clients et la requête n'a pas de filtre : elle les renvoie tous." },
            { t: "type", q: "Complète avec le mot-clé qui indique la table.", code: `SELECT nom ⟦FROM⟧ produits;`, ci: true },
            { t: "code", md: "Affiche le **nom**, la **catégorie** et le **stock** de tous les produits, dans cet ordre.", start: `SELECT \n`, solution: `SELECT nom, categorie, stock FROM produits;` },
          ],
        },
        {
          id: "where",
          title: "Filtrer avec WHERE",
          desc: "Ne garder que les lignes utiles.",
          steps: [
            { t: "learn", md: "`WHERE` ne garde que les lignes qui respectent une condition.", code: `SELECT nom, prix FROM produits WHERE prix < 30;`, run: true },
            { t: "learn", md: "Le texte s'écrit entre **apostrophes**. Pour tester l'égalité, SQL utilise un seul signe `=`.", code: `SELECT prenom FROM clients WHERE ville = 'Paris';`, run: true },
            { t: "choice", q: "Quelle requête trouve les produits en rupture de stock ?", options: ["SELECT nom FROM produits WHERE stock = 0;", "SELECT nom FROM produits IF stock = 0;", "SELECT nom WHERE stock = 0 FROM produits;"], answer: 0, mono: true },
            { t: "learn", md: "`AND` exige que les deux conditions soient vraies, `OR` qu'au moins une le soit.", code: `SELECT nom, prix FROM produits\nWHERE categorie = 'Informatique' AND prix > 40;`, run: true },
            { t: "fill", q: "Trouve les clients qui habitent à Lyon.", code: `SELECT prenom FROM clients ⟦WHERE⟧ ville ⟦=⟧ 'Lyon';`, extra: ["IF", "==", "HAVING"] },
            { t: "choice", q: "Les clients ont 24, 31, 19, 42, 27 et 35 ans. Combien de lignes renvoie cette requête ?", code: `SELECT prenom FROM clients WHERE age < 25;`, options: ["2", "1", "3"], answer: 0 },
            { t: "code", md: "Affiche le **nom** et le **prix** des produits de la catégorie `'Papeterie'`.", start: `SELECT nom, prix FROM produits\n`, solution: `SELECT nom, prix FROM produits WHERE categorie = 'Papeterie';`, tests: [{ re: /\bwhere\b/i, msg: "Filtre les lignes avec WHERE." }] },
          ],
        },
        {
          id: "trier",
          title: "Trier et limiter",
          desc: "ORDER BY, LIMIT et DISTINCT.",
          steps: [
            { t: "learn", md: "`ORDER BY` trie les résultats. L'ordre est croissant par défaut (`ASC`) ; ajoute `DESC` pour l'ordre décroissant.", code: `SELECT prenom, age FROM clients ORDER BY age;`, run: true },
            { t: "learn", md: "`LIMIT` garde seulement les premières lignes. Avec `ORDER BY`, on obtient un classement.", code: `SELECT nom, prix FROM produits\nORDER BY prix DESC\nLIMIT 3;`, run: true },
            { t: "choice", q: "Quelle requête affiche le produit le **moins cher** ?", options: ["SELECT nom FROM produits ORDER BY prix LIMIT 1;", "SELECT nom FROM produits ORDER BY prix DESC LIMIT 1;", "SELECT nom FROM produits LIMIT 1;"], answer: 0, mono: true },
            { t: "fill", q: "Trie les clients du plus âgé au plus jeune.", code: `SELECT prenom FROM clients ⟦ORDER BY⟧ age ⟦DESC⟧;`, extra: ["SORT", "ASC", "GROUP BY"] },
            { t: "learn", md: "`DISTINCT` supprime les doublons.", code: `SELECT DISTINCT ville FROM clients;`, run: true },
            { t: "order", q: "Remets les clauses de la requête dans le bon ordre.", lines: ["SELECT nom, prix", "FROM produits", "WHERE stock > 0", "ORDER BY prix DESC", "LIMIT 5;"] },
            { t: "code", md: "Affiche le **prénom** et l'**âge** des **3 clients les plus jeunes**, du plus jeune au plus âgé.", start: "", solution: `SELECT prenom, age FROM clients ORDER BY age LIMIT 3;`, tests: [{ re: /order\s+by/i, msg: "Trie avec ORDER BY." }, { re: /\blimit\b/i, msg: "Garde 3 lignes avec LIMIT." }] },
          ],
        },
      ],
    },
    {
      id: "analyser",
      title: "Analyser les données",
      desc: "Compter, additionner, regrouper et relier des tables.",
      lessons: [
        {
          id: "agregats",
          title: "Compter et calculer",
          desc: "COUNT, SUM, AVG, MIN et MAX.",
          steps: [
            { t: "learn", md: "Les **fonctions d'agrégat** résument plusieurs lignes en une seule valeur. `COUNT(*)` compte les lignes.", code: `SELECT COUNT(*) FROM produits;`, run: true },
            { t: "learn", md: "`SUM()` additionne, `AVG()` calcule la moyenne, `MIN()` et `MAX()` trouvent les extrêmes. `AS` donne un nom lisible à la colonne du résultat.", code: `SELECT MIN(prix) AS moins_cher,\n       MAX(prix) AS plus_cher,\n       SUM(stock) AS stock_total\nFROM produits;`, run: true },
            { t: "choice", q: "Léa et Hugo sont les seuls clients de Lyon. Que renvoie cette requête ?", code: `SELECT COUNT(*) FROM clients WHERE ville = 'Lyon';`, options: ["2", "1", "Lyon"], answer: 0 },
            { t: "fill", q: "Calcule l'âge moyen des clients.", code: `SELECT ⟦AVG⟧(age) FROM clients;`, extra: ["SUM", "MEAN", "COUNT"] },
            { t: "learn", md: "`ROUND()` arrondit un nombre. Ici, l'âge moyen avec un chiffre après la virgule.", code: `SELECT ROUND(AVG(age), 1) AS age_moyen FROM clients;`, run: true },
            { t: "code", md: "Compte le **nombre de commandes** enregistrées dans la table `commandes`.", start: "", solution: `SELECT COUNT(*) FROM commandes;`, tests: [{ re: /count\s*\(/i, msg: "Utilise COUNT()." }] },
          ],
        },
        {
          id: "group-by",
          title: "Regrouper avec GROUP BY",
          desc: "Un résultat par groupe.",
          steps: [
            { t: "learn", md: "`GROUP BY` forme des groupes de lignes qui partagent une même valeur, puis applique la fonction d'agrégat à **chaque groupe**.", code: `SELECT categorie, COUNT(*) AS nb\nFROM produits\nGROUP BY categorie;`, run: true },
            { t: "learn", md: "On peut trier les groupes et calculer d'autres agrégats.", code: `SELECT categorie, ROUND(AVG(prix), 2) AS prix_moyen\nFROM produits\nGROUP BY categorie\nORDER BY prix_moyen DESC;`, run: true },
            { t: "choice", q: "Les clients habitent dans 4 villes différentes. Combien de lignes renvoie cette requête ?", code: `SELECT ville, COUNT(*) FROM clients GROUP BY ville;`, options: ["4 : une par ville", "6 : une par client", "1 : le total"], answer: 0 },
            { t: "fill", q: "Compte les clients de chaque ville.", code: `SELECT ville, ⟦COUNT⟧(*) FROM clients ⟦GROUP BY⟧ ville;`, extra: ["SUM", "ORDER BY", "DISTINCT"] },
            { t: "learn", md: "`HAVING` filtre les **groupes**, après le regroupement. `WHERE`, lui, filtre les lignes avant.", code: `SELECT categorie, SUM(stock) AS stock_total\nFROM produits\nGROUP BY categorie\nHAVING SUM(stock) > 50;`, run: true },
            { t: "code", md: "Pour chaque **catégorie**, affiche le **stock total** (la somme des stocks), du plus grand au plus petit.", start: "", solution: `SELECT categorie, SUM(stock) AS stock_total\nFROM produits\nGROUP BY categorie\nORDER BY stock_total DESC;`, tests: [{ re: /group\s+by/i, msg: "Regroupe avec GROUP BY." }] },
          ],
        },
        {
          id: "jointures",
          title: "Relier des tables avec JOIN",
          desc: "Combiner commandes, clients et produits.",
          steps: [
            { t: "learn", md: "La table `commandes` ne contient pas le prénom du client, seulement son numéro : `client_id`. Pour relier les deux tables, on utilise `JOIN … ON` en indiquant les colonnes qui se correspondent.", code: `SELECT commandes.id, clients.prenom, commandes.date\nFROM commandes\nJOIN clients ON clients.id = commandes.client_id;`, run: true },
            { t: "learn", md: "On peut donner un **alias** court à chaque table et enchaîner plusieurs jointures.", code: `SELECT c.prenom, p.nom, co.quantite\nFROM commandes co\nJOIN clients c ON c.id = co.client_id\nJOIN produits p ON p.id = co.produit_id\nWHERE c.prenom = 'Léa';`, run: true },
            { t: "choice", q: "Dans `JOIN clients ON clients.id = commandes.client_id`, à quoi sert `ON` ?", options: ["À indiquer quelles colonnes relient les deux tables", "À trier le résultat", "À ne garder que certains clients"], answer: 0 },
            { t: "fill", q: "Relie les commandes aux produits.", code: `SELECT p.nom, co.quantite\nFROM commandes co\n⟦JOIN⟧ produits p ⟦ON⟧ p.id = co.produit_id;`, extra: ["WITH", "WHERE", "AND"] },
            { t: "learn", md: "Jointures et `GROUP BY` font une excellente équipe : voici le nombre de commandes par client.", code: `SELECT c.prenom, COUNT(*) AS nb_commandes\nFROM commandes co\nJOIN clients c ON c.id = co.client_id\nGROUP BY c.prenom\nORDER BY nb_commandes DESC;`, run: true },
            { t: "code", md: "Affiche le **nom de chaque produit commandé** et la **quantité totale vendue** (somme des quantités), du plus vendu au moins vendu.", start: `SELECT p.nom, SUM(co.quantite) AS vendus\nFROM commandes co\n`, solution: `SELECT p.nom, SUM(co.quantite) AS vendus\nFROM commandes co\nJOIN produits p ON p.id = co.produit_id\nGROUP BY p.nom\nORDER BY vendus DESC;`, ordered: false, tests: [{ re: /\bjoin\b/i, msg: "Relie les tables avec JOIN." }, { re: /group\s+by/i, msg: "Regroupe avec GROUP BY." }] },
          ],
        },
      ],
    },
  ],
});
