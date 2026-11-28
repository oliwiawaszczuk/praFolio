import { escapeHtml } from "./tex";

// Colours LaTeX source the way the app's editor does: commands, environment names, maths,
// comments, braces. One HTML string per source line (the editor draws line numbers per line).
const TOKEN = /(%.*$)|(\$\$?[^$]*\$\$?)|(\\(?:begin|end))(\{[^}]*\})|(\\(?:sub)*section\*?|\\notatka)(\[[^\]]*\])*(\{[^}]*\})?|(\\[a-zA-Z]+|\\.)|([{}[\]&])/gm;

const span = (cls: string, t: string) => `<i class="${cls}">${escapeHtml(t)}</i>`;

function token(m: string, g: (string | undefined)[]): string {
  const [comment, math, be, env, sec, , title, cmd, punct] = g;
  if (comment) return span("t-com", comment);
  if (math) return span("t-math", math);
  if (be && env) return span("t-cmd", be) + span("t-pun", "{") + span("t-env", env.slice(1, -1)) + span("t-pun", "}");
  if (sec) {
    const opt = m.slice(sec.length, m.length - (title?.length ?? 0));
    return span("t-cmd", sec) + (opt ? span("t-opt", opt) : "") + (title ? span("t-pun", "{") + span("t-title", title.slice(1, -1)) + span("t-pun", "}") : "");
  }
  if (cmd) return span("t-cmd", cmd);
  if (punct) return span("t-pun", punct);
  return escapeHtml(m);
}

export function highlight(src: string): string[] {
  return src.split("\n").map((line) => {
    let out = "";
    let last = 0;
    for (const m of line.matchAll(TOKEN)) {
      out += escapeHtml(line.slice(last, m.index)) + token(m[0], m.slice(1));
      last = m.index + m[0].length;
    }
    return out + escapeHtml(line.slice(last));
  });
}
