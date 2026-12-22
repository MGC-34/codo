/* Codo — exécution du code : JavaScript (Web Worker), Python (Skulpt),
   SQL (sql.js, SQLite compilé en JS) et pages web (iframe isolée). */
(function () {
  "use strict";
  const Codo = window.Codo;

  const loaded = {};
  function loadScript(src) {
    if (!loaded[src]) {
      loaded[src] = new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = src;
        s.onload = resolve;
        s.onerror = () => {
          delete loaded[src];
          reject(new Error(`Impossible de charger ${src}`));
        };
        document.head.appendChild(s);
      });
    }
    return loaded[src];
  }

  /* ---------- Formatage des valeurs JS (partagé avec le worker) ---------- */
  function fmtJs(v, depth, seen) {
    depth = depth || 0;
    seen = seen || [];
    const q = (s) => "'" + String(s).replace(/\\/g, "\\\\").replace(/'/g, "\\'") + "'";
    if (typeof v === "string") return depth ? q(v) : v;
    if (typeof v === "number" || typeof v === "boolean" || v === undefined || v === null || typeof v === "bigint") return String(v);
    if (typeof v === "symbol") return v.toString();
    if (typeof v === "function") return v.name ? "[Function: " + v.name + "]" : "[Function]";
    if (v instanceof Error) return v.name + ": " + v.message;
    if (seen.indexOf(v) >= 0) return "[Circular]";
    if (depth > 3) return Array.isArray(v) ? "[Array]" : "[Object]";
    seen = seen.concat([v]);
    if (Array.isArray(v)) return "[" + v.map((x) => fmtJs(x, depth + 1, seen)).join(", ") + "]";
    if (v instanceof Map) return "Map(" + v.size + ") {" + Array.from(v).map(([k, x]) => fmtJs(k, depth + 1, seen) + " => " + fmtJs(x, depth + 1, seen)).join(", ") + "}";
    if (v instanceof Set) return "Set(" + v.size + ") {" + Array.from(v).map((x) => fmtJs(x, depth + 1, seen)).join(", ") + "}";
    const keys = Object.keys(v);
    if (!keys.length) return "{}";
    const key = (k) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : q(k));
    return "{ " + keys.map((k) => key(k) + ": " + fmtJs(v[k], depth + 1, seen)).join(", ") + " }";
  }

  /* ---------- JavaScript ---------- */
  const WORKER_SRC = `
    ${fmtJs.toString()}
    const send = (level, args) => postMessage({ type: "log", level, text: args.map((a) => fmtJs(a)).join(" ") });
    console.log = (...a) => send("log", a);
    console.info = (...a) => send("log", a);
    console.debug = (...a) => send("log", a);
    console.warn = (...a) => send("warn", a);
    console.error = (...a) => send("err", a);
    console.table = (...a) => send("log", a);
    self.alert = (m) => send("log", [String(m)]);
    self.prompt = () => null;
    self.onmessage = async (e) => {
      try {
        const r = (0, eval)(e.data);
        if (r && typeof r.then === "function") await r;
        postMessage({ type: "done" });
      } catch (err) {
        postMessage({ type: "error", text: err && err.name ? err.name + ": " + err.message : String(err) });
      }
    };`;
  let workerUrl = null;

  function runJs(code, io, timeout = 4000) {
    return new Promise((resolve) => {
      workerUrl = workerUrl || URL.createObjectURL(new Blob([WORKER_SRC], { type: "text/javascript" }));
      let w;
      try {
        w = new Worker(workerUrl);
      } catch (e) {
        io.onOut("Impossible de démarrer l'exécution JavaScript dans ce navigateur.\n", "err");
        return resolve({ ok: false });
      }
      let done = false;
      const finish = (ok, error) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        w.terminate();
        if (error) io.onOut(error + "\n" + hint(error, "js"), "err");
        resolve({ ok, error });
      };
      const timer = setTimeout(() => finish(false, "Temps dépassé : le programme tourne depuis trop longtemps (boucle infinie ?)"), timeout);
      w.onmessage = (e) => {
        const m = e.data;
        if (m.type === "log") io.onOut(m.text + "\n", m.level === "log" ? "" : m.level);
        else if (m.type === "done") finish(true);
        else if (m.type === "error") finish(false, m.text);
      };
      w.onerror = (e) => {
        e.preventDefault();
        finish(false, e.message || "Erreur");
      };
      w.postMessage(code);
    });
  }

  /* ---------- Python (Skulpt) ---------- */
  async function ensureSkulpt() {
    if (window.Sk && window.Sk.builtinFiles) return;
    await loadScript("vendor/skulpt.min.js");
    await loadScript("vendor/skulpt-stdlib.js");
  }
  function skRead(f) {
    const Sk = window.Sk;
    if (Sk.builtinFiles === undefined || Sk.builtinFiles.files[f] === undefined) throw new Error("Fichier introuvable : '" + f + "'");
    return Sk.builtinFiles.files[f];
  }
  async function runPython(code, io) {
    try {
      await ensureSkulpt();
    } catch (e) {
      io.onOut("Impossible de charger l'interpréteur Python.\n", "err");
      return { ok: false, error: "load" };
    }
    const Sk = window.Sk;
    Sk.configure({
      output: (t) => io.onOut(t, ""),
      read: skRead,
      __future__: Sk.python3,
      execLimit: 8000,
      yieldLimit: 100,
      inputfunTakesPrompt: true,
      // Le temps passé à taper une réponse ne compte pas dans la limite d'exécution.
      inputfun: (p) =>
        Promise.resolve(io.onInput(p)).then((v) => {
          Sk.execStart = Date.now();
          return v;
        }),
    });
    Sk.execStart = Date.now();
    try {
      await Sk.misceval.asyncToPromise(() => Sk.importMainWithBody("<stdin>", false, code, true));
      return { ok: true };
    } catch (e) {
      let msg = e && e.toString ? e.toString() : String(e);
      msg = msg.replace(/ on line (\d+)/, " (ligne $1)");
      if (/TimeLimitError/.test(msg)) msg = "Temps dépassé : le programme tourne depuis trop longtemps (boucle infinie ?)";
      io.onOut(msg + "\n" + hint(msg, "python"), "err");
      return { ok: false, error: msg };
    }
  }

  /* ---------- SQL (sql.js) ---------- */
  const SAMPLE_DB = `
CREATE TABLE produits (id INTEGER PRIMARY KEY, nom TEXT, categorie TEXT, prix REAL, stock INTEGER);
INSERT INTO produits VALUES
 (1,'Clavier mécanique','Informatique',89.9,12),
 (2,'Souris sans fil','Informatique',24.5,40),
 (3,'Écran 27 pouces','Informatique',249,5),
 (4,'Casque audio','Audio',129,8),
 (5,'Enceinte Bluetooth','Audio',59.9,0),
 (6,'Carnet de notes','Papeterie',6.5,120),
 (7,'Stylo plume','Papeterie',18,35),
 (8,'Sac à dos','Accessoires',45,15),
 (9,'Lampe de bureau','Accessoires',32,22),
 (10,'Webcam HD','Informatique',49.9,0);
CREATE TABLE clients (id INTEGER PRIMARY KEY, prenom TEXT, ville TEXT, age INTEGER);
INSERT INTO clients VALUES
 (1,'Léa','Lyon',24),(2,'Karim','Paris',31),(3,'Sofia','Marseille',19),
 (4,'Hugo','Lyon',42),(5,'Inès','Lille',27),(6,'Tom','Paris',35);
CREATE TABLE commandes (id INTEGER PRIMARY KEY, client_id INTEGER, produit_id INTEGER, quantite INTEGER, date TEXT);
INSERT INTO commandes VALUES
 (1,1,1,1,'2026-09-02'),(2,1,6,3,'2026-09-02'),(3,2,3,1,'2026-09-05'),
 (4,3,2,2,'2026-09-08'),(5,4,4,1,'2026-09-10'),(6,2,7,2,'2026-09-12'),
 (7,5,8,1,'2026-09-15'),(8,6,1,2,'2026-09-18'),(9,3,9,1,'2026-09-21'),
 (10,1,4,1,'2026-09-25');`;
  const SAMPLE_SCHEMA = [
    "produits (id, nom, categorie, prix, stock)",
    "clients (id, prenom, ville, age)",
    "commandes (id, client_id, produit_id, quantite, date)",
  ];
  let SQL = null;
  async function ensureSql() {
    if (SQL) return SQL;
    await loadScript("vendor/sql-asm.js");
    SQL = await window.initSqlJs();
    return SQL;
  }
  async function runSql(code, io, opts = {}) {
    try {
      await ensureSql();
    } catch (e) {
      io.onOut("Impossible de charger le moteur SQL.\n", "err");
      return { ok: false, error: "load" };
    }
    const db = new SQL.Database();
    try {
      db.run(opts.seed != null ? opts.seed : SAMPLE_DB);
      const results = db.exec(code);
      const modified = db.getRowsModified();
      if (io.onTable) results.forEach((r) => io.onTable(r));
      if (!results.length) io.onOut(modified ? `Requête exécutée : ${Codo.plural(modified, "ligne modifiée", "lignes modifiées")}.\n` : "Requête exécutée (aucun résultat à afficher).\n", "sys");
      return { ok: true, results };
    } catch (e) {
      const msg = "Erreur SQL : " + (e.message || e);
      io.onOut(msg + "\n" + hint(msg, "sql"), "err");
      return { ok: false, error: msg };
    } finally {
      db.close();
    }
  }

  /* ---------- Page web ---------- */
  const CAPTURE = `<script>(function(){
    ${fmtJs.toString()}
    function send(level, args){ try{ parent.postMessage({codo:"log", level:level, text:[].map.call(args,function(a){return fmtJs(a)}).join(" ")}, "*"); }catch(e){} }
    ["log","info","warn","error"].forEach(function(k){ var o=console[k]; console[k]=function(){ send(k==="error"?"err":k==="warn"?"warn":"log", arguments); o&&o.apply(console, arguments); }; });
    window.addEventListener("error", function(e){ send("err", [e.message]); });
  })();<\/script>`;
  function buildPage(files) {
    let h = files.html || "";
    const style = files.css ? `<style>\n${files.css}\n</style>` : "";
    const script = files.js ? `<script>\n${files.js.replace(/<\/script/gi, "<\\/script")}\n<\/script>` : "";
    const head = CAPTURE + style;
    if (/<head[^>]*>/i.test(h)) h = h.replace(/<head[^>]*>/i, (m) => m + head);
    else h = head + h;
    if (/<\/body>/i.test(h)) h = h.replace(/<\/body>/i, script + "</body>");
    else h += script;
    return h;
  }
  function previewFrame(files, onLog) {
    const f = document.createElement("iframe");
    f.setAttribute("sandbox", "allow-scripts allow-modals");
    f.setAttribute("title", "Aperçu de la page");
    f.srcdoc = buildPage(files);
    if (onLog) {
      const handler = (e) => {
        if (!document.body.contains(f)) return window.removeEventListener("message", handler);
        if (e.source === f.contentWindow && e.data && e.data.codo === "log") onLog(e.data.text, e.data.level);
      };
      window.addEventListener("message", handler);
    }
    return f;
  }

  /* ---------- Aides à la lecture des erreurs ---------- */
  const HINTS = [
    [/NameError|is not defined|ReferenceError/, "Astuce : une variable ou une fonction est utilisée sans avoir été définie. Vérifie son orthographe et les majuscules."],
    [/IndentationError|indent/i, "Astuce : en Python, les lignes d'un même bloc doivent avoir le même décalage (4 espaces)."],
    [/SyntaxError|bad input|syntax error/i, "Astuce : vérifie les parenthèses, les guillemets, les deux-points ou les accolades."],
    [/TypeError/, "Astuce : une opération mélange des types incompatibles (par exemple du texte et un nombre)."],
    [/ZeroDivisionError/, "Astuce : on ne peut pas diviser par zéro."],
    [/IndexError|out of range/, "Astuce : la position demandée n'existe pas dans la liste. Les positions commencent à 0."],
    [/KeyError/, "Astuce : cette clé n'existe pas dans le dictionnaire."],
    [/ValueError/, "Astuce : la valeur n'a pas le bon format (par exemple int(\"abc\"))."],
    [/no such table/, "Astuce : cette table n'existe pas. Tables disponibles : produits, clients, commandes."],
    [/no such column/, "Astuce : cette colonne n'existe pas. Vérifie son nom dans le schéma."],
    [/Temps dépassé/, "Astuce : vérifie que la condition de ta boucle finit par devenir fausse."],
  ];
  function hint(msg) {
    const h = HINTS.find(([re]) => re.test(msg));
    return h ? h[1] + "\n" : "";
  }

  /* ---------- Point d'entrée ---------- */
  // io : { onOut(texte, classe), onInput(invite) → Promise<string>, onTable({columns, values}) }
  function run(lang, code, io = {}) {
    const sink = {
      onOut: io.onOut || (() => {}),
      onInput: io.onInput || (() => Promise.resolve("")),
      onTable: io.onTable,
    };
    if (lang === "python") return runPython(code, sink);
    if (lang === "javascript" || lang === "js") return runJs(code, sink);
    if (lang === "sql") return runSql(code, sink, io);
    return Promise.resolve({ ok: false });
  }

  // Exécute et capture tout en texte (pour vérifier les défis).
  async function capture(lang, code, stdin = []) {
    let out = "";
    let err = "";
    const tables = [];
    const queue = stdin.slice();
    const res = await run(lang, code, {
      onOut: (t, cls) => {
        if (cls === "err") err += t;
        else if (cls !== "sys") out += t;
      },
      onInput: (p) => {
        const v = queue.length ? String(queue.shift()) : "";
        out += (p || "") + v + "\n";
        return Promise.resolve(v);
      },
      onTable: (t) => tables.push(t),
    });
    return { ok: res.ok, out, err, tables };
  }

  function tableHtml(t) {
    const esc = Codo.esc;
    const cell = (v) => (v === null ? '<span class="muted">NULL</span>' : esc(typeof v === "number" ? String(Math.round(v * 1e6) / 1e6) : v));
    return `<div class="table-wrap"><table class="sqltable"><thead><tr>${t.columns.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead>
      <tbody>${t.values.map((r) => `<tr>${r.map((v) => `<td>${cell(v)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  }

  Codo.runtimes = { run, capture, previewFrame, buildPage, tableHtml, fmtJs, SAMPLE_DB, SAMPLE_SCHEMA, ensureSkulpt, ensureSql };
})();
