// Builds the Pagefind index as part of `astro build`, with Pagefind's Node
// API, from dist/pagefind-records.json (one document per plugin, see
// src/lib/search.ts) instead of scraping the built pages.
//
// It also writes pagefind/ids.json: each Pagefind result id -> the plugin's
// name. The home page ranks and filters the cards it already has with it,
// so a search fetches no per-result data (measured 2026-12-16: results
// 0.1 s after the last key on Slow 4G, against 0.85 s when Pagefind's
// results component fetched each card). Result ids are the fragment files'
// names; the plugin comes from the fragment's url, in Pagefind's own file
// format, which is why the build fails unless every plugin is in the map.
//
// The build fails unless every plugin has a page, a card and an index entry.
//
// In `astro dev`, /pagefind/ is served from the last build's dist/pagefind,
// so search works while developing (run `pixi run build` once first).
import fs from "node:fs/promises";
import zlib from "node:zlib";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import * as pagefind from "pagefind";

const RECORDS = "pagefind-records.json";

/** The plugin names that have a card on the built home page. */
function cardNames(homeHtml: string): Set<string> {
  const cards = homeHtml.matchAll(/<li class="card"[^>]*?\sdata-name="([^"]+)"/g);
  return new Set([...cards].map((m) => m[1].replace(/&amp;/g, "&")));
}

/** Result id -> plugin name, from the index's fragment files. */
function resultIds(files: { path: string; content: Uint8Array }[], base: string): Record<string, string> {
  const ids: Record<string, string> = {};
  for (const file of files) {
    const id = file.path.match(/(?:^|\/)fragment\/(.+)\.pf_fragment$/)?.[1];
    if (!id) continue;
    const text = zlib
      .gunzipSync(file.content)
      .toString("utf-8")
      .replace(/^pagefind_dcd/, "");
    const url: string = JSON.parse(text).url;
    ids[id] = decodeURIComponent(url.slice(`${base}plugins/`.length));
  }
  return ids;
}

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
            const type = file.endsWith(".js")
              ? "text/javascript"
              : file.endsWith(".css")
                ? "text/css"
                : "application/octet-stream";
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
        const cards = cardNames(await fs.readFile(path.join(out, "index.html"), "utf-8"));

        const problems: string[] = [];
        for (const { name } of records) {
          if (!cards.has(name)) problems.push(`no card for ${name} on the home page`);
          try {
            await fs.access(path.join(out, "plugins", `${name}.html`));
          } catch {
            problems.push(`no page for ${name}`);
          }
        }

        // Pagefind runs as a child process: close it even when indexing
        // fails, or the build never exits.
        let indexed = 0;
        let ids: Record<string, string>;
        try {
          const { index, errors } = await pagefind.createIndex({});
          if (!index) throw new Error(`Pagefind: ${errors.join("; ")}`);
          for (const { name, html } of records) {
            const result = await index.addHTMLFile({
              url: `${base}plugins/${encodeURIComponent(name)}`,
              content: html,
            });
            if (result.errors.length) problems.push(`${name}: ${result.errors.join("; ")}`);
            else indexed++;
          }
          await index.writeFiles({ outputPath: path.join(out, "pagefind") });
          ids = resultIds((await index.getFiles()).files, base);
          await fs.writeFile(path.join(out, "pagefind", "ids.json"), JSON.stringify(ids));
        } finally {
          await pagefind.close();
        }

        const mapped = new Set(Object.values(ids));
        for (const { name } of records) if (!mapped.has(name)) problems.push(`no result id for ${name}`);
        if (indexed !== records.length) problems.push(`indexed ${indexed} of ${records.length} plugins`);
        if (problems.length) throw new Error(`Pagefind index incomplete:\n  ${problems.slice(0, 20).join("\n  ")}`);
        const seconds = ((performance.now() - started) / 1000).toFixed(1);
        logger.info(`Indexed ${indexed} plugins (each with a page, a card and a result id) in ${seconds} s`);
      },
    },
  };
}
