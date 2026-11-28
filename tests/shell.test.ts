import { describe, expect, it } from "vitest";
import { lookup, markdown, pretty, repoOf, resolve, run, suggest, type FsDir } from "../src/widgets/term/shell";

const root: FsDir = {
  kind: "dir",
  name: "~",
  children: [
    {
      kind: "dir",
      name: "projekty",
      children: [{ kind: "dir", name: "narzedzia", children: [{ kind: "dir", name: "pracad", repo: true, href: "/p/pracad", children: [{ kind: "file", name: "README.md", text: "# praCAD\n\n- **CAD** dla mnie" }] }] }],
    },
    { kind: "file", name: "o-mnie.md", text: "## Kim jestem", href: "/about" },
  ],
};
const m = { help: "ls [folder] | lista\ncd <folder> | wejdź", user: "oliwia", home: "/Users/oliwia", opening: "Otwieram" };
const flat = (r: { out: { t: string }[][] }) => r.out.map((l) => l.map((s) => s.t).join("")).join("\n");

describe("terminal shell", () => {
  it("resolves relative, parent and home paths", () => {
    expect(resolve(["projekty"], "narzedzia/../narzedzia/pracad")).toEqual(["projekty", "narzedzia", "pracad"]);
    expect(resolve(["projekty", "narzedzia"], "~")).toEqual([]);
    expect(resolve(["projekty"], "..")).toEqual([]);
    expect(pretty(["projekty", "narzedzia"])).toBe("~/projekty/narzedzia");
  });
  it("lists folders with a trailing slash and clickable commands", () => {
    const r = run(root, [], "ls", m);
    expect(flat(r)).toBe("projekty/   o-mnie.md");
    expect(r.out[0][0].go).toBe("cd ~/projekty && ls");
    expect(r.out[0][2].go).toBe("cat ~/o-mnie.md");
  });
  it("cd changes the folder and reports errors like zsh", () => {
    expect(run(root, [], "cd projekty/narzedzia", m).cwd).toEqual(["projekty", "narzedzia"]);
    const bad = run(root, [], "cd nic", m);
    expect(bad.code).toBe(1);
    expect(bad.cwd).toEqual([]);
    expect(flat(bad)).toBe("cd: no such file or directory: nic");
    expect(run(root, [], "cd o-mnie.md", m).code).toBe(1);
    expect(run(root, [], "vim", m).code).toBe(127);
  });
  it("cat colours markdown and refuses folders", () => {
    const r = run(root, ["projekty", "narzedzia", "pracad"], "cat README.md", m);
    expect(r.out[0][0].tone).toBe("head");
    expect(r.out[2].find((s) => s.t === "CAD")?.tone).toBe("bold");
    expect(flat(run(root, [], "cat projekty", m))).toContain("Is a directory");
    expect(markdown("a **b** c").at(0)?.map((s) => s.tone)).toEqual([undefined, "bold", undefined]);
  });
  it("&& stops at the first failure and keeps the folder", () => {
    const r = run(root, [], "cd projekty && cd nic && ls", m);
    expect(r.cwd).toEqual(["projekty"]);
    expect(r.code).toBe(1);
  });
  it("open finds the project page, also from a file inside it", () => {
    expect(run(root, ["projekty", "narzedzia", "pracad"], "open .", m).open).toBe("/p/pracad");
    expect(run(root, ["projekty", "narzedzia", "pracad"], "open README.md", m).open).toBe("/p/pracad");
    expect(run(root, [], "open o-mnie.md", m).open).toBe("/about");
    expect(run(root, [], "open projekty", m).code).toBe(1);
  });
  it("knows the repo and suggests next steps", () => {
    expect(repoOf(root, ["projekty", "narzedzia", "pracad"])?.name).toBe("pracad");
    expect(repoOf(root, ["projekty"])).toBeNull();
    expect(suggest(root, [])).toEqual(["ls", "cat o-mnie.md", "cd projekty", "tree", "help"]);
    expect(suggest(root, ["projekty", "narzedzia", "pracad"])).toContain("open .");
    expect(lookup(root, ["projekty", "x"])).toBeNull();
  });
  it("clear empties the tab", () => {
    expect(run(root, [], "clear", m).clear).toBe(true);
  });
});
