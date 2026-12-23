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
  optionCounts,
  normalizeFormat,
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
const typeBoxes = [...finder.querySelectorAll<HTMLInputElement>("input[name=pluginType]")];
const formatInput = $<HTMLInputElement>("#format", finder);
const formatMode = $<HTMLSelectElement>("#formatMode", finder);
const pythonSelect = $<HTMLSelectElement>("#python", finder);
const periodSelect = $<HTMLSelectElement>("#period", finder);
const sinceInput = $<HTMLInputElement>("#updatedSince", finder);
const condaBox = $<HTMLInputElement>("input[name=conda]", finder);
const sortSelect = $<HTMLSelectElement>("#sort", finder);
const active = $<HTMLElement>(".active", finder);
const chips = $<HTMLUListElement>(".chips", active);
const clearButton = $<HTMLButtonElement>(".clear", finder);
const filtersButton = $<HTMLButtonElement>(".filters-button", finder);
const filtersBadge = $<HTMLElement>(".badge", filtersButton);
const count = $<HTMLElement>(".count");
const list = $<HTMLOListElement>("#plugins");
const items = [...list.querySelectorAll<HTMLLIElement>(":scope > li.card")];
const cards = new Map<HTMLLIElement, Card>(items.map((li) => [li, readCard(li.dataset)]));
const allCards = [...cards.values()];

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

// The filters in use, above the list: a button each, which removes it.
function showActive() {
  const filters = activeFilters(state);
  active.hidden = filtersBadge.hidden = !filters.length;
  filtersBadge.textContent = String(filters.length);
  chips.replaceChildren(
    ...filters.map(({ label, remove }, i) => {
      const button = document.createElement("button");
      button.type = "button";
      const action = document.createElement("span");
      action.className = "visually-hidden";
      action.textContent = "Remove ";
      const cross = document.createElement("span");
      cross.ariaHidden = "true";
      cross.textContent = "×";
      const name = document.createElement("span");
      name.append(action, label);
      button.append(name, cross);
      button.addEventListener("click", () => {
        state = { ...state, ...remove };
        showControls();
        render();
        // The button is gone: go on to the next one, or to the count.
        const left = chips.querySelectorAll("button");
        (left[Math.min(i, left.length - 1)] ?? count).focus();
      });
      const item = document.createElement("li");
      item.append(button);
      return item;
    }),
  );
}

function showCounts() {
  const counts = optionCounts(allCards, state, rank);
  const show = (input: HTMLInputElement, n: number) =>
    ($<HTMLElement>(".n", input.parentElement!).textContent = String(n));
  for (const box of typeBoxes) show(box, counts.type(box.value));
  show(condaBox, counts.conda());
  const showOption = (option: HTMLOptionElement, n: number) =>
    (option.text = `${(option.dataset.label ??= option.text)} (${n})`);
  for (const option of periodSelect.options)
    if (option.value && option.value !== "date") showOption(option, counts.since(option.value));
  for (const option of pythonSelect.options) if (option.value) showOption(option, counts.python(option.value));
}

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

  showCounts();
  sortSelect.value = sort;
  sortSelect.options[0].disabled = !rank;
  showActive();
  const query = writeState(state).toString();
  history.replaceState(null, "", query ? `?${query}` : location.pathname);
}

// After a change further down the page: back to where the new results start.
function toResults() {
  if (finder.getBoundingClientRect().top < 0) finder.scrollIntoView();
}

function showControls() {
  input.value = state.q;
  for (const box of typeBoxes) box.checked = state.types.has(box.value);
  formatInput.value = state.format;
  formatMode.value = state.formatMode;
  pythonSelect.value = state.python;
  if (pythonSelect.value !== state.python) state.python = ""; // not an offered version
  // A date someone typed, or one of the periods ("" is any time).
  periodSelect.value = state.since;
  if (periodSelect.value !== state.since) periodSelect.value = "date";
  sinceInput.hidden = periodSelect.value !== "date";
  sinceInput.value = sinceInput.hidden ? "" : state.since;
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
// Beside the list only: folded out above it, the filters stay where they are.
const besideList = () => !filtersButton.checkVisibility();
$<HTMLElement>(".filters", finder).addEventListener("change", (event) => {
  // The format box did so on each keystroke. Its change comes when it loses
  // focus: moving the page then would make the click that took it miss.
  if (event.target !== formatInput && besideList()) toResults();
});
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

formatInput.addEventListener("input", () => {
  state.format = normalizeFormat(formatInput.value);
  render();
  if (besideList()) toResults();
});
formatMode.addEventListener("change", () => {
  state.formatMode = formatMode.value as typeof state.formatMode;
  render();
});
pythonSelect.addEventListener("change", () => {
  state.python = pythonSelect.value;
  render();
});
periodSelect.addEventListener("change", () => {
  sinceInput.hidden = periodSelect.value !== "date";
  state.since = sinceInput.hidden ? periodSelect.value : sinceInput.value;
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
  count.focus(); // this button is gone
});

// Narrow windows: the filters fold behind a button (CSS shows it only there).
filtersButton.addEventListener("click", () => {
  const open = filtersButton.getAttribute("aria-expanded") !== "true";
  filtersButton.setAttribute("aria-expanded", String(open));
  finder.classList.toggle("filters-open", open);
  if (open) toResults(); // the filters are at the top, the button stays in view
});

focusOnSlash(input);

state = readState(new URLSearchParams(location.search));
showControls();
render(); // filters from the address apply at once; search results follow
if (state.q) search();
