// @ts-check
// The napari hub, built with Astro: a static site from plugin-api's records.
import { defineConfig } from "astro/config";

export default defineConfig({
  // plugins/ndevio.html on disk, as on napari-hub.org today; pages link to
  // plugins/ndevio, which GitHub Pages and Cloudflare both serve from it.
  build: { format: "file" },
  trailingSlash: "never",
});
