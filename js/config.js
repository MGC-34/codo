/* Codo — configuration de la ligue en ligne (projet Firebase).
   Ces deux valeurs ne sont pas secrètes : elles désignent le projet, et ce sont les
   règles de sécurité (firestore.rules) qui protègent les données.
   Laisser vide pour désactiver la ligue. Voir docs/ligue.md pour créer le projet. */
window.Codo = window.Codo || {};
Codo.config = {
  firebase: {
    apiKey: "AIzaSyDDmmjJRa3iJA20Dype13rEZAZgoWvITcE",
    projectId: "codo-e082e",
  },
};
