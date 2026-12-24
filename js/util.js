/* Codo — utilitaires partagés : DOM, icônes, texte, stockage, sons, confettis, modales. */
(function () {
  "use strict";
  const Codo = (window.Codo = window.Codo || {});

  /* ---------- Langue ---------- */
  // Français par défaut ; l'anglais est une option (écran d'accueil et Profil → Réglages).
  // Chaque texte de l'interface est écrit dans les deux langues, côte à côte : L("Bonjour", "Hello").
  // Les cours anglais sont dans js/courses/en/, avec les mêmes identifiants que les cours français.
  const LANG_KEY = "codo.lang";
  const LANGS = [["fr", "Français"], ["en", "English"]];
  let lang = "fr";
  try {
    if (localStorage.getItem(LANG_KEY) === "en") lang = "en";
  } catch (e) {}
  const L = (fr, en) => (lang === "en" ? en : fr);
  function setLang(l) {
    try {
      localStorage.setItem(LANG_KEY, l);
    } catch (e) {}
    location.reload();
  }

  /* ---------- DOM ---------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // Crée un élément depuis une chaîne HTML (premier nœud).
  function html(str) {
    const t = document.createElement("template");
    t.innerHTML = str.trim();
    return t.content.firstElementChild;
  }

  /* ---------- Icônes (24×24, trait) ---------- */
  const ICONS = {
    flame: '<path d="M12 22c4.4 0 7-2.9 7-6.6 0-3.3-2-5.6-3.6-7.4-.5 1.9-1.5 3.1-2.6 3.6.3-3.4-1.2-6.6-4.3-9.1.3 3.2-1.2 5.2-2.7 7C4.4 11.2 5 13 5 15.4 5 19.1 7.6 22 12 22Z"/>',
    gem: '<path d="M6 3h12l4 6-10 12L2 9l4-6Z"/><path d="M2 9h20M12 21 8 9l4-6 4 6-4 12"/>',
    heart: '<path d="M12 20.5S3 15.2 3 8.9A4.9 4.9 0 0 1 12 6a4.9 4.9 0 0 1 9 2.9c0 6.3-9 11.6-9 11.6Z"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9L12 3Z"/>',
    play: '<path d="M7 4.5v15l12.5-7.5L7 4.5Z"/>',
    code: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.5 4l-3 16"/>',
    trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5M12 14v4M8 21h8M9.5 18h5"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.2-4 4.3-6 8-6s6.8 2 8 6"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/>',
    path: '<circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h6.5"/>',
    chevDown: '<path d="m6 9 6 6 6-6"/>',
    chevLeft: '<path d="m15 18-6-6 6-6"/>',
    chevRight: '<path d="m9 18 6-6-6-6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
    terminal: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 3 3-3 3M13 15h4"/>',
    db: '<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v13c0 1.7 3.6 3 8 3s8-1.3 8-3v-13M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
    bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.8.6 1.1 1.4 1.1 2.2h5c0-.8.3-1.6 1.1-2.2A6 6 0 0 0 12 3Z"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.6-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5L20 16M20 20v-4h-4"/>',
    volume: '<path d="M4 9.5h4L13 5v14l-5-4.5H4v-5Z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    award: '<circle cx="12" cy="9" r="6"/><path d="m8.5 13.8-1.5 7.2 5-2.6 5 2.6-1.5-7.2"/>',
    crown: '<path d="m3 8 4.5 4L12 5l4.5 7L21 8l-2 11H5L3 8Z"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z"/><path d="M14 3v5h5"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    rotate: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/>',
    sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"/>',
    arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    shield: '<path d="M12 3 5 6v6c0 4.4 3 8 7 9 4-1 7-4.6 7-9V6l-7-3Z"/>',
    print: '<path d="M7 9V3h10v6M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><rect x="7" y="14" width="10" height="7" rx="1"/>',
  };
  const FILLED = new Set(["flame", "gem", "heart", "bolt", "star", "play"]);
  function icon(name, cls = "") {
    const filled = FILLED.has(name) && !/\bline\b/.test(cls);
    return `<svg class="i ${filled ? "fill" : ""} ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ""}</svg>`;
  }

  const LOGO = `<svg class="logo" viewBox="0 0 48 48" aria-hidden="true">
    <rect x="2" y="2" width="44" height="44" rx="14" fill="var(--brand)"/>
    <rect x="2" y="38" width="44" height="8" rx="4" fill="var(--brand-shade)" opacity=".7"/>
    <path d="M19 15 10 24l9 9" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="31" cy="24" r="7.5" fill="none" stroke="#fff" stroke-width="4.5"/>
    <circle cx="33" cy="22" r="2.2" fill="#fff"/>
  </svg>`;

  /* ---------- Texte : mini-markdown ---------- */
  // **gras**, `code`, *italique*, paragraphes séparés par une ligne vide.
  function inline(s) {
    return esc(s)
      .replace(/`([^`]+)`/g, (_, c) => `<code>${c}</code>`)
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, "$1<em>$2</em>");
  }
  function md(s) {
    return String(s)
      .trim()
      .split(/\n\s*\n/)
      .map((p) => `<p>${inline(p).replace(/\n/g, "<br>")}</p>`)
      .join("");
  }

  /* ---------- Hasard ---------- */
  function shuffle(arr, rnd = Math.random) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /* ---------- Dates ---------- */
  function dayKey(d = new Date()) {
    const z = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  }
  function addDays(key, n) {
    const [y, m, d] = key.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + n);
    return dayKey(dt);
  }
  function weekKey(d = new Date()) {
    // Semaine ISO : lundi → dimanche.
    const dt = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = dt.getUTCDay() || 7;
    dt.setUTCDate(dt.getUTCDate() + 4 - day);
    const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
    const wk = Math.ceil(((dt - yearStart) / 86400000 + 1) / 7);
    return `${dt.getUTCFullYear()}-S${String(wk).padStart(2, "0")}`;
  }
  const DAYS_SHORT = L(["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"], ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]);
  const MONTHS = L(
    ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
    ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
  );
  function longDate(key) {
    const [y, m, d] = key.split("-").map(Number);
    return L(`${d} ${MONTHS[m - 1]} ${y}`, `${MONTHS[m - 1]} ${d}, ${y}`);
  }
  // « 0 jour » en français, mais « 0 days » en anglais.
  function plural(n, one, many) {
    return `${n} ${L(Math.abs(n) > 1, Math.abs(n) !== 1) ? many : one}`;
  }
  function fmtDuration(ms) {
    const s = Math.max(0, Math.round(ms / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }

  /* ---------- Stockage ---------- */
  const store = {
    get(key, fallback) {
      try {
        const v = localStorage.getItem(key);
        return v == null ? fallback : JSON.parse(v);
      } catch (e) {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
      } catch (e) {
        return false;
      }
    },
    remove(key) {
      try {
        localStorage.removeItem(key);
      } catch (e) {}
    },
  };

  /* ---------- Sons (WebAudio, aucun fichier) ---------- */
  let actx = null;
  function tone(freq, start, dur, type = "sine", gain = 0.12) {
    const o = actx.createOscillator();
    const g = actx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, actx.currentTime + start);
    g.gain.setValueAtTime(0.0001, actx.currentTime + start);
    g.gain.exponentialRampToValueAtTime(gain, actx.currentTime + start + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + start + dur);
    o.connect(g).connect(actx.destination);
    o.start(actx.currentTime + start);
    o.stop(actx.currentTime + start + dur + 0.05);
  }
  function sound(kind) {
    if (!Codo.state || !Codo.state.data.settings.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === "suspended") actx.resume();
      if (kind === "good") {
        tone(660, 0, 0.12, "triangle");
        tone(990, 0.09, 0.22, "triangle");
      } else if (kind === "bad") {
        tone(220, 0, 0.18, "square", 0.05);
        tone(185, 0.12, 0.25, "square", 0.05);
      } else if (kind === "tap") {
        tone(520, 0, 0.05, "sine", 0.05);
      } else if (kind === "finish") {
        [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.3, "triangle", 0.1));
      } else if (kind === "unlock") {
        tone(784, 0, 0.1, "sine");
        tone(1175, 0.08, 0.25, "sine");
      }
    } catch (e) {}
  }
  function buzz(pattern) {
    try {
      if (navigator.vibrate) navigator.vibrate(pattern);
    } catch (e) {}
  }

  /* ---------- Confettis ---------- */
  function confetti() {
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cv = document.createElement("canvas");
    cv.className = "confetti";
    document.body.appendChild(cv);
    const ctx = cv.getContext("2d");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = (cv.width = innerWidth * dpr);
    const H = (cv.height = innerHeight * dpr);
    const css = getComputedStyle(document.documentElement);
    const colors = ["--brand", "--good", "--xp", "--flame", "--gem", "--heart"].map((v) => css.getPropertyValue(v).trim() || "#fff");
    const parts = Array.from({ length: 140 }, () => ({
      x: W / 2 + (Math.random() - 0.5) * W * 0.3,
      y: H * 0.35,
      vx: (Math.random() - 0.5) * 18 * dpr,
      vy: (-Math.random() * 16 - 6) * dpr,
      r: (4 + Math.random() * 5) * dpr,
      rot: Math.random() * 6,
      vr: (Math.random() - 0.5) * 0.4,
      c: colors[Math.floor(Math.random() * colors.length)],
    }));
    let frame = 0;
    (function tick() {
      ctx.clearRect(0, 0, W, H);
      for (const p of parts) {
        p.vy += 0.45 * dpr;
        p.vx *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.c;
        ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);
        ctx.restore();
      }
      if (++frame < 160) requestAnimationFrame(tick);
      else cv.remove();
    })();
  }

  /* ---------- Toasts et modales ---------- */
  function toast(text, ic = "sparkle") {
    let zone = $(".toast-zone");
    if (!zone) {
      zone = html('<div class="toast-zone" role="status" aria-live="polite"></div>');
      document.body.appendChild(zone);
    }
    const t = html(`<div class="toast">${icon(ic)}<span>${esc(text)}</span></div>`);
    zone.appendChild(t);
    setTimeout(() => t.remove(), 3200);
  }

  // modal({art, title, text, actions:[{label, cls, onClick}]}) — renvoie une fonction de fermeture.
  function modal({ art = "", title = "", text = "", body = "", actions = [], dismissable = true }) {
    const back = html(`<div class="modal-back" role="dialog" aria-modal="true">
      <div class="modal">
        ${art ? `<div class="art">${art}</div>` : ""}
        ${title ? `<h2>${esc(title)}</h2>` : ""}
        ${text ? `<p>${inline(text)}</p>` : ""}
        ${body}
        <div class="actions"></div>
      </div></div>`);
    const close = () => {
      back.remove();
      document.removeEventListener("keydown", onKey);
    };
    const onKey = (e) => {
      if (e.key === "Escape" && dismissable) close();
    };
    actions.forEach((a) => {
      const b = html(`<button class="btn block ${a.cls || ""}">${a.label}</button>`);
      b.addEventListener("click", () => {
        if (a.keepOpen !== true) close();
        a.onClick && a.onClick(back);
      });
      $(".actions", back).appendChild(b);
    });
    if (dismissable) back.addEventListener("click", (e) => e.target === back && close());
    document.addEventListener("keydown", onKey);
    document.body.appendChild(back);
    const first = $(".actions .btn", back);
    first && first.focus();
    return close;
  }
  function confirmBox({ title, text, ok = L("Confirmer", "Confirm"), okCls = "bad", cancel = L("Annuler", "Cancel") }) {
    return new Promise((resolve) => {
      modal({
        title,
        text,
        actions: [
          { label: ok, cls: okCls, onClick: () => resolve(true) },
          { label: cancel, cls: "ghost", onClick: () => resolve(false) },
        ],
      });
    });
  }

  // Vrai quand la page tourne dans un cadre (aperçu intégré) : l'impression y est indisponible.
  const framed = (() => {
    try {
      return window.self !== window.top;
    } catch (e) {
      return true;
    }
  })();

  Object.assign(Codo, {
    lang, LANGS, L, setLang,
    $, $$, esc, html, icon, LOGO, inline, md, shuffle,
    dayKey, addDays, weekKey, DAYS_SHORT, longDate, plural, fmtDuration,
    store, sound, buzz, confetti, toast, modal, confirmBox, framed,
  });
})();
