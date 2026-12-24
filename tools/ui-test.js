#!/usr/bin/env node
/* Test de bout en bout de l'interface dans Chromium (Playwright requis).
   Parcourt l'accueil, joue automatiquement toutes les leçons de tous les cours
   (y compris les défis de code exécutés pour de vrai), puis le terrain de jeu.
   Usage : node tools/ui-test.js [dossier-de-captures]
   Variables : CODO_URL (sinon un serveur local est lancé), CHROMIUM (chemin du navigateur),
   CODO_LANG=en pour tout jouer en anglais (le test signale alors tout texte resté en français).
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
const LANG = process.env.CODO_LANG === "en" ? "en" : "fr";
const L = (fr, en) => (LANG === "en" ? en : fr);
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
// En anglais, aucun texte visible ni étiquette d'accessibilité ne doit rester en français.
const FRENCH = /[àâçéèêëîïôûùœÀÂÇÉÈÊËÎÏÔÛÙŒ«»]|[a-z]\s[!?;](?!=)|(?<![\w-])(le|la|les|des|du|une|est|pas|avec|dans|sur|ton|ta|tes|qui|que|quel|quelle|affiche|leçon|cours|jours|vies|gemmes|ligue|profil|retour|quitter|continuer|exécuter|erreur|sortie|modifier|effacer)(?![\w-])/i;
const NOT_FRENCH = new Set(["===, !==, &&, || and !"]);
const scanned = new Set();
async function scan(page, name) {
  if (LANG !== "en") return;
  const texts = await page.evaluate(() => {
    const out = [document.title];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) if (!w.currentNode.parentElement.closest("script, noscript, style, [lang=fr]")) out.push(w.currentNode.textContent);
    document.querySelectorAll("[aria-label], [title], [placeholder], [data-empty]").forEach((e) => ["aria-label", "title", "placeholder", "data-empty"].forEach((a) => out.push(e.getAttribute(a) || "")));
    document.querySelectorAll("textarea, input").forEach((e) => out.push(e.value));
    return out;
  });
  for (const t of texts) {
    if (scanned.has(t)) continue;
    scanned.add(t);
    const m = FRENCH.exec(t);
    if (m && !NOT_FRENCH.has(t)) fail(`${name} : français oublié (« ${m[0]} ») dans « ${t.trim().slice(0, 120)} »`);
  }
}
const shot = async (page, name) => {
  await scan(page, name);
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
  await scan(page, "leçon");
  const BLANK = /⟦([\s\S]*?)⟧/g;
  if (step.t === "learn") {
    for (let i = 0; i < 2; i++) {
      const label = await page.textContent(".player-foot .primary");
      await page.click(".player-foot .primary");
      if (/Continuer|Continue/.test(label)) return step;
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
  await scan(page, "correction");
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
  // Compteur : un envoi coupé par un rechargement est refait avec le même identifiant, et la base répond 409 (déjà compté).
  const recount = (m) => /status of 409/.test(m.text()) && /\/(opened|installed)\?documentId=/.test(m.location().url || "");
  page.on("console", (m) => m.type() === "error" && !recount(m) && !/fonts\.(googleapis|gstatic)|(chat|cat)\.jpg/.test(m.text() + (m.location().url || "")) && errors.push("console: " + m.text() + " " + (m.location().url || "")));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());

  /* Accueil */
  const log = (m) => process.env.VERBOSE && console.log("· " + m);
  log("ouverture " + url);
  await page.goto(url);
  await page.waitForSelector(".onb");
  /* Langue : français par défaut, l'anglais se choisit dès l'accueil */
  if ((await page.evaluate(() => Codo.lang + document.documentElement.lang)) !== "frfr") fail("la langue par défaut devrait être le français");
  if (LANG === "en") {
    await Promise.all([page.waitForEvent("load"), page.click('[data-seg=lang] button[data-v="en"]')]);
    await page.waitForSelector(".onb");
    if ((await page.evaluate(() => Codo.lang + document.documentElement.lang)) !== "enen") fail("le bouton English devrait passer l'appli en anglais");
  }
  await shot(page, "01-accueil");
  await page.click("[data-next]");
  await page.click('[data-course="python"]');
  await shot(page, "02-choix-cours");
  await page.click("[data-next]");
  await scan(page, "objectif");
  await page.click('[data-goal="20"]');
  await page.click("[data-next]");
  await scan(page, "prénom");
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
        await scan(page, "fin de leçon");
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
  console.log(`${played} leçons jouées jusqu'au bout (${LANG}).`);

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
  await scan(page, "quitter");
  await page.click(".modal .btn.ghost");

  /* Écrans principaux */
  await page.evaluate(() => Codo.go("/courses"));
  await scan(page, "cours");
  await page.evaluate(() => Codo.go("/learn"));
  for (const k of ["streak", "gems", "hearts"]) {
    await page.click(`[data-stat=${k}]`);
    await scan(page, "fenêtre " + k);
    await page.click(".modal .btn >> nth=-1");
  }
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
    /* Compteur : cet appareil compte une fois, même après un rechargement ; l'appli installée compte à part */
    const counts = async (p) => {
      await p.evaluate(() => Codo.go("/profile"));
      await p.click("[data-count]");
      await p.waitForFunction(() => /^\d/.test(document.querySelector("[data-n=installed]").textContent));
      return p.$$eval("[data-n]", (els) => els.map((e) => e.textContent).join("/"));
    };
    if ((await counts(page)) !== "1/0") fail("compteur : 1 ouverture et 0 installation attendues, obtenu " + (await counts(page)));
    await page.reload();
    await page.waitForTimeout(800);
    if ((await counts(page)) !== "1/0") fail("compteur : un rechargement ne doit pas recompter l'appareil, obtenu " + (await counts(page)));
    const inst = await browser.newContext();
    await inst.addInitScript((c) => {
      window.CODO_CONFIG = c;
      const real = window.matchMedia.bind(window);
      window.matchMedia = (q) => (/standalone/.test(q) ? { matches: true } : real(q)); // comme une appli installée
    }, CODO_CONFIG);
    const ip = await inst.newPage();
    await ip.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
    for (let i = 0; i < 2; i++) {
      await ip.goto(url);
      await ip.waitForTimeout(800);
    }
    await inst.close();
    if ((await counts(page)) !== "2/1") fail("compteur : 2 ouvertures et 1 installation attendues, obtenu " + (await counts(page)));
    await shot(page, "12-compteur");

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
  await open(L("Devine le nombre", "Guess the number"));
  await page.click("[data-run]");
  await page.waitForSelector(".console-input input", { timeout: 20000 });
  await page.fill(".console-input input", "10");
  await page.press(".console-input input", "Enter");
  await page.waitForFunction(() => /C'est (plus|moins)|Bravo|Higher|Lower|Well done/.test(document.querySelector(".ide .console").textContent), null, { timeout: 10000 });
  await shot(page, "16-python-console");
  await open(L("Meilleurs clients", "Top customers"));
  await page.click("[data-run]");
  await page.waitForSelector(".ide .sqltable", { timeout: 20000 });
  await shot(page, "17-sql");
  const rows = await page.$$eval(".ide .sqltable tbody tr", (r) => r.length);
  if (rows !== 6) fail(`la requête d'exemple devrait renvoyer 6 lignes (obtenu ${rows})`);
  await open(L("Statistiques de notes", "Grade statistics"));
  await page.click("[data-run]");
  await page.waitForFunction(() => /(Moyenne :|Average:) 13\.30/.test(document.querySelector(".ide .console").textContent), null, { timeout: 10000 });
  await open(L("Carte de visite", "Business card"));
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
  await page.waitForFunction(() => /Temps dépassé|Time limit exceeded/.test(document.querySelector(".ide .console").textContent), null, { timeout: 15000 });
  await scan(page, "boucle infinie");

  /* Messages d'erreur expliqués */
  const failing = [
    ["python", "print(x)"], ["python", 'print("a" + 1)'], ["python", "print(1 / 0)"], ["python", "print([1][3])"], ["python", 'int("abc")'], ["python", "if True\n  print(1)"],
    ["javascript", "x.y"], ["javascript", "const a = 1; a = 2"], ["sql", "SELECT * FROM nowhere;"], ["sql", "SELECT xyz FROM sqlite_master;"], ["sql", "SELEC 1"], ["sql", L("DELETE FROM clients;", "DELETE FROM customers;")],
  ];
  for (const [type, code] of failing) {
    const text = await page.evaluate(async ([type, code]) => {
      let t = "";
      await Codo.runtimes.run(type, code, { onOut: (x) => (t += x) });
      return t;
    }, [type, code]);
    if (!/Astuce :|Tip:|Requête exécutée|Query executed/.test(text)) fail(`pas d'aide pour l'erreur de « ${code} » : ${text}`);
    if (LANG === "en" && FRENCH.test(text)) fail(`message d'erreur resté en français : ${text}`);
    log(text.trim().replace(/\n/g, " | "));
  }

  /* Changement de langue depuis le profil : la progression reste, les exemples non modifiés suivent */
  const snapshot = () => page.evaluate(() => JSON.stringify([Codo.state.data.xp, Codo.state.data.done, Codo.state.data.name]));
  const prev = await snapshot();
  for (const l of [L("en", "fr"), LANG]) {
    await page.evaluate(() => Codo.go("/profile"));
    await Promise.all([page.waitForEvent("load"), page.click(`[data-seg=lang] button[data-v="${l}"]`)]);
    await page.waitForSelector(".badges");
    if ((await page.evaluate(() => Codo.lang)) !== l) fail("la langue choisie dans le profil n'est pas appliquée : " + l);
    if ((await snapshot()) !== prev) fail("le changement de langue modifie la progression");
    await page.evaluate(() => Codo.go("/code"));
    const names = await page.$$eval(".proj .nm", (els) => els.map((e) => e.textContent.trim()).join(" / "));
    if (!names.includes(l === "en" ? "Guess the number" : "Devine le nombre")) fail(`les exemples du terrain de jeu devraient être en « ${l} » : ${names}`);
  }

  /* Un projet SQL garde la base d'exemple de la langue dans laquelle il a été écrit */
  await page.evaluate((other) => {
    const main = other === "fr" ? "SELECT prenom FROM clients;" : "SELECT first_name FROM customers;";
    Codo.state.data.projects.push({ id: "autre", name: "Autre", type: "sql", lang: other, files: { main }, updated: Date.now() });
    Codo.go("/code/autre");
  }, L("en", "fr"));
  await page.click("[data-run]");
  await page.waitForSelector(".ide .sqltable, .ide .err");
  if ((await page.$$(".ide .sqltable tbody tr")).length !== 6) fail("un projet SQL devrait garder la base de sa langue d'origine");
  await page.evaluate(() => {
    Codo.state.data.projects = Codo.state.data.projects.filter((p) => p.id !== "autre");
    Codo.state.save();
  });

  /* Bureau, thème clair */
  const desk = await browser.newContext({ viewport: { width: 1280, height: 820 }, colorScheme: "light" });
  await desk.addInitScript((c) => (window.CODO_CONFIG = c), CODO_CONFIG);
  await desk.addInitScript((l) => {
    try {
      localStorage.setItem("codo.lang", l);
    } catch (e) {} // aperçus isolés (iframe sandbox)
  }, LANG);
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
  await dp.click(`.proj:has-text("${L("Carte de visite", "Business card")}")`);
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
