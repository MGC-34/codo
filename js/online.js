/* Codo — ligue en ligne entre amis.
   Chaque appareil se connecte avec un compte anonyme Firebase, puis publie sa fiche
   (pseudo, couleur, XP de la semaine, XP total, série) dans Cloud Firestore.
   Tout passe par les API REST de Firebase : pas de bibliothèque à charger.
   La ligue est désactivée tant que js/config.js n'est pas rempli. */
(function () {
  "use strict";
  const Codo = window.Codo;
  const { store, dayKey, addDays, weekKey } = Codo;

  // window.CODO_CONFIG permet aux tests de viser l'émulateur Firebase.
  const cfg = ((window.CODO_CONFIG || Codo.config || {}).firebase) || {};
  const enabled = !!(cfg.apiKey && cfg.projectId);
  const emu = cfg.emulator; // { auth: "http://127.0.0.1:9099", firestore: "http://127.0.0.1:8080" }
  const AUTH_URL = emu ? `${emu.auth}/identitytoolkit.googleapis.com/v1` : "https://identitytoolkit.googleapis.com/v1";
  const TOKEN_URL = emu ? `${emu.auth}/securetoken.googleapis.com/v1` : "https://securetoken.googleapis.com/v1";
  const DOCS_URL = `${emu ? emu.firestore : "https://firestore.googleapis.com"}/v1/projects/${cfg.projectId}/databases/(default)/documents`;

  const AUTH_KEY = "codo.auth.v1";
  const CACHE_KEY = "codo.league.v1";

  /* ---------- Requêtes ---------- */
  async function request(method, url, { json, form, token } = {}) {
    const headers = {};
    let body;
    if (json) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(json);
    } else if (form) {
      headers["Content-Type"] = "application/x-www-form-urlencoded";
      body = new URLSearchParams(form).toString();
    }
    if (token) headers.Authorization = "Bearer " + token;
    const res = await fetch(url, { method, headers, body });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error((data.error && data.error.message) || "HTTP " + res.status);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  /* ---------- Compte anonyme ---------- */
  let auth = store.get(AUTH_KEY, null); // { uid, refresh, token, exp }
  let pendingAuth = null;
  function keep(uid, refresh, token, expiresIn) {
    auth = { uid, refresh, token, exp: Date.now() + Number(expiresIn) * 1000 };
    store.set(AUTH_KEY, auth);
    return auth;
  }
  async function signIn() {
    if (auth && auth.token && auth.exp > Date.now() + 60000) return auth;
    if (auth && auth.refresh) {
      try {
        const r = await request("POST", `${TOKEN_URL}/token?key=${cfg.apiKey}`, { form: { grant_type: "refresh_token", refresh_token: auth.refresh } });
        return keep(r.user_id, r.refresh_token, r.id_token, r.expires_in);
      } catch (e) {
        if (e.status !== 400) throw e; // compte introuvable : on en crée un nouveau
      }
    }
    const r = await request("POST", `${AUTH_URL}/accounts:signUp?key=${cfg.apiKey}`, { json: { returnSecureToken: true } });
    return keep(r.localId, r.refreshToken, r.idToken, r.expiresIn);
  }
  function session() {
    if (!pendingAuth) pendingAuth = signIn().finally(() => (pendingAuth = null));
    return pendingAuth;
  }

  /* ---------- Fiche du joueur ---------- */
  function mondayKey(offsetWeeks = 0) {
    const dt = new Date();
    dt.setDate(dt.getDate() - ((dt.getDay() + 6) % 7) + offsetWeeks * 7);
    return dayKey(dt);
  }
  function weekXp(offsetWeeks) {
    const days = Codo.state.data.days;
    let k = mondayKey(offsetWeeks);
    let sum = 0;
    for (let i = 0; i < 7; i++, k = addDays(k, 1)) sum += days[k] || 0;
    return sum;
  }
  function lastWeekKey() {
    const dt = new Date();
    dt.setDate(dt.getDate() - 7);
    return weekKey(dt);
  }
  function profile() {
    const d = Codo.state.data;
    return {
      name: d.name.slice(0, 24),
      color: d.color,
      week: weekKey(),
      weekXp: weekXp(0),
      lastWeek: lastWeekKey(),
      lastWeekXp: weekXp(-1),
      xp: d.xp,
      streak: Codo.state.streakNow(),
      day: d.lastDay || "",
    };
  }
  const encode = (o) => ({
    fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "number" ? { integerValue: String(Math.round(v)) } : { stringValue: String(v) }])),
  });
  function decode(doc) {
    const o = { id: doc.name.split("/").pop() };
    for (const [k, v] of Object.entries(doc.fields || {})) {
      o[k] = "integerValue" in v ? Number(v.integerValue) : "doubleValue" in v ? Number(v.doubleValue) : v.stringValue;
    }
    return o;
  }

  /* ---------- Synchronisation ---------- */
  const joined = () => enabled && !!Codo.state.data.online.joined && !!Codo.state.data.name;
  async function push() {
    const a = await session();
    await request("PATCH", `${DOCS_URL}/players/${a.uid}`, { json: encode(profile()), token: a.token });
  }
  let timer = null;
  let chain = Promise.resolve();
  // Publie la fiche un peu plus tard (plusieurs changements rapprochés = un seul envoi).
  function sync(delay = 600) {
    if (!joined()) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      chain = chain.then(push).catch(() => {}); // hors ligne : nouvel essai au prochain lancement
    }, delay);
  }
  window.addEventListener("online", () => sync());

  async function join(name) {
    const d = Codo.state.data;
    const before = { name: d.name, joined: d.online.joined };
    d.name = name.trim().slice(0, 24);
    d.online.joined = true;
    try {
      await push();
      Codo.state.save();
    } catch (e) {
      d.name = before.name;
      d.online.joined = before.joined;
      throw e;
    }
  }
  async function leave() {
    const d = Codo.state.data;
    if (enabled && d.online.joined) {
      const a = await session();
      await request("DELETE", `${DOCS_URL}/players/${a.uid}`, { token: a.token });
    }
    d.online.joined = false;
    Codo.state.save();
    store.remove(CACHE_KEY);
  }

  /* ---------- Classement ---------- */
  async function load() {
    const a = await session();
    const r = await request("GET", `${DOCS_URL}/players?pageSize=300`, { token: a.token });
    const players = (r.documents || []).map(decode);
    store.set(CACHE_KEY, { at: Date.now(), players });
    return players;
  }
  const cached = () => store.get(CACHE_KEY, null);

  // Construit le classement à partir des fiches : l'XP d'une autre semaine compte pour 0
  // et une série interrompue depuis plus d'un jour retombe à 0.
  function standings(players, mode) {
    const wk = weekKey();
    const lw = lastWeekKey();
    const today = dayKey();
    const yesterday = addDays(today, -1);
    const myId = auth && auth.uid;
    const rows = players
      .filter((p) => p.id !== myId)
      .map((p) => ({
        id: p.id,
        name: p.name || "?",
        color: p.color,
        week: p.week === wk ? p.weekXp || 0 : 0,
        last: p.week === lw ? p.weekXp || 0 : p.lastWeek === lw ? p.lastWeekXp || 0 : 0,
        total: p.xp || 0,
        streak: p.day === today || p.day === yesterday ? p.streak || 0 : 0,
      }));
    if (joined()) {
      const me = profile();
      rows.push({ id: myId || "me", me: true, name: me.name, color: me.color, week: me.weekXp, last: me.lastWeekXp, total: me.xp, streak: me.streak });
    }
    const key = mode === "total" ? "total" : "week";
    rows.sort((a, b) => b[key] - a[key] || b.total - a.total || a.name.localeCompare(b.name, "fr"));
    const champ = rows.filter((r) => r.last > 0).sort((a, b) => b.last - a.last)[0] || null;
    return { rows, champ };
  }
  function daysLeft() {
    const end = new Date(mondayKey(1) + "T00:00:00");
    return Math.max(1, Math.ceil((end - Date.now()) / 86400000));
  }

  Codo.online = { enabled, joined, sync, join, leave, load, cached, standings, daysLeft };
})();
