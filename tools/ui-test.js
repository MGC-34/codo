#!/usr/bin/env node
/* Test de bout en bout de l'interface dans Chromium (Playwright requis).
   Parcourt l'accueil, joue automatiquement toutes les leçons de tous les cours
   (y compris les défis de code exécutés pour de vrai), puis le terrain de jeu.
   Usage : node tools/ui-test.js [dossier-de-captures]
   Variables : CODO_URL (sinon un serveur local est lancé), CHROMIUM (chemin du navigateur). */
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
  await page.evaluate(() => Codo.go("/league"));
  await page.waitForSelector(".rank-list");
  await shot(page, "12-ligue");
  await page.evaluate(() => Codo.go("/profile"));
  await page.waitForSelector(".badges");
  await shot(page, "13-profil");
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
