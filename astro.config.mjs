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
  site: process.env.HUB_SITE ?? "https://timmonko.github.io",
  // plugins/ndevio.html on disk, as on napari-hub.org today; pages link to
  // plugins/ndevio, which GitHub Pages and Cloudflare both serve from it.
  build: { format: "file" },
  trailingSlash: "never",
  // napari-hub.org/plugins (linked from the old hub) has no page of its own.
  // Astro writes the destination as given, so it carries the base itself.
  redirects: { "/plugins": base },
  // A Content Security Policy in each page's <meta>: the READMEs are the
  // plugin authors' HTML (sanitized by plugin-api), so even if something
  // slipped through, no script runs but the site's own (hashed by Astro).
  // Pagefind needs 'wasm-unsafe-eval'; images may come from anywhere;
  // style attributes (README image sizes, the logo's --size) are allowed.
  // (The build warns that 'self' doesn't apply to style attributes: right,
  // they load nothing.)
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "img-src * data:",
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
  // The sitemap lists every page but the 404 and the redirect.
  integrations: [pagefind(), sitemap({ filter: (page) => !/\/(404|plugins)$/.test(page.replace(/\/$/, "")) })],
});
