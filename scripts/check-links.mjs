// Check the built site's internal links: every href and src the site's own
// markup writes (site-absolute: /napari-hub/...) and every
// sitemap URL must reach a file in dist/, as the host would serve it.
//
//   node scripts/check-links.mjs        (pixi run links, after a build)
//
// HUB_BASE and HUB_SITE as for the build. Links inside plugins' READMEs
// are the plugin authors', not the site's: they are counted, not checked.
// (plugin-api points a README's relative links into the plugin's
// repository, or drops them when it knows none, so none should point
// into the hub: see plugin-api's README, "A plugin's repository".)
import fs from "node:fs";
import path from "node:path";
import { resolve } from "./serve.mjs";

const dist = path.resolve(import.meta.dirname, "..", "dist");
const base = (process.env.HUB_BASE ?? "/").replace(/\/?$/, "/");
const site = process.env.HUB_SITE ?? "https://timmonko.github.io";

const pages = fs.readdirSync(dist, { recursive: true, encoding: "utf-8" }).filter((file) => file.endsWith(".html"));
const broken = new Map(); // target -> first page linking to it
let checked = 0;
let readmeLinks = 0;

const unescape = (text) =>
  text
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
const links = (html) => [...html.matchAll(/\s(?:href|src)="([^"]*)"/g)].map((m) => unescape(m[1]));
// A plugin page's README runs from its <div class="readme"> to the facts panel.
const README = /<div class="readme"[\s\S]*?(?=<details class="facts")/;

for (const page of pages) {
  const html = fs.readFileSync(path.join(dist, page), "utf-8");
  readmeLinks += links(html.match(README)?.[0] ?? "").length;
  for (const url of links(html.replace(README, ""))) {
    if (!url || url.startsWith("#") || url.startsWith("//") || /^[a-z][a-z0-9+.-]*:/i.test(url)) continue;
    checked++;
    if (!url.startsWith("/")) {
      broken.set(url, page); // the site's own links are all site-absolute (lib/paths.ts)
      continue;
    }
    const { pathname } = new URL(url, "http://localhost");
    if (!resolve(dist, base, pathname) && !broken.has(pathname)) broken.set(pathname, page);
  }
}

// The sitemap: every URL on this site, and a page for each.
const sitemaps = fs.readdirSync(dist).filter((file) => /^sitemap-\d+\.xml$/.test(file));
let listed = 0;
for (const file of sitemaps) {
  for (const [, loc] of fs.readFileSync(path.join(dist, file), "utf-8").matchAll(/<loc>([^<]+)<\/loc>/g)) {
    listed++;
    const url = new URL(unescape(loc));
    if (url.origin !== new URL(site).origin || !resolve(dist, base, url.pathname)) broken.set(url.href, file);
  }
}
if (!listed) broken.set("(no sitemap URLs)", "sitemap-index.xml");

console.log(`${checked} internal links on ${pages.length} pages, ${listed} sitemap URLs: ${broken.size} broken`);
console.log(`(${readmeLinks} links in plugins' READMEs not checked)`);
if (broken.size) {
  for (const [target, page] of [...broken].slice(0, 30)) console.error(`  ${target}  (from ${page})`);
  process.exit(1);
}
