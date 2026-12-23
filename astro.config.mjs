// @ts-check
// The napari hub, built with Astro: a static site from plugin-api's records.
import { defineConfig } from "astro/config";

const base = process.env.HUB_BASE ?? "/";

export default defineConfig({
  // Where the site is served from: "/" locally, "/napari-hub/" on GitHub
  // Pages (set in .github/workflows/pages.yml).
  base,
  // The canonical address, for <link rel="canonical">.
  site: process.env.HUB_SITE ?? "https://napari.org",
  // plugins/ndevio.html on disk, as on napari-hub.org today; pages link to
  // plugins/ndevio, which GitHub Pages and Cloudflare both serve from it.
  build: { format: "file" },
  trailingSlash: "never",
});
