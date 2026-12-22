/* Codo — coloration syntaxique légère (Python, JavaScript, HTML, CSS, SQL).
   Les caractères d'usage privé U+E000–U+E0FF traversent intacts : ils servent
   de marqueurs pour les blancs des exercices. */
(function () {
  "use strict";
  const Codo = window.Codo;
  const esc = Codo.esc;

  const span = (cls, s) => (cls ? `<span class="${cls}">${esc(s)}</span>` : esc(s));
  const words = (s) => new Set(s.split(/\s+/));

  // Lexer générique : chaque règle = [regex collante, classe | fonction(texte, src, fin) → html].
  function lex(src, rules) {
    let out = "";
    let i = 0;
    const n = src.length;
    outer: while (i < n) {
      for (const [re, cls] of rules) {
        re.lastIndex = i;
        const m = re.exec(src);
        if (m && m[0].length) {
          const end = i + m[0].length;
          out += typeof cls === "function" ? cls(m[0], src, end) : span(cls, m[0]);
          i = end;
          continue outer;
        }
      }
      out += esc(src[i]);
      i++;
    }
    return out;
  }

  const nextChar = (src, end) => {
    const m = /^\s*(.)/.exec(src.slice(end, end + 40));
    return m ? m[1] : "";
  };

  /* ---------- Python ---------- */
  const PY_KW = words("and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case");
  const PY_CONST = words("True False None");
  const PY_BI = words("print input len range int str float bool list dict set tuple type abs min max sum round sorted reversed enumerate zip map filter open isinstance chr ord any all");
  const pyIdent = (w, src, end) => {
    if (PY_KW.has(w)) return span("k", w);
    if (PY_CONST.has(w)) return span("n", w);
    if (PY_BI.has(w)) return span("b", w);
    if (nextChar(src, end) === "(") return span("f", w);
    return esc(w);
  };
  const PY = [
    [/#[^\n]*/y, "c"],
    [/[rRbBfFuU]{0,2}(?:"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$))/y, "s"],
    [/[rRbBfFuU]{0,2}(?:"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?)/y, "s"],
    [/\d[\d_]*(?:\.\d*)?(?:[eE][+-]?\d+)?/y, "n"],
    [/[\p{L}_][\p{L}\p{N}_]*/uy, pyIdent],
    [/[+\-*/%=<>!&|^~]+/y, "o"],
  ];

  /* ---------- JavaScript ---------- */
  const JS_KW = words("let const var function return if else for while do break continue new class extends this typeof instanceof of in switch case default try catch finally throw async await yield import export from delete void super static get set");
  const JS_CONST = words("true false null undefined NaN Infinity");
  const JS_BI = words("console Math JSON Array Object String Number Boolean Date Promise document window parseInt parseFloat alert prompt setTimeout setInterval clearInterval Map Set");
  const jsIdent = (w, src, end) => {
    if (JS_KW.has(w)) return span("k", w);
    if (JS_CONST.has(w)) return span("n", w);
    if (JS_BI.has(w)) return span("b", w);
    if (nextChar(src, end) === "(") return span("f", w);
    return esc(w);
  };
  const JS = [
    [/\/\/[^\n]*/y, "c"],
    [/\/\*[\s\S]*?(?:\*\/|$)/y, "c"],
    [/`(?:\\[\s\S]|[^`\\])*`?/y, "s"],
    [/"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?/y, "s"],
    [/\d[\d_]*(?:\.\d*)?(?:[eE][+-]?\d+)?/y, "n"],
    [/[\p{L}_$][\p{L}\p{N}_$]*/uy, jsIdent],
    [/=>|[+\-*/%=<>!&|^~?]+/y, "o"],
  ];

  /* ---------- SQL ---------- */
  const SQL_KW = words("SELECT FROM WHERE AND OR NOT IN IS NULL LIKE BETWEEN ORDER BY ASC DESC LIMIT OFFSET GROUP HAVING AS JOIN LEFT RIGHT INNER OUTER ON INSERT INTO VALUES UPDATE SET DELETE CREATE TABLE PRIMARY KEY INTEGER TEXT REAL DISTINCT CASE WHEN THEN ELSE END DROP ALTER ADD UNION ALL EXISTS");
  const SQL_FN = words("COUNT SUM AVG MIN MAX ROUND UPPER LOWER LENGTH COALESCE ABS SUBSTR");
  const sqlIdent = (w, src, end) => {
    const u = w.toUpperCase();
    if (SQL_FN.has(u) && nextChar(src, end) === "(") return span("f", w);
    if (SQL_KW.has(u)) return span("k", w);
    return esc(w);
  };
  const SQL = [
    [/--[^\n]*/y, "c"],
    [/'(?:''|[^'])*'?/y, "s"],
    [/\d+(?:\.\d+)?/y, "n"],
    [/[\p{L}_][\p{L}\p{N}_]*/uy, sqlIdent],
    [/[<>=!*+\-/%]+/y, "o"],
  ];

  /* ---------- CSS ---------- */
  function css(src) {
    let out = "";
    let i = 0;
    let depth = 0;
    const R = {
      com: /\/\*[\s\S]*?(?:\*\/|$)/y,
      at: /@[\w-]+/y,
      str: /"[^"\n]*"?|'[^'\n]*'?/y,
      prop: /[\w\--]+(?=\s*:)/y,
      hex: /#[0-9a-fA-F]{3,8}\b/y,
      num: /-?\d*\.?\d+(?:px|em|rem|%|vh|vw|s|ms|deg|fr|ch)?/y,
      sel: /[.#]?[\w\--]+|::?[\w-]+/y,
      word: /[\w-]+/y,
    };
    const tryRe = (re) => {
      re.lastIndex = i;
      const m = re.exec(src);
      return m && m[0].length ? m[0] : null;
    };
    while (i < src.length) {
      let t;
      const ch = src[i];
      if ((t = tryRe(R.com))) out += span("c", t);
      else if ((t = tryRe(R.at))) out += span("k", t);
      else if ((t = tryRe(R.str))) out += span("s", t);
      else if (ch === "{" || ch === "}") {
        depth += ch === "{" ? 1 : -1;
        depth = Math.max(0, depth);
        t = ch;
        out += span("o", t);
      } else if (depth > 0 && (t = tryRe(R.prop))) out += span("p", t);
      else if (depth > 0 && (t = tryRe(R.hex))) out += span("n", t);
      else if (depth > 0 && (t = tryRe(R.num))) out += span("n", t);
      else if (depth > 0 && (t = tryRe(R.word))) out += span("s", t);
      else if (depth === 0 && (t = tryRe(R.sel))) out += span(/^[.#:]/.test(t) ? "a" : "t", t);
      else {
        t = ch;
        out += esc(ch);
      }
      i += t.length;
    }
    return out;
  }

  /* ---------- HTML ---------- */
  const ATTR = [
    [/"[^"]*"?|'[^']*'?/y, "s"],
    [/=/y, "o"],
    [/[^\s=/>"']+/y, "a"],
  ];
  function tag(t) {
    const m = /^(<\/?)([A-Za-z-][\w\--]*)([\s\S]*?)(\/?>)?$/.exec(t);
    if (!m) return esc(t);
    return span("o", m[1]) + span("t", m[2]) + lex(m[3], ATTR) + (m[4] ? span("o", m[4]) : "");
  }
  function htmlLang(src) {
    let out = "";
    let i = 0;
    const re = /<!--[\s\S]*?(?:-->|$)|<\/?[A-Za-z-][^<>]*>?|&[#\w]+;/g;
    let m;
    while ((m = re.exec(src))) {
      out += esc(src.slice(i, m.index));
      const t = m[0];
      if (t.startsWith("<!--")) out += span("c", t);
      else if (t.startsWith("&")) out += span("n", t);
      else {
        out += tag(t);
        const open = /^<(style|script)\b/i.exec(t);
        if (open && !t.endsWith("/>")) {
          const close = new RegExp(`</${open[1]}\\s*>`, "ig");
          close.lastIndex = re.lastIndex;
          const c = close.exec(src);
          const endInner = c ? c.index : src.length;
          const inner = src.slice(re.lastIndex, endInner);
          out += open[1].toLowerCase() === "style" ? css(inner) : lex(inner, JS);
          re.lastIndex = endInner;
        }
      }
      i = re.lastIndex;
    }
    return out + esc(src.slice(i));
  }

  const LANGS = {
    python: (s) => lex(s, PY),
    javascript: (s) => lex(s, JS),
    js: (s) => lex(s, JS),
    sql: (s) => lex(s, SQL),
    css,
    html: htmlLang,
    web: htmlLang,
  };

  Codo.highlight = function (code, lang) {
    const fn = LANGS[lang];
    return fn ? fn(String(code)) : esc(code);
  };
})();
