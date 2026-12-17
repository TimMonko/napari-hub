// Builds the Pagefind index as part of `astro build`, with Pagefind's Node
// API, from dist/pagefind-records.json (one document per plugin, see
// src/lib/search.ts) instead of scraping the built pages. Each record also
// carries its card's HTML, cut from the built home page, so the home page's
// search results are the same cards as its plain list.
//
// The build fails unless every plugin has a page, a card and an index entry.
//
// In `astro dev`, /pagefind/ is served from the last build's dist/pagefind,
// so search works while developing (run `pixi run build` once first).
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import * as pagefind from "pagefind";

const RECORDS = "pagefind-records.json";

function cards(homeHtml: string): Map<string, string> {
  // The plain list is the page's only <ol>; cards use <ul> inside.
  const start = homeHtml.indexOf('<ol class="cards"');
  const list = start < 0 ? "" : homeHtml.slice(homeHtml.indexOf(">", start) + 1, homeHtml.lastIndexOf("</ol>"));
  const found = new Map<string, string>();
  for (const card of list.split(/(?=<li class="card")/)) {
    const name = card.match(/^<li class="card" data-name="([^"]+)"/)?.[1];
    if (name) found.set(name.replace(/&amp;/g, "&"), card.trim());
  }
  return found;
}

const escapeAttr = (text: string) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

export default function pagefindIntegration(): AstroIntegration {
  let base = "/";
  let outDir = "";
  return {
    name: "napari-hub-pagefind",
    hooks: {
      "astro:config:done": ({ config }) => {
        base = config.base.replace(/\/?$/, "/");
        outDir = fileURLToPath(config.outDir);
      },
      "astro:server:setup": ({ server }) => {
        server.middlewares.use(async (req, res, next) => {
          const url = new URL(req.url ?? "/", "http://localhost");
          if (!url.pathname.startsWith(`${base}pagefind/`)) return next();
          const file = path.join(outDir, url.pathname.slice(base.length));
          try {
            const body = await fs.readFile(file);
            const type = file.endsWith(".js") ? "text/javascript" : file.endsWith(".css") ? "text/css" : "application/octet-stream";
            res.setHeader("Content-Type", type);
            res.end(body);
          } catch {
            next();
          }
        });
      },
      "astro:build:done": async ({ dir, logger }) => {
        const started = performance.now();
        const out = fileURLToPath(dir);
        const recordsFile = path.join(out, RECORDS);
        const records: { name: string; html: string }[] = JSON.parse(await fs.readFile(recordsFile, "utf-8"));
        await fs.rm(recordsFile);
        const cardHtml = cards(await fs.readFile(path.join(out, "index.html"), "utf-8"));

        const problems: string[] = [];
        for (const { name } of records) {
          if (!cardHtml.has(name)) problems.push(`no card for ${name} on the home page`);
          try {
            await fs.access(path.join(out, "plugins", `${name}.html`));
          } catch {
            problems.push(`no page for ${name}`);
          }
        }

        const { index, errors } = await pagefind.createIndex({});
        if (!index) throw new Error(`Pagefind: ${errors.join("; ")}`);
        let indexed = 0;
        for (const { name, html } of records) {
          const card = `<span data-pagefind-meta="card[data-value]" data-value="${escapeAttr(cardHtml.get(name) ?? "")}"></span>`;
          const result = await index.addHTMLFile({
            url: `${base}plugins/${name}`,
            content: html.replace("</main>", `${card}</main>`),
          });
          if (result.errors.length) problems.push(`${name}: ${result.errors.join("; ")}`);
          else indexed++;
        }
        await index.writeFiles({ outputPath: path.join(out, "pagefind") });
        await pagefind.close();

        if (indexed !== records.length) problems.push(`indexed ${indexed} of ${records.length} plugins`);
        if (problems.length) throw new Error(`Pagefind index incomplete:\n  ${problems.slice(0, 20).join("\n  ")}`);
        const seconds = ((performance.now() - started) / 1000).toFixed(1);
        logger.info(`Indexed ${indexed} plugins (each with a page and a card) in ${seconds} s`);
      },
    },
  };
}
