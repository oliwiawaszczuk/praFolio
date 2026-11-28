import { getCollection, getEntry, type CollectionEntry } from "astro:content";
import type { ImageMetadata } from "astro";
import type { Category } from "./model";
import type { Locale } from "./i18n";

export type Project = CollectionEntry<"projects">;

const IMAGES = import.meta.glob<{ default: ImageMetadata }>(
  "/content/projects/*/*.{jpg,jpeg,png,webp,avif,gif}",
  { eager: true },
);
const VIDEOS = import.meta.glob<string>("/content/projects/*/*.{mp4,webm}", {
  eager: true,
  query: "?url",
  import: "default",
});

export type Media =
  | { type: "image"; src: ImageMetadata; file: string }
  | { type: "video"; src: string; file: string };

export function media(id: string, file: string): Media {
  const key = `/content/projects/${id}/${file}`;
  if (IMAGES[key]) return { type: "image", src: IMAGES[key].default, file };
  if (VIDEOS[key]) return { type: "video", src: VIDEOS[key], file };
  throw new Error(`Brak pliku content/projects/${id}/${file} (podany w meta.yaml)`);
}

export function sortProjects(list: Project[]): Project[] {
  const rank = { active: 0, learning: 1, planned: 2, idea: 3, paused: 4, done: 5 } as const;
  return [...list].sort(
    (a, b) =>
      a.data.order - b.data.order ||
      rank[a.data.status] - rank[b.data.status] ||
      (b.data.start ?? "").localeCompare(a.data.start ?? ""),
  );
}

export async function getProjects(category?: Category): Promise<Project[]> {
  const all = await getCollection("projects");
  for (const p of all) {
    for (const r of p.data.related) {
      if (!all.some((q) => q.id === r)) throw new Error(`${p.id}/meta.yaml: related "${r}" nie istnieje`);
    }
  }
  return sortProjects(category ? all.filter((p) => p.data.category === category) : all);
}

/** Markdown body in the requested language, falling back to Polish. */
export async function getBody(id: string, locale: Locale) {
  return (await getEntry("texts", `${id}.${locale}`)) ?? (await getEntry("texts", `${id}.pl`));
}
