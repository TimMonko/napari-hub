// @ts-check
// The napari hub, built with Astro: a static site from plugin-api's records.
import sitemap from "@astrojs/sitemap";
import { defineConfig } from "astro/config";
import pagefind from "./integrations/pagefind";

const base = process.env.HUB_BASE ?? "/";

export default defineConfig({
  // Where the site is served from: "/" locally, "/napari-hub/astro-v2/" on
  // GitHub Pages (set by scripts/build-pages.sh).
  base,
  // The canonical address, for <link rel="canonical">.
  site: process.env.HUB_SITE ?? "https://timmonko.github.io",
  // plugins/ndevio.html on disk, as on napari-hub.org today; pages link to
  // plugins/ndevio, which GitHub Pages and Cloudflare both serve from it.
  build: { format: "file" },
  trailingSlash: "never",
  // napari-hub.org/plugins (linked from the old hub) has no page of its own.
  // Astro writes the destination as given, so it carries the base itself.
  redirects: { "/plugins": base },
  // The sitemap lists every page but the 404 and the redirect.
  integrations: [pagefind(), sitemap({ filter: (page) => !/\/(404|plugins)$/.test(page.replace(/\/$/, "")) })],
});
