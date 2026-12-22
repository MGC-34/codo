/* Codo — état de l'apprenant : progression, XP, série, vies, gemmes, succès, ligue.
   Tout est stocké localement dans le navigateur (localStorage). */
(function () {
  "use strict";
  const Codo = window.Codo;
  const { store, dayKey, addDays, weekKey, seeded } = Codo;

  const KEY = "codo.state.v1";
  const MAX_HEARTS = 5;
  const HEART_REGEN_MS = 30 * 60 * 1000;
  const REFILL_COST = 50;

  /* ---------- Registre des cours ---------- */
  const courses = {
    list: [],
    byId: {},
    register(c) {
      c.chapters.forEach((ch, ci) => {
        ch.course = c.id;
        ch.index = ci;
        ch.lessons.forEach((l) => {
          l.course = c.id;
          l.chapter = ch.id;
          l.key = `${c.id}/${l.id}`;
        });
      });
      c.lessons = c.chapters.flatMap((ch) => ch.lessons);
      this.list.push(c);
      this.byId[c.id] = c;
    },
    lesson(courseId, lessonId) {
      const c = this.byId[courseId];
      return c && c.lessons.find((l) => l.id === lessonId);
    },
  };
  Codo.courses = courses;

  /* ---------- Succès ---------- */
  const ACHIEVEMENTS = [
    { id: "first", title: "Premier pas", desc: "Termine ta première leçon", icon: "star", color: "#5b8cff", test: (d) => d.stats.lessons >= 1 },
    { id: "perfect", title: "Sans faute", desc: "Termine une leçon sans erreur", icon: "check", color: "#2ed08a", test: (d) => d.stats.perfect >= 1 },
    { id: "goal", title: "Objectif atteint", desc: "Remplis ton objectif quotidien", icon: "target", color: "#ffb020", test: (d) => d.stats.goals >= 1 },
    { id: "streak3", title: "Lancé·e", desc: "Une série de 3 jours", icon: "flame", color: "#ff8a2b", test: (d) => d.bestStreak >= 3 },
    { id: "ten", title: "Studieux·se", desc: "Termine 10 leçons", icon: "book", color: "#7a6cff", test: (d) => d.stats.lessons >= 10 },
    { id: "chapter", title: "Chapitre bouclé", desc: "Termine un chapitre entier", icon: "path", color: "#1fbfa0", test: (d) => d.stats.chapters >= 1 },
    { id: "builder", title: "Bâtisseur·se", desc: "Exécute un projet dans le terrain de jeu", icon: "code", color: "#39c6ff", test: (d) => d.stats.runs >= 1 },
    { id: "xp250", title: "250 XP", desc: "Cumule 250 points d'expérience", icon: "bolt", color: "#ffc23d", test: (d) => d.xp >= 250 },
    { id: "streak7", title: "Semaine de feu", desc: "Une série de 7 jours", icon: "flame", color: "#ff5a3c", test: (d) => d.bestStreak >= 7 },
    { id: "perfect10", title: "Précision", desc: "10 leçons sans erreur", icon: "target", color: "#13a868", test: (d) => d.stats.perfect >= 10 },
    { id: "polyglot", title: "Polyglotte", desc: "Commence 3 cours différents", icon: "globe", color: "#e0559b", test: (d) => startedCourses(d) >= 3 },
    { id: "course", title: "Diplômé·e", desc: "Termine un cours complet", icon: "award", color: "#e3a000", test: (d) => d.stats.courses >= 1 },
    { id: "xp1000", title: "1 000 XP", desc: "Cumule 1 000 points d'expérience", icon: "crown", color: "#c79bff", test: (d) => d.xp >= 1000 },
    { id: "streak30", title: "Inarrêtable", desc: "Une série de 30 jours", icon: "flame", color: "#d6336c", test: (d) => d.bestStreak >= 30 },
  ];
  function startedCourses(d) {
    const ids = new Set(Object.keys(d.done).map((k) => k.split("/")[0]));
    return ids.size;
  }

  /* ---------- Ligues ---------- */
  const TIERS = [
    { name: "Bronze", color: "#c98a4b" },
    { name: "Argent", color: "#a9b4c6" },
    { name: "Or", color: "#f2c230" },
    { name: "Saphir", color: "#3d7bf2" },
    { name: "Rubis", color: "#e5375b" },
    { name: "Émeraude", color: "#1fbf7a" },
    { name: "Améthyste", color: "#9b5cf0" },
    { name: "Perle", color: "#e3cfb4" },
    { name: "Obsidienne", color: "#4a4f5e" },
    { name: "Diamant", color: "#6fe3f5" },
  ];
  const BOT_NAMES = [
    "Léa", "Yanis", "Camille", "Noah", "Inès", "Lucas", "Chloé", "Hugo", "Manon", "Ethan", "Jade", "Louis",
    "Zoé", "Gabriel", "Sarah", "Adam", "Emma", "Rayan", "Lina", "Tom", "Aya", "Nathan", "Mila", "Sacha",
    "Nora", "Théo", "Alice", "Malik", "Anaïs", "Kenji", "Priya", "Mateo", "Sofia", "Omar", "Elif", "Jonas",
    "Amara", "Diego", "Yuki", "Leïla", "Bastien", "Fatou", "Quentin", "Maëlle",
  ];
  const AV_COLORS = ["#5b8cff", "#ff8a2b", "#2ed08a", "#e0559b", "#9b5cf0", "#1fbfa0", "#e5375b", "#e3a000", "#39a0ff", "#7a6cff"];
  const LEAGUE_SIZE = 20;
  const PROMOTE = 5;
  const DEMOTE = 5;

  function weekStart(d = new Date()) {
    const dt = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const day = (dt.getDay() + 6) % 7; // lundi = 0
    dt.setDate(dt.getDate() - day);
    return dt;
  }
  function bots(week, tier) {
    const rnd = seeded(`${week}|${tier}`);
    const names = Codo.shuffle(BOT_NAMES, rnd).slice(0, LEAGUE_SIZE - 1);
    return names.map((name, i) => {
      const lazy = rnd() < 0.25;
      const pace = lazy ? rnd() * 8 : (12 + rnd() * 55) * (1 + tier * 0.18);
      const suffix = rnd() < 0.5 ? "" : ["_dev", ".code", "42", "_py", "js", "07", "_x"][Math.floor(rnd() * 7)];
      return { id: `bot${i}`, name: name + suffix, pace, color: AV_COLORS[Math.floor(rnd() * AV_COLORS.length)] };
    });
  }
  function standings(week, tier, myXp, myName, elapsedDays) {
    const rows = bots(week, tier).map((b) => ({ ...b, xp: Math.floor(b.pace * elapsedDays) }));
    rows.push({ id: "me", name: myName || "Toi", xp: myXp, me: true });
    rows.sort((a, b) => b.xp - a.xp || (a.me ? -1 : b.me ? 1 : 0));
    return rows;
  }

  /* ---------- État par défaut ---------- */
  function fresh() {
    return {
      v: 1,
      onboarded: false,
      name: "",
      color: AV_COLORS[0],
      course: "python",
      dailyGoal: 20,
      xp: 0,
      gems: 100,
      hearts: MAX_HEARTS,
      heartsTs: Date.now(),
      streak: 0,
      bestStreak: 0,
      lastDay: null,
      days: {},
      done: {},
      certificates: {},
      achievements: {},
      stats: { lessons: 0, perfect: 0, chapters: 0, courses: 0, runs: 0, goals: 0, right: 0, wrong: 0, completions: 0 },
      league: { week: weekKey(), tier: 0, xp: 0, last: null },
      projects: null,
      settings: { sound: true, theme: "auto" },
      joined: dayKey(),
    };
  }
  function merge(base, saved) {
    for (const k of Object.keys(saved || {})) {
      const v = saved[k];
      if (v && typeof v === "object" && !Array.isArray(v) && base[k] && typeof base[k] === "object" && !Array.isArray(base[k])) {
        merge(base[k], v);
      } else {
        base[k] = v;
      }
    }
    return base;
  }

  const S = {
    data: merge(fresh(), store.get(KEY, null)),
    MAX_HEARTS,
    REFILL_COST,
    HEART_REGEN_MS,
    ACHIEVEMENTS,
    TIERS,
    AV_COLORS,
    save() {
      store.set(KEY, this.data);
    },
    reset() {
      store.remove(KEY);
      this.data = fresh();
      this.save();
    },

    /* --- Série --- */
    streakNow() {
      const d = this.data;
      const today = dayKey();
      if (d.lastDay === today || d.lastDay === addDays(today, -1)) return d.streak;
      return 0;
    },
    activeToday() {
      return this.data.lastDay === dayKey();
    },
    touchDay() {
      const d = this.data;
      const today = dayKey();
      if (d.lastDay === today) return false;
      d.streak = d.lastDay === addDays(today, -1) ? d.streak + 1 : 1;
      d.bestStreak = Math.max(d.bestStreak, d.streak);
      d.lastDay = today;
      return true;
    },

    /* --- XP --- */
    xpToday() {
      return this.data.days[dayKey()] || 0;
    },
    addXp(n) {
      const d = this.data;
      const k = dayKey();
      d.days[k] = (d.days[k] || 0) + n;
      d.xp += n;
      this.syncLeague();
      d.league.xp += n;
    },

    /* --- Vies --- */
    syncHearts() {
      const d = this.data;
      if (d.hearts >= MAX_HEARTS) {
        d.hearts = MAX_HEARTS;
        d.heartsTs = Date.now();
        return;
      }
      const gained = Math.floor((Date.now() - d.heartsTs) / HEART_REGEN_MS);
      if (gained > 0) {
        d.hearts = Math.min(MAX_HEARTS, d.hearts + gained);
        d.heartsTs += gained * HEART_REGEN_MS;
        if (d.hearts >= MAX_HEARTS) d.heartsTs = Date.now();
        this.save();
      }
    },
    hearts() {
      this.syncHearts();
      return this.data.hearts;
    },
    nextHeartIn() {
      this.syncHearts();
      if (this.data.hearts >= MAX_HEARTS) return 0;
      return HEART_REGEN_MS - (Date.now() - this.data.heartsTs);
    },
    loseHeart() {
      this.syncHearts();
      const d = this.data;
      if (d.hearts >= MAX_HEARTS) d.heartsTs = Date.now();
      d.hearts = Math.max(0, d.hearts - 1);
      this.save();
      return d.hearts;
    },
    refillHearts() {
      const d = this.data;
      if (d.gems < REFILL_COST) return false;
      d.gems -= REFILL_COST;
      d.hearts = MAX_HEARTS;
      d.heartsTs = Date.now();
      this.save();
      return true;
    },

    /* --- Progression --- */
    isDone(lesson) {
      return !!this.data.done[lesson.key];
    },
    isUnlocked(lesson) {
      const c = courses.byId[lesson.course];
      const i = c.lessons.indexOf(lesson);
      return i === 0 || this.isDone(lesson) || this.isDone(c.lessons[i - 1]);
    },
    courseProgress(c) {
      const done = c.lessons.filter((l) => this.isDone(l)).length;
      return { done, total: c.lessons.length, pct: Math.round((done / c.lessons.length) * 100) };
    },
    nextLesson(c) {
      return c.lessons.find((l) => !this.isDone(l)) || null;
    },
    recordAnswer(ok) {
      this.data.stats[ok ? "right" : "wrong"]++;
    },
    completeLesson(lesson, { mistakes, review }) {
      const d = this.data;
      const c = courses.byId[lesson.course];
      const firstTime = !this.isDone(lesson);
      const perfect = mistakes === 0;
      const goalBefore = this.xpToday();
      const res = { firstTime, perfect, review: !!review, xp: 0, gems: 0, heartBonus: false, streakUp: false, goalReached: false, chapterDone: null, courseDone: false };

      res.xp = review ? 5 : 10 + (perfect ? 5 : 0);
      res.gems = review ? 2 : 5 + (perfect ? 5 : 0);
      if (review && d.hearts < MAX_HEARTS) {
        d.hearts++;
        res.heartBonus = true;
      }
      d.done[lesson.key] = { at: dayKey(), mistakes: Math.min(mistakes, d.done[lesson.key] ? d.done[lesson.key].mistakes : 99) };
      d.stats.completions++;
      if (firstTime) d.stats.lessons++;
      if (perfect && !review) d.stats.perfect++;

      this.addXp(res.xp);
      res.streakUp = this.touchDay();
      res.streak = d.streak;
      if (goalBefore < d.dailyGoal && this.xpToday() >= d.dailyGoal) {
        res.goalReached = true;
        res.gems += 15;
        d.stats.goals++;
      }
      d.gems += res.gems;

      if (firstTime) {
        const ch = c.chapters.find((x) => x.id === lesson.chapter);
        if (ch.lessons.every((l) => this.isDone(l))) {
          res.chapterDone = ch;
          d.stats.chapters++;
        }
        if (c.lessons.every((l) => this.isDone(l))) {
          res.courseDone = true;
          d.stats.courses++;
          d.certificates[c.id] = dayKey();
        }
      }
      res.achievements = this.checkAchievements();
      this.save();
      return res;
    },
    checkAchievements() {
      const d = this.data;
      const fresh = [];
      for (const a of ACHIEVEMENTS) {
        if (!d.achievements[a.id] && a.test(d)) {
          d.achievements[a.id] = dayKey();
          fresh.push(a);
        }
      }
      return fresh;
    },
    noteRun() {
      this.data.stats.runs++;
      const got = this.checkAchievements();
      this.save();
      got.forEach((a) => {
        Codo.sound("unlock");
        Codo.toast(`Succès débloqué : ${a.title}`, "award");
      });
    },

    /* --- Ligue --- */
    syncLeague() {
      const L = this.data.league;
      const wk = weekKey();
      if (L.week === wk) return null;
      // Classement final de la semaine écoulée.
      const rows = standings(L.week, L.tier, L.xp, this.data.name, 7);
      const rank = rows.findIndex((r) => r.me) + 1;
      let moved = 0;
      if (rank <= PROMOTE && L.tier < TIERS.length - 1 && L.xp > 0) moved = 1;
      else if (rank > LEAGUE_SIZE - DEMOTE && L.tier > 0) moved = -1;
      L.last = { week: L.week, rank, tier: L.tier, moved, seen: false };
      L.tier += moved;
      L.week = wk;
      L.xp = 0;
      this.save();
      return L.last;
    },
    leagueTable() {
      this.syncLeague();
      const L = this.data.league;
      const start = weekStart();
      const elapsed = Math.min(7, (Date.now() - start.getTime()) / 86400000);
      const rows = standings(L.week, L.tier, L.xp, this.data.name, elapsed);
      const end = new Date(start);
      end.setDate(end.getDate() + 7);
      const daysLeft = Math.max(0, Math.ceil((end - Date.now()) / 86400000));
      return { rows, tier: L.tier, daysLeft, promote: L.tier < TIERS.length - 1 ? PROMOTE : 0, demote: L.tier > 0 ? DEMOTE : 0, size: LEAGUE_SIZE };
    },
  };

  S.syncHearts();
  S.syncLeague();
  Codo.state = S;
})();
