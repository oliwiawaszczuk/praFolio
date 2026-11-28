// A small LaTeX → HTML preview for the editor widget: the subset used in my notes (notatki.sty
// boxes, sections, lists, booktabs tables, figures, maths). Pure: maths goes through `math`, so
// tests run without KaTeX. Anything unknown degrades to its text, never to an exception.

export type MathFn = (tex: string, display: boolean) => string;

export interface Page {
  html: string;
  /** Page header: left label and date of the last \notatka. */
  left: string;
  date: string;
}

export interface Options {
  math: MathFn;
  /** Default left header (the subject). */
  subject: string;
  /** 12 month names in the genitive, "|"-separated. */
  months: string;
  /** Caption prefixes and box titles: table|figure|definition|theorem|facts|note|important|trap|summary|image. */
  words: string;
}

const BOXES: Record<string, { cls: string; word: number }> = {
  fakty: { cls: "blue", word: 4 },
  uwaga: { cls: "orange", word: 5 },
  wazne: { cls: "red", word: 6 },
  pulapka: { cls: "red", word: 7 },
  podsumowanie: { cls: "green", word: 8 },
};
const MATH_ENVS = new Set(["equation*", "align", "align*", "gather", "gather*", "multline", "multline*"]);

export const escapeHtml = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Drop `%` comments (but not `\%`). */
export function stripComments(src: string): string {
  return src
    .split("\n")
    .map((l) => {
      for (let i = 0; i < l.length; i++) {
        if (l[i] === "\\") i++;
        else if (l[i] === "%") return l.slice(0, i);
      }
      return l;
    })
    .join("\n");
}

/** `{…}` starting at `i` (after spaces): [content, index after]. Unbalanced = rest of input. */
export function group(s: string, i: number, open = "{", close = "}"): [string, number] | null {
  let j = i;
  while (s[j] === " " || s[j] === "\n") j++;
  if (s[j] !== open) return null;
  let depth = 0;
  for (let k = j; k < s.length; k++) {
    const c = s[k];
    if (c === "\\") {
      k++;
      continue;
    }
    if (c === "{" || (open === "[" && c === "[")) depth++;
    else if (c === "}" || (close === "]" && c === "]")) {
      depth--;
      if (depth === 0) return [s.slice(j + 1, k), k + 1];
    }
  }
  return [s.slice(j + 1), s.length];
}
const optional = (s: string, i: number) => group(s, i, "[", "]");

/** The body of `\begin{name}` whose header ends at `i`, honouring nesting of the same name. */
function envBody(s: string, i: number, name: string): [string, number] {
  const open = `\\begin{${name}}`;
  const close = `\\end{${name}}`;
  let depth = 1;
  let k = i;
  while (k < s.length) {
    const a = s.indexOf(open, k);
    const b = s.indexOf(close, k);
    if (b < 0) return [s.slice(i), s.length];
    if (a >= 0 && a < b) {
      depth++;
      k = a + open.length;
    } else {
      depth--;
      if (depth === 0) return [s.slice(i, b), b + close.length];
      k = b + close.length;
    }
  }
  return [s.slice(i), s.length];
}

/** Split at a top-level separator (outside braces and nested environments). */
function splitTop(s: string, sep: RegExp): string[] {
  const out: string[] = [];
  let depth = 0;
  let env = 0;
  let last = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "\\") {
      if (s.startsWith("\\begin{", i)) env++;
      else if (s.startsWith("\\end{", i)) env--;
      else if (depth === 0 && env === 0) {
        const m = sep.exec(s.slice(i));
        if (m && m.index === 0) {
          out.push(s.slice(last, i));
          last = i + m[0].length;
          i = last - 1;
          continue;
        }
      }
      i++;
      continue;
    }
    if (c === "{") depth++;
    else if (c === "}") depth--;
    else if (depth === 0 && env === 0) {
      const m = sep.exec(s.slice(i));
      if (m && m.index === 0) {
        out.push(s.slice(last, i));
        last = i + m[0].length;
        i = last - 1;
      }
    }
  }
  out.push(s.slice(last));
  return out;
}

export function formatDate(raw: string, months: string): string {
  const m = months.split("|");
  const iso = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const dmy = raw.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  const [d, mo, y] = iso ? [iso[3], iso[2], iso[1]] : dmy ? [dmy[1], dmy[2], dmy[3]] : [];
  if (!d || !mo || !m[+mo - 1]) return raw;
  return `${+d} ${m[+mo - 1]} ${y}`;
}

const SYMBOLS: Record<string, string> = {
  degree: "°",
  arr: "→ ",
  ldots: "…",
  dots: "…",
  LaTeX: "LaTeX",
  TeX: "TeX",
  quad: " ",
  qquad: "  ",
  newline: "<br>",
  linebreak: "<br>",
  par: "<br>",
  centering: "",
  noindent: "",
  medskip: "",
  bigskip: "",
  smallskip: "",
  hfill: " ",
  clearpage: "",
  newpage: "",
  okladka: "",
  bezspisu: "",
};
const WRAP: Record<string, [string, string]> = {
  textbf: ["<strong>", "</strong>"],
  textit: ["<em>", "</em>"],
  emph: ["<em>", "</em>"],
  textsl: ["<em>", "</em>"],
  underline: ["<u>", "</u>"],
  texttt: ["<code>", "</code>"],
  textsc: ['<span class="sc">', "</span>"],
  pojecie: ['<strong class="term">', "</strong>"],
  mbox: ["<span>", "</span>"],
  text: ["<span>", "</span>"],
};
const COLORS = new Set(["akcent", "niebieski", "zielony", "pomarancz", "czerwien", "fiolet", "gray", "red", "blue"]);

export class Renderer {
  private sec = 0;
  private sub = 0;
  private subsub = 0;
  private defs = 0;
  private tables = 0;
  private figures = 0;
  private eqs = 0;
  left: string;
  date = "";
  private words: string[];

  constructor(private o: Options) {
    this.left = o.subject;
    this.words = o.words.split("|");
  }

  inline(s: string): string {
    let out = "";
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (c === "$") {
        const end = s.indexOf("$", i + 1);
        if (end < 0) {
          out += "$";
          i++;
          continue;
        }
        out += this.o.math(s.slice(i + 1, end), false);
        i = end + 1;
      } else if (c === "\\") {
        const next = s[i + 1] ?? "";
        if (next === "(") {
          const end = s.indexOf("\\)", i + 2);
          const stop = end < 0 ? s.length : end;
          out += this.o.math(s.slice(i + 2, stop), false);
          i = stop + 2;
        } else if (next === "\\") {
          out += "<br>";
          i += 2;
        } else if (next === ",") {
          out += " ";
          i += 2;
        } else if (/[a-zA-Z]/.test(next)) {
          const name = s.slice(i + 1).match(/^[a-zA-Z]+\*?/)![0];
          i += 1 + name.length;
          [out, i] = this.command(s, i, name.replace(/\*$/, ""), out);
        } else {
          out += escapeHtml(next);
          i += 2;
        }
      } else if (c === "{" || c === "}") i++;
      else if (c === "~") {
        out += " ";
        i++;
      } else if (s.startsWith("---", i)) {
        out += "—";
        i += 3;
      } else if (s.startsWith("--", i)) {
        out += "–";
        i += 2;
      } else if (s.startsWith("``", i) || s.startsWith(",,", i)) {
        out += "„";
        i += 2;
      } else if (s.startsWith("''", i)) {
        out += "”";
        i += 2;
      } else {
        out += escapeHtml(c);
        i++;
      }
    }
    return out;
  }

  private command(s: string, i: number, name: string, out: string): [string, number] {
    if (name in SYMBOLS) return [out + SYMBOLS[name], i];
    if (name in WRAP) {
      const g = group(s, i);
      if (!g) return [out, i];
      return [out + WRAP[name][0] + this.inline(g[0]) + WRAP[name][1], g[1]];
    }
    if (name === "textcolor" || name === "color") {
      const c = group(s, i);
      if (!c) return [out, i];
      const cls = COLORS.has(c[0]) ? ` class="c-${c[0]}"` : "";
      if (name === "color") return [out, c[1]];
      const g = group(s, c[1]);
      return g ? [out + `<span${cls}>${this.inline(g[0])}</span>`, g[1]] : [out, c[1]];
    }
    if (name === "href") {
      const u = group(s, i);
      const g = u && group(s, u[1]);
      return g ? [out + `<u>${this.inline(g[0])}</u>`, g[1]] : [out, u?.[1] ?? i];
    }
    if (name === "url") {
      const g = group(s, i);
      return g ? [out + `<u>${escapeHtml(g[0])}</u>`, g[1]] : [out, i];
    }
    if (name === "includegraphics") {
      const opt = optional(s, i);
      const g = group(s, opt?.[1] ?? i);
      if (!g) return [out, i];
      return [out + `<span class="img"><span>${escapeHtml(this.words[9])}</span>${escapeHtml(g[0])}</span>`, g[1]];
    }
    if (["label", "ref", "cite", "vspace", "hspace", "setlength", "autor", "przedmiot", "usepackage"].includes(name)) {
      const opt = optional(s, i);
      const g = group(s, opt?.[1] ?? i);
      if (name === "przedmiot" && g) this.left = g[0];
      return [out + (name === "ref" || name === "cite" ? "?" : ""), g?.[1] ?? i];
    }
    // Unknown: keep the text of its argument, drop the command itself.
    const opt = optional(s, i);
    const g = group(s, opt?.[1] ?? i);
    return g ? [out + this.inline(g[0]), g[1]] : [out, i];
  }

  private heading(level: 1 | 2 | 3, title: string, star: boolean): string {
    let num = "";
    if (!star) {
      if (level === 1) {
        this.sec++;
        this.sub = this.subsub = this.defs = 0;
        num = `${this.sec}`;
      } else if (level === 2) {
        this.sub++;
        this.subsub = 0;
        num = `${this.sec}.${this.sub}`;
      } else {
        this.subsub++;
        num = `${this.sec}.${this.sub}.${this.subsub}`;
      }
    }
    const tag = `h${level + 1}`;
    return `<${tag} class="h${level}">${num ? `<span class="num">${num}</span>` : ""}${this.inline(title)}</${tag}>`;
  }

  private env(name: string, opt: string | undefined, body: string, arg: string | undefined): string {
    if (name in BOXES) {
      const b = BOXES[name];
      const title = opt ?? this.words[b.word];
      return `<div class="box ${b.cls}"><div class="box-t">${this.inline(title)}</div><div class="box-b">${this.blocks(body)}</div></div>`;
    }
    if (name === "definicja" || name === "twierdzenie") {
      this.defs++;
      const word = this.words[name === "definicja" ? 2 : 3];
      const title = `${word} ${this.sec}.${this.defs}${opt ? `: ${this.inline(opt)}` : ""}`;
      return `<div class="box violet"><div class="box-t">${title}</div><div class="box-b">${this.blocks(body)}</div></div>`;
    }
    if (name === "itemize" || name === "enumerate") {
      const items = splitTop(body, /^\\item\b\s*/).slice(1);
      const tag = name === "itemize" ? "ul" : "ol";
      return `<${tag}>${items.map((it) => `<li>${this.blocks(it)}</li>`).join("")}</${tag}>`;
    }
    if (name === "equation") {
      this.eqs++;
      return `<div class="eq">${this.o.math(body, true)}<span class="eq-n">(${this.eqs})</span></div>`;
    }
    if (MATH_ENVS.has(name)) return `<div class="eq">${this.o.math(`\\begin{${name}}${body}\\end{${name}}`, true)}</div>`;
    if (name === "table" || name === "figure") {
      const isTable = name === "table";
      // Caption numbers follow the order of the floats, wherever \caption sits inside.
      const n = isTable ? ++this.tables : ++this.figures;
      const prefix = `${this.words[isTable ? 0 : 1]} ${n}:`;
      const html = this.blocks(body.replace(/\\caption\s*/g, "\\captionx"), prefix);
      return `<figure class="${isTable ? "tbl" : "fig"}">${html}</figure>`;
    }
    if (name === "tabular") return this.tabular(arg ?? "", body);
    if (name === "center") return `<div class="center">${this.blocks(body)}</div>`;
    if (name === "document") return this.blocks(body);
    if (name === "verbatim") return `<pre>${escapeHtml(body.replace(/^\n/, ""))}</pre>`;
    return this.blocks(body);
  }

  private tabular(spec: string, body: string): string {
    const aligns = spec.replace(/[^lcrp]/g, "").split("");
    const rows: { cells: string[]; top: boolean; bottom: boolean }[] = [];
    let pendingTop = false;
    for (let raw of splitTop(body, /^\\\\/)) {
      let top: boolean = pendingTop;
      pendingTop = false;
      raw = raw.replace(/\\(toprule|midrule|bottomrule|hline)\b/g, (_m, r: string) => {
        if (r === "bottomrule" && rows.length) rows[rows.length - 1].bottom = true;
        else top = true;
        return "";
      });
      if (!raw.trim()) {
        pendingTop = top;
        continue;
      }
      rows.push({ cells: splitTop(raw, /^&/), top, bottom: false });
    }
    const tr = rows
      .map(
        (r) =>
          `<tr class="${r.top ? "rt" : ""} ${r.bottom ? "rb" : ""}">${r.cells
            .map((c, k) => `<td class="a-${aligns[k] ?? "l"}">${this.inline(c.trim())}</td>`)
            .join("")}</tr>`,
      )
      .join("");
    return `<table>${tr}</table>`;
  }

  /** Block level: headings, environments, display maths, paragraphs. */
  blocks(s: string, caption?: string): string {
    let out = "";
    let para = "";
    const flush = () => {
      const t = para.trim();
      if (t) out += `<p>${this.inline(t)}</p>`;
      para = "";
    };
    let i = 0;
    while (i < s.length) {
      if (s[i] === "\n" && /^\n[ \t]*\n/.test(s.slice(i, i + 40))) {
        flush();
        i = s.indexOf("\n", i + 1) + 1;
        continue;
      }
      if (s[i] === "\\") {
        const name = s.slice(i + 1).match(/^[a-zA-Z]+\*?/)?.[0];
        if (name === "begin") {
          const g = group(s, i + 6);
          if (g) {
            flush();
            const env = g[0];
            let k = g[1];
            const opt = s[k] === "[" ? optional(s, k) : null;
            if (opt) k = opt[1];
            const arg = env === "tabular" ? group(s, k) : null;
            if (arg) k = arg[1];
            const [body, end] = envBody(s, k, env);
            out += this.env(env, opt?.[0], body, arg?.[0]);
            i = end;
            continue;
          }
        }
        if (name === "section" || name === "section*" || name === "subsection" || name === "subsection*" || name === "subsubsection" || name === "subsubsection*") {
          const g = group(s, i + 1 + name.length);
          if (g) {
            flush();
            const level = name.startsWith("subsub") ? 3 : name.startsWith("sub") ? 2 : 1;
            out += this.heading(level, g[0], name.endsWith("*"));
            i = g[1];
            continue;
          }
        }
        if (name === "notatka") {
          flush();
          let k = i + 8;
          const d = s[k] === "[" ? optional(s, k) : null;
          if (d) k = d[1];
          const l = s[k] === "[" ? optional(s, k) : null;
          if (l) k = l[1];
          const g = group(s, k);
          if (g) {
            this.date = d?.[0] ? formatDate(d[0].trim(), this.o.months) : "";
            this.left = l?.[0]?.trim() || this.o.subject;
            out += this.heading(1, g[0], false);
            if (this.date) out += `<p class="date">${escapeHtml(this.date)}</p>`;
            i = g[1];
            continue;
          }
        }
        if (name === "captionx") {
          const g = group(s, i + 9);
          if (g) {
            flush();
            out += `<figcaption>${escapeHtml(caption ?? "")} ${this.inline(g[0])}</figcaption>`;
            i = g[1];
            continue;
          }
        }
        if (s.startsWith("\\[", i)) {
          flush();
          const end = s.indexOf("\\]", i + 2);
          const stop = end < 0 ? s.length : end;
          out += `<div class="eq">${this.o.math(s.slice(i + 2, stop), true)}</div>`;
          i = stop + 2;
          continue;
        }
      }
      if (s.startsWith("$$", i)) {
        flush();
        const end = s.indexOf("$$", i + 2);
        const stop = end < 0 ? s.length : end;
        out += `<div class="eq">${this.o.math(s.slice(i + 2, stop), true)}</div>`;
        i = stop + 2;
        continue;
      }
      // Copy a whole command (with a `\\` or `\$`) at once, so it never splits into block syntax.
      if (s[i] === "\\" && i + 1 < s.length) {
        para += s.slice(i, i + 2);
        i += 2;
        continue;
      }
      para += s[i];
      i++;
    }
    flush();
    return out;
  }
}

export function renderTex(src: string, o: Options): Page {
  const r = new Renderer(o);
  const body = stripComments(src);
  const doc = body.match(/\\begin\{document\}([\s\S]*?)(\\end\{document\}|$)/);
  const html = r.blocks(doc ? doc[1] : body);
  return { html, left: r.left, date: r.date };
}
