import { getEntry } from "astro:content";
import { CATEGORIES } from "./model";
import { NAV } from "./nav";
import { getBody, getProjects } from "./projects";
import { getSite } from "./site";
import { href, tr, type Locale } from "./i18n";
import type { FsDir, FsEntry } from "../widgets/term/shell";

/** The portfolio as a folder tree for the terminal widget: about file, contact, projects by category. */
export async function portfolioTree(locale: Locale, text: Record<string, string>): Promise<FsDir> {
  const site = getSite();
  const about = (await getEntry("texts", `about.${locale}`)) ?? (await getEntry("texts", "about.pl"));
  const projects = await getProjects();
  const categories: FsEntry[] = [];
  for (const cat of CATEGORIES) {
    const list = projects.filter((p) => p.data.category === cat);
    if (!list.length) continue;
    const dirs: FsEntry[] = [];
    for (const p of list) {
      const body = (await getBody(p.id, locale))?.body ?? "";
      const d = p.data;
      const readme = [`# ${tr(d.title, locale)}`, "", tr(d.summary, locale), "", d.stack.length ? `**stack:** ${d.stack.join(", ")}` : "", "", body.trim()];
      dirs.push({ kind: "dir", name: p.id, repo: true, href: href(locale, `p/${p.id}`), children: [{ kind: "file", name: "README.md", text: readme.join("\n").replace(/\n{3,}/g, "\n\n") }] });
    }
    categories.push({ kind: "dir", name: text[`dir_${cat}`] ?? cat, href: href(locale, NAV.find((n) => n.category === cat)?.path), children: dirs });
  }
  const contact = site.person.links.map((l) => `${tr(l.label, locale)}: ${l.url}`).join("\n");
  return {
    kind: "dir",
    name: "~",
    children: [
      { kind: "dir", name: text.projectsDir, children: categories },
      { kind: "file", name: text.aboutFile, text: (about?.body ?? "").trim(), href: href(locale, "about") },
      { kind: "file", name: text.contactFile, text: contact },
    ],
  };
}
