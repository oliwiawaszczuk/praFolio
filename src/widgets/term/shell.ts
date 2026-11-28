// A tiny pretend shell over a read-only tree: enough of ls / cd / cat to walk the portfolio.
// Pure: input line + state in, output lines + new state out (the widget only draws them).

export interface FsDir {
  kind: "dir";
  name: string;
  children: FsEntry[];
  /** Page to go to with `open`. */
  href?: string;
  /** A project folder: blocks show a git branch while inside. */
  repo?: boolean;
}
export interface FsFile {
  kind: "file";
  name: string;
  text: string;
  href?: string;
}
export type FsEntry = FsDir | FsFile;

export type Tone = "dir" | "file" | "md" | "err" | "ok" | "dim" | "head" | "bold" | "cmd" | "flag" | "link";
/** `go`: a command that clicking this piece of output runs. */
export interface Seg {
  t: string;
  tone?: Tone;
  go?: string;
}
export type Line = Seg[];

export interface Msgs {
  help: string;
  user: string;
  home: string;
  opening: string;
}

export interface Result {
  out: Line[];
  cwd: string[];
  code: number;
  clear?: boolean;
  open?: string;
}

/** "~", "~/a/b" for a path from home. */
export const pretty = (cwd: string[]): string => ["~", ...cwd].join("/");

export function resolve(cwd: string[], arg: string): string[] {
  const parts = arg.startsWith("~") || arg.startsWith("/") ? [] : [...cwd];
  for (const p of arg.replace(/^~/, "").split("/")) {
    if (!p || p === ".") continue;
    if (p === "..") parts.pop();
    else parts.push(p);
  }
  return parts;
}

export function lookup(root: FsDir, path: string[]): FsEntry | null {
  let node: FsEntry = root;
  for (const p of path) {
    if (node.kind !== "dir") return null;
    const next: FsEntry | undefined = node.children.find((c) => c.name === p);
    if (!next) return null;
    node = next;
  }
  return node;
}

/** The project folder `cwd` is in, if any (for the branch badge and `open .`). */
export function repoOf(root: FsDir, cwd: string[]): FsDir | null {
  for (let i = cwd.length; i > 0; i--) {
    const n = lookup(root, cwd.slice(0, i));
    if (n?.kind === "dir" && n.repo) return n;
  }
  return null;
}

const entryTone = (e: FsEntry): Tone => (e.kind === "dir" ? "dir" : e.name.endsWith(".md") ? "md" : "file");

function listing(entries: FsEntry[], base: string[]): Line {
  const line: Line = [];
  entries.forEach((e, i) => {
    if (i) line.push({ t: "   " });
    const abs = pretty([...base, e.name]);
    line.push({ t: e.kind === "dir" ? `${e.name}/` : e.name, tone: entryTone(e), go: e.kind === "dir" ? `cd ${abs} && ls` : `cat ${abs}` });
  });
  return line;
}

/** Light markdown colouring: headings, **bold**, list bullets. */
export function markdown(text: string): Line[] {
  return text.split("\n").map((raw) => {
    if (/^#{1,6} /.test(raw)) return [{ t: raw, tone: "head" }];
    const line: Line = [];
    const bullet = raw.match(/^(\s*[-*] )/);
    let rest = raw;
    if (bullet) {
      line.push({ t: bullet[1], tone: "dim" });
      rest = raw.slice(bullet[1].length);
    }
    rest.split(/(\*\*[^*]+\*\*)/).forEach((s) => {
      if (!s) return;
      if (s.startsWith("**") && s.endsWith("**")) line.push({ t: s.slice(2, -2), tone: "bold" });
      else line.push({ t: s });
    });
    return line;
  });
}

function tree(dir: FsDir, base: string[], prefix: string, depth: number, out: Line[]): void {
  dir.children.forEach((e, i) => {
    const last = i === dir.children.length - 1;
    const abs = [...base, e.name];
    out.push([
      { t: prefix + (last ? "└── " : "├── "), tone: "dim" },
      { t: e.kind === "dir" ? `${e.name}/` : e.name, tone: entryTone(e), go: e.kind === "dir" ? `cd ${pretty(abs)} && ls` : `cat ${pretty(abs)}` },
    ]);
    if (e.kind === "dir" && depth > 1) tree(e, abs, prefix + (last ? "    " : "│   "), depth - 1, out);
  });
}

const NEEDS_ARG = new Set(["cd", "cat", "open", "echo"]);

function one(root: FsDir, cwd: string[], argv: string[], m: Msgs): Result {
  const [cmd, ...rest] = argv;
  const args = rest.filter((a) => !a.startsWith("-"));
  const fail = (t: string, code = 1): Result => ({ out: [[{ t, tone: "err" }]], cwd, code });
  switch (cmd) {
    case "help":
      return {
        out: m.help.split("\n").map((l) => {
          const [usage, about = ""] = l.split("|").map((x) => x.trim());
          const name = usage.split(" ")[0];
          return [{ t: usage.padEnd(16), tone: "cmd", go: NEEDS_ARG.has(name) ? undefined : name }, { t: about, tone: "dim" }];
        }),
        cwd,
        code: 0,
      };
    case "pwd":
      return { out: [[{ t: [m.home, ...cwd].join("/") }]], cwd, code: 0 };
    case "whoami":
      return { out: [[{ t: m.user }]], cwd, code: 0 };
    case "echo":
      return { out: [[{ t: rest.join(" ") }]], cwd, code: 0 };
    case "clear":
      return { out: [], cwd, code: 0, clear: true };
    case "cd": {
      const to = resolve(cwd, args[0] ?? "~");
      const n = lookup(root, to);
      if (!n) return fail(`cd: no such file or directory: ${args[0]}`);
      if (n.kind !== "dir") return fail(`cd: not a directory: ${args[0]}`);
      return { out: [], cwd: to, code: 0 };
    }
    case "ls": {
      const targets = args.length ? args : ["."];
      const out: Line[] = [];
      let code = 0;
      for (const a of targets) {
        const path = resolve(cwd, a);
        const n = lookup(root, path);
        if (!n) {
          out.push([{ t: `ls: ${a}: No such file or directory`, tone: "err" }]);
          code = 1;
        } else if (n.kind === "file") out.push([{ t: n.name, tone: entryTone(n), go: `cat ${pretty(path)}` }]);
        else {
          if (targets.length > 1) out.push([{ t: `${a}:`, tone: "dim" }]);
          out.push(listing(n.children, path));
        }
      }
      return { out, cwd, code };
    }
    case "tree": {
      const path = resolve(cwd, args[0] ?? ".");
      const n = lookup(root, path);
      if (!n || n.kind !== "dir") return fail(`tree: ${args[0] ?? "."}: not a directory`);
      const out: Line[] = [[{ t: args[0] ?? ".", tone: "dir" }]];
      tree(n, path, "", 2, out);
      return { out, cwd, code: 0 };
    }
    case "cat": {
      if (!args.length) return fail("cat: missing file operand");
      const out: Line[] = [];
      let code = 0;
      for (const a of args) {
        const n = lookup(root, resolve(cwd, a));
        if (!n) {
          out.push([{ t: `cat: ${a}: No such file or directory`, tone: "err" }]);
          code = 1;
        } else if (n.kind === "dir") {
          out.push([{ t: `cat: ${a}: Is a directory`, tone: "err" }]);
          code = 1;
        } else out.push(...(n.name.endsWith(".md") ? markdown(n.text) : n.text.split("\n").map((t) => [{ t }])));
      }
      return { out, cwd, code };
    }
    case "open": {
      const path = resolve(cwd, args[0] ?? ".");
      const n = lookup(root, path);
      if (!n) return fail(`The file ${pretty(path)} does not exist.`);
      const href = n.href ?? (n.kind === "dir" ? undefined : repoOf(root, path.slice(0, -1))?.href) ?? repoOf(root, path)?.href;
      if (!href) return fail(`open: ${args[0] ?? "."}: nothing to open`);
      return { out: [[{ t: `${m.opening} ${href}`, tone: "ok" }]], cwd, code: 0, open: href };
    }
    default:
      return fail(`zsh: command not found: ${cmd}`, 127);
  }
}

/** Runs a line; `a && b` stops at the first failure, like a shell. */
export function run(root: FsDir, cwd: string[], input: string, m: Msgs): Result {
  let res: Result = { out: [], cwd, code: 0 };
  for (const part of input.split("&&")) {
    const argv = part.trim().split(/\s+/).filter(Boolean);
    if (!argv.length) continue;
    const r = one(root, res.cwd, argv, m);
    res = { ...r, out: r.clear ? r.out : [...res.out, ...r.out], clear: res.clear || r.clear, open: r.open ?? res.open };
    if (r.code !== 0) break;
  }
  return res;
}

/** Commands worth a tap from here: what a visitor would type next. */
export function suggest(root: FsDir, cwd: string[]): string[] {
  const here = lookup(root, cwd);
  if (!here || here.kind !== "dir") return ["cd ~"];
  const out = ["ls"];
  const md = here.children.find((c) => c.kind === "file" && c.name.endsWith(".md"));
  if (md) out.push(`cat ${md.name}`);
  const dirs = here.children.filter((c) => c.kind === "dir").slice(0, 2);
  for (const d of dirs) out.push(`cd ${d.name}`);
  if (repoOf(root, cwd)) out.push("open .");
  if (cwd.length) out.push("cd ..");
  else out.push("tree", "help");
  return out;
}
