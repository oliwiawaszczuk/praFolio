import fs from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { z } from "astro/zod";

const t = z.strictObject({ pl: z.string(), en: z.string().optional() });
const strMap = (keys: readonly string[]) => z.strictObject(Object.fromEntries(keys.map((k) => [k, t])));

const SECTION_KEYS = ["research", "tools", "notebook", "dev", "hardware", "log", "about"] as const;
const UI_KEYS = [
  "menu", "close", "back", "all", "search", "empty", "clearFilters", "open", "where",
  "lab", "labHint", "loadingWidget", "gallery", "galleryEmpty", "prev", "next",
  "related", "period", "now", "stack", "tags", "progress", "status", "language", "seeAll", "projectsCount",
  "details", "contact", "plannedSlot", "notFound", "goHome", "footer", "prevImage", "nextImage", "enlarge",
  "pathTitle", "download", "downloadYours", "downloadAll", "macHint",
] as const;

const siteSchema = z.object({
  person: z.object({
    name: z.string(),
    initials: z.string(),
    role: t,
    email: z.string().default(""),
    location: t,
    studies: t.optional(),
    links: z.array(z.object({ kind: z.string(), url: z.url(), label: t })),
  }),
  home: strMap(["kicker", "title", "lead", "ctaPrimary", "ctaSecondary", "showcaseHint", "open", "nowTitle", "areasTitle", "alsoTitle"]),
  sections: z.object(Object.fromEntries(SECTION_KEYS.map((k) => [k, z.object({ title: t, short: t, lead: t })]))),
  navGroups: strMap(["science", "engineering", "me"]),
  status: strMap(["idea", "planned", "learning", "active", "paused", "done"]),
  logKinds: strMap(["start", "progress", "learn", "ship", "idea"]),
  links: z.record(z.string(), t),
  os: strMap(["macos", "windows", "linux"]),
  ui: strMap(UI_KEYS),
  about: z.object({
    seeking: z.strictObject({ label: t, text: t, open: t, forms: z.array(t), write: t }),
    facts: z.array(z.object({ icon: z.string(), label: t, value: t })),
    path: z.array(z.object({ when: z.string(), icon: z.string(), text: t })),
    skills: z.array(z.object({ name: t, items: z.array(z.string()) })),
  }),
});

const logSchema = z.array(
  z.object({
    date: z.union([z.string(), z.date()]).transform((d) => (d instanceof Date ? d.toISOString().slice(0, 10) : d)),
    kind: z.enum(["start", "progress", "learn", "ship", "idea"]),
    project: z.string().nullable().optional(),
    text: t,
  }),
);

export type Site = z.infer<typeof siteSchema>;
export type LogEntry = z.infer<typeof logSchema>[number];
export type SectionKey = (typeof SECTION_KEYS)[number];

function load<S extends z.ZodType>(file: string, schema: S): z.infer<S> {
  const full = path.join(process.cwd(), "content", file);
  const raw = parse(fs.readFileSync(full, "utf8"), { prettyErrors: true });
  const res = schema.safeParse(raw);
  if (!res.success) {
    const issues = res.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Błąd w content/${file}:\n${issues}`);
  }
  return res.data;
}

// Read on every call so edits show up after a browser refresh in dev; build reads once per page.
export const getSite = (): Site => load("site.yaml", siteSchema);
export const getLog = (): LogEntry[] =>
  load("log.yaml", logSchema).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
