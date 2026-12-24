/* Codo — application : navigation, parcours d'apprentissage, choix du cours,
   ligue, profil, certificat et accueil des nouveaux venus. */
(function () {
  "use strict";
  const Codo = window.Codo;
  const { L, $, $$, esc, html, icon, LOGO, inline, state, courses, modal, toast, sound, plural, dayKey, addDays } = Codo;

  const app = document.getElementById("app");
  const nf = (n) => Number(n).toLocaleString(L("fr-FR", "en-US"));
  const hostTheme = document.documentElement.getAttribute("data-theme");

  document.documentElement.lang = Codo.lang;
  if (Codo.lang === "en") $('link[rel="manifest"]').href = "manifest.en.webmanifest";
  const langSeg = () => `<div class="seg" data-seg="lang" role="group" aria-label="${L("Langue", "Language")}">${Codo.LANGS.map(([v, l]) => `<button class="${Codo.lang === v ? "on" : ""}" data-v="${v}" lang="${v}">${l}</button>`).join("")}</div>`;
  const pickLang = (e) => {
    const b = e.target.closest("button");
    if (b && b.dataset.v !== Codo.lang) Codo.setLang(b.dataset.v);
  };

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
    ["/learn", "path", L("Apprendre", "Learn")],
    ["/code", "code", L("Coder", "Code")],
    ["/league", "trophy", L("Ligue", "League")],
    ["/profile", "user", L("Profil", "Profile")],
  ];
  function shell(active, topbarInner, mainCls = "") {
    app.innerHTML = `<div class="shell">
      <nav class="tabbar" aria-label="${L("Navigation principale", "Main navigation")}"><div class="tabbar-in">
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
      <button class="stat flame ${state.activeToday() ? "" : "off"}" data-stat="streak" aria-label="${L("Série :", "Streak:")} ${plural(streak, L("jour", "day"), L("jours", "days"))}">${icon("flame")}<span>${streak}</span></button>
      <button class="stat gem" data-stat="gems" aria-label="${state.data.gems} ${L("gemmes", "gems")}">${icon("gem")}<span>${nf(state.data.gems)}</span></button>
      <button class="stat heart" data-stat="hearts" aria-label="${plural(state.hearts(), L("vie", "heart"), L("vies", "hearts"))}">${icon("heart")}<span>${state.hearts()}</span></button>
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
        title: s ? L(`Série de ${plural(s, "jour", "jours")}`, `${s}-day streak`) : L("Lance ta série !", "Start your streak!"),
        text: state.activeToday()
          ? L("Tu as déjà pratiqué aujourd'hui. Reviens demain pour prolonger ta série.", "You've already practiced today. Come back tomorrow to extend your streak.")
          : L(`Termine une leçon aujourd'hui pour ${s ? "prolonger" : "démarrer"} ta série.`, `Finish a lesson today to ${s ? "extend" : "start"} your streak.`),
        body: `<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px">${row}</div><p class="small">${L("Record :", "Record:")} ${plural(state.data.bestStreak, L("jour", "day"), L("jours", "days"))}</p>`,
        actions: [{ label: L("Compris", "Got it") }],
      });
    } else if (kind === "hearts") {
      const h = state.hearts();
      const wait = Math.ceil(state.nextHeartIn() / 60000);
      const canRefill = h < state.MAX_HEARTS && state.data.gems >= state.REFILL_COST;
      modal({
        art: `<div style="color:var(--heart);display:flex;gap:4px;font-size:1.8rem">${Array.from({ length: state.MAX_HEARTS }, (_, i) => `<span style="opacity:${i < h ? 1 : 0.2}">${icon("heart")}</span>`).join("")}</div>`,
        title: L(`${plural(h, "vie", "vies")} sur ${state.MAX_HEARTS}`, `${h} out of ${state.MAX_HEARTS} hearts`),
        text:
          h < state.MAX_HEARTS
            ? L(`Chaque erreur coûte une vie. La prochaine revient dans ${wait} min. Réviser une leçon terminée en rend une.`, `Every mistake costs one heart. The next one comes back in ${wait} min. Reviewing a completed lesson gives you one back.`)
            : L("Chaque erreur coûte une vie. Les révisions ne consomment pas de vies.", "Every mistake costs one heart. Reviews don't use up any hearts."),
        actions: [
          ...(canRefill ? [{ label: L(`Recharger · ${state.REFILL_COST} gemmes`, `Refill · ${state.REFILL_COST} gems`), onClick: () => (state.refillHearts(), toast(L("Vies rechargées", "Hearts refilled"), "heart"), render()) }] : []),
          { label: L("Fermer", "Close"), cls: canRefill ? "ghost" : "" },
        ],
      });
    } else {
      modal({
        art: `<div style="color:var(--gem);font-size:3.2rem;line-height:1">${icon("gem")}</div>`,
        title: `${nf(state.data.gems)} ${L("gemmes", "gems")}`,
        text: L(
          "Tu gagnes des gemmes en terminant des leçons (bonus pour une leçon sans faute et pour l'objectif du jour). Elles servent à recharger tes vies.",
          "You earn gems by finishing lessons (with a bonus for a flawless lesson and for reaching your daily goal). Use them to refill your hearts."
        ),
        actions: [{ label: L("Compris", "Got it") }],
      });
    }
  }

  /* ---------- Parcours ---------- */
  const OFFSETS = [0, 46, 70, 46, 0, -46, -70, -46];
  function learnScreen() {
    const c = courses.byId[state.data.course] || courses.list[0];
    const main = shell(
      "/learn",
      `<button class="course-chip" data-go-courses aria-label="${L("Changer de cours", "Change course")}">${badge(c)}<span class="name">${esc(c.title)}</span>${icon("chevDown")}</button>${statsHtml()}`
    );
    $("[data-go-courses]", app).addEventListener("click", () => go("/courses"));
    const xpToday = state.xpToday();
    const goal = state.data.dailyGoal;
    const pct = Math.min(100, Math.round((xpToday / goal) * 100));
    const prog = state.courseProgress(c);
    const next = state.nextLesson(c);
    main.style.cssText = courseStyle(c);
    main.innerHTML = `
      <section class="card goal-card" aria-label="${L("Objectif du jour", "Daily goal")}">
        <div class="ring" style="--p:${pct}">${icon("bolt")}</div>
        <div class="stack" style="gap:6px;min-width:0">
          <div class="row" style="justify-content:space-between"><b>${L("Objectif du jour", "Daily goal")}</b><span class="muted small tnum">${xpToday} / ${goal} XP</span></div>
          <div class="bar xp"><i style="width:${pct}%"></i></div>
          <span class="small muted">${pct >= 100 ? L("Objectif atteint, bravo ! Tout XP en plus compte pour ta ligue.", "Goal reached, well done! Any extra XP counts toward your league.") : next ? `${L("Prochaine leçon :", "Next lesson:")} ${esc(next.title)}` : L("Cours terminé : révise ou essaie un autre cours.", "Course complete: review it or try another one.")}</span>
        </div>
      </section>
      <div class="row" style="margin-top:18px;gap:12px">
        <div class="stack" style="gap:6px;flex:1">
          <div class="row" style="justify-content:space-between"><span class="eyebrow">${esc(c.title)} · ${esc(c.level)}</span><span class="small muted tnum">${prog.done}/${prog.total} ${L("leçons", "lessons")}</span></div>
          <div class="bar course" style="height:8px"><i style="width:${prog.pct}%"></i></div>
        </div>
      </div>
      <div id="units"></div>`;
    const units = $("#units", main);
    let n = 0;
    c.chapters.forEach((ch, ci) => {
      const done = ch.lessons.filter((l) => state.isDone(l)).length;
      const u = html(`<section class="unit" aria-label="${L("Chapitre", "Chapter")} ${ci + 1}">
        <div class="unit-banner"><span class="eyebrow">${L("Chapitre", "Chapter")} ${ci + 1}</span><span class="count">${done}/${ch.lessons.length}</span><h2>${esc(ch.title)}</h2><p>${esc(ch.desc || "")}</p></div>
        <div class="path"></div></section>`);
      const path = $(".path", u);
      ch.lessons.forEach((l, li) => {
        const isDone = state.isDone(l);
        const unlocked = state.isUnlocked(l);
        const isCurrent = next === l;
        const cls = isDone ? "done" : isCurrent ? "current" : unlocked ? "current" : "locked";
        const ic = isDone ? "check" : isCurrent ? "star" : unlocked ? "star" : "lock";
        const w = html(`<div class="node-wrap ${isCurrent ? "current-wrap" : ""}" style="--x:${OFFSETS[n % OFFSETS.length]}px">
          ${isCurrent ? `<span class="start-bubble">${state.data.done && Object.keys(state.data.done).length ? L("CONTINUER", "CONTINUE") : L("COMMENCER", "START")}</span>` : ""}
          <button class="node ${cls}" aria-label="${esc(l.title)}${isDone ? L(" (terminée)", " (completed)") : unlocked ? "" : L(" (verrouillée)", " (locked)")}">${icon(ic)}</button>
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
    const tw = html(`<div class="path"><div class="node-wrap"><button class="node trophy ${finished ? "done" : "locked"}" aria-label="${L("Certificat du cours", "Course certificate")}">${icon(finished ? "trophy" : "lock")}</button><span class="node-label">${finished ? L("Ton certificat", "Your certificate") : L("Certificat de fin de cours", "Course completion certificate")}</span></div></div>`);
    $(".node", tw).addEventListener("click", () => (finished ? go("/cert/" + c.id) : toast(L("Termine toutes les leçons pour obtenir ton certificat", "Finish all the lessons to get your certificate"), "award")));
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
        <div><span class="eyebrow" style="color:inherit;opacity:.8">${L(`Chapitre ${ch.index + 1} · Leçon ${li + 1} sur ${ch.lessons.length}`, `Chapter ${ch.index + 1} · Lesson ${li + 1} of ${ch.lessons.length}`)}</span>
        <h3 style="font-size:1.3rem;margin-top:4px">${esc(l.title)}</h3>
        <p class="small" style="opacity:.88;margin-top:4px">${esc(l.desc || "")}</p>
        <p class="small" style="opacity:.75;margin-top:6px">${plural(l.steps.length, L("étape", "step"), L("étapes", "steps"))} · ${plural(graded, L("exercice", "exercise"), L("exercices", "exercises"))}${challenge ? L(" · défi de code", " · code challenge") : ""}</p></div>
        ${unlocked ? `<button class="btn block">${isDone ? L("Réviser · +5 XP", "Review · +5 XP") : L("Commencer · +10 XP", "Start · +10 XP")}</button>` : `<p class="small" style="font-weight:700">${icon("lock")} ${L("Termine la leçon précédente pour débloquer celle-ci.", "Finish the previous lesson to unlock this one.")}</p>`}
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
    setTimeout(() => pop.isConnected && document.addEventListener("click", off), 0); // déjà refermée : rien à écouter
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
    const main = shell("/learn", `<button class="icon-btn" data-back aria-label="${L("Retour", "Back")}">${icon("chevLeft")}</button><h2 style="font-size:1.15rem">${L("Choisis un cours", "Choose a course")}</h2>${statsHtml()}`);
    $("[data-back]", app).addEventListener("click", () => go("/learn"));
    main.innerHTML = `<p class="muted" style="margin:6px 0 16px">${L("Tu peux changer de cours à tout moment : ta progression est conservée pour chacun.", "You can switch courses at any time: your progress is saved for each one.")}</p><div class="course-list"></div>`;
    const list = $(".course-list", main);
    courses.list.forEach((c) => {
      const p = state.courseProgress(c);
      const b = html(`<button class="course-card ${state.data.course === c.id ? "on" : ""}" style="${courseStyle(c)}">
        ${badge(c, "lg")}
        <div style="min-width:0"><h3>${esc(c.title)}</h3><div class="meta">${esc(c.tagline)}</div>
          <div class="bar course"><i style="width:${p.pct}%"></i></div>
          <div class="meta tnum" style="margin-top:4px">${p.done}/${p.total} ${L("leçons", "lessons")} · ${esc(c.level)}</div></div>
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
    const main = shell("/league", `<h2 style="font-size:1.15rem">${L("Ligue", "League")}</h2>${statsHtml()}`);
    const online = Codo.online;
    if (!online.enabled) {
      main.innerHTML = `<div class="empty" style="margin-top:10px">${icon("trophy")}<b>${L("La ligue en ligne arrive bientôt", "The online league is coming soon")}</b><span>${L("Tu pourras comparer ton XP de la semaine avec celui de tes amis.", "You'll be able to compare your weekly XP with your friends.")}</span></div>`;
      return;
    }
    if (!online.joined()) return joinLeague(main);

    main.innerHTML = `
      <div class="league-head">
        <span class="league-cup">${icon("trophy")}</span>
        <h1>${L("Ligue des amis", "Friends league")}</h1>
        <p class="muted small">${L(`Gagne de l'XP en terminant des leçons. Le classement repart de zéro lundi, dans ${plural(online.daysLeft(), "jour", "jours")}.`, `Earn XP by finishing lessons. The ranking starts over on Monday, in ${plural(online.daysLeft(), "day", "days")}.`)}</p>
        <div class="seg" data-seg="mode"><button data-v="week">${L("Cette semaine", "This week")}</button><button data-v="total">${L("Depuis le début", "All time")}</button></div>
      </div>
      <div id="champ"></div>
      <div class="card" style="padding:8px;margin-top:14px"><div class="rank-list" aria-live="polite">${'<div class="rank-row skel"><span></span><span class="avatar"></span><span class="who"></span><span></span></div>'.repeat(4)}</div></div>
      <p class="small muted league-note" id="lnote"></p>
      <div class="row" style="justify-content:center;margin-top:10px"><button class="btn sm ghost" data-invite>${icon("user")} ${L("Inviter des amis", "Invite friends")}</button></div>`;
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
            <span class="who"><span class="nm">${esc(name)}</span>${r.me ? `<span class="pill">${L("toi", "you")}</span>` : ""}${r.streak ? `<span class="rk-streak" title="${L(`Série de ${plural(r.streak, "jour", "jours")}`, `${r.streak}-day streak`)}">${icon("flame")}${r.streak}</span>` : ""}</span>
            <span class="pts">${nf(pts(r))} XP</span></div>`;
        })
        .join("");
      $("#champ", main).innerHTML =
        leagueMode === "week" && champ
          ? `<div class="card champ">${icon("crown")}<div>${champ.me ? `<b>${L("Tu as gagné la semaine dernière, bravo !", "You won last week, well done!")}</b>` : `${L("Vainqueur de la semaine dernière :", "Last week's winner:")} <b>${esc(champ.name)}</b>`}<div class="small muted">${nf(champ.last)} XP</div></div></div>`
          : "";
      $("#lnote", main).textContent = offline
        ? cache
          ? L("Hors ligne : voici le dernier classement connu.", "Offline: here is the last known ranking.")
          : L("Impossible de charger le classement. Vérifie ta connexion internet.", "Couldn't load the ranking. Check your internet connection.")
        : rows.length < 2
          ? L("Tu es seul·e pour l'instant : invite tes amis à te rejoindre !", "You're on your own for now: invite your friends to join you!")
          : `${plural(rows.length, L("joueur", "player"), L("joueurs", "players"))}. ${L("Les autres voient ton pseudo, ta couleur, ton XP et ta série.", "The others can see your nickname, color, XP and streak.")}`;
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
        <h1>${L("Affronte tes amis", "Take on your friends")}</h1>
        <p class="muted">${L("Chaque semaine, compare ton XP à celui des autres joueurs de Codo. Le classement repart de zéro tous les lundis.", "Every week, compare your XP with the other Codo players. The ranking starts over every Monday.")}</p>
      </div>
      <div class="card stack" style="margin-top:16px;gap:10px">
        <label class="small muted" for="lname">${L("Ton pseudo dans la ligue", "Your nickname in the league")}</label>
        <input class="text-input" id="lname" maxlength="24" placeholder="${L("Ton prénom ou pseudo", "Your first name or nickname")}" value="${esc(d.name)}">
        <button class="btn block" data-join>${L("Rejoindre la ligue", "Join the league")}</button>
        <p class="small muted">${L("Seuls ton pseudo, ta couleur, ton XP et ta série sont partagés. Tu peux quitter la ligue à tout moment depuis ton profil.", "Only your nickname, color, XP and streak are shared. You can leave the league at any time from your profile.")}</p>
      </div>`;
    const inp = $("#lname", main);
    const btn = $("[data-join]", main);
    const join = async () => {
      const name = inp.value.trim();
      if (!name) {
        inp.focus();
        return toast(L("Choisis d'abord un pseudo", "Choose a nickname first"), "user");
      }
      btn.disabled = true;
      btn.textContent = L("Connexion…", "Connecting…");
      try {
        await Codo.online.join(name);
        sound("unlock");
        toast(L("Bienvenue dans la ligue !", "Welcome to the league!"), "trophy");
        render();
      } catch (e) {
        btn.disabled = false;
        btn.textContent = L("Rejoindre la ligue", "Join the league");
        toast(L("Connexion impossible. Vérifie ta connexion internet.", "Couldn't connect. Check your internet connection."), "x");
      }
    };
    btn.addEventListener("click", join);
    inp.addEventListener("keydown", (e) => e.key === "Enter" && join());
  }

  async function invite() {
    const url = location.href.split("#")[0];
    if (navigator.share) {
      try {
        await navigator.share({ title: "Codo", text: L("Viens apprendre à coder avec moi sur Codo, et affronte-moi dans la ligue !", "Come learn to code with me on Codo, and take me on in the league!"), url });
      } catch (e) {}
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast(L("Lien copié : envoie-le à tes amis", "Link copied: send it to your friends"), "copy");
    } catch (e) {
      modal({ title: L("Invite tes amis", "Invite your friends"), text: L("Envoie-leur ce lien :", "Send them this link:"), body: `<input class="text-input" readonly value="${esc(url)}">`, actions: [{ label: L("Fermer", "Close") }] });
    }
  }

  /* ---------- Profil ---------- */
  function profileScreen() {
    const d = state.data;
    const main = shell("/profile", `<h2 style="font-size:1.15rem">${L("Profil", "Profile")}</h2>${statsHtml()}`);
    const name = d.name || L("Apprenti·e codeur·se", "Apprentice coder");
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
        <p class="muted small">${L("Membre depuis le", "Member since")} ${Codo.longDate(d.joined)}</p>
        <button class="link-btn small" data-rename>${icon("edit")} ${L("Modifier le profil", "Edit profile")}</button>
      </section>
      <div class="section-title"><h2>${L("Statistiques", "Statistics")}</h2></div>
      <div class="stat-grid">
        <div class="stat-card"><span class="ic" style="color:var(--flame)">${icon("flame")}</span><b>${state.streakNow()}</b><span class="lb">${L("Série actuelle", "Current streak")}</span></div>
        <div class="stat-card"><span class="ic" style="color:var(--flame)">${icon("crown")}</span><b>${d.bestStreak}</b><span class="lb">${L("Meilleure série", "Best streak")}</span></div>
        <div class="stat-card"><span class="ic" style="color:var(--xp)">${icon("bolt")}</span><b>${nf(d.xp)}</b><span class="lb">${L("XP au total", "Total XP")}</span></div>
        <div class="stat-card"><span class="ic" style="color:var(--brand)">${icon("book")}</span><b>${d.stats.lessons}</b><span class="lb">${L("Leçons terminées", "Lessons completed")}</span></div>
        <div class="stat-card"><span class="ic" style="color:var(--good)">${icon("target")}</span><b>${total ? acc + "%" : "–"}</b><span class="lb">${L("Précision", "Accuracy")}</span></div>
        <div class="stat-card"><span class="ic" style="color:var(--gem)">${icon("code")}</span><b>${d.stats.runs}</b><span class="lb">${L("Programmes exécutés", "Programs run")}</span></div>
      </div>
      <div class="section-title"><h2>${L("Cette semaine", "This week")}</h2><span class="small muted">${L(`Objectif : ${d.dailyGoal} XP/jour`, `Goal: ${d.dailyGoal} XP/day`)}</span></div>
      <div class="card"><div class="week-chart">${week
        .map((k) => {
          const v = d.days[k] || 0;
          const dt = new Date(k + "T12:00:00");
          return `<div class="wc-col ${k === today ? "today" : ""}"><span class="wc-val">${v || ""}</span><div class="wc-track" style="height:100%"><div class="wc-bar ${v >= d.dailyGoal ? "hit" : ""}" style="height:${Math.round((v / maxXp) * 100)}%"></div></div><span class="wc-day">${Codo.DAYS_SHORT[dt.getDay()]}</span></div>`;
        })
        .join("")}</div></div>
      <div class="section-title"><h2>${L("Mes cours", "My courses")}</h2></div>
      <div class="course-list" id="pcourses"></div>
      <div class="section-title"><h2>${L("Succès", "Achievements")}</h2><span class="small muted tnum">${Object.keys(d.achievements).length}/${state.ACHIEVEMENTS.length}</span></div>
      <div class="badges">${state.ACHIEVEMENTS.map((a) => {
        const got = d.achievements[a.id];
        return `<div class="badge-item ${got ? "" : "off"}" title="${esc(a.desc)}"><span class="medal" style="--mc:${a.color}">${icon(a.icon)}</span><span>${esc(a.title)}</span><span class="muted" style="font-weight:500;font-size:.72rem">${got ? L("Obtenu", "Earned") : esc(a.desc)}</span></div>`;
      }).join("")}</div>
      <div class="section-title"><h2>${L("Réglages", "Settings")}</h2></div>
      <div class="card settings">
        <div class="setting"><div class="lbl"><b>${L("Objectif quotidien", "Daily goal")}</b><div class="small muted">${L("XP à gagner chaque jour", "XP to earn each day")}</div></div>
          <div class="seg" data-seg="goal">${[10, 20, 30, 50].map((g) => `<button class="${d.dailyGoal === g ? "on" : ""}" data-v="${g}">${g}</button>`).join("")}</div></div>
        <div class="setting"><div class="lbl"><b>${L("Langue", "Language")}</b></div>${langSeg()}</div>
        <div class="setting"><div class="lbl"><b>${L("Thème", "Theme")}</b></div>
          <div class="seg" data-seg="theme">${[["auto", "Auto"], ["dark", L("Sombre", "Dark")], ["light", L("Clair", "Light")]].map(([v, l]) => `<button class="${d.settings.theme === v ? "on" : ""}" data-v="${v}">${l}</button>`).join("")}</div></div>
        <div class="setting"><div class="lbl"><b>${L("Effets sonores", "Sound effects")}</b></div><button class="switch" role="switch" aria-checked="${d.settings.sound}" aria-label="${L("Effets sonores", "Sound effects")}" data-sound></button></div>
        ${Codo.online.enabled ? `<div class="setting"><div class="lbl"><b>${L("Ligue en ligne", "Online league")}</b><div class="small muted">${Codo.online.joined() ? L(`Tu joues sous le pseudo « ${esc(d.name)} »`, `You play as “${esc(d.name)}”`) : L("Compare ton XP avec tes amis", "Compare your XP with your friends")}</div></div>${Codo.online.joined() ? `<button class="btn sm ghost" data-leave>${L("Quitter", "Leave")}</button>` : `<button class="btn sm" data-joinl>${L("Rejoindre", "Join")}</button>`}</div>` : ""}
        <div class="setting"><div class="lbl"><b>${L("Réinitialiser", "Reset")}</b><div class="small muted">${L("Efface toute ta progression sur cet appareil", "Erases all your progress on this device")}</div></div><button class="btn sm ghost" data-reset>${L("Effacer", "Erase")}</button></div>
      </div>
      ${Codo.online.enabled ? `<p class="small muted league-note">${L("Codo compte les appareils qui l'utilisent, de façon anonyme.", "Codo counts the devices that use it, anonymously.")} <button class="link-btn small" data-count>${L("Voir le compteur", "See the counter")}</button></p>` : ""}`;
    const cnt = $("[data-count]", main);
    cnt && cnt.addEventListener("click", () => go("/count"));
    const pc = $("#pcourses", main);
    courses.list.forEach((c) => {
      const p = state.courseProgress(c);
      const cert = d.certificates[c.id];
      const b = html(`<button class="course-card" style="${courseStyle(c)}">${badge(c)}<div style="min-width:0"><h3>${esc(c.title)}</h3><div class="bar course"><i style="width:${p.pct}%"></i></div><div class="meta tnum" style="margin-top:4px">${p.done}/${p.total} ${L("leçons", "lessons")}${cert ? L(" · certificat obtenu", " · certificate earned") : ""}</div></div>${cert ? `<span style="color:var(--xp)">${icon("award")}</span>` : icon("chevRight")}</button>`);
      b.addEventListener("click", () => {
        if (cert) return go("/cert/" + c.id);
        state.data.course = c.id;
        state.save();
        Codo.__scrollToCurrent = true;
        go("/learn");
      });
      pc.appendChild(b);
    });
    $('[data-seg="lang"]', main).addEventListener("click", pickLang);
    $$('[data-seg="goal"], [data-seg="theme"]', main).forEach((seg) =>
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
        const ok = await Codo.confirmBox({
          title: L("Quitter la ligue ?", "Leave the league?"),
          text: L("Ta fiche sera retirée du classement. Ta progression reste sur cet appareil et tu pourras revenir quand tu veux.", "Your entry will be removed from the ranking. Your progress stays on this device and you can come back whenever you like."),
          ok: L("Quitter", "Leave"),
        });
        if (!ok) return;
        try {
          await Codo.online.leave();
          toast(L("Tu as quitté la ligue", "You left the league"), "trophy");
          render();
        } catch (e) {
          toast(L("Connexion impossible. Réessaie quand tu seras en ligne.", "Couldn't connect. Try again when you're online."), "x");
        }
      });
    $("[data-reset]", main).addEventListener("click", async () => {
      const ok = await Codo.confirmBox({
        title: L("Tout effacer ?", "Erase everything?"),
        text: L(
          `XP, série, leçons terminées, succès et projets seront supprimés de cet appareil.${Codo.online.joined() ? " Tu quitteras aussi la ligue." : ""} Cette action est définitive.`,
          `XP, streak, completed lessons, achievements and projects will be deleted from this device.${Codo.online.joined() ? " You will also leave the league." : ""} This can't be undone.`
        ),
        ok: L("Tout effacer", "Erase everything"),
      });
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
      title: L("Ton profil", "Your profile"),
      body: `<label class="small muted" for="pname">${L("Nom affiché", "Display name")}</label>
        <input class="text-input" id="pname" maxlength="24" value="${esc(d.name)}" placeholder="${L("Ton prénom ou pseudo", "Your first name or nickname")}">
        <div class="row wrap" id="pcolors" style="justify-content:center">${state.AV_COLORS.map((c) => `<button class="avatar" style="--av:${c};width:36px;height:36px;outline:${c === color ? "3px solid var(--text)" : "0"};outline-offset:2px" data-c="${c}" aria-label="${L("Couleur", "Color")} ${c}"></button>`).join("")}</div>`,
      actions: [
        {
          label: L("Enregistrer", "Save"),
          onClick: (back) => {
            const name = $("#pname", back).value.trim().slice(0, 24);
            d.name = name || (Codo.online.joined() ? d.name : ""); // la ligue a besoin d'un pseudo
            d.color = color;
            state.save();
            Codo.online.sync();
            render();
          },
        },
        { label: L("Annuler", "Cancel"), cls: "ghost" },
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

  /* ---------- Compteur d'appareils ---------- */
  function countScreen() {
    const main = shell("/profile", `<button class="icon-btn" data-back aria-label="${L("Retour", "Back")}">${icon("chevLeft")}</button><h2 style="font-size:1.15rem">${L("Compteur", "Counter")}</h2>${statsHtml()}`);
    $("[data-back]", app).addEventListener("click", () => go("/profile"));
    main.innerHTML = `
      <div class="stat-grid" style="margin-top:14px" aria-live="polite">
        <div class="stat-card"><span class="ic" style="color:var(--brand)">${icon("globe")}</span><b data-n="opened">…</b><span class="lb">${L("Appareils qui ont ouvert Codo", "Devices that opened Codo")}</span></div>
        <div class="stat-card"><span class="ic" style="color:var(--good)">${icon("award")}</span><b data-n="installed">…</b><span class="lb">${L("Appareils qui ont lancé l'appli installée", "Devices that launched the installed app")}</span></div>
      </div>
      <p class="small muted league-note" id="cnote">${L(
        "Chaque appareil compte une seule fois, avec un identifiant tiré au hasard : ni nom, ni pseudo, ni adresse.",
        "Each device counts only once, with a random identifier: no name, nickname or address."
      )}</p>`;
    Codo.online.deviceCounts().then(
      (n) => Object.keys(n).forEach((k) => ($(`[data-n=${k}]`, main).textContent = nf(n[k]))),
      (e) => {
        $$("[data-n]", main).forEach((b) => (b.textContent = "–"));
        $("#cnote", main).textContent =
          e.status === 403
            ? L("Le compteur n'est pas encore activé : il faut publier les nouvelles règles dans la console Firebase.", "The counter isn't active yet: the new rules need to be published in the Firebase console.")
            : L("Impossible de charger le compteur. Vérifie ta connexion internet.", "Couldn't load the counter. Check your internet connection.");
      }
    );
  }

  /* ---------- Certificat ---------- */
  function certScreen(id) {
    const c = courses.byId[id];
    const main = shell("/profile", `<button class="icon-btn" data-back aria-label="${L("Retour", "Back")}">${icon("chevLeft")}</button><h2 style="font-size:1.15rem">${L("Certificat", "Certificate")}</h2>${statsHtml()}`);
    $("[data-back]", app).addEventListener("click", () => go("/profile"));
    const date = c && state.data.certificates[id];
    if (!c || !date) {
      main.innerHTML = `<div class="empty">${icon("award")}<b>${L("Pas encore de certificat ici", "No certificate here yet")}</b><span>${L("Termine toutes les leçons du cours pour l'obtenir.", "Finish all the lessons in the course to earn it.")}</span><button class="btn sm" data-learn>${L("Aller au parcours", "Go to the lessons")}</button></div>`;
      $("[data-learn]", main).addEventListener("click", () => go("/learn"));
      return;
    }
    const name = state.data.name || L("Apprenti·e codeur·se", "Apprentice coder");
    main.innerHTML = `<div class="stack" style="margin-top:10px">
      <div class="cert" style="${courseStyle(c)}">
        <div class="row" style="justify-content:center">${LOGO}</div>
        <span class="eyebrow">${L("Certificat de réussite", "Certificate of achievement")}</span>
        <h1>${esc(c.title)}</h1>
        <p style="color:#4b4f5c">${L("décerné à", "awarded to")}</p>
        <div class="who">${esc(name)}</div>
        <p style="color:#4b4f5c">${L(`pour avoir terminé les ${c.lessons.length} leçons et défis du cours <b>${esc(c.title)}</b> sur Codo.`, `for completing all ${c.lessons.length} lessons and challenges of the <b>${esc(c.title)}</b> course on Codo.`)}</p>
        <div class="sig"><span>${L("Délivré le", "Issued on")} ${Codo.longDate(date)}</span><span>${L("N°", "No.")} ${esc(id.toUpperCase())}-${date.replace(/-/g, "")}</span></div>
      </div>
      ${Codo.framed ? "" : `<button class="btn ghost no-print" data-print>${icon("print")} ${L("Imprimer", "Print")}</button>`}
      ${state.data.name ? "" : `<button class="link-btn no-print" data-name>${L("Ajouter ton nom sur le certificat", "Add your name to the certificate")}</button>`}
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
      inner = `<div class="row" style="justify-content:space-between"><div class="brand">${LOGO}<span>Codo</span></div>${langSeg()}</div>
        <div class="onb-hero">
          <h1>${L("Apprends à coder, <em>cinq minutes</em> par jour.", "Learn to code, <em>five minutes</em> a day.")}</h1>
          <p class="muted" style="font-size:1.08rem">${L("Des leçons courtes et interactives en Python, JavaScript, HTML/CSS et SQL. Tu complètes du vrai code, tu l'exécutes, tu gagnes de l'XP.", "Short, interactive lessons in Python, JavaScript, HTML/CSS and SQL. You complete real code, run it and earn XP.")}</p>
          <div class="code onb-demo"><div class="code-head"><span class="dots"><i></i><i></i><i></i></span><span class="file">main.py</span></div>
            <pre>${Codo.highlight(L('nom = "Codo"\n', 'name = "Codo"\n'), "python")}<span class="b">print</span>(<span class="slot filled" style="--w:${L(3, 4)}">${L("nom", "name")}</span>)</pre>
            <div class="code-out"><span class="lbl">${L("Sortie", "Output")}</span>Codo</div></div>
        </div>
        <div class="onb-foot"><button class="btn block" data-next>${L("C'est parti", "Let's go")}</button></div>`;
    } else if (s === 1) {
      inner = `${dots}<h1>${L("Que veux-tu apprendre ?", "What do you want to learn?")}</h1><div class="course-list">${courses.list
        .map((c) => `<button class="course-card ${onb.course === c.id ? "on" : ""}" style="${courseStyle(c)}" data-course="${c.id}">${badge(c, "lg")}<div style="min-width:0"><h3>${esc(c.title)}</h3><div class="meta">${esc(c.tagline)}</div></div>${icon("chevRight")}</button>`)
        .join("")}</div>
        <div class="onb-foot"><button class="btn block" data-next ${onb.course ? "" : "disabled"}>${L("Continuer", "Continue")}</button></div>`;
    } else if (s === 2) {
      const goals = [
        [10, L("Tranquille", "Relaxed"), L("5 min / jour", "5 min / day")],
        [20, L("Régulier", "Regular"), L("10 min / jour", "10 min / day")],
        [30, L("Sérieux", "Serious"), L("15 min / jour", "15 min / day")],
        [50, "Intense", L("25 min / jour", "25 min / day")],
      ];
      inner = `${dots}<h1>${L("Ton objectif quotidien", "Your daily goal")}</h1><p class="muted">${L("Une leçon rapporte 10 à 15 XP. Tu pourras le changer dans ton profil.", "A lesson earns you 10 to 15 XP. You can change your goal in your profile.")}</p>
        <div class="goal-opts">${goals.map(([v, l, t]) => `<button class="goal-opt ${onb.goal === v ? "on" : ""}" data-goal="${v}"><b>${l}</b><span>${t} · ${v} XP</span></button>`).join("")}</div>
        <div class="onb-foot"><button class="btn block" data-next>${L("Continuer", "Continue")}</button></div>`;
    } else {
      inner = `${dots}<h1>${L("Comment t'appelles-tu ?", "What's your name?")}</h1><p class="muted">${L("Ton nom apparaît sur tes certificats et, si tu la rejoins, dans la ligue de tes amis.", "Your name appears on your certificates and, if you join it, in your friends' league.")}</p>
        <label class="sr-only" for="onb-name">${L("Ton prénom ou pseudo", "Your first name or nickname")}</label>
        <input class="text-input" id="onb-name" maxlength="24" placeholder="${L("Ton prénom ou pseudo", "Your first name or nickname")}" value="${esc(onb.name)}">
        <div class="onb-foot"><button class="btn block" data-next>${L("Commencer ma première leçon", "Start my first lesson")}</button><button class="link-btn" data-skip style="padding:8px">${L("Passer", "Skip")}</button></div>`;
    }
    app.innerHTML = `<div class="onb">${inner}</div>`;
    const next = $("[data-next]", app);
    const seg = $('[data-seg="lang"]', app);
    seg && seg.addEventListener("click", pickLang);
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
    if (a === "count" && Codo.online.enabled) return countScreen();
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
  Codo.online.countDevice();

  // Hors ligne : service worker (uniquement servi en http(s), hors cadre intégré).
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol) && !Codo.framed) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    });
  }
})();
