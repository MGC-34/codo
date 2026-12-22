#!/usr/bin/env node
/* Vérifie le contenu des cours :
   - structure des étapes (réponses valides, blancs, identifiants uniques) ;
   - la coloration syntaxique ne perd aucun caractère ;
   - les sorties annoncées (out) des extraits Python et JavaScript sont exactes
     (Python : Skulpt, l'interpréteur de l'appli, et CPython si python3 est installé) ;
   - les solutions des défis passent leurs propres tests.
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

/* ---------- Chargement des cours dans un bac à sable ---------- */
const sandbox = { window: {}, console, setTimeout, clearTimeout };
sandbox.window = sandbox;
sandbox.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
sandbox.navigator = {};
sandbox.document = { querySelector: () => null };
vm.createContext(sandbox);
for (const f of ["js/util.js", "js/highlight.js", "js/state.js", "js/courses/python.js", "js/courses/javascript.js", "js/courses/web.js", "js/courses/sql.js"]) {
  vm.runInContext(read(f), sandbox, { filename: f });
}
const Codo = sandbox.Codo;
const runtimeSrc = read("js/runtimes.js");
const SAMPLE_DB = /const SAMPLE_DB = `([\s\S]*?)`;/.exec(runtimeSrc)[1];
// Le formateur de valeurs JS de l'appli, réutilisé tel quel.
const fmtJs = vm.runInNewContext("(" + /function fmtJs[\s\S]*?\n  }\n/.exec(runtimeSrc)[0] + ")");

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
async function runSql(code) {
  if (!SQL) SQL = await require(path.join(ROOT, "vendor/sql-asm.js"))();
  const db = new SQL.Database();
  db.run(SAMPLE_DB);
  try {
    return { tables: db.exec(code), err: "" };
  } catch (e) {
    return { tables: [], err: String(e.message || e) };
  } finally {
    db.close();
  }
}
const norm = (s) => String(s).replace(/\r/g, "").split("\n").map((l) => l.replace(/\s+$/, "")).join("\n").trim();

/* ---------- Vérifications ---------- */
(async () => {
  let lessons = 0;
  let steps = 0;
  for (const c of Codo.courses.list) {
    const ids = new Set();
    for (const l of c.lessons) {
      lessons++;
      const where0 = `${c.id}/${l.id}`;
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
          const r = await runSql(s.code);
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
            const r = await runSql(s.solution);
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
  console.log(`\n${Codo.courses.list.length} cours · ${lessons} leçons · ${steps} étapes · CPython ${hasPython ? "vérifié" : "absent"}`);
  if (failures) {
    console.log(`${failures} problème(s) trouvé(s).`);
    process.exit(1);
  }
  console.log("Tout est correct.");
})();
