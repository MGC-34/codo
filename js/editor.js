/* Codo — éditeur de code : zone de saisie transparente posée sur un <pre> coloré.
   Indentation automatique, paires de parenthèses/guillemets, numéros de ligne. */
(function () {
  "use strict";
  const Codo = window.Codo;

  const PAIRS = { "(": ")", "[": "]", "{": "}", '"': '"', "'": "'", "`": "`" };
  const CLOSERS = new Set([")", "]", "}", '"', "'", "`"]);

  const KEYS = {
    python: ["⇥", "(", ")", ":", '"', "=", "[", "]", "+", "-", "*", "/", "<", ">", "#", ",", "_", "{", "}"],
    javascript: ["⇥", "(", ")", "{", "}", ";", '"', "=", "[", "]", "=>", "+", "-", "*", "/", "<", ">", "`", "$", "!", "&", "|"],
    html: ["⇥", "<", ">", "/", '"', "=", "</", "!", "-", "{", "}", ":", ";", "#", "."],
    css: ["⇥", "{", "}", ":", ";", "#", ".", "-", "%", "(", ")", '"'],
    sql: ["⇥", "*", ",", "'", "(", ")", "=", ";", "<", ">", "%", "."],
  };

  function create({ value = "", lang = "python", inline = false, onChange, onRun, keybar = false }) {
    const unit = lang === "python" ? "    " : "  ";
    const root = Codo.html(`<div class="editor-wrap" style="display:flex;flex-direction:column;min-height:0;flex:1"></div>`);
    const ed = Codo.html(`<div class="editor ${inline ? "inline" : ""}">
      <div class="editor-grid">
        <div class="gutter" aria-hidden="true">1</div>
        <pre aria-hidden="true"></pre>
        <textarea spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" aria-label="${Codo.L("Éditeur de code", "Code editor")}"></textarea>
      </div></div>`);
    root.appendChild(ed);
    const ta = ed.querySelector("textarea");
    const pre = ed.querySelector("pre");
    const gutter = ed.querySelector(".gutter");
    ta.value = value;

    function paint() {
      pre.innerHTML = Codo.highlight(ta.value, lang) + "\n ";
      const n = ta.value.split("\n").length;
      let g = "";
      for (let i = 1; i <= n; i++) g += i + "\n";
      gutter.textContent = g;
    }
    function changed() {
      paint();
      onChange && onChange(ta.value);
    }
    function insert(text, selectStart, selectEnd) {
      ta.focus();
      const s = ta.selectionStart;
      let ok = false;
      try {
        ok = document.execCommand("insertText", false, text);
      } catch (e) {}
      if (!ok || ta.value.slice(s, s + text.length) !== text) {
        ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, "end");
        changed();
      }
      if (selectStart != null) ta.setSelectionRange(s + selectStart, s + (selectEnd != null ? selectEnd : selectStart));
    }
    function lineStart(pos) {
      return ta.value.lastIndexOf("\n", pos - 1) + 1;
    }

    ta.addEventListener("input", changed);
    ta.addEventListener("keydown", (e) => {
      const v = ta.value;
      const s = ta.selectionStart;
      const en = ta.selectionEnd;
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        onRun && onRun();
        return;
      }
      if (e.key === "Tab") {
        e.preventDefault();
        if (e.shiftKey) {
          const ls = lineStart(s);
          const m = /^( {1,4}|\t)/.exec(v.slice(ls));
          if (m) {
            ta.setSelectionRange(ls, ls + m[0].length);
            insert("");
            ta.setSelectionRange(Math.max(ls, s - m[0].length), Math.max(ls, en - m[0].length));
          }
        } else insert(unit);
        return;
      }
      if (e.key === "Enter" && !e.shiftKey) {
        const ls = lineStart(s);
        const line = v.slice(ls, s);
        let ind = /^[ \t]*/.exec(line)[0];
        const before = v[s - 1];
        const after = v[s];
        if (/:\s*$/.test(line) && lang === "python") ind += unit;
        if (before && "{[(".includes(before)) {
          e.preventDefault();
          if (after && PAIRS[before] === after) insert("\n" + ind + unit + "\n" + ind, ind.length + unit.length + 1);
          else insert("\n" + ind + unit);
          return;
        }
        if (lang === "html" && /<([a-z][\w-]*)[^>]*>$/i.test(line) && v.slice(s).startsWith("</")) {
          e.preventDefault();
          insert("\n" + ind + unit + "\n" + ind, ind.length + unit.length + 1);
          return;
        }
        e.preventDefault();
        insert("\n" + ind);
        return;
      }
      if (e.key === "Backspace" && s === en && s > 0) {
        const prev = v[s - 1];
        if (PAIRS[prev] && v[s] === PAIRS[prev]) {
          e.preventDefault();
          ta.setSelectionRange(s - 1, s + 1);
          insert("");
          return;
        }
        const ls = lineStart(s);
        const line = v.slice(ls, s);
        if (line.length && /^ +$/.test(line) && line.length % unit.length === 0) {
          e.preventDefault();
          ta.setSelectionRange(s - unit.length, s);
          insert("");
          return;
        }
      }
      if (CLOSERS.has(e.key) && s === en && v[s] === e.key && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        ta.setSelectionRange(s + 1, s + 1);
        return;
      }
      if (PAIRS[e.key] && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const next = v[s];
        const quote = e.key === '"' || e.key === "'" || e.key === "`";
        const prev = v[s - 1];
        if (s !== en) {
          e.preventDefault();
          const sel = v.slice(s, en);
          insert(e.key + sel + PAIRS[e.key], 1, 1 + sel.length);
          return;
        }
        if ((!next || /[\s)\]};,:]/.test(next)) && !(quote && prev && /[\w\p{L}]/u.test(prev))) {
          e.preventDefault();
          insert(e.key + PAIRS[e.key], 1);
        }
      }
    });

    if (keybar) {
      const bar = Codo.html(`<div class="keybar" aria-label="${Codo.L("Symboles", "Symbols")}"></div>`);
      (KEYS[lang] || KEYS.python).forEach((k) => {
        const b = Codo.html(`<button type="button"></button>`);
        b.textContent = k;
        b.addEventListener("mousedown", (e) => e.preventDefault());
        b.addEventListener("click", () => {
          if (k === "⇥") insert(unit);
          else if (PAIRS[k] && k !== "'" && k !== '"') insert(k + PAIRS[k], 1);
          else insert(k);
        });
        bar.appendChild(b);
      });
      root.appendChild(bar);
    }

    paint();
    return {
      el: root,
      textarea: ta,
      get value() {
        return ta.value;
      },
      set value(v) {
        ta.value = v;
        paint();
      },
      focus() {
        ta.focus();
      },
    };
  }

  Codo.editor = create;
})();
