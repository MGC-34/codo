/* Codo — application : navigation, parcours d'apprentissage, choix du cours,
   ligue, profil, certificat et accueil des nouveaux venus. */
(function () {
  "use strict";
  const Codo = window.Codo;
  const { $, $$, esc, html, icon, LOGO, inline, state, courses, modal, toast, sound, plural, dayKey, addDays } = Codo;

  const app = document.getElementById("app");
  const nf = (n) => Number(n).toLocaleString("fr-FR");
  const hostTheme = document.documentElement.getAttribute("data-theme");

  /* ---------- Thème ---------- */
  function applyTheme() {
    const t = state.data.settings.theme;
    const root = document.documentElement;
    if (t === "dark" || t === "light") root.setAttribute("data-theme", t);
    else if (hostTheme) root.setAttribute("data-theme", hostTheme);
    else root.removeAttribute("data-theme");
  }

  /* ---------- Navigation ---------- */
  let current = null;
  function go(path) {
    current = path;
    try {
      if (location.hash !== "#" + path) history.pushState(null, "", "#" + path);
    } catch (e) {}
    render();
  }
  window.addEventListener("popstate", () => {
    const h = location.hash.slice(1) || "/learn";
    if (h !== current) {
      current = h;
      render();
    }
  });
  window.addEventListener("hashchange", () => {
    const h = location.hash.slice(1) || "/learn";
    if (h !== current) {
      current = h;
      render();
    }
  });
  Codo.go = go;

  function courseStyle(c) {
    return `--course:${c.color};--course-ink:${c.ink};--course-text:${c.text || c.color}`;
  }
  function badge(c, cls = "") {
    return `<span class="course-badge ${cls}" style="${courseStyle(c)}">${esc(c.badge)}</span>`;
  }

  /* ---------- Coquille ---------- */
  const TABS = [
    ["/learn", "path", "Apprendre"],
    ["/code", "code", "Coder"],
    ["/league", "trophy", "Ligue"],
    ["/profile", "user", "Profil"],
  ];
  function shell(active, topbarInner, mainCls = "") {
    app.innerHTML = `<div class="shell">
      <nav class="tabbar" aria-label="Navigation principale"><div class="tabbar-in">
        <div class="brand">${LOGO}<span>Codo</span></div>
        ${TABS.map(([p, ic, label]) => `<a class="tab ${active === p ? "on" : ""}" href="#${p}" data-go="${p}" ${active === p ? 'aria-current="page"' : ""}>${icon(ic)}<span>${label}</span></a>`).join("")}
      </div></nav>
      <div class="content-col">
        <header class="topbar"><div class="topbar-in">${topbarInner}</div></header>
        <main class="main ${mainCls}" id="main"></main>
      </div>
    </div>`;
    $$("[data-go]", app).forEach((a) =>
      a.addEventListener("click", (e) => {
        e.preventDefault();
        go(a.dataset.go);
      })
    );
    bindStats();
    return $("#main", app);
  }
  function statsHtml() {
    const streak = state.streakNow();
    return `<div class="stats">
      <button class="stat flame ${state.activeToday() ? "" : "off"}" data-stat="streak" aria-label="Série : ${streak} jours">${icon("flame")}<span>${streak}</span></button>
      <button class="stat gem" data-stat="gems" aria-label="${state.data.gems} gemmes">${icon("gem")}<span>${nf(state.data.gems)}</span></button>
      <button class="stat heart" data-stat="hearts" aria-label="${state.hearts()} vies">${icon("heart")}<span>${state.hearts()}</span></button>
    </div>`;
  }
  function bindStats() {
    $$("[data-stat]", app).forEach((b) => b.addEventListener("click", () => statModal(b.dataset.stat)));
  }
  function statModal(kind) {
    if (kind === "streak") {
      const today = dayKey();
      const days = [];
      for (let i = 6; i >= 0; i--) days.push(addDays(today, -i));
      const row = days
        .map((k) => {
          const on = (state.data.days[k] || 0) > 0;
          const dt = new Date(k + "T12:00:00");
          return `<div style="display:grid;justify-items:center;gap:4px;color:${on ? "var(--flame)" : "var(--faint)"}">${icon("flame")}<span class="small" style="color:var(--muted);font-weight:700">${Codo.DAYS_SHORT[dt.getDay()]}</span></div>`;
        })
        .join("");
      const s = state.streakNow();
      modal({
        art: `<div style="color:var(--flame);font-size:3.4rem;line-height:1">${icon("flame")}</div>`,
        title: s ? `Série de ${plural(s, "jour", "jours")}` : "Lance ta série !",
        text: state.activeToday() ? "Tu as déjà pratiqué aujourd'hui. Reviens demain pour prolonger ta série." : "Termine une leçon aujourd'hui pour " + (s ? "prolonger" : "démarrer") + " ta série.",
        body: `<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px">${row}</div><p class="small">Record : ${plural(state.data.bestStreak, "jour", "jours")}</p>`,
        actions: [{ label: "Compris" }],
      });
    } else if (kind === "hearts") {
      const h = state.hearts();
      const wait = Math.ceil(state.nextHeartIn() / 60000);
      const canRefill = h < state.MAX_HEARTS && state.data.gems >= state.REFILL_COST;
      modal({
        art: `<div style="color:var(--heart);display:flex;gap:4px;font-size:1.8rem">${Array.from({ length: state.MAX_HEARTS }, (_, i) => `<span style="opacity:${i < h ? 1 : 0.2}">${icon("heart")}</span>`).join("")}</div>`,
        title: `${plural(h, "vie", "vies")} sur ${state.MAX_HEARTS}`,
        text: h < state.MAX_HEARTS ? `Chaque erreur coûte une vie. La prochaine revient dans ${wait} min. Réviser une leçon terminée en rend une.` : "Chaque erreur coûte une vie. Les révisions ne consomment pas de vies.",
        actions: [
          ...(canRefill ? [{ label: `Recharger · ${state.REFILL_COST} gemmes`, onClick: () => (state.refillHearts(), toast("Vies rechargées", "heart"), render()) }] : []),
          { label: "Fermer", cls: canRefill ? "ghost" : "" },
        ],
      });
    } else {
      modal({
        art: `<div style="color:var(--gem);font-size:3.2rem;line-height:1">${icon("gem")}</div>`,
        title: `${nf(state.data.gems)} gemmes`,
        text: "Tu gagnes des gemmes en terminant des leçons (bonus pour une leçon sans faute et pour l'objectif du jour). Elles servent à recharger tes vies.",
        actions: [{ label: "Compris" }],
      });
    }
  }

  /* ---------- Parcours ---------- */
  const OFFSETS = [0, 46, 70, 46, 0, -46, -70, -46];
  function learnScreen() {
    const c = courses.byId[state.data.course] || courses.list[0];
    const main = shell(
      "/learn",
      `<button class="course-chip" data-go-courses aria-label="Changer de cours">${badge(c)}<span class="name">${esc(c.title)}</span>${icon("chevDown")}</button>${statsHtml()}`
    );
    $("[data-go-courses]", app).addEventListener("click", () => go("/courses"));
    const xpToday = state.xpToday();
    const goal = state.data.dailyGoal;
    const pct = Math.min(100, Math.round((xpToday / goal) * 100));
    const prog = state.courseProgress(c);
    const next = state.nextLesson(c);
    main.style.cssText = courseStyle(c);
    main.innerHTML = `
      <section class="card goal-card" aria-label="Objectif du jour">
        <div class="ring" style="--p:${pct}">${icon("bolt")}</div>
        <div class="stack" style="gap:6px;min-width:0">
          <div class="row" style="justify-content:space-between"><b>Objectif du jour</b><span class="muted small tnum">${xpToday} / ${goal} XP</span></div>
          <div class="bar xp"><i style="width:${pct}%"></i></div>
          <span class="small muted">${pct >= 100 ? "Objectif atteint, bravo ! Tout XP en plus compte pour ta ligue." : next ? `Prochaine leçon : ${esc(next.title)}` : "Cours terminé : révise ou essaie un autre cours."}</span>
        </div>
      </section>
      <div class="row" style="margin-top:18px;gap:12px">
        <div class="stack" style="gap:6px;flex:1">
          <div class="row" style="justify-content:space-between"><span class="eyebrow">${esc(c.title)} · ${esc(c.level)}</span><span class="small muted tnum">${prog.done}/${prog.total} leçons</span></div>
          <div class="bar course" style="height:8px"><i style="width:${prog.pct}%"></i></div>
        </div>
      </div>
      <div id="units"></div>`;
    const units = $("#units", main);
    let n = 0;
    c.chapters.forEach((ch, ci) => {
      const done = ch.lessons.filter((l) => state.isDone(l)).length;
      const u = html(`<section class="unit" aria-label="Chapitre ${ci + 1}">
        <div class="unit-banner"><span class="eyebrow">Chapitre ${ci + 1}</span><span class="count">${done}/${ch.lessons.length}</span><h2>${esc(ch.title)}</h2><p>${esc(ch.desc || "")}</p></div>
        <div class="path"></div></section>`);
      const path = $(".path", u);
      ch.lessons.forEach((l, li) => {
        const isDone = state.isDone(l);
        const unlocked = state.isUnlocked(l);
        const isCurrent = next === l;
        const cls = isDone ? "done" : isCurrent ? "current" : unlocked ? "current" : "locked";
        const ic = isDone ? "check" : isCurrent ? "star" : unlocked ? "star" : "lock";
        const w = html(`<div class="node-wrap ${isCurrent ? "current-wrap" : ""}" style="--x:${OFFSETS[n % OFFSETS.length]}px">
          ${isCurrent ? `<span class="start-bubble">${state.data.done && Object.keys(state.data.done).length ? "CONTINUER" : "COMMENCER"}</span>` : ""}
          <button class="node ${cls}" aria-label="${esc(l.title)}${isDone ? " (terminée)" : unlocked ? "" : " (verrouillée)"}">${icon(ic)}</button>
          <span class="node-label">${esc(l.title)}</span></div>`);
        $(".node", w).addEventListener("click", (e) => {
          e.stopPropagation();
          lessonPopover(c, ch, l, li);
        });
        path.appendChild(w);
        n++;
      });
      units.appendChild(u);
    });
    // Trophée final → certificat
    const finished = prog.done === prog.total;
    const tw = html(`<div class="path"><div class="node-wrap"><button class="node trophy ${finished ? "done" : "locked"}" aria-label="Certificat du cours">${icon(finished ? "trophy" : "lock")}</button><span class="node-label">${finished ? "Ton certificat" : "Certificat de fin de cours"}</span></div></div>`);
    $(".node", tw).addEventListener("click", () => (finished ? go("/cert/" + c.id) : toast("Termine toutes les leçons pour obtenir ton certificat", "award")));
    units.appendChild(tw);

    const cur = $(".current-wrap", main);
    if (cur && Codo.__scrollToCurrent) {
      Codo.__scrollToCurrent = false;
      setTimeout(() => cur.scrollIntoView({ block: "center", behavior: "smooth" }), 80);
    }
  }

  let closePop = null;
  function lessonPopover(c, ch, l, li) {
    closePop && closePop();
    const isDone = state.isDone(l);
    const unlocked = state.isUnlocked(l);
    const graded = l.steps.filter((s) => s.t !== "learn").length;
    const challenge = l.steps.some((s) => s.t === "code");
    const pop = html(`<div class="popover" style="${courseStyle(c)}" role="dialog" aria-label="${esc(l.title)}">
      <div class="stack" style="gap:12px">
        <div><span class="eyebrow" style="color:inherit;opacity:.8">Chapitre ${ch.index + 1} · Leçon ${li + 1} sur ${ch.lessons.length}</span>
        <h3 style="font-size:1.3rem;margin-top:4px">${esc(l.title)}</h3>
        <p class="small" style="opacity:.88;margin-top:4px">${esc(l.desc || "")}</p>
        <p class="small" style="opacity:.75;margin-top:6px">${plural(l.steps.length, "étape", "étapes")} · ${plural(graded, "exercice", "exercices")}${challenge ? " · défi de code" : ""}</p></div>
        ${unlocked ? `<button class="btn block">${isDone ? "Réviser · +5 XP" : "Commencer · +10 XP"}</button>` : `<p class="small" style="font-weight:700">${icon("lock")} Termine la leçon précédente pour débloquer celle-ci.</p>`}
      </div></div>`);
    document.body.appendChild(pop);
    const off = (e) => {
      if (!pop.contains(e.target)) closePop();
    };
    const esc_ = (e) => e.key === "Escape" && closePop();
    closePop = () => {
      pop.remove();
      document.removeEventListener("click", off);
      document.removeEventListener("keydown", esc_);
      closePop = null;
    };
    setTimeout(() => document.addEventListener("click", off), 0);
    document.addEventListener("keydown", esc_);
    const b = $(".btn", pop);
    if (b) {
      b.focus();
      b.addEventListener("click", () => {
        closePop();
        startLesson(l);
      });
    }
  }

  function startLesson(l) {
    const review = state.isDone(l);
    if (!review && state.hearts() <= 0) return statModal("hearts");
    sound("tap");
    Codo.lesson.open(l, {
      onExit(res) {
        Codo.__scrollToCurrent = true;
        if (res && res.courseDone) return go("/cert/" + l.course);
        render();
      },
    });
  }

  /* ---------- Choix du cours ---------- */
  function coursesScreen() {
    const main = shell("/learn", `<button class="icon-btn" data-back aria-label="Retour">${icon("chevLeft")}</button><h2 style="font-size:1.15rem">Choisis un cours</h2>${statsHtml()}`);
    $("[data-back]", app).addEventListener("click", () => go("/learn"));
    main.innerHTML = `<p class="muted" style="margin:6px 0 16px">Tu peux changer de cours à tout moment : ta progression est conservée pour chacun.</p><div class="course-list"></div>`;
    const list = $(".course-list", main);
    courses.list.forEach((c) => {
      const p = state.courseProgress(c);
      const b = html(`<button class="course-card ${state.data.course === c.id ? "on" : ""}" style="${courseStyle(c)}">
        ${badge(c, "lg")}
        <div style="min-width:0"><h3>${esc(c.title)}</h3><div class="meta">${esc(c.tagline)}</div>
          <div class="bar course"><i style="width:${p.pct}%"></i></div>
          <div class="meta tnum" style="margin-top:4px">${p.done}/${p.total} leçons · ${esc(c.level)}</div></div>
        ${state.data.certificates[c.id] ? `<span style="color:var(--xp)">${icon("award")}</span>` : icon("chevRight")}
      </button>`);
      b.addEventListener("click", () => {
        state.data.course = c.id;
        state.save();
        Codo.__scrollToCurrent = true;
        go("/learn");
      });
      list.appendChild(b);
    });
  }

  /* ---------- Ligue ---------- */
  const safeColor = (c) => (/^#[0-9a-f]{6}$/i.test(c || "") ? c : "#5b8cff");
  let leagueMode = "week";

  function leagueScreen() {
    const main = shell("/league", `<h2 style="font-size:1.15rem">Ligue</h2>${statsHtml()}`);
    const online = Codo.online;
    if (!online.enabled) {
      main.innerHTML = `<div class="empty" style="margin-top:10px">${icon("trophy")}<b>La ligue en ligne arrive bientôt</b><span>Tu pourras comparer ton XP de la semaine avec celui de tes amis.</span></div>`;
      return;
    }
    if (!online.joined()) return joinLeague(main);

    main.innerHTML = `
      <div class="league-head">
        <span class="league-cup">${icon("trophy")}</span>
        <h1>Ligue des amis</h1>
        <p class="muted small">Gagne de l'XP en terminant des leçons. Le classement repart de zéro lundi, dans ${plural(online.daysLeft(), "jour", "jours")}.</p>
        <div class="seg" data-seg="mode"><button data-v="week">Cette semaine</button><button data-v="total">Depuis le début</button></div>
      </div>
      <div id="champ"></div>
      <div class="card" style="padding:8px;margin-top:14px"><div class="rank-list" aria-live="polite">${'<div class="rank-row skel"><span></span><span class="avatar"></span><span class="who"></span><span></span></div>'.repeat(4)}</div></div>
      <p class="small muted league-note" id="lnote"></p>
      <div class="row" style="justify-content:center;margin-top:10px"><button class="btn sm ghost" data-invite>${icon("user")} Inviter des amis</button></div>`;
    $("[data-invite]", main).addEventListener("click", invite);

    let players = null;
    let offline = false;
    const draw = () => {
      if (!players) return;
      $$("[data-seg=mode] button", main).forEach((x) => x.classList.toggle("on", x.dataset.v === leagueMode));
      const { rows, champ } = online.standings(players, leagueMode);
      const pts = (r) => (leagueMode === "total" ? r.total : r.week);
      $(".rank-list", main).innerHTML = rows
        .map((r, i) => {
          const pos = i + 1;
          const name = r.name || "?";
          return `<div class="rank-row ${r.me ? "me" : ""}">
            <span class="pos ${pos <= 3 && pts(r) > 0 ? "top" + pos : ""}">${pos}</span>
            <span class="avatar" style="--av:${safeColor(r.color)}">${esc(name[0].toUpperCase())}</span>
            <span class="who"><span class="nm">${esc(name)}</span>${r.me ? '<span class="pill">toi</span>' : ""}${r.streak ? `<span class="rk-streak" title="Série de ${plural(r.streak, "jour", "jours")}">${icon("flame")}${r.streak}</span>` : ""}</span>
            <span class="pts">${nf(pts(r))} XP</span></div>`;
        })
        .join("");
      $("#champ", main).innerHTML =
        leagueMode === "week" && champ
          ? `<div class="card champ">${icon("crown")}<div>${champ.me ? "<b>Tu as gagné la semaine dernière, bravo !</b>" : `Vainqueur de la semaine dernière : <b>${esc(champ.name)}</b>`}<div class="small muted">${nf(champ.last)} XP</div></div></div>`
          : "";
      $("#lnote", main).textContent = offline
        ? cache
          ? "Hors ligne : voici le dernier classement connu."
          : "Impossible de charger le classement. Vérifie ta connexion internet."
        : rows.length < 2
          ? "Tu es seul·e pour l'instant : invite tes amis à te rejoindre !"
          : `${plural(rows.length, "joueur", "joueurs")}. Les autres voient ton pseudo, ta couleur, ton XP et ta série.`;
      const me = $(".rank-row.me", main);
      me && me.scrollIntoView({ block: "nearest" });
    };
    $("[data-seg=mode]", main).addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      leagueMode = b.dataset.v;
      draw();
    });
    $$("[data-seg=mode] button", main).forEach((x) => x.classList.toggle("on", x.dataset.v === leagueMode));

    const cache = online.cached();
    if (cache) {
      players = cache.players;
      draw();
    }
    online
      .load()
      .then((list) => {
        players = list;
        offline = false;
      })
      .catch(() => {
        players = players || [];
        offline = true;
      })
      .then(() => main.isConnected && draw());
  }

  function joinLeague(main) {
    const d = state.data;
    main.innerHTML = `
      <div class="league-head">
        <span class="league-cup">${icon("trophy")}</span>
        <h1>Affronte tes amis</h1>
        <p class="muted">Chaque semaine, compare ton XP à celui des autres joueurs de Codo. Le classement repart de zéro tous les lundis.</p>
      </div>
      <div class="card stack" style="margin-top:16px;gap:10px">
        <label class="small muted" for="lname">Ton pseudo dans la ligue</label>
        <input class="text-input" id="lname" maxlength="24" placeholder="Ton prénom ou pseudo" value="${esc(d.name)}">
        <button class="btn block" data-join>Rejoindre la ligue</button>
        <p class="small muted">Seuls ton pseudo, ta couleur, ton XP et ta série sont partagés. Tu peux quitter la ligue à tout moment depuis ton profil.</p>
      </div>`;
    const inp = $("#lname", main);
    const btn = $("[data-join]", main);
    const join = async () => {
      const name = inp.value.trim();
      if (!name) {
        inp.focus();
        return toast("Choisis d'abord un pseudo", "user");
      }
      btn.disabled = true;
      btn.textContent = "Connexion…";
      try {
        await Codo.online.join(name);
        sound("unlock");
        toast("Bienvenue dans la ligue !", "trophy");
        render();
      } catch (e) {
        btn.disabled = false;
        btn.textContent = "Rejoindre la ligue";
        toast("Connexion impossible. Vérifie ta connexion internet.", "x");
      }
    };
    btn.addEventListener("click", join);
    inp.addEventListener("keydown", (e) => e.key === "Enter" && join());
  }

  async function invite() {
    const url = location.href.split("#")[0];
    if (navigator.share) {
      try {
        await navigator.share({ title: "Codo", text: "Viens apprendre à coder avec moi sur Codo, et affronte-moi dans la ligue !", url });
      } catch (e) {}
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast("Lien copié : envoie-le à tes amis", "copy");
    } catch (e) {
      modal({ title: "Invite tes amis", text: "Envoie-leur ce lien :", body: `<input class="text-input" readonly value="${esc(url)}">`, actions: [{ label: "Fermer" }] });
    }
  }

  /* ---------- Profil ---------- */
  function profileScreen() {
    const d = state.data;
    const main = shell("/profile", `<h2 style="font-size:1.15rem">Profil</h2>${statsHtml()}`);
    const name = d.name || "Apprenti·e codeur·se";
    const total = d.stats.right + d.stats.wrong;
    const acc = total ? Math.round((d.stats.right / total) * 100) : 0;
    const today = dayKey();
    const week = [];
    for (let i = 6; i >= 0; i--) week.push(addDays(today, -i));
    const maxXp = Math.max(d.dailyGoal, ...week.map((k) => d.days[k] || 0));
    main.innerHTML = `
      <section class="profile-head">
        <span class="avatar xl" style="--av:${d.color}">${esc(name[0].toUpperCase())}</span>
        <h1>${esc(name)}</h1>
        <p class="muted small">Membre depuis le ${Codo.longDate(d.joined)}</p>
        <button class="link-btn small" data-rename>${icon("edit")} Modifier le profil</button>
      </section>
      <div class="section-title"><h2>Statistiques</h2></div>
      <div class="stat-grid">
        <div class="stat-card"><span class="ic" style="color:var(--flame)">${icon("flame")}</span><b>${state.streakNow()}</b><span class="lb">Série actuelle</span></div>
        <div class="stat-card"><span class="ic" style="color:var(--flame)">${icon("crown")}</span><b>${d.bestStreak}</b><span class="lb">Meilleure série</span></div>
        <div class="stat-card"><span class="ic" style="color:var(--xp)">${icon("bolt")}</span><b>${nf(d.xp)}</b><span class="lb">XP au total</span></div>
        <div class="stat-card"><span class="ic" style="color:var(--brand)">${icon("book")}</span><b>${d.stats.lessons}</b><span class="lb">Leçons terminées</span></div>
        <div class="stat-card"><span class="ic" style="color:var(--good)">${icon("target")}</span><b>${total ? acc + "%" : "–"}</b><span class="lb">Précision</span></div>
        <div class="stat-card"><span class="ic" style="color:var(--gem)">${icon("code")}</span><b>${d.stats.runs}</b><span class="lb">Programmes exécutés</span></div>
      </div>
      <div class="section-title"><h2>Cette semaine</h2><span class="small muted">Objectif : ${d.dailyGoal} XP/jour</span></div>
      <div class="card"><div class="week-chart">${week
        .map((k) => {
          const v = d.days[k] || 0;
          const dt = new Date(k + "T12:00:00");
          return `<div class="wc-col ${k === today ? "today" : ""}"><span class="wc-val">${v || ""}</span><div class="wc-track" style="height:100%"><div class="wc-bar ${v >= d.dailyGoal ? "hit" : ""}" style="height:${Math.round((v / maxXp) * 100)}%"></div></div><span class="wc-day">${Codo.DAYS_SHORT[dt.getDay()]}</span></div>`;
        })
        .join("")}</div></div>
      <div class="section-title"><h2>Mes cours</h2></div>
      <div class="course-list" id="pcourses"></div>
      <div class="section-title"><h2>Succès</h2><span class="small muted tnum">${Object.keys(d.achievements).length}/${state.ACHIEVEMENTS.length}</span></div>
      <div class="badges">${state.ACHIEVEMENTS.map((a) => {
        const got = d.achievements[a.id];
        return `<div class="badge-item ${got ? "" : "off"}" title="${esc(a.desc)}"><span class="medal" style="--mc:${a.color}">${icon(a.icon)}</span><span>${esc(a.title)}</span><span class="muted" style="font-weight:500;font-size:.72rem">${got ? "Obtenu" : esc(a.desc)}</span></div>`;
      }).join("")}</div>
      <div class="section-title"><h2>Réglages</h2></div>
      <div class="card settings">
        <div class="setting"><div class="lbl"><b>Objectif quotidien</b><div class="small muted">XP à gagner chaque jour</div></div>
          <div class="seg" data-seg="goal">${[10, 20, 30, 50].map((g) => `<button class="${d.dailyGoal === g ? "on" : ""}" data-v="${g}">${g}</button>`).join("")}</div></div>
        <div class="setting"><div class="lbl"><b>Thème</b></div>
          <div class="seg" data-seg="theme">${[["auto", "Auto"], ["dark", "Sombre"], ["light", "Clair"]].map(([v, l]) => `<button class="${d.settings.theme === v ? "on" : ""}" data-v="${v}">${l}</button>`).join("")}</div></div>
        <div class="setting"><div class="lbl"><b>Effets sonores</b></div><button class="switch" role="switch" aria-checked="${d.settings.sound}" aria-label="Effets sonores" data-sound></button></div>
        ${Codo.online.enabled ? `<div class="setting"><div class="lbl"><b>Ligue en ligne</b><div class="small muted">${Codo.online.joined() ? `Tu joues sous le pseudo « ${esc(d.name)} »` : "Compare ton XP avec tes amis"}</div></div>${Codo.online.joined() ? `<button class="btn sm ghost" data-leave>Quitter</button>` : `<button class="btn sm" data-joinl>Rejoindre</button>`}</div>` : ""}
        <div class="setting"><div class="lbl"><b>Réinitialiser</b><div class="small muted">Efface toute ta progression sur cet appareil</div></div><button class="btn sm ghost" data-reset>Effacer</button></div>
      </div>`;
    const pc = $("#pcourses", main);
    courses.list.forEach((c) => {
      const p = state.courseProgress(c);
      const cert = d.certificates[c.id];
      const b = html(`<button class="course-card" style="${courseStyle(c)}">${badge(c)}<div style="min-width:0"><h3>${esc(c.title)}</h3><div class="bar course"><i style="width:${p.pct}%"></i></div><div class="meta tnum" style="margin-top:4px">${p.done}/${p.total} leçons${cert ? " · certificat obtenu" : ""}</div></div>${cert ? `<span style="color:var(--xp)">${icon("award")}</span>` : icon("chevRight")}</button>`);
      b.addEventListener("click", () => {
        if (cert) return go("/cert/" + c.id);
        state.data.course = c.id;
        state.save();
        Codo.__scrollToCurrent = true;
        go("/learn");
      });
      pc.appendChild(b);
    });
    $$("[data-seg]", main).forEach((seg) =>
      seg.addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (!b) return;
        if (seg.dataset.seg === "goal") d.dailyGoal = +b.dataset.v;
        else {
          d.settings.theme = b.dataset.v;
          applyTheme();
        }
        state.save();
        $$("button", seg).forEach((x) => x.classList.toggle("on", x === b));
      })
    );
    $("[data-sound]", main).addEventListener("click", (e) => {
      d.settings.sound = !d.settings.sound;
      state.save();
      e.currentTarget.setAttribute("aria-checked", d.settings.sound);
      sound("tap");
    });
    const joinl = $("[data-joinl]", main);
    joinl && joinl.addEventListener("click", () => go("/league"));
    const leave = $("[data-leave]", main);
    leave &&
      leave.addEventListener("click", async () => {
        const ok = await Codo.confirmBox({ title: "Quitter la ligue ?", text: "Ta fiche sera retirée du classement. Ta progression reste sur cet appareil et tu pourras revenir quand tu veux.", ok: "Quitter" });
        if (!ok) return;
        try {
          await Codo.online.leave();
          toast("Tu as quitté la ligue", "trophy");
          render();
        } catch (e) {
          toast("Connexion impossible. Réessaie quand tu seras en ligne.", "x");
        }
      });
    $("[data-reset]", main).addEventListener("click", async () => {
      const ok = await Codo.confirmBox({ title: "Tout effacer ?", text: `XP, série, leçons terminées, succès et projets seront supprimés de cet appareil.${Codo.online.joined() ? " Tu quitteras aussi la ligue." : ""} Cette action est définitive.`, ok: "Tout effacer" });
      if (ok) {
        await Codo.online.leave().catch(() => {});
        state.reset();
        applyTheme();
        go("/learn");
      }
    });
    $("[data-rename]", main).addEventListener("click", editProfile);
  }

  function editProfile() {
    const d = state.data;
    let color = d.color;
    modal({
      title: "Ton profil",
      body: `<label class="small muted" for="pname">Nom affiché</label>
        <input class="text-input" id="pname" maxlength="24" value="${esc(d.name)}" placeholder="Ton prénom ou pseudo">
        <div class="row wrap" id="pcolors" style="justify-content:center">${state.AV_COLORS.map((c) => `<button class="avatar" style="--av:${c};width:36px;height:36px;outline:${c === color ? "3px solid var(--text)" : "0"};outline-offset:2px" data-c="${c}" aria-label="Couleur ${c}"></button>`).join("")}</div>`,
      actions: [
        {
          label: "Enregistrer",
          onClick: (back) => {
            const name = $("#pname", back).value.trim().slice(0, 24);
            d.name = name || (Codo.online.joined() ? d.name : ""); // la ligue a besoin d'un pseudo
            d.color = color;
            state.save();
            Codo.online.sync();
            render();
          },
        },
        { label: "Annuler", cls: "ghost" },
      ],
    });
    const wrap = $("#pcolors");
    wrap.addEventListener("click", (e) => {
      const b = e.target.closest("[data-c]");
      if (!b) return;
      color = b.dataset.c;
      $$("[data-c]", wrap).forEach((x) => (x.style.outline = x === b ? "3px solid var(--text)" : "0"));
    });
  }

  /* ---------- Certificat ---------- */
  function certScreen(id) {
    const c = courses.byId[id];
    const main = shell("/profile", `<button class="icon-btn" data-back aria-label="Retour">${icon("chevLeft")}</button><h2 style="font-size:1.15rem">Certificat</h2>${statsHtml()}`);
    $("[data-back]", app).addEventListener("click", () => go("/profile"));
    const date = c && state.data.certificates[id];
    if (!c || !date) {
      main.innerHTML = `<div class="empty">${icon("award")}<b>Pas encore de certificat ici</b><span>Termine toutes les leçons du cours pour l'obtenir.</span><button class="btn sm" data-learn>Aller au parcours</button></div>`;
      $("[data-learn]", main).addEventListener("click", () => go("/learn"));
      return;
    }
    const name = state.data.name || "Apprenti·e codeur·se";
    main.innerHTML = `<div class="stack" style="margin-top:10px">
      <div class="cert" style="${courseStyle(c)}">
        <div class="row" style="justify-content:center">${LOGO}</div>
        <span class="eyebrow">Certificat de réussite</span>
        <h1>${esc(c.title)}</h1>
        <p style="color:#4b4f5c">décerné à</p>
        <div class="who">${esc(name)}</div>
        <p style="color:#4b4f5c">pour avoir terminé les ${c.lessons.length} leçons et défis du cours <b>${esc(c.title)}</b> sur Codo.</p>
        <div class="sig"><span>Délivré le ${Codo.longDate(date)}</span><span>N° ${esc(id.toUpperCase())}-${date.replace(/-/g, "")}</span></div>
      </div>
      ${Codo.framed ? "" : `<button class="btn ghost no-print" data-print>${icon("print")} Imprimer</button>`}
      ${state.data.name ? "" : `<button class="link-btn no-print" data-name>Ajouter ton nom sur le certificat</button>`}
    </div>`;
    const p = $("[data-print]", main);
    p && p.addEventListener("click", () => window.print());
    const n = $("[data-name]", main);
    n && n.addEventListener("click", editProfile);
  }

  /* ---------- Accueil ---------- */
  let onb = { step: 0, course: null, goal: 20, name: "" };
  function onboarding() {
    const s = onb.step;
    const dots = `<div class="onb-steps" aria-hidden="true">${[0, 1, 2, 3].map((i) => `<i class="${i <= s ? "on" : ""}"></i>`).join("")}</div>`;
    let inner = "";
    if (s === 0) {
      inner = `<div class="brand">${LOGO}<span>Codo</span></div>
        <div class="onb-hero">
          <h1>Apprends à coder, <em>cinq minutes</em> par jour.</h1>
          <p class="muted" style="font-size:1.08rem">Des leçons courtes et interactives en Python, JavaScript, HTML/CSS et SQL. Tu complètes du vrai code, tu l'exécutes, tu gagnes de l'XP.</p>
          <div class="code onb-demo"><div class="code-head"><span class="dots"><i></i><i></i><i></i></span><span class="file">main.py</span></div>
            <pre>${Codo.highlight('nom = "Codo"\n', "python")}<span class="b">print</span>(<span class="slot filled" style="--w:3">nom</span>)</pre>
            <div class="code-out"><span class="lbl">Sortie</span>Codo</div></div>
        </div>
        <div class="onb-foot"><button class="btn block" data-next>C'est parti</button></div>`;
    } else if (s === 1) {
      inner = `${dots}<h1>Que veux-tu apprendre ?</h1><div class="course-list">${courses.list
        .map((c) => `<button class="course-card ${onb.course === c.id ? "on" : ""}" style="${courseStyle(c)}" data-course="${c.id}">${badge(c, "lg")}<div style="min-width:0"><h3>${esc(c.title)}</h3><div class="meta">${esc(c.tagline)}</div></div>${icon("chevRight")}</button>`)
        .join("")}</div>
        <div class="onb-foot"><button class="btn block" data-next ${onb.course ? "" : "disabled"}>Continuer</button></div>`;
    } else if (s === 2) {
      const goals = [
        [10, "Tranquille", "5 min / jour"],
        [20, "Régulier", "10 min / jour"],
        [30, "Sérieux", "15 min / jour"],
        [50, "Intense", "25 min / jour"],
      ];
      inner = `${dots}<h1>Ton objectif quotidien</h1><p class="muted">Une leçon rapporte 10 à 15 XP. Tu pourras le changer dans ton profil.</p>
        <div class="goal-opts">${goals.map(([v, l, t]) => `<button class="goal-opt ${onb.goal === v ? "on" : ""}" data-goal="${v}"><b>${l}</b><span>${t} · ${v} XP</span></button>`).join("")}</div>
        <div class="onb-foot"><button class="btn block" data-next>Continuer</button></div>`;
    } else {
      inner = `${dots}<h1>Comment t'appelles-tu ?</h1><p class="muted">Ton nom apparaît sur tes certificats et, si tu la rejoins, dans la ligue de tes amis.</p>
        <label class="sr-only" for="onb-name">Ton prénom ou pseudo</label>
        <input class="text-input" id="onb-name" maxlength="24" placeholder="Ton prénom ou pseudo" value="${esc(onb.name)}">
        <div class="onb-foot"><button class="btn block" data-next>Commencer ma première leçon</button><button class="link-btn" data-skip style="padding:8px">Passer</button></div>`;
    }
    app.innerHTML = `<div class="onb">${inner}</div>`;
    const next = $("[data-next]", app);
    $$("[data-course]", app).forEach((b) =>
      b.addEventListener("click", () => {
        onb.course = b.dataset.course;
        sound("tap");
        onboarding();
      })
    );
    $$("[data-goal]", app).forEach((b) =>
      b.addEventListener("click", () => {
        onb.goal = +b.dataset.goal;
        sound("tap");
        onboarding();
      })
    );
    const inp = $("#onb-name", app);
    if (inp) {
      inp.focus();
      inp.addEventListener("input", () => (onb.name = inp.value));
      inp.addEventListener("keydown", (e) => e.key === "Enter" && next.click());
    }
    const finishOnb = () => {
      const d = state.data;
      d.onboarded = true;
      d.course = onb.course || "python";
      d.dailyGoal = onb.goal;
      d.name = (onb.name || "").trim().slice(0, 24);
      d.color = state.AV_COLORS[Math.floor(Math.random() * state.AV_COLORS.length)];
      state.save();
      const c = courses.byId[d.course];
      go("/learn");
      startLesson(c.lessons[0]);
    };
    next.addEventListener("click", () => {
      if (s < 3) {
        onb.step++;
        onboarding();
      } else finishOnb();
    });
    const skip = $("[data-skip]", app);
    skip && skip.addEventListener("click", () => ((onb.name = ""), finishOnb()));
  }

  /* ---------- Rendu ---------- */
  function render() {
    closePop && closePop();
    window.scrollTo(0, 0);
    if (!state.data.onboarded) return onboarding();
    const path = current || location.hash.slice(1) || "/learn";
    const parts = path.split("/").filter(Boolean);
    const [a, b] = parts;
    if (a === "courses") return coursesScreen();
    if (a === "code") return b ? Codo.playground.editorScreen(b) : Codo.playground.listScreen(shell, statsHtml);
    if (a === "league") return leagueScreen();
    if (a === "profile") return profileScreen();
    if (a === "cert") return certScreen(b);
    return learnScreen();
  }
  Codo.render = render;
  Codo.shell = shell;
  Codo.statsHtml = statsHtml;

  applyTheme();
  current = location.hash.slice(1) || "/learn";
  Codo.__scrollToCurrent = true;
  render();
  Codo.online.sync(0); // republie la fiche de ligue (XP gagné hors ligne, nouvelle semaine…)

  // Hors ligne : service worker (uniquement servi en http(s), hors cadre intégré).
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol) && !Codo.framed) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    });
  }
})();
