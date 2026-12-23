// The home page's search, filters and sorting (components/Finder.astro).
// The logic is in lib/finder.ts; this wires it to the page.
//
// Pagefind (scripts/pagefind.ts) loads when the browser is idle, or as soon
// as someone heads for the search box.
import {
  activeFilters,
  type Card,
  compare,
  effectiveSort,
  emptyState,
  matches,
  readCard,
  readState,
  type Sort,
  writeState,
} from "../lib/finder";
import { preload, searchPlugins } from "./pagefind";
import { focusOnSlash } from "./slash";

const $ = <T extends Element>(selector: string, root: ParentNode = document) => root.querySelector<T>(selector)!;
const finder = $<HTMLElement>(".finder");
const input = $<HTMLInputElement>("#q", finder);
const count = $<HTMLElement>(".count");
const list = $<HTMLOListElement>("#plugins");
const items = [...list.querySelectorAll<HTMLLIElement>(":scope > li.card")];
const cards = new Map<HTMLLIElement, Card>(items.map((li) => [li, readCard(li.dataset)]));

let state = emptyState();
let rank: Map<string, number> | null = null; // the last search's results: plugin name -> position
let ranked = ""; // what that search was for
let failed = false;

async function search() {
  const term = state.q;
  failed = false;
  let names: string[] | null;
  try {
    names = await searchPlugins(term);
  } catch (error) {
    // Offline, or the index failed to load: say so, and try again on the
    // next keystroke.
    console.error(error);
    if (state.q !== term) return;
    [rank, ranked, failed] = [null, "", true];
    render();
    return;
  }
  // null: a newer keystroke replaced this search; a changed term: the box
  // changed while it ran.
  if (names === null || state.q !== term) return;
  rank = new Map(names.map((name, i) => [name, i]));
  ranked = term;
  render();
}

// --- Showing the state ---------------------------------------------------

function render() {
  const sort: Sort = effectiveSort(state, rank !== null);
  const order = compare(sort, rank);
  const shown = items
    .filter((li) => matches(cards.get(li)!, state, rank))
    .sort((a, b) => order(cards.get(a)!, cards.get(b)!));
  const visible = new Set(shown);
  for (const li of items) li.hidden = !visible.has(li);
  // Move only the cards out of order: a filter hides and shows them in
  // place, and moving a card makes the browser lay it out again.
  let next = list.firstElementChild as HTMLLIElement | null;
  for (const li of shown) {
    while (next?.hidden) next = next.nextElementSibling as HTMLLIElement | null;
    if (li === next) next = next.nextElementSibling as HTMLLIElement | null;
    else list.insertBefore(li, next);
  }
  list.dataset.state = rank ? "results" : "browse"; // for tests and measuring

  const narrowed = rank || activeFilters(state).length;
  const matching = state.q ? ` match “${state.q}”` : "";
  if (state.q !== ranked) count.textContent = failed ? "Search isn't available right now." : "Searching…";
  else
    count.textContent = narrowed ? `${shown.length} of ${items.length} plugins${matching}` : `${items.length} plugins`;

  const query = writeState(state).toString();
  history.replaceState(null, "", query ? `?${query}` : location.pathname);
}

// After a change further down the page: back to where the new results start.
function toResults() {
  if (finder.getBoundingClientRect().top < 0) finder.scrollIntoView();
}

function showControls() {
  input.value = state.q;
}

// A sort chosen for one search (or while browsing) doesn't carry into the
// next: starting a search goes back to best match, and clearing it leaves
// best match for recently updated.
function setQuery(text: string) {
  const before = state.q;
  state.q = text.trim();
  if (!before && state.q) state.sort = "";
  if (before && !state.q && state.sort === "best") state.sort = "";
  if (state.q)
    search(); // renders when results arrive; until then the list stays
  else {
    [rank, ranked] = [null, ""];
    render();
  }
}

// --- Wiring --------------------------------------------------------------

input.addEventListener("focus", preload, { once: true });
input.addEventListener("pointerenter", preload, { once: true });
const whenIdle = window.requestIdleCallback ?? ((callback: () => void) => setTimeout(callback, 1));
if (document.readyState === "complete") whenIdle(preload);
else window.addEventListener("load", () => whenIdle(preload), { once: true });

input.addEventListener("input", () => {
  setQuery(input.value);
  toResults();
});
input.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && input.value) {
    input.value = "";
    setQuery("");
  }
});
$<HTMLFormElement>("form", finder).addEventListener("submit", (event) => event.preventDefault());

focusOnSlash(input);

state = readState(new URLSearchParams(location.search));
showControls();
render(); // filters from the address apply at once; search results follow
if (state.q) search();
