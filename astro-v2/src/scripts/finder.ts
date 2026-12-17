// The home page's search, filters and sorting (components/Finder.astro).
// The logic is in lib/finder.ts; this wires it to the page.
//
// Pagefind (JS, WebAssembly, index) loads when the browser is idle, or as
// soon as someone heads for the search box. Its debouncedSearch fetches
// each keystroke's index chunks while the person types, so results show
// about 0.1 s after the last key on Slow 4G.
import {
  type Card,
  compare,
  effectiveSort,
  emptyState,
  filterCount,
  matches,
  moreFilterCount,
  normalizeFormat,
  readCard,
  readState,
  type Sort,
  writeState,
} from "../lib/finder";
import { href } from "../lib/paths";

interface Pagefind {
  init(): Promise<void>;
  debouncedSearch(term: string, options: object, ms: number): Promise<{ results: { id: string }[] } | null>;
}

const $ = <T extends Element>(selector: string, root: ParentNode = document) => root.querySelector<T>(selector)!;
const finder = $<HTMLElement>(".finder");
const input = $<HTMLInputElement>("#q", finder);
const typeMenu = $<HTMLDetailsElement>(".dropdown", finder);
const typeBoxes = [...typeMenu.querySelectorAll<HTMLInputElement>("input[name=pluginType]")];
const typeValue = $<HTMLElement>(".dropdown-value", typeMenu);
const formatInput = $<HTMLInputElement>("#format", finder);
const formatMode = $<HTMLSelectElement>("#formatMode", finder);
const pythonSelect = $<HTMLSelectElement>("#python", finder);
const sinceInput = $<HTMLInputElement>("#updatedSince", finder);
const condaBox = $<HTMLInputElement>("input[name=conda]", finder);
const sortSelect = $<HTMLSelectElement>("#sort", finder);
const clearButton = $<HTMLButtonElement>(".clear", finder);
const more = $<HTMLDetailsElement>(".more", finder);
const moreBadge = $<HTMLElement>(".badge", more);
const filtersButton = $<HTMLButtonElement>(".filters-button", finder);
const filtersBadge = $<HTMLElement>(".badge", filtersButton);
const count = $<HTMLElement>(".count");
const list = $<HTMLOListElement>("#plugins");
const items = [...list.querySelectorAll<HTMLLIElement>(":scope > li.card")];
const cards = new Map<HTMLLIElement, Card>(items.map((li) => [li, readCard(li.dataset)]));

let state = emptyState();
let rank: Map<string, number> | null = null; // the current search: plugin name -> position

// --- Pagefind, loaded on first need -------------------------------------

let loading: Promise<{ pagefind: Pagefind; ids: Record<string, string> }> | undefined;
function pagefind() {
  loading ??= Promise.all([
    import(/* @vite-ignore */ new URL(href("pagefind/pagefind.js"), location.href).href) as Promise<Pagefind>,
    fetch(href("pagefind/ids.json")).then((response) => response.json() as Promise<Record<string, string>>),
  ]).then(async ([pagefind, ids]) => {
    await pagefind.init(); // the WebAssembly and index metadata, now
    return { pagefind, ids };
  });
  return loading;
}

async function search() {
  const term = state.q;
  let response: Awaited<ReturnType<Pagefind["debouncedSearch"]>>;
  let ids: Record<string, string>;
  try {
    const loaded = await pagefind();
    ids = loaded.ids;
    response = await loaded.pagefind.debouncedSearch(term, {}, 120);
  } catch (error) {
    // Offline, or the index failed to load: say so, and try again on the
    // next keystroke.
    console.error(error);
    loading = undefined;
    if (state.q === term) count.textContent = "Search isn't available right now. The filters still work.";
    return;
  }
  // null: a newer keystroke replaced this search; a changed term: the box
  // changed while it ran.
  if (response === null || state.q !== term) return;
  rank = new Map(response.results.map((result, i) => [ids[result.id], i]));
  render();
}

// --- Showing the state ---------------------------------------------------

function showBadge(badge: HTMLElement, n: number) {
  badge.hidden = !n;
  badge.textContent = String(n);
}

function render() {
  const sort: Sort = effectiveSort(state, rank !== null);
  const order = compare(sort, rank);
  const shown = items.filter((li) => matches(cards.get(li)!, state, rank)).sort((a, b) => order(cards.get(a)!, cards.get(b)!));
  const visible = new Set(shown);
  for (const li of items) li.hidden = !visible.has(li);
  list.append(...shown); // moves them, in order, to the top
  list.dataset.state = rank ? "results" : "browse"; // for tests and measuring

  const narrowed = rank || filterCount(state);
  const matching = state.q ? ` match “${state.q}”` : "";
  count.textContent = narrowed ? `${shown.length} of ${items.length} plugins${matching}` : `${items.length} plugins`;

  sortSelect.value = sort;
  sortSelect.options[0].disabled = !rank;
  const chosen = typeBoxes.filter((box) => box.checked).map((box) => box.parentElement!.textContent!.trim());
  typeValue.textContent = chosen.length ? chosen.join(", ") : "Any";
  clearButton.hidden = !filterCount(state);
  showBadge(moreBadge, moreFilterCount(state));
  showBadge(filtersBadge, filterCount(state));
  const query = writeState(state).toString();
  history.replaceState(null, "", query ? `?${query}` : location.pathname);
}

function showControls() {
  input.value = state.q;
  for (const box of typeBoxes) box.checked = state.types.has(box.value);
  formatInput.value = state.format;
  formatMode.value = state.formatMode;
  pythonSelect.value = state.python;
  if (pythonSelect.value !== state.python) state.python = ""; // not an offered version
  sinceInput.value = state.since;
  condaBox.checked = state.conda;
}

// A sort chosen for one search (or while browsing) doesn't carry into the
// next: starting a search goes back to best match, and clearing it leaves
// best match for recently updated.
function setQuery(text: string) {
  const before = state.q;
  state.q = text.trim();
  if (!before && state.q) state.sort = "";
  if (before && !state.q && state.sort === "best") state.sort = "";
  if (state.q) search(); // renders when results arrive; until then the list stays
  else {
    rank = null;
    render();
  }
}

// --- Wiring --------------------------------------------------------------

// Load ahead of the first search; a failure here shows when someone searches.
const preload = () => {
  pagefind().catch(() => {
    loading = undefined;
  });
};
input.addEventListener("focus", preload, { once: true });
input.addEventListener("pointerenter", preload, { once: true });
const whenIdle = window.requestIdleCallback ?? ((callback: () => void) => setTimeout(callback, 1));
if (document.readyState === "complete") whenIdle(preload);
else window.addEventListener("load", () => whenIdle(preload), { once: true });

input.addEventListener("input", () => setQuery(input.value));
input.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && input.value) {
    input.value = "";
    setQuery("");
  }
});
$<HTMLFormElement>("form", finder).addEventListener("submit", (event) => event.preventDefault());

for (const box of typeBoxes) {
  box.addEventListener("change", () => {
    state.types = new Set(typeBoxes.filter((b) => b.checked).map((b) => b.value));
    render();
  });
}
// The type menu closes on a click elsewhere or Escape.
document.addEventListener("click", (event) => {
  if (!typeMenu.contains(event.target as Node)) typeMenu.open = false;
});
typeMenu.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    typeMenu.open = false;
    $<HTMLElement>("summary", typeMenu).focus();
  }
});

formatInput.addEventListener("input", () => {
  state.format = normalizeFormat(formatInput.value);
  render();
});
formatMode.addEventListener("change", () => {
  state.formatMode = formatMode.value as typeof state.formatMode;
  render();
});
pythonSelect.addEventListener("change", () => {
  state.python = pythonSelect.value;
  render();
});
sinceInput.addEventListener("change", () => {
  state.since = sinceInput.value;
  render();
});
condaBox.addEventListener("change", () => {
  state.conda = condaBox.checked;
  render();
});
sortSelect.addEventListener("change", () => {
  state.sort = sortSelect.value as Sort;
  render();
});
clearButton.addEventListener("click", () => {
  state = { ...emptyState(), q: state.q, sort: state.sort };
  showControls();
  render();
});

// Phones: the filters fold behind a button (CSS shows it only there).
filtersButton.addEventListener("click", () => {
  const open = filtersButton.getAttribute("aria-expanded") !== "true";
  filtersButton.setAttribute("aria-expanded", String(open));
  finder.classList.toggle("filters-open", open);
});

document.addEventListener("keydown", (event) => {
  const typing = (event.target as Element).closest?.("input, select, textarea");
  if (event.key === "/" && !typing) {
    event.preventDefault();
    input.focus();
  }
});

finder.hidden = false;
state = readState(new URLSearchParams(location.search));
showControls();
more.open = moreFilterCount(state) > 0; // a link with a format, Python or conda filter shows them
render(); // filters from the address apply at once; search results follow
if (state.q) search();
