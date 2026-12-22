#!/usr/bin/env node
/* Test de bout en bout de l'interface dans Chromium (Playwright requis).
   Parcourt l'accueil, joue automatiquement toutes les leçons de tous les cours
   (y compris les défis de code exécutés pour de vrai), puis le terrain de jeu.
   Usage : node tools/ui-test.js [dossier-de-captures]
   Variables : CODO_URL (sinon un serveur local est lancé), CHROMIUM (chemin du navigateur).
   Ligue en ligne : le test ne touche jamais le vrai projet Firebase. Lancé sous les
   émulateurs, il joue aussi la ligue :
     npx firebase-tools emulators:exec --only auth,firestore --project demo-codo "node tools/ui-test.js" */
"use strict";
const path = require("path");
const http = require("http");
const fs = require("fs");
let chromium;
try {
  ({ chromium } = require("playwright"));
} catch (e) {
  ({ chromium } = require(require("child_process").execSync("npm root -g").toString().trim() + "/playwright"));
}

const ROOT = path.join(__dirname, "..");
const SHOTS = process.argv[2] || null;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };

function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const p = path.join(ROOT, decodeURIComponent(req.url.split("?")[0]).replace(/\/$/, "/index.html"));
      if (!p.startsWith(ROOT) || !fs.existsSync(p)) {
        res.writeHead(404);
        return res.end();
      }
      res.writeHead(200, { "Content-Type": TYPES[path.extname(p)] || "application/octet-stream" });
      fs.createReadStream(p).pipe(res);
    });
    srv.listen(0, () => resolve(srv));
  });
}

// Ligue : émulateurs Firebase s'ils tournent (variables posées par emulators:exec), sinon ligue désactivée.
const AUTH_EMU = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const FS_EMU = process.env.FIRESTORE_EMULATOR_HOST;
const EMU = AUTH_EMU && FS_EMU;
const PROJECT = process.env.GCLOUD_PROJECT || "demo-codo";
const CODO_CONFIG = EMU
  ? { firebase: { apiKey: "demo", projectId: PROJECT, emulator: { auth: "http://" + AUTH_EMU, firestore: "http://" + FS_EMU } } }
  : { firebase: {} };
const DOCS = `http://${FS_EMU}/v1/projects/${PROJECT}/databases/(default)/documents`;
async function rest(method, url, json, token) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;
  const res = await fetch(url, { method, headers, body: json ? JSON.stringify(json) : undefined });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}
// Un ami fictif inscrit directement dans la base, pour avoir un vrai classement.
async function addFriend(page) {
  const k = await page.evaluate(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return { week: Codo.weekKey(), lastWeek: Codo.weekKey(d), day: Codo.dayKey() };
  });
  const a = (await rest("POST", `http://${AUTH_EMU}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo`, { returnSecureToken: true })).data;
  const f = { name: "Hugo", color: "#2ed08a", week: k.week, weekXp: 30, lastWeek: k.lastWeek, lastWeekXp: 210, xp: 99999, streak: 6, day: k.day };
  const fields = Object.fromEntries(Object.entries(f).map(([key, v]) => [key, typeof v === "number" ? { integerValue: String(v) } : { stringValue: v }]));
  const r = await rest("PATCH", `${DOCS}/players/${a.localId}`, { fields }, a.idToken);
  if (r.status !== 200) throw new Error("ami fictif : " + JSON.stringify(r.data));
  return a.idToken;
}

const errors = [];
let failures = 0;
const fail = (m) => {
  failures++;
  console.log("✗ " + m);
};
const shot = async (page, name) => {
  if (!SHOTS) return;
  await page.waitForTimeout(450); // laisse finir les animations d'entrée
  await page.screenshot({ path: path.join(SHOTS, name + ".png") });
};

// Répond correctement à l'étape affichée.
async function answerStep(page) {
  const step = await page.evaluate(() => {
    const s = Codo.lesson.currentStep;
    return JSON.parse(JSON.stringify(s));
  });
  const BLANK = /⟦([\s\S]*?)⟧/g;
  if (step.t === "learn") {
    for (let i = 0; i < 2; i++) {
      const label = await page.textContent(".player-foot .primary");
      await page.click(".player-foot .primary");
      if (/Continuer/.test(label)) return step;
      await page.waitForTimeout(250);
    }
    return step;
  }
  if (step.t === "choice") {
    await page.click(`.opt[data-i="${step.answer}"]`);
  } else if (step.t === "fill") {
    const answers = [...step.code.matchAll(BLANK)].map((m) => m[1].split("|")[0]);
    for (const a of answers) {
      const toks = await page.$$(".tokens .tok:not(.used)");
      let clicked = false;
      for (const t of toks) {
        if ((await t.textContent()) === a) {
          await t.click();
          clicked = true;
          break;
        }
      }
      if (!clicked) throw new Error("jeton introuvable : " + a);
    }
  } else if (step.t === "type") {
    const answers = [...step.code.matchAll(BLANK)].map((m) => m[1].split("|")[0]);
    const inputs = await page.$$(".blank-input");
    for (let i = 0; i < answers.length; i++) await inputs[i].fill(answers[i]);
  } else if (step.t === "order") {
    for (let i = 0; i < step.lines.length; i++) await page.click(`.order-zone:not(.answer) .line-chip[data-i="${i}"]`);
  } else if (step.t === "code") {
    await page.evaluate((sol) => {
      const ta = document.querySelector(".player .editor textarea");
      ta.value = sol;
      ta.dispatchEvent(new Event("input", { bubbles: true }));
    }, step.solution);
  }
  await page.click(".player-foot .primary:not([disabled])");
  await page.waitForSelector(".sheet", { timeout: 20000 });
  const good = await page.$(".sheet.good");
  if (!good) {
    const txt = await page.textContent(".sheet");
    throw new Error(`réponse refusée (${step.t}) : ${txt.replace(/\s+/g, " ").slice(0, 300)}`);
  }
  await page.click(".sheet .cont");
  return step;
}

(async () => {
  const srv = process.env.CODO_URL ? null : await serve();
  const url = process.env.CODO_URL || `http://localhost:${srv.address().port}/index.html`;
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: "dark" });
  await ctx.addInitScript((c) => (window.CODO_CONFIG = c), CODO_CONFIG);
  if (EMU) await rest("DELETE", `http://${FS_EMU}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => m.type() === "error" && !/fonts\.(googleapis|gstatic)|chat\.jpg/.test(m.text() + (m.location().url || "")) && errors.push("console: " + m.text() + " " + (m.location().url || "")));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());

  /* Accueil */
  const log = (m) => process.env.VERBOSE && console.log("· " + m);
  log("ouverture " + url);
  await page.goto(url);
  await page.waitForSelector(".onb");
  await shot(page, "01-accueil");
  await page.click("[data-next]");
  await page.click('[data-course="python"]');
  await shot(page, "02-choix-cours");
  await page.click("[data-next]");
  await page.click('[data-goal="20"]');
  await page.click("[data-next]");
  await page.fill("#onb-name", "Sam");
  await page.click("[data-next]");
  await page.waitForSelector(".player");
  await shot(page, "03-lecon-explication");

  /* Toutes les leçons */
  const plan = await page.evaluate(() => Codo.courses.list.map((c) => ({ id: c.id, lessons: c.lessons.map((l) => l.id) })));
  let first = true;
  let played = 0;
  for (const c of plan) {
    for (const lid of c.lessons) {
      if (!first) {
        await page.evaluate(
          ([cid, lid]) => {
            Codo.state.data.hearts = 5;
            Codo.lesson.open(Codo.courses.lesson(cid, lid), { onExit: () => Codo.render() });
          },
          [c.id, lid]
        );
      }
      first = false;
      log(`leçon ${c.id}/${lid}`);
      try {
        let guard = 0;
        while (!(await page.$(".finish")) && guard++ < 40) {
          const step = await answerStep(page);
          if (SHOTS && c.id === "python" && lid === "print" && step.t === "fill") await shot(page, "04-lecon-trous");
          if (SHOTS && c.id === "python" && lid === "nombres" && step.t === "choice" && !(await page.$("#shot-choice"))) {
            await page.evaluate(() => document.body.insertAdjacentHTML("beforeend", '<i id="shot-choice" hidden></i>'));
          }
          if (SHOTS && c.id === "sql" && lid === "where" && step.t === "learn") await shot(page, "07-lecon-sql");
          if (SHOTS && c.id === "web" && lid === "flexbox" && step.t === "learn") await shot(page, "08-lecon-css");
        }
        await page.waitForSelector(".finish");
        if (SHOTS && played === 0) await shot(page, "05-fin-de-lecon");
        await page.click(".finish .btn");
        await page.waitForSelector(".player", { state: "detached" });
        played++;
      } catch (e) {
        fail(`${c.id}/${lid} : ${e.message}`);
        await shot(page, `echec-${c.id}-${lid}`);
        await page.evaluate(() => {
          const p = document.querySelector(".player");
          p && p.remove();
          document.querySelectorAll(".modal-back").forEach((m) => m.remove());
          document.body.style.overflow = "";
        });
      }
    }
  }
  console.log(`${played} leçons jouées jusqu'au bout.`);

  /* Défi Python dans l'interface : capture d'une étape de code */
  await page.evaluate(() => Codo.lesson.open(Codo.courses.lesson("python", "for"), { onExit: () => Codo.render() }));
  for (let i = 0; i < 6; i++) await answerStep(page);
  await page.evaluate(() => {
    const ta = document.querySelector(".player .editor textarea");
    ta.value = 'for i in range(1, 11):\n    print(f"7 x {i} = {7 * i}")\n';
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.click(".player .run-btn");
  await page.waitForFunction(() => /7 x 10 = 70/.test(document.querySelector(".player .code-out")?.textContent || ""), null, { timeout: 20000 });
  await shot(page, "06-defi-python");
  await page.click(".player .close");
  await page.click(".modal .btn.ghost");

  /* Erreur : perte d'une vie */
  const before = await page.evaluate(() => {
    delete Codo.state.data.done["javascript/console"]; // hors révision : une erreur coûte une vie
    return Codo.state.hearts();
  });
  await page.evaluate(() => Codo.lesson.open(Codo.courses.lesson("javascript", "console"), { onExit: () => Codo.render() }));
  await answerStep(page);
  await answerStep(page);
  const st = await page.evaluate(() => Codo.lesson.currentStep);
  await page.click(`.opt:not([data-i="${st.answer}"])`);
  await page.click(".player-foot .primary");
  await page.waitForSelector(".sheet.bad");
  await shot(page, "09-mauvaise-reponse");
  const after = await page.evaluate(() => Codo.state.hearts());
  if (after !== before - 1 && before > 0) fail(`les vies devraient passer de ${before} à ${before - 1} (obtenu ${after})`);
  await page.click(".sheet .cont");
  await page.click(".player .close");
  await page.click(".modal .btn.ghost");

  /* Écrans principaux */
  await page.evaluate(() => Codo.go("/learn"));
  await page.waitForSelector(".unit");
  await shot(page, "10-parcours");
  await page.evaluate(() => {
    Codo.state.data.course = "javascript";
    Codo.go("/learn");
  });
  await page.click(".node.done >> nth=1");
  await page.waitForSelector(".popover");
  await shot(page, "11-popover");
  if (EMU) {
    /* Ligue en ligne, contre les émulateurs */
    log("ligue");
    const friendToken = await addFriend(page);
    await page.evaluate(() => Codo.go("/league"));
    await page.waitForSelector("#lname");
    if ((await page.inputValue("#lname")) !== "Sam") fail("le pseudo de la ligue devrait reprendre le nom choisi à l'accueil");
    await shot(page, "12-ligue-rejoindre");
    await page.click("[data-join]");
    await page.waitForSelector(".rank-row.me");
    await page.waitForFunction(() => document.querySelectorAll(".rank-row:not(.skel)").length === 2 && !document.querySelector(".rank-row.skel"));
    const rows = await page.$$eval(".rank-row", (els) => els.map((e) => [e.querySelector(".nm").textContent, e.querySelector(".pts").textContent.replace(/\s/g, " ")]));
    const local = await page.evaluate(() => ({ xp: Codo.state.data.xp, week: Object.entries(Codo.state.data.days).reduce((s, [, v]) => s + v, 0) }));
    const meRow = rows.find((r) => r[0] === "Sam");
    if (!meRow || !rows.find((r) => r[0] === "Hugo")) fail("classement : Sam et Hugo devraient apparaître " + JSON.stringify(rows));
    else if (rows[0][0] !== "Sam") fail("cette semaine, Sam (" + local.week + " XP) devrait devancer Hugo (30 XP) " + JSON.stringify(rows));
    const champ = await page.textContent("#champ");
    if (!/Hugo/.test(champ) || !/210/.test(champ)) fail("le vainqueur de la semaine dernière devrait être Hugo (210 XP) : " + champ);
    await shot(page, "12-ligue");
    await page.click('[data-seg=mode] button[data-v="total"]');
    const first = await page.textContent(".rank-row .nm");
    if (first !== "Hugo") fail("depuis le début, Hugo (99 999 XP) devrait être premier, pas " + first);
    if (await page.textContent("#champ")) fail("le bandeau du vainqueur ne concerne que la semaine");
    // La fiche publiée correspond à la progression locale
    const docs = (await rest("GET", `${DOCS}/players`, null, friendToken)).data.documents || [];
    const mine = docs.find((d) => d.fields.name.stringValue === "Sam");
    if (!mine || Number(mine.fields.xp.integerValue) !== local.xp) fail(`fiche publiée : XP ${mine && mine.fields.xp.integerValue} au lieu de ${local.xp}`);
    // Une leçon de plus met la fiche à jour
    await page.evaluate(() => Codo.state.completeLesson(Codo.courses.byId.sql.lessons[0], { mistakes: 0, review: true }));
    await page.waitForTimeout(1500);
    const after = ((await rest("GET", `${DOCS}/players`, null, friendToken)).data.documents || []).find((d) => d.fields.name.stringValue === "Sam");
    if (!after || Number(after.fields.xp.integerValue) !== local.xp + 5) fail("la fiche n'est pas mise à jour après une leçon");
    // Jeton expiré (au bout d'une heure) : il est renouvelé et la fiche reste la même
    await page.evaluate(() => {
      const a = JSON.parse(localStorage.getItem("codo.auth.v1"));
      a.exp = 0;
      localStorage.setItem("codo.auth.v1", JSON.stringify(a));
    });
    await page.reload();
    await page.waitForSelector(".rank-row.me");
    await page.evaluate(() => Codo.state.completeLesson(Codo.courses.byId.sql.lessons[0], { mistakes: 0, review: true }));
    await page.waitForTimeout(1500);
    const renewed = (await rest("GET", `${DOCS}/players`, null, friendToken)).data.documents || [];
    const meAgain = renewed.find((d) => d.fields.name.stringValue === "Sam");
    if (renewed.length !== 2 || !meAgain || Number(meAgain.fields.xp.integerValue) !== local.xp + 10) fail("après renouvellement du jeton, la même fiche devrait être mise à jour");
    // Quitter la ligue depuis le profil retire la fiche
    await page.evaluate(() => Codo.go("/profile"));
    await page.waitForSelector(".badges");
    await shot(page, "13-profil");
    await page.click("[data-leave]");
    await page.click(".modal .btn:not(.ghost)");
    await page.waitForSelector("[data-joinl]");
    const left = (await rest("GET", `${DOCS}/players`, null, friendToken)).data.documents || [];
    if (left.length !== 1 || left[0].fields.name.stringValue !== "Hugo") fail("après « Quitter », seule la fiche de Hugo devrait rester");
  } else {
    await page.evaluate(() => Codo.go("/league"));
    await page.waitForSelector(".empty");
    await shot(page, "12-ligue");
    await page.evaluate(() => Codo.go("/profile"));
    await page.waitForSelector(".badges");
    await shot(page, "13-profil");
    if (await page.$("[data-leave], [data-joinl]")) fail("sans configuration, le profil ne devrait pas parler de la ligue");
  }
  await page.evaluate(() => Codo.go("/cert/python"));
  await page.waitForSelector(".cert");
  await shot(page, "14-certificat");

  /* Terrain de jeu */
  await page.evaluate(() => Codo.go("/code"));
  await page.waitForSelector(".proj-list");
  await shot(page, "15-terrain-de-jeu");
  const open = async (name) => {
    await page.evaluate(() => Codo.go("/code"));
    await page.click(`.proj:has-text("${name}")`);
    await page.waitForSelector(".ide");
  };
  await open("Devine le nombre");
  await page.click("[data-run]");
  await page.waitForSelector(".console-input input", { timeout: 20000 });
  await page.fill(".console-input input", "10");
  await page.press(".console-input input", "Enter");
  await page.waitForFunction(() => /C'est (plus|moins)|Bravo/.test(document.querySelector(".ide .console").textContent), null, { timeout: 10000 });
  await shot(page, "16-python-console");
  await open("Meilleurs clients");
  await page.click("[data-run]");
  await page.waitForSelector(".ide .sqltable", { timeout: 20000 });
  await shot(page, "17-sql");
  const rows = await page.$$eval(".ide .sqltable tbody tr", (r) => r.length);
  if (rows !== 6) fail(`la requête d'exemple devrait renvoyer 6 lignes (obtenu ${rows})`);
  await open("Statistiques de notes");
  await page.click("[data-run]");
  await page.waitForFunction(() => /Moyenne : 13\.30/.test(document.querySelector(".ide .console").textContent), null, { timeout: 10000 });
  await open("Carte de visite");
  await page.click('[data-view="out"]');
  await page.waitForTimeout(500);
  await shot(page, "18-web-apercu");
  await page.click('[data-view="code"]');
  await page.click('[data-file="css"]');
  await shot(page, "19-editeur-css");

  /* Boucle infinie : le programme est arrêté */
  await page.evaluate(() => Codo.go("/code"));
  await page.click('[data-new="javascript"]');
  await page.waitForSelector(".ide");
  await page.evaluate(() => {
    const ta = document.querySelector(".ide textarea");
    ta.value = "while (true) {}";
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.click("[data-run]");
  await page.waitForFunction(() => /Temps dépassé/.test(document.querySelector(".ide .console").textContent), null, { timeout: 15000 });

  /* Bureau, thème clair */
  const desk = await browser.newContext({ viewport: { width: 1280, height: 820 }, colorScheme: "light" });
  await desk.addInitScript((c) => (window.CODO_CONFIG = c), CODO_CONFIG);
  const dp = await desk.newPage();
  dp.on("pageerror", (e) => errors.push("pageerror (bureau): " + e.message));
  await dp.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await dp.goto(url);
  await dp.evaluate(() => {
    Codo.state.data.onboarded = true;
    Codo.state.data.name = "Sam";
    Codo.state.save();
    Codo.go("/learn");
  });
  await dp.waitForSelector(".unit");
  await shot(dp, "20-bureau-clair");
  await dp.evaluate(() => Codo.lesson.open(Codo.courses.lesson("python", "listes"), { onExit: () => Codo.render() }));
  await dp.waitForSelector(".player");
  await answerStep(dp);
  await answerStep(dp);
  await shot(dp, "21-bureau-lecon");
  await dp.evaluate(() => {
    document.querySelector(".player").remove();
    document.body.style.overflow = "";
    Codo.go("/code");
  });
  await dp.click('.proj:has-text("Carte de visite")');
  await dp.waitForSelector(".ide");
  await dp.waitForTimeout(500);
  await shot(dp, "22-bureau-editeur");

  // Pas de défilement horizontal sur mobile
  for (const r of ["/learn", "/league", "/profile", "/code"]) {
    await page.evaluate((r) => Codo.go(r), r);
    await page.waitForTimeout(150);
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    if (w > 390) fail(`défilement horizontal sur ${r} (${w}px)`);
  }

  await browser.close();
  srv && srv.close();
  if (errors.length) errors.forEach((e) => fail(e));
  console.log(failures ? `${failures} problème(s).` : "Interface : tout fonctionne.");
  process.exit(failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
