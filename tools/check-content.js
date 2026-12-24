#!/usr/bin/env node
/* Vérifie le contenu des cours, en français et en anglais :
   - structure des étapes (réponses valides, blancs, identifiants uniques) ;
   - la coloration syntaxique ne perd aucun caractère ;
   - les sorties annoncées (out) des extraits Python et JavaScript sont exactes
     (Python : Skulpt, l'interpréteur de l'appli, et CPython si python3 est installé) ;
   - les solutions des défis passent leurs propres tests ;
   - les réponses des questions à choix qui portent sur un résultat sont recalculées ;
   - la version anglaise suit exactement la française (mêmes identifiants, mêmes étapes)
     et ne contient plus de français.
   Usage : node tools/check-content.js */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { execFileSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
let failures = 0;
const fail = (where, msg) => {
  failures++;
  console.log(`✗ ${where} — ${msg}`);
};

/* ---------- Chargement des cours dans un bac à sable, une fois par langue ---------- */
const COURSE_FILES = ["python", "javascript", "web", "sql"].flatMap((c) => [`js/courses/${c}.js`, `js/courses/en/${c}.js`]);
function load(lang) {
  const sandbox = { console, setTimeout, clearTimeout };
  sandbox.window = sandbox;
  sandbox.localStorage = { getItem: (k) => (k === "codo.lang" ? lang : null), setItem() {}, removeItem() {} };
  sandbox.navigator = {};
  sandbox.document = { querySelector: () => null };
  vm.createContext(sandbox);
  for (const f of ["js/util.js", "js/highlight.js", "js/state.js", "js/runtimes.js", ...COURSE_FILES]) vm.runInContext(read(f), sandbox, { filename: f });
  if (sandbox.Codo.lang !== lang) throw new Error("langue non prise en compte : " + lang);
  return sandbox.Codo;
}
const APPS = { fr: load("fr"), en: load("en") };
// Le formateur de valeurs JS et les bases d'exemple de l'appli, réutilisés tels quels.
const { fmtJs, SAMPLES } = APPS.fr.runtimes;

const BLANK = /⟦([\s\S]*?)⟧/g;
const fillAnswers = (code) => code.replace(BLANK, (_, a) => a.split("|")[0]);
const unescape = (h) => h.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

/* ---------- Exécuteurs ---------- */
global.window = global;
global.self = global;
require(path.join(ROOT, "vendor/skulpt.min.js"));
require(path.join(ROOT, "vendor/skulpt-stdlib.js"));
const Sk = global.Sk;
async function runSkulpt(code, stdin = []) {
  let out = "";
  const q = stdin.slice();
  Sk.configure({
    output: (t) => (out += t),
    read: (f) => {
      if (!Sk.builtinFiles || Sk.builtinFiles.files[f] === undefined) throw new Error("File not found: " + f);
      return Sk.builtinFiles.files[f];
    },
    __future__: Sk.python3,
    execLimit: 5000,
    inputfunTakesPrompt: true,
    inputfun: (p) => {
      const v = q.length ? String(q.shift()) : "";
      out += (p || "") + v + "\n";
      return v;
    },
  });
  Sk.execStart = Date.now();
  try {
    await Sk.misceval.asyncToPromise(() => Sk.importMainWithBody("<stdin>", false, code, true));
    return { out, err: "" };
  } catch (e) {
    return { out, err: String(e) };
  }
}
let hasPython = true;
try {
  execFileSync("python3", ["-c", "pass"]);
} catch (e) {
  hasPython = false;
}
function runCPython(code, stdin = []) {
  // Les réponses à input() sont fournies et répétées dans la sortie, comme dans l'appli.
  const wrapped = `import builtins, sys\n_q = ${JSON.stringify(stdin)}\ndef _input(p=""):\n    v = _q.pop(0) if _q else ""\n    print(p + v)\n    return v\nbuiltins.input = _input\n` + code;
  try {
    return { out: execFileSync("python3", ["-c", wrapped], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }), err: "" };
  } catch (e) {
    return { out: e.stdout || "", err: (e.stderr || "").trim().split("\n").pop() };
  }
}
function runJs(code) {
  let out = "";
  const log = (...a) => (out += a.map((x) => fmtJs(x)).join(" ") + "\n");
  const ctx = vm.createContext({ console: { log, info: log, warn: log, error: log } });
  try {
    vm.runInContext(code, ctx, { timeout: 2000 });
    return { out, err: "" };
  } catch (e) {
    return { out: out + (e && e.name ? `${e.name}: ${e.message}` : String(e)) + "\n", err: String(e) };
  }
}
let SQL = null;
async function runSql(code, uiLang) {
  if (!SQL) SQL = await require(path.join(ROOT, "vendor/sql-asm.js"))();
  const db = new SQL.Database();
  db.run(SAMPLES[uiLang].db);
  try {
    return { tables: db.exec(code), err: "" };
  } catch (e) {
    return { tables: [], err: String(e.message || e) };
  } finally {
    db.close();
  }
}
// Vérifie la syntaxe sans exécuter : le message d'erreur, ou "" si tout va bien.
function syntaxError(lang, code) {
  try {
    if (lang === "python" && hasPython) execFileSync("python3", ["-c", "import sys; compile(sys.argv[1], 'x', 'exec')", code], { stdio: ["ignore", "ignore", "pipe"] });
    if (lang === "javascript") new vm.Script(code);
    return "";
  } catch (e) {
    return String(e.stderr || e.message).trim().split("\n").pop();
  }
}
const norm = (s) => String(s).replace(/\r/g, "").split("\n").map((l) => l.replace(/\s+$/, "")).join("\n").trim();

/* ---------- Questions à choix : le résultat est recalculé quand c'est possible ---------- */
async function computed(step, lang, uiLang) {
  const inCode = /`([^`]+)`/.exec(step.q);
  const run = async (code) => norm(lang === "python" ? (await runSkulpt(code)).out : runJs(code).out);
  const numbers = (t) => (t.match(/-?\d+/g) || []).join(" ");
  const good = step.options[step.answer];
  if (lang === "sql") {
    const query = step.code || (inCode && /^SELECT/.test(inCode[1]) && inCode[1]);
    if (!query) return null;
    const { tables, err } = await runSql(query, uiLang);
    if (err || !tables.length) return { got: err || "rien", want: good };
    const rows = tables[0].values;
    return { got: /^SELECT COUNT/.test(query) ? rows[0][0] : rows.length, want: parseInt(good, 10) };
  }
  if (lang !== "python" && lang !== "javascript") return null;
  if (step.code) {
    const setup = inCode && /^\w+ = \d+$/.test(inCode[1]) ? inCode[1] + "\n" : ""; // « Avec `note = 17`… »
    if (syntaxError(lang, step.code)) return null;
    const out = await run(setup + step.code);
    if (/Combien de fois|How many times/.test(step.q)) return { got: out.split("\n").length, want: parseInt(good, 10) };
    if (/différence|difference/.test(step.q)) return { got: out.split("\n").every((l) => good.includes(l)), want: true };
    if (/erreur|error|\[1\]/.test(step.q)) return null;
    if (/par ligne|per line/.test(good)) return { got: numbers(out), want: numbers(good) };
    return { got: out, want: good };
  }
  if (!inCode || !/\W/.test(inCode[1])) return null;
  const expr = inCode[1];
  if (/^range/.test(expr)) return { got: numbers(await run(`for x in ${expr}:\n    print(x)`)), want: numbers(good) };
  if (/^print/.test(expr)) return { got: await run(expr), want: good };
  return { got: await run(lang === "python" ? `print(${expr})` : `console.log(${expr})`), want: good };
}

/* ---------- Les deux langues restent alignées ---------- */
// Tout ce qui ne se traduit pas doit être identique dans les deux versions.
function shape(s) {
  const n = (x) => (x ? x.length : 0);
  return JSON.stringify({
    t: s.t, lang: s.lang, answer: s.answer, mono: s.mono, keep: s.keep, free: s.free, ordered: s.ordered, run: s.run, ci: s.ci, h: s.h,
    options: n(s.options), extra: n(s.extra), lines: n(s.lines), stdin: n(s.stdin), blanks: n(s.code && s.code.match(BLANK)),
    codeLines: n(s.code && s.code.split("\n")), solutionLines: n(s.solution && s.solution.split("\n")), outLines: n(s.out && s.out.split("\n")),
    tests: n(s.tests), dom: (s.dom || []).map((d) => d.sel), has: ["code", "out", "tip", "hint", "explain", "start", "solution", "html", "css"].filter((k) => s[k] != null),
  });
}
// Textes volontairement identiques : noms propres, code et mots communs aux deux langues.
const SAME = new Set(["Python", "JavaScript", "HTML & CSS", "SQL", "if, else if, else", "===, !==, &&, || and !"]);
const FRENCH = /[àâçéèêëîïôûùœÀÂÇÉÈÊËÎÏÔÛÙŒ«»]|[a-z]\s[!?;](?!=)|(?<![\w-])(le|la|les|des|du|une|est|pas|avec|dans|sur|ton|ta|tes|qui|que|quel|quelle|quoi|affiche|afficher|utilise|ajoute|nom|prenom|prix|ville|produits|clients|commandes|bonjour|salut|texte|voici|où|pour (?=le|la|un|que))(?![\w-])/i;
function compareLanguages() {
  const { fr, en } = APPS;
  const texts = (s) => ["title", "desc", "tagline", "level", "md", "q", "tip", "hint", "explain"].filter((k) => s[k]).map((k) => [k, s[k]]);
  const both = (where, f, e) => {
    for (const [k, v] of texts(f)) {
      if (!e[k]) fail(where, `« ${k} » manque en anglais`);
      else if (e[k] === v && !SAME.has(v) && /[a-z]{4}/.test(v.replace(/`[^`]*`/g, ""))) console.log(`  (identique dans les deux langues, ${where} : ${v})`);
    }
  };
  if (fr.courses.list.map((c) => c.id).join() !== en.courses.list.map((c) => c.id).join()) return fail("cours", "les deux langues n'ont pas les mêmes cours");
  for (const c of fr.courses.list) {
    const e = en.courses.byId[c.id];
    both(c.id, c, e);
    const outline = (x) => JSON.stringify([x.badge, x.color, x.ink, x.lang, x.chapters.map((ch) => [ch.id, ch.lessons.map((l) => [l.id, l.steps.length])])]);
    if (outline(c) !== outline(e)) {
      fail(c.id, "plan différent entre le français et l'anglais");
      continue;
    }
    c.chapters.forEach((ch, i) => both(`${c.id}/${ch.id}`, ch, e.chapters[i]));
    c.lessons.forEach((l, i) => {
      both(l.key, l, e.lessons[i]);
      l.steps.forEach((s, k) => {
        const where = `${l.key} étape ${k + 1} (${s.t})`;
        both(where, s, e.lessons[i].steps[k]);
        if (shape(s) !== shape(e.lessons[i].steps[k])) fail(where, `structure différente :\n  fr ${shape(s)}\n  en ${shape(e.lessons[i].steps[k])}`);
      });
    });
    // Plus un mot de français dans la version anglaise (textes, code, sorties, messages d'aide).
    const walk = (v, where) => {
      if (typeof v === "string") {
        const m = FRENCH.exec(v);
        if (m && !SAME.has(v)) fail("en " + where, `français oublié (« ${m[0]} ») : ${v}`);
      } else if (v && typeof v === "object" && !(v instanceof RegExp)) for (const k of Object.keys(v)) if (!["id", "course", "chapter", "key", "lessons", "sel"].includes(k) || (k === "lessons" && v.id && v.title && v.index != null)) walk(v[k], `${where}.${k}`);
    };
    walk(e, c.id);
  }
}
// Mêmes lignes et mêmes nombres dans les deux bases d'exemple.
async function compareSamples() {
  const dump = async (l, names) => {
    const tables = [];
    for (const t of names) tables.push((await runSql(`SELECT * FROM ${t}`, l)).tables[0].values.map((r) => r.map((v) => (typeof v === "number" || /^\d{4}-/.test(v) ? v : typeof v))));
    return JSON.stringify(tables);
  };
  const names = (l) => SAMPLES[l].tables.split(", ");
  if ((await dump("fr", names("fr"))) !== (await dump("en", names("en")))) fail("SQL", "les deux bases d'exemple diffèrent");
}

/* ---------- Vérifications ---------- */
async function checkCourses(uiLang) {
  const Codo = APPS[uiLang];
  let lessons = 0;
  let steps = 0;
  let quizzes = 0;
  for (const c of Codo.courses.list) {
    const ids = new Set();
    for (const l of c.lessons) {
      lessons++;
      const where0 = `${uiLang} ${c.id}/${l.id}`;
      if (ids.has(l.id)) fail(where0, "identifiant de leçon en double");
      ids.add(l.id);
      if (!l.title || !l.desc) fail(where0, "titre ou description manquant");
      for (const [i, s] of l.steps.entries()) {
        steps++;
        const where = `${where0} étape ${i + 1} (${s.t})`;
        const lang = s.lang || c.lang;
        const codes = [s.code, s.start, s.solution].filter((x) => typeof x === "string");
        for (const code of codes) {
          const plain = code.replace(BLANK, (_, a) => a);
          const back = unescape(Codo.highlight(plain, lang));
          if (back !== plain) fail(where, "la coloration syntaxique modifie le texte");
        }
        if (s.t === "choice") {
          if (!(s.answer >= 0 && s.answer < s.options.length)) fail(where, "indice de réponse invalide");
          if (new Set(s.options).size !== s.options.length) fail(where, "options en double");
          const res = await computed(s, lang, uiLang);
          if (res) {
            quizzes++;
            if (res.got !== res.want) fail(where, `la bonne réponse annoncée est « ${s.options[s.answer]} », mais le code donne : ${res.got}`);
          }
          if (lang === "sql" && /^SELECT/.test(s.options[s.answer])) {
            const q = await runSql(s.options[s.answer], uiLang);
            if (q.err || !q.tables.length) fail(where, `la requête marquée comme bonne échoue : ${q.err}`);
          }
        }
        if (s.t === "fill" || s.t === "type") {
          const answers = [...s.code.matchAll(BLANK)].map((m) => m[1]);
          if (!answers.length) fail(where, "aucun blanc ⟦…⟧");
          if (s.t === "fill") {
            for (const x of s.extra || []) if (answers.some((a) => a.split("|").includes(x))) fail(where, `le leurre « ${x} » est aussi une bonne réponse`);
          }
        }
        if (s.t === "order") {
          if (s.lines.length < 3) fail(where, "au moins 3 lignes attendues");
        }
        // Le code complété ou remis en ordre doit être valide
        if (s.t === "fill" || s.t === "type" || s.t === "order") {
          const full = s.t === "order" ? s.lines.join("\n") : fillAnswers(s.code);
          const bad = lang === "sql" ? (await runSql(full, uiLang)).err : syntaxError(lang, full);
          if (bad) fail(where, `le code attendu est invalide : ${bad}\n${full}`);
          if (s.t === "order") {
            const err = lang === "python" ? (await runSkulpt(full)).err : lang === "javascript" ? runJs(full).err : "";
            if (err) fail(where, `le code remis en ordre plante : ${err}`);
          }
        }
        // Sorties annoncées
        if (s.t === "learn" && s.out != null && s.code) {
          if (lang === "python") {
            const stdin = (s.out.match(/\? (\S+)\n/g) || []).map((m) => m.slice(2, -1));
            const sk = await runSkulpt(s.code, stdin);
            if (norm(sk.out + (sk.err ? sk.err : "")) !== norm(s.out)) fail(where, `Skulpt donne :\n${sk.out}${sk.err}\n  attendu :\n${s.out}`);
            if (hasPython) {
              const py = runCPython(s.code, stdin);
              if (norm(py.out) !== norm(s.out)) fail(where, `CPython donne :\n${py.out}${py.err}\n  attendu :\n${s.out}`);
            }
          } else if (lang === "javascript") {
            const r = runJs(s.code);
            if (norm(r.out) !== norm(s.out)) fail(where, `JavaScript donne :\n${r.out}\n  attendu :\n${s.out}`);
          }
        }
        if (s.t === "learn" && s.run && lang === "sql") {
          const r = await runSql(s.code, uiLang);
          if (r.err || !r.tables.length) fail(where, `requête en erreur : ${r.err}`);
        }
        // Défis
        if (s.t === "code") {
          if (s.solution == null) {
            fail(where, "solution manquante");
            continue;
          }
          for (const t of s.tests || []) if (!t.re.test(s.solution)) fail(where, `la solution échoue au test « ${t.msg} »`);
          if (lang === "python") {
            const sk = await runSkulpt(s.solution, s.stdin || []);
            if (sk.err) fail(where, `la solution plante dans Skulpt : ${sk.err}`);
            if (!sk.out.trim()) fail(where, "la solution n'affiche rien");
            if (hasPython) {
              const py = runCPython(s.solution, s.stdin || []);
              if (norm(py.out) !== norm(sk.out)) fail(where, `CPython et Skulpt diffèrent :\n${py.out}\n---\n${sk.out}`);
            }
          } else if (lang === "javascript") {
            const r = runJs(s.solution);
            if (r.err) fail(where, `la solution plante : ${r.err}`);
          } else if (lang === "sql") {
            const r = await runSql(s.solution, uiLang);
            if (r.err || !r.tables.length) fail(where, `la solution SQL échoue : ${r.err}`);
          }
          if (s.start != null) {
            const startPasses = (s.tests || []).length && (s.tests || []).every((t) => t.re.test(s.start));
            if (startPasses && lang !== "python" && lang !== "javascript" && lang !== "sql") fail(where, "le code de départ passe déjà les tests");
          }
        }
      }
    }
  }
  console.log(`${uiLang} : ${Codo.courses.list.length} cours · ${lessons} leçons · ${steps} étapes · ${quizzes} réponses de quiz recalculées · CPython ${hasPython ? "vérifié" : "absent"}`);
}

(async () => {
  await checkCourses("fr");
  await checkCourses("en");
  compareLanguages();
  await compareSamples();
  if (failures) {
    console.log(`${failures} problème(s) trouvé(s).`);
    process.exit(1);
  }
  console.log("Tout est correct.");
})();
