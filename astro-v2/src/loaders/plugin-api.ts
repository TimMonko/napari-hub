// Loads plugin-api's v1 records into a content collection: one entry per
// plugin, from <api>/v1/plugins.json (the cards) and
// <api>/v1/plugins/<name>.json (the full records).
//
// From the API by default, or from a local folder (the same layout:
// plugins.json, plugins/<name>.json) to work offline.
//
// A card holds every fact that changes from day to day (version, dates,
// conda status), so a record whose card hasn't changed since the last build
// isn't fetched again: Astro keeps the store between builds (in .astro/).
import fs from "node:fs/promises";
import path from "node:path";
import type { Loader } from "astro/loaders";

interface Options {
  /** The API's base address, ending in /api. */
  url: string;
  /** A local folder with plugins.json and plugins/ instead of the API. */
  dir?: string;
  /** How many records to fetch at once. */
  concurrency?: number;
}

type Card = { name: string } & Record<string, unknown>;

export function pluginApiLoader({ url, dir, concurrency = 16 }: Options): Loader {
  const read = async (file: string): Promise<unknown> => {
    if (dir) return JSON.parse(await fs.readFile(path.join(dir, file), "utf-8"));
    const response = await fetch(`${url.replace(/\/$/, "")}/v1/${file}`);
    if (!response.ok) throw new Error(`${response.status} ${response.statusText} for ${response.url}`);
    return response.json();
  };

  return {
    name: "plugin-api",
    load: async ({ store, logger, parseData, generateDigest }) => {
      const started = performance.now();
      const cards = (await read("plugins.json")) as Card[];
      const names = new Set(cards.map((card) => card.name));
      for (const id of store.keys()) if (!names.has(id)) store.delete(id);

      const stale = cards.filter((card) => store.get(card.name)?.digest !== generateDigest(card));
      let next = 0;
      const worker = async () => {
        while (next < stale.length) {
          const card = stale[next++];
          const record = (await read(`plugins/${encodeURIComponent(card.name)}.json`)) as Record<string, unknown>;
          const data = await parseData({ id: card.name, data: record });
          store.set({ id: card.name, data, digest: generateDigest(card) });
        }
      };
      await Promise.all(Array.from({ length: concurrency }, worker));

      const seconds = ((performance.now() - started) / 1000).toFixed(1);
      logger.info(`${cards.length} plugins from ${dir ?? url} (${stale.length} fetched) in ${seconds} s`);
    },
  };
}
