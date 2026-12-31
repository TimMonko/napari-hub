// Loads plugin-api's v1 records into a content collection: one entry per
// plugin, from <api>/v1/plugins.json (the cards) and
// <api>/v1/plugins/<name>.json (the full records).
//
// From the API by default, or from a local folder (the same layout:
// plugins.json, plugins/<name>.json) to work offline.
//
// Every build reads every record (2-3 s from the API, 2026-12-21), so a build always
// shows what plugin-api serves, including fields that change without a new
// release, such as the README when plugin-api renders it better.
import fs from "node:fs/promises";
import path from "node:path";
import type { Loader } from "astro/loaders";

/** plugin-api's deploy on Cloudflare (TimMonko's fork, its own fetch),
 * until api.napari.org serves it.
 * scripts/thumbnails.py has the same default.
 */
export const DEFAULT_API_URL = "https://plugin-api.npe2api-worker.workers.dev/api";

interface Options {
  /** The API's base address, ending in /api. */
  url: string;
  /** A local folder with plugins.json and plugins/ instead of the API. */
  dir?: string;
  /** How many records to fetch at once. */
  concurrency?: number;
  /** How long one request may take, in ms, before it's tried again. */
  timeout?: number;
  /** The wait before the first retry, in ms; the second waits twice as long. */
  retryDelay?: number;
}

type Card = { name: string } & Record<string, unknown>;

export function pluginApiLoader({ url, dir, concurrency = 16, timeout = 30_000, retryDelay = 1000 }: Options): Loader {
  // A network error, a request that hangs or a 5xx is tried again (three
  // tries, 1 s then 2 s apart), so one hiccup among 700 requests doesn't
  // fail the build, and a stuck connection can't stall it.
  const read = async (file: string): Promise<unknown> => {
    if (dir) return JSON.parse(await fs.readFile(path.join(dir, file), "utf-8"));
    const address = `${url.replace(/\/$/, "")}/v1/${file}`;
    for (let attempt = 1; ; attempt++) {
      let response: Response | undefined;
      try {
        // The timeout covers the body too, so a stalled download is retried.
        response = await fetch(address, { signal: AbortSignal.timeout(timeout) });
        if (response.ok) return await response.json();
      } catch (error) {
        if (attempt === 3) throw new Error(`${address}: ${error}`, { cause: error });
        response = undefined;
      }
      if (response && (response.status < 500 || attempt === 3)) {
        throw new Error(`${response.status} ${response.statusText} for ${address}`);
      }
      await new Promise((resolve) => setTimeout(resolve, retryDelay * attempt));
    }
  };

  return {
    name: "plugin-api",
    load: async ({ store, logger, parseData, generateDigest }) => {
      const started = performance.now();
      const cards = (await read("plugins.json")) as Card[];
      // An empty hub would pass every other check, and be deployed.
      if (!Array.isArray(cards) || !cards.length) throw new Error(`${dir ?? url} lists no plugins`);
      const entries: { id: string; data: Record<string, unknown>; digest: string }[] = [];
      let next = 0;
      const worker = async () => {
        while (next < cards.length) {
          const { name } = cards[next++];
          const record = (await read(`plugins/${encodeURIComponent(name)}.json`)) as Record<string, unknown>;
          entries.push({ id: name, data: await parseData({ id: name, data: record }), digest: generateDigest(record) });
        }
      };
      await Promise.all(Array.from({ length: concurrency }, worker));
      // Replaced only once every record is in, so a failed build changes nothing.
      store.clear();
      for (const entry of entries) store.set(entry);

      const seconds = ((performance.now() - started) / 1000).toFixed(1);
      logger.info(`${cards.length} plugins from ${dir ?? url} in ${seconds} s`);
    },
  };
}
