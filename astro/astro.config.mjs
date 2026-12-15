// The napari hub, built with Astro: a static site from plugin-api's records.
import { defineConfig } from "astro/config";

export default defineConfig({
  // plugins/ndevio.html, as on napari-hub.org today.
  build: { format: "file" },
  trailingSlash: "never",
});
