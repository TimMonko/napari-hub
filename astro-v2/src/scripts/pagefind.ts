// Pagefind in the browser, shared by the home page's finder and the header
// search: its script, WebAssembly and index metadata, and ids.json, which
// maps its result ids to plugin names (integrations/pagefind.ts). Loaded on
// first need, once per page.
import { href } from "../lib/paths";

interface Pagefind {
  init(): Promise<void>;
  debouncedSearch(term: string, options: object, ms: number): Promise<{ results: { id: string }[] } | null>;
}

let loading: Promise<{ pagefind: Pagefind; ids: Record<string, string> }> | undefined;

function load() {
  loading ??= Promise.all([
    import(/* @vite-ignore */ new URL(href("pagefind/pagefind.js"), location.href).href) as Promise<Pagefind>,
    fetch(href("pagefind/ids.json")).then((response) => response.json() as Promise<Record<string, string>>),
  ])
    .then(async ([pagefind, ids]) => {
      await pagefind.init(); // the WebAssembly and index metadata, now
      return { pagefind, ids };
    })
    .catch((error) => {
      loading = undefined; // the next search tries again
      throw error;
    });
  return loading;
}

/** Load ahead of the first search; a failure shows when someone searches. */
export const preload = () => void load().catch(() => {});

/**
 * The plugins that match, best first; null when a newer search replaced this
 * one. Pagefind's debouncedSearch fetches each keystroke's index chunks while
 * the person types, so results show about 0.1 s after the last key on Slow 4G.
 */
export async function searchPlugins(term: string): Promise<string[] | null> {
  const { pagefind, ids } = await load();
  const response = await pagefind.debouncedSearch(term, {}, 120);
  return response && response.results.map((result) => ids[result.id]);
}
