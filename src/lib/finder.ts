// The home page's filters and sorting, as plain functions: the cards carry
// their data as data-* attributes (cardAttributes, at build time), the
// browser reads them back (readCard) and keeps the ones that match.
// Pagefind only ranks: a search gives result ids, pagefind/ids.json maps
// them to plugin names.
// Kept apart from the page script so vitest can test it.
import type { Plugin } from "../content.config";
import { TYPE_LABELS } from "./facts";

const SORTS = ["best", "updated", "released", "name"] as const;
export type Sort = (typeof SORTS)[number];
const FORMAT_MODES = ["any", "reads", "writes"] as const;
type FormatMode = (typeof FORMAT_MODES)[number];

/** The quick choices for "updated": their days and labels. */
export const PERIODS = {
  month: { days: 30, label: "Past month" },
  "6months": { days: 182, label: "Past 6 months" },
  year: { days: 365, label: "Past year" },
} as const;
const isPeriod = (value: string): value is keyof typeof PERIODS => Object.hasOwn(PERIODS, value);

export interface FinderState {
  q: string;
  /** Plugin types, any of. */
  types: Set<string>;
  /** An extension, ".tif"; empty for any. */
  format: string;
  formatMode: FormatMode;
  python: string;
  /** One of PERIODS, which stays relative to today, or YYYY-MM-DD; empty for any. */
  since: string;
  conda: boolean;
  /** Empty: best match while searching, else recently updated. */
  sort: Sort | "";
}

export const emptyState = (): FinderState => ({
  q: "",
  types: new Set(),
  format: "",
  formatMode: "any",
  python: "",
  since: "",
  conda: false,
  sort: "",
});

export interface Card {
  name: string;
  title: string;
  updated: string;
  released: string;
  types: string[];
  python: string[];
  reads: string[];
  writes: string[];
  conda: boolean;
}

/** A card's data-* attributes. Lists are space-separated (no value has a space). */
export function cardAttributes(plugin: Plugin): Record<string, string> {
  return {
    "data-name": plugin.name,
    "data-title": plugin.display_name.toLowerCase(),
    "data-updated": plugin.last_updated ?? "",
    "data-released": plugin.first_released ?? "",
    "data-types": plugin.plugin_types.join(" "),
    "data-python": plugin.python_versions.join(" "),
    "data-reads": plugin.read_formats.join(" "),
    "data-writes": plugin.write_formats.join(" "),
    "data-conda": plugin.latest_conda ? "yes" : "",
  };
}

const words = (text: string | undefined) => (text ? text.split(" ") : []);

/** A card's data back from its attributes (element.dataset). */
export function readCard(data: DOMStringMap): Card {
  return {
    name: data.name ?? "",
    title: data.title ?? "",
    updated: data.updated ?? "",
    released: data.released ?? "",
    types: words(data.types),
    python: words(data.python),
    reads: words(data.reads),
    writes: words(data.writes),
    conda: data.conda === "yes",
  };
}

/** What someone typed as a format, as an extension: "TIF" -> ".tif", "*.czi" -> ".czi". */
export function normalizeFormat(text: string): string {
  const ext = text.trim().toLowerCase().replace(/^\*+/, "");
  if (!ext || ext === ".") return "";
  return ext.startsWith(".") ? ext : `.${ext}`;
}

/** ".tif" finds .tif and .tiff (starts with) and .ome.tif (ends with); ".ome" finds .ome.tif and .ome.zarr. */
export function formatMatches(format: string, wanted: string): boolean {
  return format.startsWith(wanted) || format.endsWith(wanted);
}

/** The first day of `since`, as YYYY-MM-DD. */
export function sinceDate(since: string, now = Date.now()): string {
  return isPeriod(since) ? new Date(now - PERIODS[since].days * 86_400_000).toISOString().slice(0, 10) : since;
}

/** Whether a card passes the filters; with a search, it must also be a result. */
export function matches(card: Card, state: FinderState, rank: Map<string, number> | null): boolean {
  if (rank && !rank.has(card.name)) return false;
  if (state.types.size && !card.types.some((type) => state.types.has(type))) return false;
  if (state.python && !card.python.includes(state.python)) return false;
  if (state.since && !(card.updated >= sinceDate(state.since))) return false;
  if (state.conda && !card.conda) return false;
  if (state.format) {
    const formats = state.formatMode === "any" ? [...card.reads, ...card.writes] : card[state.formatMode];
    if (!formats.some((format) => formatMatches(format, state.format))) return false;
  }
  return true;
}

/** How many plugins each option would show, with the search and the other filters as they are. */
export function optionCounts(cards: Card[], state: FinderState, rank: Map<string, number> | null) {
  const count = (change: Partial<FinderState>) => {
    const changed = { ...state, ...change };
    return cards.filter((card) => matches(card, changed, rank)).length;
  };
  return {
    type: (type: string) => count({ types: new Set([type]) }),
    since: (since: string) => count({ since }),
    python: (python: string) => count({ python }),
    conda: () => count({ conda: true }),
  };
}

/** The sort in use: best match only means something while searching. */
export function effectiveSort(state: FinderState, searching: boolean): Sort {
  if (!state.sort || state.sort === "best") return searching ? "best" : "updated";
  return state.sort;
}

export function compare(sort: Sort, rank: Map<string, number> | null): (a: Card, b: Card) => number {
  switch (sort) {
    case "best":
      return (a, b) => (rank?.get(a.name) ?? 0) - (rank?.get(b.name) ?? 0);
    case "updated":
      return (a, b) => b.updated.localeCompare(a.updated);
    case "released":
      return (a, b) => b.released.localeCompare(a.released);
    case "name":
      return (a, b) => a.title.localeCompare(b.title);
  }
}

/** The filters that are set, each with the change that removes it. */
export function activeFilters(state: FinderState): { label: string; remove: Partial<FinderState> }[] {
  const { types, since, format, formatMode, python, conda } = state;
  const ways = { any: "Reads or writes", reads: "Reads", writes: "Writes" };
  return [
    ...[...types].map((type) => ({
      label: (TYPE_LABELS as Record<string, string>)[type] ?? type,
      remove: { types: new Set([...types].filter((other) => other !== type)) },
    })),
    ...(since
      ? [
          {
            label: isPeriod(since) ? `Updated: ${PERIODS[since].label.toLowerCase()}` : `Updated since ${since}`,
            remove: { since: "" },
          },
        ]
      : []),
    ...(format ? [{ label: `${ways[formatMode]} ${format}`, remove: { format: "" } }] : []),
    ...(python ? [{ label: `Python ${python}`, remove: { python: "" } }] : []),
    ...(conda ? [{ label: "On conda-forge", remove: { conda: false } }] : []),
  ];
}

const isSort = (value: string | null): value is Sort => SORTS.includes(value as Sort);
const isFormatMode = (value: string | null): value is FormatMode => FORMAT_MODES.includes(value as FormatMode);

/** The state from the address: ?q=segment&pluginType=reader&format=.czi&sort=name */
export function readState(params: URLSearchParams): FinderState {
  const state = emptyState();
  state.q = (params.get("q") ?? params.get("search") ?? "").trim(); // "search": the old hub's name
  // Something that isn't an option is ignored, as nothing could match it.
  state.types = new Set(params.getAll("pluginType").filter((type) => Object.hasOwn(TYPE_LABELS, type)));
  state.format = normalizeFormat(params.get("format") ?? "");
  const mode = params.get("formatMode");
  if (isFormatMode(mode)) state.formatMode = mode;
  // napari hub's older names, which plugin pages and old links use.
  const reader = params.get("readerFileExtensions");
  const writer = params.get("writerFileExtensions");
  if (reader) [state.format, state.formatMode] = [normalizeFormat(reader), "reads"];
  else if (writer) [state.format, state.formatMode] = [normalizeFormat(writer), "writes"];
  state.python = params.get("python") ?? "";
  const since = params.get("updatedSince") ?? "";
  if (isPeriod(since) || (/^\d{4}-\d{2}-\d{2}$/.test(since) && !Number.isNaN(Date.parse(since)))) state.since = since;
  state.conda = params.get("conda") === "yes";
  const sort = params.get("sort");
  if (isSort(sort)) state.sort = sort;
  return state;
}

export function writeState(state: FinderState): URLSearchParams {
  const params = new URLSearchParams();
  if (state.q) params.set("q", state.q);
  for (const type of state.types) params.append("pluginType", type);
  if (state.format) params.set("format", state.format);
  if (state.format && state.formatMode !== "any") params.set("formatMode", state.formatMode);
  if (state.python) params.set("python", state.python);
  if (state.since) params.set("updatedSince", state.since);
  if (state.conda) params.set("conda", "yes");
  if (state.sort) params.set("sort", state.sort);
  return params;
}
