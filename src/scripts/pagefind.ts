// Pagefind in the browser, shared by the home page's finder and the header
// search: its script, WebAssembly and index metadata, and ids.json, which
// maps its result ids to plugin names (integrations/pagefind.ts). Loaded on
// first need, once per page.
import { href } from "../lib/paths";

interface Pagefind {
  init(): Promise<void>;
  destroy(): Promise<void>;
  debouncedSearch(term: string, options: object, ms: number): Promise<{ results: { id: string }[] } | null>;
}

interface Index {
  pagefind: Pagefind;
  ids: string; // ids.json as it was when this index loaded
  names: Record<string, string>;
}

let loading: Promise<Index> | undefined;

/** ids.json, asking the server whether the browser's copy is still right. */
async function fetchIds(): Promise<string> {
  const response = await fetch(href("pagefind/ids.json"), { cache: "no-cache" });
  if (!response.ok) throw new Error(`${response.status} for ${response.url}`);
  return response.text();
}

async function start(): Promise<Index> {
  const [pagefind, ids] = await Promise.all([
    import(/* @vite-ignore */ new URL(href("pagefind/pagefind.js"), location.href).href) as Promise<Pagefind>,
    fetchIds(),
  ]);
  try {
    await pagefind.init(); // the WebAssembly and index metadata, now
  } catch (error) {
    await pagefind.destroy(); // or it keeps the failure
    throw error;
  }
  return { pagefind, ids, names: JSON.parse(ids) };
}

function load() {
  loading ??= start().catch((error) => {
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
  const current = load();
  const { pagefind, ids, names } = await current;
  try {
    const response = await pagefind.debouncedSearch(term, {}, 120);
    // When Pagefind can't load a part of its index (offline, or a deploy
    // replaced it), it finds nothing and gives no error. So before saying
    // that nothing matches, see that the index is still there.
    if (response?.results.length === 0 && (await fetchIds()) !== ids) throw new Error("the search index has changed");
    return response && response.results.flatMap((result) => names[result.id] ?? []);
  } catch (error) {
    if (loading === current) {
      loading = undefined; // the next search starts over
      await pagefind.destroy();
    }
    throw error;
  }
}
