import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { ARTS, CATEGORIES, LINK_KINDS, STATUSES, WIDGETS } from "./lib/model";

// Bilingual string: Polish is required, English falls back to Polish when missing.
const t = z.strictObject({ pl: z.string(), en: z.string().optional() });


const month = z.string().regex(/^\d{4}(-\d{2})?$/, "format: RRRR albo RRRR-MM");

const projects = defineCollection({
  loader: glob({
    pattern: "*/meta.yaml",
    base: "./content/projects",
    generateId: ({ entry }) => entry.split("/")[0],
  }),
  schema: z.object({
    title: t,
    summary: t,
    category: z.enum(CATEGORIES),
    status: z.enum(STATUSES),
    progress: z.number().min(0).max(100).optional(),
    start: month.optional(),
    end: z.union([month, z.literal("now")]).optional(),
    tags: z.array(z.string()).default([]),
    stack: z.array(z.string()).default([]),
    featured: z.boolean().default(false),
    order: z.number().default(100),
    cover: z.string().optional(),
    art: z.enum(ARTS).optional(),
    gallery: z
      .array(z.union([z.string(), z.object({ file: z.string(), caption: t.optional() })]))
      .default([]),
    widget: z.enum(WIDGETS).optional(),
    links: z
      .array(
        z.object({
          kind: z.enum(LINK_KINDS),
          url: z.url(),
          label: t.optional(),
        }),
      )
      .default([]),
    related: z.array(z.string()).default([]),
    release: z
      .string()
      .regex(/^[\w.-]+\/[\w.-]+$/, "format: właściciel/repo")
      .optional(),
  }),
});

// Markdown bodies: content/projects/<id>/pl.md|en.md and content/pages/<name>.pl.md|en.md.
const texts = defineCollection({
  loader: glob({
    pattern: ["projects/*/pl.md", "projects/*/en.md", "pages/*.md"],
    base: "./content",
    generateId: ({ entry }) => {
      const parts = entry.replace(/\.md$/, "").split("/");
      return parts[0] === "projects" ? `${parts[1]}.${parts[2]}` : parts[1];
    },
  }),
  schema: z.looseObject({}),
});

export const collections = { projects, texts };
