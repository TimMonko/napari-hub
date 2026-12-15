// The napari hub, built with Astro: a static site from plugin-api's records.
import { defineConfig } from "astro/config";

export default defineConfig({
  // Where the site is served from: "/" locally, "/napari-hub/astro/" on
  // GitHub Pages (set by scripts/build-pages.sh).
  base: process.env.HUB_BASE ?? "/",
  // plugins/ndevio.html, as on napari-hub.org today.
  build: { format: "file" },
  trailingSlash: "never",
});
