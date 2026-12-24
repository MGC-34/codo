/* Codo — état de l'apprenant : progression, XP, série, vies, gemmes, succès.
   Tout est stocké localement dans le navigateur (localStorage) ; seule la fiche de
   ligue est publiée en ligne, si le joueur rejoint la ligue, en plus d'un compteur
   anonyme d'appareils (voir online.js). */
(function () {
  "use strict";
  const Codo = window.Codo;
  const { L, store, dayKey, addDays } = Codo;

  const KEY = "codo.state.v1";
  const MAX_HEARTS = 5;
  const HEART_REGEN_MS = 30 * 60 * 1000;
  const REFILL_COST = 50;

  /* ---------- Registre des cours ---------- */
  const courses = {
    list: [],
    byId: {},
    // Chaque cours existe en français et en anglais, avec les mêmes identifiants : la progression
    // est donc commune. Seule la version de la langue choisie est gardée.
    register(c, lang = "fr") {
      if (lang !== Codo.lang) return;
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
    { id: "first", title: L("Premier pas", "First step"), desc: L("Termine ta première leçon", "Finish your first lesson"), icon: "star", color: "#5b8cff", test: (d) => d.stats.lessons >= 1 },
    { id: "perfect", title: L("Sans faute", "Flawless"), desc: L("Termine une leçon sans erreur", "Finish a lesson without a mistake"), icon: "check", color: "#2ed08a", test: (d) => d.stats.perfect >= 1 },
    { id: "goal", title: L("Objectif atteint", "Goal reached"), desc: L("Remplis ton objectif quotidien", "Reach your daily goal"), icon: "target", color: "#ffb020", test: (d) => d.stats.goals >= 1 },
    { id: "streak3", title: L("Lancé·e", "On a roll"), desc: L("Une série de 3 jours", "A 3-day streak"), icon: "flame", color: "#ff8a2b", test: (d) => d.bestStreak >= 3 },
    { id: "ten", title: L("Studieux·se", "Studious"), desc: L("Termine 10 leçons", "Finish 10 lessons"), icon: "book", color: "#7a6cff", test: (d) => d.stats.lessons >= 10 },
    { id: "chapter", title: L("Chapitre bouclé", "Chapter complete"), desc: L("Termine un chapitre entier", "Finish a whole chapter"), icon: "path", color: "#1fbfa0", test: (d) => d.stats.chapters >= 1 },
    { id: "builder", title: L("Bâtisseur·se", "Builder"), desc: L("Exécute un projet dans le terrain de jeu", "Run a project in the playground"), icon: "code", color: "#39c6ff", test: (d) => d.stats.runs >= 1 },
    { id: "xp250", title: "250 XP", desc: L("Cumule 250 points d'expérience", "Earn a total of 250 experience points"), icon: "bolt", color: "#ffc23d", test: (d) => d.xp >= 250 },
    { id: "streak7", title: L("Semaine de feu", "Week on fire"), desc: L("Une série de 7 jours", "A 7-day streak"), icon: "flame", color: "#ff5a3c", test: (d) => d.bestStreak >= 7 },
    { id: "perfect10", title: L("Précision", "Precision"), desc: L("10 leçons sans erreur", "10 lessons without a mistake"), icon: "target", color: "#13a868", test: (d) => d.stats.perfect >= 10 },
    { id: "polyglot", title: L("Polyglotte", "Polyglot"), desc: L("Commence 3 cours différents", "Start 3 different courses"), icon: "globe", color: "#e0559b", test: (d) => startedCourses(d) >= 3 },
    { id: "course", title: L("Diplômé·e", "Graduate"), desc: L("Termine un cours complet", "Finish an entire course"), icon: "award", color: "#e3a000", test: (d) => d.stats.courses >= 1 },
    { id: "xp1000", title: L("1 000 XP", "1,000 XP"), desc: L("Cumule 1 000 points d'expérience", "Earn a total of 1,000 experience points"), icon: "crown", color: "#c79bff", test: (d) => d.xp >= 1000 },
    { id: "streak30", title: L("Inarrêtable", "Unstoppable"), desc: L("Une série de 30 jours", "A 30-day streak"), icon: "flame", color: "#d6336c", test: (d) => d.bestStreak >= 30 },
  ];
  function startedCourses(d) {
    const ids = new Set(Object.keys(d.done).map((k) => k.split("/")[0]));
    return ids.size;
  }

  const AV_COLORS = ["#5b8cff", "#ff8a2b", "#2ed08a", "#e0559b", "#9b5cf0", "#1fbfa0", "#e5375b", "#e3a000", "#39a0ff", "#7a6cff"];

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
      online: { joined: false },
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
      Codo.online && Codo.online.sync();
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
        Codo.toast(L(`Succès débloqué : ${a.title}`, `Achievement unlocked: ${a.title}`), "award");
      });
    },
  };

  delete S.data.league; // ancienne ligue simulée
  S.syncHearts();
  Codo.state = S;
})();
