// @ts-check
// The napari hub, built with Astro: a static site from plugin-api's records.
import sitemap from "@astrojs/sitemap";
import { defineConfig } from "astro/config";
import pagefind from "./integrations/pagefind";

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
  // A Content Security Policy in each page's <meta>: the READMEs are the
  // plugin authors' HTML (sanitized by plugin-api), so even if something
  // slipped through, a script in the page doesn't run unless it's the site's
  // own (hashed by Astro).
  // Pagefind needs 'wasm-unsafe-eval'.
  // Images and videos may come from anywhere, and style attributes (README image sizes,
  // the logo's --size) are allowed.
  // (The build warns that 'self' doesn't apply to style attributes: right,
  // they load nothing.)
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "img-src * data:",
        "media-src *",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ],
      scriptDirective: { resources: ["'self'", "'wasm-unsafe-eval'"] },
      styleDirective: { resources: ["'self'", { resource: "'unsafe-inline'", kind: "attribute" }] },
    },
  },
  // No Markdown pages, so no Shiki (its inline styles don't fit the CSP).
  // READMEs come highlighted by plugin-api (Pygments classes).
  markdown: { syntaxHighlight: false },
  // The sitemap lists every page but the 404 and /plugins, which goes to the home page.
  integrations: [pagefind(), sitemap({ filter: (page) => !/\/(404|plugins)$/.test(page.replace(/\/$/, "")) })],
});
