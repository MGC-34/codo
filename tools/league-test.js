/* Codo — vérifie les règles de sécurité de la ligue (firestore.rules) contre les
   émulateurs Firebase, avec les mêmes requêtes REST que l'appli.
   Usage :
     npx firebase-tools emulators:exec --only auth,firestore --project demo-codo "node tools/league-test.js"
   Variables : AUTH_EMULATOR (127.0.0.1:9099), FIRESTORE_EMULATOR (127.0.0.1:8080). */
"use strict";

const AUTH = "http://" + (process.env.AUTH_EMULATOR || process.env.FIREBASE_AUTH_EMULATOR_HOST || "127.0.0.1:9099");
const FS = "http://" + (process.env.FIRESTORE_EMULATOR || process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080");
const PROJECT = process.env.GCLOUD_PROJECT || "demo-codo";
const DOCS = `${FS}/v1/projects/${PROJECT}/databases/(default)/documents`;

let failures = 0;
const check = (ok, label) => {
  console.log(`${ok ? "✓" : "✗"} ${label}`);
  if (!ok) failures++;
};

async function call(method, url, { json, token } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;
  const res = await fetch(url, { method, headers, body: json ? JSON.stringify(json) : undefined });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}
async function player() {
  const r = await call("POST", `${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo`, { json: { returnSecureToken: true } });
  return { uid: r.data.localId, token: r.data.idToken };
}
const encode = (o) => ({
  fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "number" ? { integerValue: String(v) } : typeof v === "boolean" ? { booleanValue: v } : { stringValue: String(v) }])),
});
const valid = (extra = {}) => ({
  name: "Léa",
  color: "#5b8cff",
  week: "2026-S52",
  weekXp: 45,
  lastWeek: "2026-S51",
  lastWeekXp: 120,
  xp: 980,
  streak: 4,
  day: "2026-12-22",
  ...extra,
});
const write = (who, uid, data) => call("PATCH", `${DOCS}/players/${uid}`, { json: encode(data), token: who && who.token });

(async () => {
  await call("DELETE", `${FS}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`); // base vide

  const a = await player();
  const b = await player();
  check(a.uid && b.uid && a.uid !== b.uid, "deux comptes anonymes distincts");

  check((await call("GET", `${DOCS}/players`)).status === 403, "lecture refusée sans compte");
  check((await write(null, a.uid, valid())).status === 403, "écriture refusée sans compte");
  check((await write(a, a.uid, valid())).status === 200, "un joueur crée sa fiche");
  check((await write(a, a.uid, valid({ weekXp: 60, xp: 995 }))).status === 200, "un joueur met sa fiche à jour");
  check((await write(b, a.uid, valid({ name: "Pirate" }))).status === 403, "impossible de modifier la fiche d'un autre");
  check((await call("DELETE", `${DOCS}/players/${a.uid}`, { token: b.token })).status === 403, "impossible de supprimer la fiche d'un autre");

  const invalid = [
    ["pseudo vide", { name: "" }],
    ["pseudo trop long", { name: "x".repeat(25) }],
    ["couleur invalide", { color: "red" }],
    ["semaine mal formée", { week: "semaine 52" }],
    ["XP négatif", { xp: -5 }],
    ["XP de la semaine démesuré", { weekXp: 999999 }],
    ["XP sous forme de texte", { xp: "980" }],
    ["champ inconnu", { admin: true }],
  ];
  for (const [label, extra] of invalid) check((await write(b, b.uid, valid(extra))).status === 403, `refusé : ${label}`);
  const partial = valid();
  delete partial.streak;
  check((await write(b, b.uid, partial)).status === 403, "refusé : champ manquant");

  check((await write(b, b.uid, valid({ name: "Hugo", weekXp: 80 }))).status === 200, "le second joueur crée sa fiche");
  const list = await call("GET", `${DOCS}/players?pageSize=300`, { token: b.token });
  const names = (list.data.documents || []).map((d) => d.fields.name.stringValue).sort();
  check(list.status === 200 && names.join(",") === "Hugo,Léa", "chaque joueur voit tout le classement");
  const mine = (list.data.documents || []).find((d) => d.name.endsWith(a.uid));
  check(mine && mine.fields.weekXp.integerValue === "60", "les valeurs relues sont celles écrites");

  check((await call("DELETE", `${DOCS}/players/${a.uid}`, { token: a.token })).status === 200, "un joueur quitte la ligue");
  const after = await call("GET", `${DOCS}/players`, { token: b.token });
  check((after.data.documents || []).length === 1, "sa fiche a disparu du classement");

  console.log(failures ? `${failures} problème(s).` : "Règles de la ligue : tout est correct.");
  process.exit(failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
