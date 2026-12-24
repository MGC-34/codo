/* Codo — terrain de jeu : projets libres en Python, JavaScript, HTML/CSS/JS et SQL,
   enregistrés sur l'appareil, avec exécution et aperçu en direct. */
(function () {
  "use strict";
  const Codo = window.Codo;
  const { L, $, $$, esc, html, icon, state, toast, sound } = Codo;

  const TYPES = {
    web: { label: L("Page web", "Web page"), desc: L("HTML, CSS et JavaScript avec aperçu en direct", "HTML, CSS and JavaScript with a live preview"), badge: "</>", color: "#ff7a45", ink: "#fff", files: [["html", "index.html", "html"], ["css", "style.css", "css"], ["js", "script.js", "javascript"]] },
    python: { label: "Python", desc: L("Console interactive, avec input()", "Interactive console, with input()"), badge: "Py", color: "#3d9be9", ink: "#fff", files: [["main", "main.py", "python"]] },
    javascript: { label: "JavaScript", desc: L("Scripts et console.log()", "Scripts and console.log()"), badge: "JS", color: "#f2c94c", ink: "#2b2200", files: [["main", "script.js", "javascript"]] },
    sql: { label: "SQL", desc: L("Base d'exemple : produits, clients, commandes", "Sample database: products, customers, orders"), badge: "SQL", color: "#2bc5a4", ink: "#062a22", files: [["main", L("requete.sql", "query.sql"), "sql"]] },
  };

  const BLANK = {
    web: {
      html: L("<h1>Ma page</h1>\n<p>Modifie le code : l'aperçu se met à jour tout seul.</p>\n", "<h1>My page</h1>\n<p>Edit the code: the preview updates by itself.</p>\n"),
      css: "body {\n  font-family: system-ui, sans-serif;\n  padding: 24px;\n}\n\nh1 {\n  color: #3a6cf4;\n}\n",
      js: L('console.log("La page est prête !");\n', 'console.log("The page is ready!");\n'),
    },
    python: { main: L('print("Bonjour, le monde !")\n', 'print("Hello, world!")\n') },
    javascript: { main: L('console.log("Bonjour, le monde !");\n', 'console.log("Hello, world!");\n') },
    sql: { main: L("SELECT * FROM produits;\n", "SELECT * FROM products;\n") },
  };

  // Projets d'exemple, dans le même ordre dans les deux langues.
  const EXAMPLES_FR = [
    {
      name: "Devine le nombre",
      type: "python",
      files: {
        main: `import random

secret = random.randint(1, 20)
essais = 0
print("J'ai choisi un nombre entre 1 et 20.")

while True:
    reponse = int(input("Ta proposition : "))
    essais += 1
    if reponse < secret:
        print("C'est plus !")
    elif reponse > secret:
        print("C'est moins !")
    else:
        print(f"Bravo, trouvé en {essais} essais !")
        break
`,
      },
    },
    {
      name: "Carte de visite",
      type: "web",
      files: {
        html: `<div class="carte">
  <div class="initiale">C</div>
  <h1>Camille Martin</h1>
  <p class="metier">Développeuse web en devenir</p>
  <ul class="tags">
    <li>HTML</li>
    <li>CSS</li>
    <li>JavaScript</li>
  </ul>
  <button id="bouton">Dire bonjour</button>
  <p id="message"></p>
</div>
`,
        css: `body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: #eef1f7;
  font-family: system-ui, sans-serif;
}

.carte {
  width: 260px;
  padding: 28px 24px;
  border-radius: 20px;
  background: white;
  text-align: center;
  box-shadow: 0 12px 30px rgba(30, 40, 70, 0.15);
}

.initiale {
  width: 72px;
  height: 72px;
  margin: 0 auto 12px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: #ff7a45;
  color: white;
  font-size: 32px;
  font-weight: bold;
}

h1 { margin: 0; font-size: 22px; }
.metier { color: #6b7280; margin: 4px 0 16px; }

.tags {
  display: flex;
  justify-content: center;
  gap: 6px;
  padding: 0;
  list-style: none;
}

.tags li {
  padding: 4px 10px;
  border-radius: 99px;
  background: #e8edff;
  color: #3a6cf4;
  font-size: 13px;
}

button {
  margin-top: 8px;
  padding: 10px 18px;
  border: 0;
  border-radius: 12px;
  background: #3a6cf4;
  color: white;
  font-size: 15px;
  cursor: pointer;
}
`,
        js: `const bouton = document.getElementById("bouton");
const message = document.getElementById("message");
let clics = 0;

bouton.addEventListener("click", () => {
  clics++;
  message.textContent = "Bonjour ! Merci pour ta visite (" + clics + ")";
  console.log("Clic numéro", clics);
});
`,
      },
    },
    {
      name: "Meilleurs clients",
      type: "sql",
      files: {
        main: `-- Montant total dépensé par chaque client
SELECT c.prenom, c.ville,
       ROUND(SUM(p.prix * co.quantite), 2) AS total
FROM commandes co
JOIN clients c ON c.id = co.client_id
JOIN produits p ON p.id = co.produit_id
GROUP BY c.id
ORDER BY total DESC;
`,
      },
    },
    {
      name: "Statistiques de notes",
      type: "javascript",
      files: {
        main: `const notes = [12, 15.5, 9, 17, 13];

const total = notes.reduce((somme, n) => somme + n, 0);
const moyenne = total / notes.length;

console.log("Notes :", notes);
console.log("Moyenne :", moyenne.toFixed(2));
console.log("Meilleure note :", Math.max(...notes));
console.log("Notes au-dessus de 12 :", notes.filter((n) => n > 12));
`,
      },
    },
  ];
  const EXAMPLES_EN = [
    {
      name: "Guess the number",
      type: "python",
      files: {
        main: `import random

secret = random.randint(1, 20)
attempts = 0
print("I picked a number between 1 and 20.")

while True:
    guess = int(input("Your guess: "))
    attempts += 1
    if guess < secret:
        print("Higher!")
    elif guess > secret:
        print("Lower!")
    else:
        print(f"Well done! Number of attempts: {attempts}")
        break
`,
      },
    },
    {
      name: "Business card",
      type: "web",
      files: {
        html: `<div class="card">
  <div class="initial">C</div>
  <h1>Camille Martin</h1>
  <p class="job">Future web developer</p>
  <ul class="tags">
    <li>HTML</li>
    <li>CSS</li>
    <li>JavaScript</li>
  </ul>
  <button id="button">Say hello</button>
  <p id="message"></p>
</div>
`,
        css: EXAMPLES_FR[1].files.css.replace(".carte {", ".card {").replace(".initiale {", ".initial {").replace(".metier {", ".job {"),
        js: `const button = document.getElementById("button");
const message = document.getElementById("message");
let clicks = 0;

button.addEventListener("click", () => {
  clicks++;
  message.textContent = "Hello! Thanks for stopping by (" + clicks + ")";
  console.log("Click number", clicks);
});
`,
      },
    },
    {
      name: "Top customers",
      type: "sql",
      files: {
        main: `-- Total amount spent by each customer
SELECT c.first_name, c.city,
       ROUND(SUM(p.price * o.quantity), 2) AS total
FROM orders o
JOIN customers c ON c.id = o.customer_id
JOIN products p ON p.id = o.product_id
GROUP BY c.id
ORDER BY total DESC;
`,
      },
    },
    {
      name: "Grade statistics",
      type: "javascript",
      files: {
        main: `const grades = [12, 15.5, 9, 17, 13];

const total = grades.reduce((sum, n) => sum + n, 0);
const average = total / grades.length;

console.log("Grades:", grades);
console.log("Average:", average.toFixed(2));
console.log("Best grade:", Math.max(...grades));
console.log("Grades above 12:", grades.filter((n) => n > 12));
`,
      },
    },
  ];
  const EXAMPLES = L(EXAMPLES_FR, EXAMPLES_EN);
  const OTHER_EXAMPLES = L(EXAMPLES_EN, EXAMPLES_FR);

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  function projects() {
    const d = state.data;
    if (!Array.isArray(d.projects)) {
      const t = Date.now();
      d.projects = EXAMPLES.map((e, i) => ({ id: uid() + i, name: e.name, type: e.type, lang: Codo.lang, files: { ...e.files }, updated: t - i * 60000, example: true }));
      state.save();
    }
    // Après un changement de langue, les exemples jamais modifiés passent dans la nouvelle langue.
    d.projects.forEach((p) => {
      const i = p.example ? OTHER_EXAMPLES.findIndex((e) => e.name === p.name) : -1;
      if (i >= 0) Object.assign(p, { name: EXAMPLES[i].name, lang: Codo.lang, files: { ...EXAMPLES[i].files } });
    });
    return d.projects;
  }
  function find(id) {
    return projects().find((p) => p.id === id);
  }
  function ago(ts) {
    const m = Math.round((Date.now() - ts) / 60000);
    if (m < 1) return L("à l'instant", "just now");
    if (m < 60) return L(`il y a ${m} min`, `${m} min ago`);
    const h = Math.round(m / 60);
    if (h < 24) return L(`il y a ${h} h`, `${h} h ago`);
    const d = Math.round(h / 24);
    return L(`il y a ${Codo.plural(d, "jour", "jours")}`, `${Codo.plural(d, "day", "days")} ago`);
  }
  function typeBadge(t) {
    const T = TYPES[t];
    return `<span class="course-badge" style="--course:${T.color};--course-ink:${T.ink}">${esc(T.badge)}</span>`;
  }

  /* ---------- Liste des projets ---------- */
  function listScreen(shell, statsHtml) {
    const main = shell("/code", `<h2 style="font-size:1.15rem">${L("Terrain de jeu", "Playground")}</h2>${statsHtml()}`);
    const list = projects().slice().sort((a, b) => b.updated - a.updated);
    main.innerHTML = `
      <p class="muted" style="margin:6px 0 14px">${L("Écris du code libre, exécute-le et garde tes projets sur cet appareil.", "Write any code you like, run it and keep your projects on this device.")}</p>
      <div class="section-title" style="margin-top:8px"><h2>${L("Nouveau projet", "New project")}</h2></div>
      <div class="tpl-grid">${Object.entries(TYPES)
        .map(([k, T]) => `<button class="tpl" data-new="${k}" style="--course:${T.color}">${typeBadge(k)}<b>${esc(T.label)}</b><span class="desc">${esc(T.desc)}</span></button>`)
        .join("")}</div>
      <div class="section-title"><h2>${L("Mes projets", "My projects")}</h2><span class="small muted tnum">${list.length}</span></div>
      <div class="proj-list">${
        list.length
          ? list
              .map(
                (p) => `<button class="proj" data-open="${esc(p.id)}">${typeBadge(p.type)}
            <div style="min-width:0"><div class="nm">${esc(p.name)} ${p.example ? `<span class="pill">${L("Exemple", "Example")}</span>` : ""}</div><div class="meta">${esc(TYPES[p.type].label)} · ${L("modifié", "edited")} ${ago(p.updated)}</div></div>${icon("chevRight")}</button>`
              )
              .join("")
          : `<div class="empty">${icon("code")}<b>${L("Aucun projet pour l'instant", "No projects yet")}</b><span>${L("Choisis un type de projet ci-dessus pour commencer.", "Choose a project type above to get started.")}</span></div>`
      }</div>`;
    $$("[data-new]", main).forEach((b) =>
      b.addEventListener("click", () => {
        const type = b.dataset.new;
        const n = projects().filter((p) => p.type === type && !p.example).length + 1;
        const p = { id: uid(), name: L(`Mon projet ${TYPES[type].label} ${n}`, `My ${TYPES[type].label} project ${n}`), type, lang: Codo.lang, files: { ...BLANK[type] }, updated: Date.now() };
        projects().push(p);
        state.save();
        sound("tap");
        Codo.go("/code/" + p.id);
      })
    );
    $$("[data-open]", main).forEach((b) => b.addEventListener("click", () => Codo.go("/code/" + b.dataset.open)));
  }

  /* ---------- Éditeur ---------- */
  let cleanup = null;
  function editorScreen(id) {
    cleanup && cleanup();
    const p = find(id);
    if (!p) {
      toast(L("Ce projet n'existe plus", "This project no longer exists"), "file");
      return Codo.go("/code");
    }
    const T = TYPES[p.type];
    let file = T.files[0][0];
    const app = document.getElementById("app");
    app.innerHTML = "";
    const root = html(`<div class="ide">
      <div class="ide-head">
        <button class="icon-btn" data-back aria-label="${L("Retour aux projets", "Back to projects")}">${icon("chevLeft")}</button>
        ${typeBadge(p.type)}
        <label class="sr-only" for="pj-name">${L("Nom du projet", "Project name")}</label>
        <input class="ide-name" id="pj-name" maxlength="40" value="${esc(p.name)}">
        <button class="icon-btn" data-del aria-label="${L("Supprimer le projet", "Delete the project")}">${icon("trash")}</button>
        <button class="btn sm good" data-run aria-label="${p.type === "web" ? L("Actualiser l'aperçu", "Refresh the preview") : L("Exécuter le programme", "Run the program")}">${icon("play")}<span>${p.type === "web" ? L("Actualiser", "Refresh") : L("Exécuter", "Run")}</span></button>
      </div>
      <div class="ide-bar">
        ${T.files.length > 1 ? `<div class="ide-tabs" role="tablist">${T.files.map(([k, name]) => `<button class="ide-tab ${k === file ? "on" : ""}" data-file="${k}" role="tab">${name}</button>`).join("")}</div>` : ""}
        <div class="seg ide-mobile-seg" role="tablist"><button class="on" data-view="code">Code</button><button data-view="out">${p.type === "web" ? L("Aperçu", "Preview") : L("Résultat", "Result")}</button></div>
      </div>
      <div class="ide-body">
        <div class="ide-pane ide-edit"></div>
        <div class="ide-pane ide-out">
          <div class="out-head"><span>${p.type === "web" ? L("Aperçu", "Preview") : p.type === "sql" ? L("Résultats", "Results") : "Console"}</span><span class="spacer"></span>${p.type === "web" ? "" : `<button class="link-btn small" data-clear>${L("Effacer", "Clear")}</button>`}</div>
          <div class="out-body ${p.type === "web" ? "preview" : ""}"><div class="console"></div></div>
        </div>
      </div>
    </div>`);
    app.appendChild(root);
    const body = $(".ide-body", root);
    const editPane = $(".ide-edit", root);
    const outBody = $(".out-body", root);
    let con = $(".console", root);
    const isMobile = () => window.matchMedia("(max-width: 799px)").matches;

    let ed = null;
    function mountEditor() {
      editPane.innerHTML = "";
      const lang = T.files.find((f) => f[0] === file)[2];
      ed = Codo.editor({
        value: p.files[file] || "",
        lang,
        keybar: true,
        onChange: (v) => {
          p.files[file] = v;
          p.updated = Date.now();
          if (p.example) delete p.example;
          saveSoon();
          if (p.type === "web") previewSoon();
        },
        onRun: () => run(),
      });
      editPane.appendChild(ed.el);
    }
    let saveT = null;
    const saveSoon = () => {
      clearTimeout(saveT);
      saveT = setTimeout(() => state.save(), 400);
    };
    let prevT = null;
    const previewSoon = () => {
      clearTimeout(prevT);
      prevT = setTimeout(() => run(true), 700);
    };

    function setView(v) {
      body.classList.toggle("show-out", v === "out");
      $$("[data-view]", root).forEach((b) => b.classList.toggle("on", b.dataset.view === v));
    }

    function log(text, cls) {
      const s = document.createElement("span");
      if (cls) s.className = cls;
      s.textContent = text;
      con.appendChild(s);
      outBody.scrollTop = outBody.scrollHeight;
    }
    function ask(promptText) {
      if (promptText) log(promptText);
      return new Promise((resolve) => {
        const row = html(`<form class="console-input"><input aria-label="${L("Réponse au programme", "Answer to the program")}" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="btn sm">${L("Envoyer", "Send")}</button></form>`);
        con.appendChild(row);
        const inp = $("input", row);
        if (isMobile()) setView("out");
        setTimeout(() => inp.focus(), 30);
        outBody.scrollTop = outBody.scrollHeight;
        row.addEventListener("submit", (e) => {
          e.preventDefault();
          const v = inp.value;
          row.remove();
          log(v + "\n", "in");
          resolve(v);
        });
      });
    }

    // Un projet SQL garde la base de la langue dans laquelle il a été créé, pour que ses requêtes marchent toujours.
    const sample = p.lang || "fr";
    function showSchema() {
      con.innerHTML = `<div class="schema"><b style="color:var(--text)">${L("Tables disponibles", "Available tables")}</b>${Codo.runtimes.SAMPLES[sample].schema.map((s) => `<span>${esc(s)}</span>`).join("")}<span class="sys">${L("Appuie sur Exécuter pour lancer ta requête.", "Press Run to execute your query.")}</span></div>`;
    }

    let running = false;
    let runCount = 0;
    async function run(silent) {
      if (p.type === "web") {
        outBody.innerHTML = "";
        const logs = html(`<div class="console" style="position:absolute;left:0;right:0;bottom:0;max-height:35%;overflow:auto;background:var(--surface);border-top:1px solid var(--line);padding:6px 10px" hidden></div>`);
        const f = Codo.runtimes.previewFrame(p.files, (text, level) => {
          logs.hidden = false;
          const s = document.createElement("span");
          if (level !== "log") s.className = level;
          s.textContent = text + "\n";
          logs.appendChild(s);
        });
        outBody.style.position = "relative";
        outBody.appendChild(f);
        outBody.appendChild(logs);
        if (!silent) {
          if (isMobile()) setView("out");
          state.noteRun();
        }
        return;
      }
      if (running) return;
      running = true;
      const rb = $("[data-run]", root);
      rb.disabled = true;
      if (isMobile()) setView("out");
      if (runCount++ > 0) log("\n");
      if (p.type === "sql") con.innerHTML = "";
      log(p.type === "python" ? "▶ python main.py\n" : p.type === "sql" ? "" : "▶ node script.js\n", "sys");
      const t0 = performance.now();
      const res = await Codo.runtimes.run(p.type, p.files.main, {
        onOut: (t, cls) => log(t, cls),
        onInput: ask,
        sample,
        onTable: (t) => {
          const w = html(`<div style="margin-bottom:10px"></div>`);
          w.innerHTML = Codo.runtimes.tableHtml(t) + `<span class="sys small">${Codo.plural(t.values.length, L("ligne", "row"), L("lignes", "rows"))}</span>`;
          con.appendChild(w);
        },
      });
      if (p.type !== "sql") log(`\n${res.ok ? L("Terminé en", "Finished in") : L("Arrêté en", "Stopped after")} ${Math.round(performance.now() - t0)} ms\n`, "sys");
      rb.disabled = false;
      running = false;
      state.noteRun();
    }

    mountEditor();
    if (p.type === "web") run(true);
    else if (p.type === "sql") showSchema();
    else log(L("Appuie sur Exécuter (ou Ctrl + Entrée) pour lancer ton programme.\n", "Press Run (or Ctrl + Enter) to start your program.\n"), "sys");

    $$("[data-file]", root).forEach((b) =>
      b.addEventListener("click", () => {
        file = b.dataset.file;
        $$("[data-file]", root).forEach((x) => x.classList.toggle("on", x === b));
        setView("code");
        mountEditor();
      })
    );
    $$("[data-view]", root).forEach((b) => b.addEventListener("click", () => setView(b.dataset.view)));
    $("[data-run]", root).addEventListener("click", () => run());
    const clr = $("[data-clear]", root);
    clr &&
      clr.addEventListener("click", () => {
        con.innerHTML = "";
        runCount = 0;
        if (p.type === "sql") showSchema();
      });
    $("#pj-name", root).addEventListener("change", (e) => {
      p.name = e.target.value.trim() || p.name;
      e.target.value = p.name;
      p.updated = Date.now();
      state.save();
    });
    $("[data-back]", root).addEventListener("click", () => {
      state.save();
      Codo.go("/code");
    });
    $("[data-del]", root).addEventListener("click", async () => {
      const ok = await Codo.confirmBox({ title: L("Supprimer ce projet ?", "Delete this project?"), text: L(`« ${p.name} » sera définitivement supprimé de cet appareil.`, `“${p.name}” will be permanently deleted from this device.`), ok: L("Supprimer", "Delete") });
      if (!ok) return;
      state.data.projects = projects().filter((x) => x !== p);
      state.save();
      toast(L("Projet supprimé", "Project deleted"), "trash");
      Codo.go("/code");
    });
    cleanup = () => {
      clearTimeout(saveT);
      clearTimeout(prevT);
      state.save();
      cleanup = null;
    };
  }

  Codo.playground = { listScreen, editorScreen, TYPES, EXAMPLES };
})();
