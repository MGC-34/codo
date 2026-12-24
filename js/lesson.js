/* Codo — lecteur de leçon : enchaîne les étapes (explications, QCM, code à trous,
   saisie, remise en ordre, défis de code), gère les vies et l'écran de fin. */
(function () {
  "use strict";
  const Codo = window.Codo;
  const { L, $, $$, esc, html, icon, md, inline, shuffle, sound, buzz, state, modal } = Codo;

  const BLANK = /⟦([\s\S]*?)⟧/g;
  const PH = (i) => String.fromCharCode(0xe000 + i);
  const LANG_LABEL = { python: "main.py", javascript: "script.js", html: "index.html", css: "style.css", sql: L("requete.sql", "query.sql") };
  const RUN = L("Exécuter", "Run");
  const RUN_LABEL = { html: L("Afficher", "Show"), css: L("Afficher", "Show") };
  const CONTINUE = L("Continuer", "Continue");
  const CHECK = L("Vérifier", "Check");
  const outLabel = (lang) => (lang === "html" || lang === "css" ? L("Aperçu", "Preview") : L("Sortie", "Output"));

  /* ---------- Blocs de code ---------- */
  // Remplace chaque ⟦réponse⟧ par un marqueur, colore, puis injecte le HTML des blancs.
  function codeWithBlanks(code, lang, blankHtml) {
    const answers = [];
    let i = 0;
    const plain = code.replace(BLANK, (_, a) => {
      answers.push(a.split("|"));
      return PH(i++);
    });
    let out = Codo.highlight(plain, lang);
    answers.forEach((a, k) => {
      out = out.replace(PH(k), blankHtml(k, a));
    });
    return { html: out, answers };
  }
  function fillAnswers(code, picks) {
    let i = 0;
    return code.replace(BLANK, (_, a) => (picks ? picks[i++] : a.split("|")[0]));
  }

  function codeBlock(code, lang, { file, runnable } = {}) {
    const el = html(`<div class="code">
      <div class="code-head"><span class="dots"><i></i><i></i><i></i></span><span class="file">${esc(file || LANG_LABEL[lang] || lang)}</span></div>
      <pre></pre></div>`);
    $("pre", el).innerHTML = Codo.highlight(code, lang);
    if (runnable) {
      const b = html(`<button class="run-btn" type="button">${icon("play")}${RUN_LABEL[lang] || RUN}</button>`);
      $(".code-head", el).appendChild(b);
    }
    return el;
  }

  // Affiche le résultat d'un extrait : sortie pré-calculée, aperçu web ou exécution réelle (SQL).
  async function showOutput(block, step, lang) {
    let out = $(".code-out", block);
    if (!out) {
      out = html(`<div class="code-out"><span class="lbl">${outLabel(lang)}</span><div class="res"></div></div>`);
      block.appendChild(out);
    }
    const res = $(".res", out);
    res.innerHTML = "";
    if (lang === "html" || lang === "css") {
      const files = lang === "html" ? { html: step.code, css: step.css || "" } : { html: step.html || "", css: step.code };
      const f = Codo.runtimes.previewFrame(files);
      f.style.height = (step.h || 170) + "px";
      res.appendChild(f);
      return;
    }
    if (step.out != null) {
      res.textContent = step.out;
      return;
    }
    res.innerHTML = '<span class="muted">' + L("Exécution…", "Running…") + "</span>";
    let text = "";
    const tables = [];
    await Codo.runtimes.run(lang, step.code, {
      onOut: (t, cls) => (text += cls === "err" ? t : cls === "sys" ? t : t),
      onTable: (t) => tables.push(t),
    });
    res.innerHTML = tables.map(Codo.runtimes.tableHtml).join("") + (text ? `<div>${esc(text)}</div>` : "");
  }

  /* ---------- Étapes ---------- */
  const STEPS = {};

  // Explication
  STEPS.learn = function (step, body, api) {
    const lang = step.lang || api.lang;
    body.appendChild(html(`<div class="prose">${md(step.md)}</div>`));
    const hasOut = step.code && (step.out != null || step.run || lang === "html" || lang === "css");
    let ran = !hasOut;
    if (step.code) {
      const block = codeBlock(step.code, lang, { runnable: hasOut, file: step.file });
      body.appendChild(block);
      const run = async () => {
        sound("tap");
        await showOutput(block, step, lang);
        if (!ran) {
          ran = true;
          api.setLabel(CONTINUE);
        }
      };
      const rb = $(".run-btn", block);
      rb && rb.addEventListener("click", run);
      api.onPrimary = () => (ran ? api.next() : run());
    }
    if (step.tip) body.appendChild(html(`<div class="tip">${icon("bulb")}<div>${inline(step.tip)}</div></div>`));
    api.setReady(true);
    api.setLabel(ran ? CONTINUE : RUN_LABEL[lang] || RUN);
    return { graded: false };
  };

  // Question à choix
  STEPS.choice = function (step, body, api) {
    const lang = step.lang || api.lang;
    body.appendChild(html(`<div class="step-kind">${icon("target")} Question</div>`));
    body.appendChild(html(`<div class="prompt">${inline(step.q)}</div>`));
    if (step.code) body.appendChild(codeBlock(step.code, lang));
    const order = step.keep ? step.options.map((_, i) => i) : shuffle(step.options.map((_, i) => i));
    const wrap = html(`<div class="opts" role="radiogroup"></div>`);
    let sel = -1;
    order.forEach((oi, k) => {
      const b = html(`<button class="opt ${step.mono ? "mono" : ""}" role="radio" aria-checked="false"><span class="key">${k + 1}</span><span class="txt"></span></button>`);
      $(".txt", b).innerHTML = step.mono ? esc(step.options[oi]) : inline(step.options[oi]);
      b.dataset.i = oi;
      b.addEventListener("click", () => pick(oi));
      wrap.appendChild(b);
    });
    function pick(oi) {
      sel = oi;
      sound("tap");
      $$(".opt", wrap).forEach((b) => {
        const on = +b.dataset.i === oi;
        b.classList.toggle("sel", on);
        b.setAttribute("aria-checked", on);
      });
      api.setReady(true);
    }
    body.appendChild(wrap);
    api.onKey = (e) => {
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= order.length) pick(order[n - 1]);
    };
    return {
      graded: true,
      check() {
        const ok = sel === step.answer;
        $$(".opt", wrap).forEach((b) => {
          const i = +b.dataset.i;
          b.classList.remove("sel");
          if (i === step.answer) b.classList.add("right");
          else if (i === sel) b.classList.add("wrong");
        });
        return { ok, answer: step.options[step.answer], mono: step.mono };
      },
    };
  };

  // Code à trous avec jetons
  STEPS.fill = function (step, body, api) {
    const lang = step.lang || api.lang;
    body.appendChild(html(`<div class="step-kind">${icon("code")} ${L("Complète le code", "Complete the code")}</div>`));
    body.appendChild(html(`<div class="prompt">${inline(step.q)}</div>`));
    const block = codeBlock("", lang);
    block.classList.add("wrap");
    const { html: codeHtml, answers } = codeWithBlanks(step.code, lang, (k, a) => `<button class="slot" type="button" data-k="${k}" style="--w:${Math.max(...a.map((x) => x.length))}"></button>`);
    $("pre", block).innerHTML = codeHtml;
    body.appendChild(block);
    const tokens = shuffle(answers.map((a) => a[0]).concat(step.extra || []));
    const bank = html(`<div class="tokens"></div>`);
    const filled = answers.map(() => null); // index du jeton
    tokens.forEach((t, ti) => {
      const b = html(`<button class="tok" type="button"></button>`);
      b.textContent = t;
      b.addEventListener("click", () => {
        const k = filled.indexOf(null);
        if (k < 0) return;
        sound("tap");
        filled[k] = ti;
        b.classList.add("used");
        sync();
      });
      bank.appendChild(b);
    });
    $$(".slot", block).forEach((s) =>
      s.addEventListener("click", () => {
        const k = +s.dataset.k;
        if (filled[k] == null) return;
        bank.children[filled[k]].classList.remove("used");
        filled[k] = null;
        sync();
      })
    );
    function sync() {
      $$(".slot", block).forEach((s) => {
        const k = +s.dataset.k;
        s.textContent = filled[k] == null ? "" : tokens[filled[k]];
        s.classList.toggle("filled", filled[k] != null);
      });
      const first = filled.indexOf(null);
      $$(".slot", block).forEach((s) => s.classList.toggle("active", +s.dataset.k === first));
      api.setReady(first < 0);
    }
    body.appendChild(bank);
    sync();
    return {
      graded: true,
      check() {
        let ok = true;
        $$(".slot", block).forEach((s) => {
          const k = +s.dataset.k;
          const good = answers[k].includes(tokens[filled[k]]);
          ok = ok && good;
          s.classList.remove("filled", "active");
          s.classList.add(good ? "right" : "wrong");
        });
        return { ok, answer: fillAnswers(step.code), code: true };
      },
    };
  };

  // Saisie libre dans les blancs
  STEPS.type = function (step, body, api) {
    const lang = step.lang || api.lang;
    body.appendChild(html(`<div class="step-kind">${icon("edit")} ${L("Écris la réponse", "Type the answer")}</div>`));
    body.appendChild(html(`<div class="prompt">${inline(step.q)}</div>`));
    const block = codeBlock("", lang);
    block.classList.add("wrap");
    const { html: codeHtml, answers } = codeWithBlanks(step.code, lang, (k, a) => `<input class="blank-input" data-k="${k}" style="--w:${Math.max(...a.map((x) => x.length))}" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" aria-label="${L("Blanc", "Blank")} ${k + 1}">`);
    $("pre", block).innerHTML = codeHtml;
    body.appendChild(block);
    const inputs = $$(".blank-input", block);
    const norm = (s) => {
      let v = String(s).replace(/\s+/g, "").replace(/'/g, '"');
      return step.ci ? v.toLowerCase() : v;
    };
    inputs.forEach((inp, k) => {
      inp.addEventListener("input", () => api.setReady(inputs.every((x) => x.value.trim())));
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          if (k < inputs.length - 1 && !inputs[k + 1].value) inputs[k + 1].focus();
          else api.primary();
        }
      });
    });
    setTimeout(() => inputs[0] && inputs[0].focus({ preventScroll: true }), 250);
    if (step.hint) body.appendChild(html(`<div class="tip">${icon("bulb")}<div>${inline(step.hint)}</div></div>`));
    return {
      graded: true,
      check() {
        let ok = true;
        inputs.forEach((inp, k) => {
          const good = answers[k].some((a) => norm(a) === norm(inp.value));
          ok = ok && good;
          inp.classList.add(good ? "right" : "wrong");
          inp.readOnly = true;
        });
        return { ok, answer: fillAnswers(step.code), code: true };
      },
    };
  };

  // Remise en ordre des lignes
  STEPS.order = function (step, body, api) {
    const lang = step.lang || api.lang;
    body.appendChild(html(`<div class="step-kind">${icon("refresh")} ${L("Remets dans l'ordre", "Put in order")}</div>`));
    body.appendChild(html(`<div class="prompt">${inline(step.q)}</div>`));
    const lines = step.lines;
    let order;
    do order = shuffle(lines.map((_, i) => i));
    while (lines.length > 1 && order.every((v, i) => lines[v] === lines[i]));
    const answer = html(`<div class="order-zone answer" data-empty="${L("Touche les lignes dans le bon ordre", "Tap the lines in the right order")}"></div>`);
    const bank = html(`<div class="order-zone"></div>`);
    const picked = [];
    function chip(i) {
      const b = html(`<button class="line-chip" type="button"></button>`);
      b.innerHTML = Codo.highlight(lines[i], lang) || "&nbsp;";
      b.dataset.i = i;
      return b;
    }
    function render() {
      answer.innerHTML = "";
      bank.innerHTML = "";
      picked.forEach((i, pos) => {
        const c = chip(i);
        c.addEventListener("click", () => {
          picked.splice(pos, 1);
          sound("tap");
          render();
        });
        answer.appendChild(c);
      });
      order.forEach((i) => {
        if (picked.includes(i)) return;
        const c = chip(i);
        c.addEventListener("click", () => {
          picked.push(i);
          sound("tap");
          render();
        });
        bank.appendChild(c);
      });
      api.setReady(picked.length === lines.length);
    }
    body.appendChild(answer);
    body.appendChild(bank);
    render();
    return {
      graded: true,
      check() {
        const ok = picked.every((i, pos) => lines[i] === lines[pos]);
        answer.classList.add(ok ? "right" : "wrong");
        return { ok, answer: lines.join("\n"), code: true };
      },
    };
  };

  // Défi : écrire et exécuter du vrai code
  function sameOutput(a, b) {
    const n = (s) => String(s).replace(/\r/g, "").split("\n").map((l) => l.replace(/\s+$/, "")).join("\n").trim();
    return n(a) === n(b);
  }
  function sameTables(user, sol, ordered) {
    const rows = (ts) => (ts[0] ? ts[0].values.map((r) => JSON.stringify(r.map((v) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v)))) : []);
    const a = rows(user);
    const b = rows(sol);
    if (!ordered) {
      a.sort();
      b.sort();
    }
    return a.length === b.length && a.every((r, i) => r === b[i]);
  }

  STEPS.code = function (step, body, api) {
    const lang = step.lang || api.lang;
    body.appendChild(html(`<div class="step-kind challenge">${icon("bolt")} ${L("Défi de code", "Code challenge")}</div>`));
    body.appendChild(html(`<div class="prose">${md(step.md)}</div>`));
    const wrap = html(`<div class="code"><div class="code-head"><span class="dots"><i></i><i></i><i></i></span><span class="file">${esc(LANG_LABEL[lang])}</span></div></div>`);
    const runBtn = html(`<button class="run-btn" type="button">${icon("play")}${RUN_LABEL[lang] || RUN}</button>`);
    $(".code-head", wrap).appendChild(runBtn);
    const ed = Codo.editor({ value: step.start || "", lang, inline: true, onRun: () => runIt() });
    ed.el.querySelector(".editor").style.border = "0";
    ed.el.querySelector(".editor").style.borderRadius = "0";
    wrap.appendChild(ed.el);
    const out = html(`<div class="code-out" hidden><span class="lbl">${outLabel(lang)}</span><div class="res console"></div></div>`);
    wrap.appendChild(out);
    body.appendChild(wrap);
    if (step.hint) body.appendChild(html(`<div class="tip">${icon("bulb")}<div>${inline(step.hint)}</div></div>`));
    api.setReady(true);
    api.setLabel(CHECK);

    let running = false;
    async function runIt() {
      if (running) return null;
      running = true;
      runBtn.disabled = true;
      out.hidden = false;
      const res = $(".res", out);
      res.innerHTML = "";
      let result;
      if (lang === "html" || lang === "css") {
        const files = lang === "html" ? { html: ed.value, css: step.css || "" } : { html: step.html || "", css: ed.value };
        const f = Codo.runtimes.previewFrame(files);
        f.style.height = (step.h || 180) + "px";
        res.appendChild(f);
        result = { ok: true, out: "", tables: [] };
      } else {
        res.innerHTML = '<span class="sys">' + L("Exécution…", "Running…") + "</span>";
        result = await Codo.runtimes.capture(lang, ed.value, step.stdin || []);
        res.innerHTML = "";
        result.tables.forEach((t) => res.insertAdjacentHTML("beforeend", Codo.runtimes.tableHtml(t)));
        if (result.out) res.insertAdjacentHTML("beforeend", `<div>${esc(result.out)}</div>`);
        if (result.err) res.insertAdjacentHTML("beforeend", `<div class="err">${esc(result.err)}</div>`);
        if (!result.out && !result.err && !result.tables.length) res.innerHTML = '<span class="sys">' + L("(aucune sortie)", "(no output)") + "</span>";
      }
      runBtn.disabled = false;
      running = false;
      return result;
    }
    runBtn.addEventListener("click", () => {
      sound("tap");
      runIt();
    });

    let expected = null;
    async function expectedResult() {
      if (expected) return expected;
      if (step.expect != null) expected = { out: step.expect, tables: [] };
      else if (step.solution && lang !== "html" && lang !== "css") expected = await Codo.runtimes.capture(lang, step.solution, step.stdin || []);
      else expected = { out: "", tables: [] };
      return expected;
    }

    return {
      graded: true,
      challenge: true,
      async check() {
        const r = await runIt();
        if (!r) return { ok: false, busy: true }; // déjà en cours d'exécution
        const src = ed.value;
        const problems = [];
        (step.tests || []).forEach((t) => {
          const re = t.re instanceof RegExp ? t.re : new RegExp(t.re);
          if (!re.test(src)) problems.push(t.msg);
        });
        if (step.dom) {
          const doc = new DOMParser().parseFromString(lang === "html" ? src : step.html || "", "text/html");
          step.dom.forEach((t) => {
            if (!doc.querySelector(t.sel)) problems.push(t.msg);
          });
        }
        if (lang !== "html" && lang !== "css") {
          if (r.err) problems.unshift(L("Ton code produit une erreur. Lis le message dans la sortie.", "Your code causes an error. Read the message in the output."));
          else {
            const exp = await expectedResult();
            if (step.free) {
              if (!r.out.trim() && !r.tables.length) problems.push(L("Ton programme n'affiche rien pour l'instant.", "Your program doesn't display anything yet."));
            } else if (lang === "sql") {
              if (!sameTables(r.tables, exp.tables, step.ordered != null ? step.ordered : /order\s+by/i.test(step.solution || ""))) problems.push(L("Le résultat ne correspond pas encore à ce qui est demandé.", "The result doesn't match what was asked yet."));
            } else if (!sameOutput(r.out, exp.out)) {
              problems.push(`${L("Sortie attendue :", "Expected output:")}\n${String(exp.out).trim() || L("(rien)", "(nothing)")}`);
            }
          }
        }
        const ok = problems.length === 0;
        return { ok, retry: !ok, msg: problems.join("\n"), solution: step.solution };
      },
      showSolution() {
        if (step.solution != null) ed.value = step.solution;
      },
    };
  };

  /* ---------- Lecteur ---------- */
  function open(lesson, { onExit }) {
    const course = Codo.courses.byId[lesson.course];
    const review = state.isDone(lesson);
    const steps = lesson.steps;
    const queue = steps.map((_, i) => i);
    const missed = new Set();
    let completed = 0;
    let mistakes = 0;
    const t0 = Date.now();
    let ctrl = null;
    let phase = "answer"; // answer | feedback | done

    const root = html(`<div class="player" style="--course:${course.color};--course-ink:${course.ink}">
      <div class="player-head">
        <button class="icon-btn close" aria-label="${L("Quitter la leçon", "Leave the lesson")}">${icon("x")}</button>
        <div class="bar" role="progressbar" aria-label="${L("Progression de la leçon", "Lesson progress")}"><i></i></div>
        <div class="stat heart">${icon("heart")}<span class="hv"></span></div>
      </div>
      <div class="player-body"><div class="player-body-in"></div></div>
      <div class="player-foot"><div class="player-foot-in"><button class="btn block primary">${CHECK}</button></div></div>
    </div>`);
    document.body.appendChild(root);
    document.body.style.overflow = "hidden";
    const bodyIn = $(".player-body-in", root);
    const foot = $(".player-foot", root);
    const bar = $(".bar > i", root);

    function heartsUi() {
      $(".hv", root).textContent = review ? "∞" : state.hearts();
    }
    heartsUi();

    const api = {
      lang: course.lang,
      onPrimary: null,
      onKey: null,
      setReady(v) {
        const b = $(".primary", foot);
        if (b && phase === "answer") b.disabled = !v;
      },
      setLabel(t) {
        const b = $(".primary", foot);
        if (b && phase === "answer") b.textContent = t;
      },
      next() {
        advance(true);
      },
      primary() {
        const b = $(".primary", foot);
        if (b && !b.disabled) b.click();
      },
    };

    function resetFoot(label = CHECK) {
      foot.className = "player-foot";
      foot.innerHTML = `<div class="player-foot-in"><button class="btn block primary" disabled>${label}</button></div>`;
      $(".primary", foot).addEventListener("click", onPrimary);
    }

    function showStep() {
      phase = "answer";
      const step = steps[queue[0]];
      Codo.lesson.currentStep = step;
      bodyIn.innerHTML = "";
      bodyIn.classList.remove("locked-ui");
      bodyIn.style.animation = "none";
      void bodyIn.offsetWidth;
      bodyIn.style.animation = "";
      $(".player-body", root).scrollTop = 0;
      resetFoot();
      api.onPrimary = null;
      api.onKey = null;
      ctrl = (STEPS[step.t] || STEPS.learn)(step, bodyIn, api) || {};
      bar.style.width = (completed / steps.length) * 100 + "%";
    }

    async function onPrimary() {
      if (phase === "feedback") return;
      if (api.onPrimary && phase === "answer" && !ctrl.graded) return api.onPrimary();
      if (!ctrl.graded) return advance(true);
      const b = $(".primary", foot);
      b.disabled = true;
      const r = await ctrl.check();
      root.querySelector(".player-body-in").classList.add("locked-ui");
      if (ctrl.challenge && !r.ok) {
        root.querySelector(".player-body-in").classList.remove("locked-ui");
        if (r.busy) {
          b.disabled = false;
          return;
        }
        if (!missed.has(queue[0])) {
          missed.add(queue[0]);
          mistakes++;
        }
        state.recordAnswer(false);
        sound("bad");
        buzz(60);
        feedback(false, r, true);
        return;
      }
      state.recordAnswer(r.ok);
      if (r.ok) {
        sound("good");
        buzz(15);
      } else {
        sound("bad");
        buzz([40, 50, 40]);
        if (!missed.has(queue[0])) {
          missed.add(queue[0]);
          mistakes++;
        }
        if (!review) state.loseHeart();
        heartsUi();
      }
      feedback(r.ok, r, false);
    }

    const PRAISE = L(
      ["Bien joué !", "Excellent !", "Parfait !", "Bravo !", "Exactement !", "Tu gères !"],
      ["Well done!", "Excellent!", "Perfect!", "Great job!", "Exactly!", "You nailed it!"]
    );
    function feedback(ok, r, challengeRetry) {
      phase = "feedback";
      foot.className = `player-foot sheet ${ok ? "good" : "bad"}`;
      let detail = "";
      if (!ok && challengeRetry) {
        detail = r.msg ? `<div class="answer">${esc(r.msg)}</div>` : "";
      } else if (!ok) {
        detail = `<div class="explain">${L("Bonne réponse :", "Correct answer:")}</div><div class="answer">${r.code || r.mono ? esc(r.answer) : inline(r.answer)}</div>`;
      }
      const step = steps[queue[0]];
      const explain = step.explain ? `<div class="explain">${inline(step.explain)}</div>` : "";
      foot.innerHTML = `<div class="sheet-in" role="status" aria-live="polite">
        <div class="sheet-title"><span class="badge">${icon(ok ? "check" : "x")}</span>${ok ? PRAISE[Math.floor(Math.random() * PRAISE.length)] : challengeRetry ? L("Pas encore…", "Not yet…") : L("Pas tout à fait", "Not quite")}</div>
        ${detail}${ok || !challengeRetry ? explain : ""}
        <div class="row">${challengeRetry && r.solution != null ? `<button class="btn ghost sol">${L("Voir la solution", "Show the solution")}</button>` : ""}<button class="btn block ${ok ? "good" : "bad"} cont">${challengeRetry ? L("Réessayer", "Try again") : CONTINUE}</button></div>
      </div>`;
      const cont = $(".cont", foot);
      cont.focus({ preventScroll: true });
      cont.addEventListener("click", () => {
        if (challengeRetry) {
          phase = "answer";
          resetFoot();
          api.setReady(true);
          return;
        }
        advance(ok);
      });
      const sol = $(".sol", foot);
      sol &&
        sol.addEventListener("click", () => {
          ctrl.showSolution && ctrl.showSolution();
          phase = "answer";
          resetFoot();
          api.setReady(true);
        });
    }

    function advance(ok) {
      const cur = queue.shift();
      if (ok) completed++;
      else queue.push(cur); // on revoit la question en fin de leçon
      if (!review && !ok && state.hearts() <= 0) return outOfHearts();
      if (!queue.length) return finish();
      showStep();
    }

    function outOfHearts() {
      const canRefill = state.data.gems >= state.REFILL_COST;
      const wait = Math.ceil(state.nextHeartIn() / 60000);
      modal({
        dismissable: false,
        art: `<div class="stat heart" style="font-size:3rem">${icon("heart")}</div>`,
        title: L("Plus de vies !", "Out of hearts!"),
        text: L(
          `Une vie revient toutes les 30 minutes (prochaine dans ${wait} min). Tu peux aussi réviser une leçon terminée pour en regagner une.`,
          `You get one heart back every 30 minutes (next one in ${wait} min). You can also review a completed lesson to earn one back.`
        ),
        actions: [
          canRefill
            ? { label: L(`Recharger · ${state.REFILL_COST} gemmes`, `Refill · ${state.REFILL_COST} gems`), cls: "", onClick: () => (state.refillHearts(), heartsUi(), showStep()) }
            : { label: L(`Il te faut ${state.REFILL_COST} gemmes pour recharger`, `You need ${state.REFILL_COST} gems to refill`), cls: "is-disabled", keepOpen: true, onClick: () => {} },
          { label: L("Quitter la leçon", "Leave the lesson"), cls: "ghost", onClick: () => close(null) },
        ],
      });
    }

    function close(result) {
      document.removeEventListener("keydown", onKey);
      root.remove();
      document.body.style.overflow = "";
      onExit && onExit(result);
    }

    function finish() {
      phase = "done";
      bar.style.width = "100%";
      const graded = steps.filter((s) => s.t !== "learn").length;
      const acc = graded ? Math.round(((graded - missed.size) / graded) * 100) : 100;
      const res = state.completeLesson(lesson, { mistakes, review });
      sound("finish");
      setTimeout(Codo.confetti, 150);
      const extras = [];
      if (res.streakUp) extras.push([icon("flame"), L(`Série de ${Codo.plural(res.streak, "jour", "jours")} !`, `${res.streak}-day streak!`), "var(--flame)"]);
      if (res.goalReached) extras.push([icon("target"), L("Objectif du jour atteint · +15 gemmes", "Daily goal reached · +15 gems"), "var(--xp)"]);
      if (res.heartBonus) extras.push([icon("heart"), L("Révision terminée · +1 vie", "Review complete · +1 heart"), "var(--heart)"]);
      if (res.chapterDone) extras.push([icon("path"), `${L("Chapitre terminé :", "Chapter complete:")} ${esc(res.chapterDone.title)}`, course.color]);
      if (res.courseDone) extras.push([icon("award"), L(`Cours ${esc(course.title)} terminé ! Ton certificat t'attend.`, `${esc(course.title)} course complete! Your certificate is waiting for you.`), "var(--xp)"]);
      res.achievements.forEach((a) => extras.push([icon(a.icon), `${L("Succès débloqué :", "Achievement unlocked:")} ${esc(a.title)}`, a.color]));
      $(".player-body", root).remove();
      foot.remove();
      $(".player-head", root).style.visibility = "hidden";
      const fin = html(`<div class="finish">
        <svg class="trophy-art" viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="56" fill="var(--surface-2)"/>
          <path d="M38 26h44v22a22 22 0 0 1-44 0V26Z" fill="var(--xp)"/>
          <path d="M38 32H26v6a14 14 0 0 0 14 14M82 32h12v6a14 14 0 0 1-14 14" fill="none" stroke="var(--xp)" stroke-width="6" stroke-linecap="round"/>
          <rect x="54" y="68" width="12" height="14" fill="var(--xp)"/>
          <rect x="40" y="82" width="40" height="12" rx="4" fill="var(--flame)"/>
          <path d="m60 34 3.6 7.4 8.1 1.2-5.9 5.7 1.4 8-7.2-3.8-7.2 3.8 1.4-8-5.9-5.7 8.1-1.2L60 34Z" fill="#fff"/>
        </svg>
        <div class="stack" style="gap:6px"><h1>${review ? L("Révision terminée !", "Review complete!") : res.perfect ? L("Leçon parfaite !", "Perfect lesson!") : L("Leçon terminée !", "Lesson complete!")}</h1><p class="muted">${esc(lesson.title)}</p></div>
        <div class="tiles">
          <div class="tile" style="--tc:var(--xp)"><div class="tl">${L("XP gagnés", "XP earned")}</div><div class="tv">${icon("bolt")}${res.xp}</div></div>
          <div class="tile" style="--tc:var(--good)"><div class="tl">${L("Précision", "Accuracy")}</div><div class="tv">${icon("target")}${acc}%</div></div>
          <div class="tile" style="--tc:var(--gem)"><div class="tl">${L("Durée", "Time")}</div><div class="tv">${Codo.fmtDuration(Date.now() - t0)}</div></div>
        </div>
        <div class="unlocks">
          <div class="unlock" style="color:var(--gem)">${icon("gem")}<span style="font-weight:800">+${res.gems} ${L("gemmes", "gems")}</span></div>
          ${extras.map(([ic, txt, col]) => `<div class="unlock" style="color:${col}">${ic}<span style="color:var(--text);font-weight:700">${txt}</span></div>`).join("")}
        </div>
        <button class="btn block" style="max-width:460px">${CONTINUE}</button>
      </div>`);
      root.appendChild(fin);
      const b = $(".btn", fin);
      b.focus();
      b.addEventListener("click", () => close(res));
    }

    function onKey(e) {
      if (phase === "done") return;
      const typing = e.target && (e.target.tagName === "TEXTAREA" || e.target.tagName === "INPUT");
      if (e.key === "Escape") return askQuit();
      if (e.key === "Enter" && !typing && !document.querySelector(".modal-back")) {
        if (e.target && e.target.closest && e.target.closest(".btn, .run-btn, .icon-btn")) return;
        e.preventDefault();
        if (phase === "feedback") $(".cont", foot) && $(".cont", foot).click();
        else api.primary();
        return;
      }
      if (!typing && phase === "answer" && api.onKey) api.onKey(e);
    }
    document.addEventListener("keydown", onKey);

    function askQuit() {
      if (document.querySelector(".modal-back")) return;
      modal({
        title: L("Quitter la leçon ?", "Leave the lesson?"),
        text: L("Ta progression dans cette leçon sera perdue.", "Your progress in this lesson will be lost."),
        actions: [
          { label: L("Continuer la leçon", "Keep learning"), onClick: () => {} },
          { label: L("Quitter", "Leave"), cls: "ghost", onClick: () => close(null) },
        ],
      });
    }
    $(".close", root).addEventListener("click", askQuit);

    showStep();
  }

  Codo.lesson = { open, STEPS, fillAnswers };
})();
