import { defineConfig } from "astro/config";
import svelte from "@astrojs/svelte";
import sitemap from "@astrojs/sitemap";

// Static site; Vercel serves dist/ as-is. Set SITE_URL in Vercel if the domain changes.
export default defineConfig({
  site: process.env.SITE_URL ?? "https://prafolio.vercel.app",
  output: "static",
  trailingSlash: "ignore",
  integrations: [svelte(), sitemap()],
  prefetch: { prefetchAll: true, defaultStrategy: "viewport" },
});
