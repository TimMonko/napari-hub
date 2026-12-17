// @ts-check
// The napari hub, built with Astro: a static site from plugin-api's records.
import { defineConfig } from "astro/config";
import pagefind from "./integrations/pagefind";

export default defineConfig({
  // Where the site is served from: "/" locally, "/napari-hub/astro-v2/" on
  // GitHub Pages (set by scripts/build-pages.sh).
  base: process.env.HUB_BASE ?? "/",
  // The canonical address, for <link rel="canonical">.
  site: process.env.HUB_SITE ?? "https://timmonko.github.io",
  // plugins/ndevio.html on disk, as on napari-hub.org today; pages link to
  // plugins/ndevio, which GitHub Pages and Cloudflare both serve from it.
  build: { format: "file" },
  trailingSlash: "never",
  integrations: [pagefind()],
});
