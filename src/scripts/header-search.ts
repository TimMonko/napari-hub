// The header's plugin search (components/HeaderSearch.astro). Nothing loads
// until someone heads for the box; then Pagefind (scripts/pagefind.ts) and
// the titles and summaries (search-plugins.json).
import { href } from "../lib/paths";
import { preload, searchPlugins } from "./pagefind";
import { focusOnSlash } from "./slash";

const SHOWN = 6;

const root = document.querySelector<HTMLElement>(".header-search")!;
const input = root.querySelector<HTMLInputElement>("input")!;
const list = root.querySelector<HTMLElement>(".suggestions")!;
const status = root.querySelector<HTMLElement>("[role=status]")!;

let plugins: Promise<Record<string, [title: string, summary: string]>> | undefined;
function loadPlugins() {
  plugins ??= fetch(href("search-plugins.json"))
    .then((response) => {
      if (!response.ok) throw new Error(`${response.status} for ${response.url}`);
      return response.json();
    })
    .catch((error) => {
      plugins = undefined;
      throw error;
    });
  return plugins!;
}

let options: HTMLAnchorElement[] = [];
let active = -1; // the highlighted option; -1 is the box itself

function highlight(index: number) {
  active = index;
  options.forEach((option, i) => option.setAttribute("aria-selected", String(i === index)));
  if (index < 0) input.removeAttribute("aria-activedescendant");
  else input.setAttribute("aria-activedescendant", options[index].id);
}

function show(open: boolean) {
  list.hidden = !open;
  input.setAttribute("aria-expanded", String(open));
  if (!open) highlight(-1);
}

function option(address: string, className: string, title: string, summary?: string): HTMLAnchorElement {
  const link = document.createElement("a");
  link.id = `header-suggestion-${options.length}`;
  link.href = address;
  link.className = className;
  link.tabIndex = -1; // reached with the arrow keys
  link.setAttribute("role", "option");
  link.setAttribute("aria-selected", "false");
  for (const [name, text] of [
    ["title", title],
    ["summary", summary],
  ]) {
    if (!text) continue;
    const line = document.createElement("span");
    line.className = name!;
    line.textContent = text;
    link.append(line);
  }
  options.push(link);
  return link;
}

async function suggest() {
  const term = input.value.trim();
  if (!term) {
    options = [];
    status.textContent = "";
    return show(false);
  }
  try {
    const [names, about] = await Promise.all([searchPlugins(term), loadPlugins()]);
    // null: a newer keystroke replaced this search.
    if (names === null || input.value.trim() !== term) return;
    options = [];
    highlight(-1);
    const links = names
      .slice(0, SHOWN)
      .map((name) => option(href(`plugins/${name}`), "plugin", ...(about[name] ?? [name, ""])));
    const found = names.length === 1 ? "1 plugin" : `${names.length} plugins`;
    const label = names.length
      ? `See ${names.length === 1 ? "it" : `all ${names.length}`} with filters`
      : `No plugins match “${term}”. Browse them all`;
    links.push(option(names.length ? `${href()}?q=${encodeURIComponent(term)}` : href(), "all", label));
    list.replaceChildren(...links);
    status.textContent = `${found} found`;
    show(document.activeElement === input);
  } catch (error) {
    // Offline, or the index failed to load: Enter still opens the home page.
    console.error(error);
    if (input.value.trim() === term) {
      options = [];
      status.textContent = "Search isn't available right now.";
    }
    show(false);
  }
}

const load = () => {
  preload();
  loadPlugins().catch(() => {});
};
input.addEventListener("pointerenter", load, { once: true });
input.addEventListener("focus", () => {
  load();
  if (options.length && input.value.trim()) show(true);
});
// Until the new results are in, Enter must not open one of the old.
input.addEventListener("input", () => {
  highlight(-1);
  suggest();
});

input.addEventListener("keydown", (event) => {
  if (event.isComposing) return;
  if ((event.key === "ArrowDown" || event.key === "ArrowUp") && options.length) {
    event.preventDefault();
    if (list.hidden) show(true);
    // Round through the options and the box itself (-1).
    const step = event.key === "ArrowDown" ? 1 : -1;
    const places = options.length + 1;
    highlight(((active + 1 + step + places) % places) - 1);
  } else if (event.key === "Enter" && active >= 0) {
    event.preventDefault();
    options[active].click();
  } else if (event.key === "Escape" && !list.hidden) {
    event.preventDefault(); // the first Escape closes the list, the next clears the box
    show(false);
  }
});

// Keep focus in the box while a suggestion is pressed, so the list stays.
list.addEventListener("mousedown", (event) => event.preventDefault());
root.addEventListener("focusout", (event) => {
  if (!root.contains(event.relatedTarget as Node | null)) show(false);
});

focusOnSlash(input);

input.setAttribute("role", "combobox");
input.setAttribute("aria-autocomplete", "list");
input.setAttribute("aria-controls", list.id);
show(false);
