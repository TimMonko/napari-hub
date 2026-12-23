import { describe, expect, it } from "vitest";
import {
  activeFilters,
  type Card,
  compare,
  effectiveSort,
  emptyState,
  formatMatches,
  matches,
  normalizeFormat,
  optionCounts,
  readCard,
  readState,
  sinceDate,
  writeState,
} from "../src/lib/finder";

const card = (overrides: Partial<Card> = {}): Card => ({
  ...readCard({
    name: "demo",
    title: "demo",
    updated: "2026-06-01",
    types: "reader widget",
    python: "3.12 3.13",
    reads: ".ome.tif .czi",
    writes: ".tif",
  }),
  ...overrides,
});

describe("formats", () => {
  it("normalizes what people type", () => {
    expect(normalizeFormat(" TIF ")).toBe(".tif");
    expect(normalizeFormat("*.czi")).toBe(".czi");
    expect(normalizeFormat(".")).toBe("");
  });
  it("finds spellings and OME variants", () => {
    expect(formatMatches(".tiff", ".tif")).toBe(true);
    expect(formatMatches(".ome.tif", ".tif")).toBe(true);
    expect(formatMatches(".ome.zarr", ".ome")).toBe(true);
    expect(formatMatches(".czi", ".tif")).toBe(false);
  });
});

describe("matches", () => {
  it("passes everything with no filters", () => {
    expect(matches(card(), emptyState(), null)).toBe(true);
  });
  it("needs to be a search result while searching", () => {
    expect(matches(card(), emptyState(), new Map([["other", 0]]))).toBe(false);
    expect(matches(card(), emptyState(), new Map([["demo", 0]]))).toBe(true);
  });
  it("takes any of the chosen types", () => {
    expect(matches(card(), { ...emptyState(), types: new Set(["writer", "widget"]) }, null)).toBe(true);
    expect(matches(card(), { ...emptyState(), types: new Set(["theme"]) }, null)).toBe(false);
  });
  it("filters by updated since, Python and conda-forge", () => {
    expect(matches(card(), { ...emptyState(), since: "2026-06-01" }, null)).toBe(true);
    expect(matches(card(), { ...emptyState(), since: "2026-06-02" }, null)).toBe(false);
    expect(matches(card(), { ...emptyState(), python: "3.11" }, null)).toBe(false);
    expect(matches(card(), { ...emptyState(), conda: true }, null)).toBe(false);
    expect(matches(card({ conda: true }), { ...emptyState(), conda: true }, null)).toBe(true);
  });
  it("reads and writes formats separately", () => {
    const tif = { ...emptyState(), format: ".tif" };
    expect(matches(card(), tif, null)).toBe(true);
    expect(matches(card(), { ...tif, formatMode: "reads" }, null)).toBe(true); // .ome.tif
    expect(matches(card(), { ...emptyState(), format: ".czi", formatMode: "writes" }, null)).toBe(false);
  });
});

describe("optionCounts", () => {
  it("counts an option with the other filters, not its own group's choice", () => {
    const cards = [
      card(),
      card({ name: "b", types: ["widget"], python: ["3.12"], conda: true }),
      card({ name: "c", types: ["theme"] }),
    ];
    const counts = optionCounts(cards, { ...emptyState(), types: new Set(["widget"]) }, null);
    expect([counts.type("widget"), counts.type("theme"), counts.type("writer")]).toEqual([2, 1, 0]);
    expect([counts.python("3.12"), counts.python("3.13"), counts.conda()]).toEqual([2, 1, 1]);
    expect(optionCounts(cards, emptyState(), new Map([["b", 0]])).type("widget")).toBe(1);
  });
});

describe("sorting", () => {
  const cards = [
    card({ name: "a", title: "beta", updated: "2026-01-01", released: "2020-01-01" }),
    card({ name: "b", title: "alpha", updated: "2026-02-01", released: "2019-01-01" }),
    card({ name: "c", title: "gamma", updated: "", released: "2021-01-01" }),
  ];
  const sorted = (...args: Parameters<typeof compare>) => [...cards].sort(compare(...args)).map(({ name }) => name);
  it("puts the newest first, and plugins without a date last", () => {
    expect(sorted("updated", null)).toEqual(["b", "a", "c"]);
    expect(sorted("released", null)).toEqual(["c", "a", "b"]);
  });
  it("sorts by name, or by the search's ranking", () => {
    expect(sorted("name", null)).toEqual(["b", "a", "c"]);
    const rank = new Map([
      ["c", 0],
      ["a", 1],
      ["b", 2],
    ]);
    expect(sorted("best", rank)).toEqual(["c", "a", "b"]);
  });
});

describe("state", () => {
  it("round-trips through the address", () => {
    const params = new URLSearchParams(
      "q=label&pluginType=reader&pluginType=widget&format=.czi&formatMode=reads&python=3.12&updatedSince=2026-01-01&conda=yes&sort=name",
    );
    expect(writeState(readState(params)).toString()).toBe(params.toString());
    const labels = activeFilters(readState(params)).map((filter) => filter.label);
    expect(labels).toEqual([
      "Reader",
      "Widget",
      "Updated since 2026-01-01",
      "Reads .czi",
      "Python 3.12",
      "On conda-forge",
    ]);
  });
  it("removes one filter at a time", () => {
    let state = readState(
      new URLSearchParams("q=a&pluginType=reader&pluginType=widget&updatedSince=month&format=.czi"),
    );
    state = { ...state, ...activeFilters(state)[0].remove };
    expect(activeFilters(state).map((filter) => filter.label)).toEqual([
      "Widget",
      "Updated: past month",
      "Reads or writes .czi",
    ]);
    while (activeFilters(state).length) state = { ...state, ...activeFilters(state)[0].remove };
    expect(writeState(state).toString()).toBe("q=a");
  });
  it("keeps a period relative in the address", () => {
    const state = readState(new URLSearchParams("updatedSince=month"));
    expect(writeState(state).toString()).toBe("updatedSince=month");
    expect(sinceDate("month", Date.parse("2026-12-18"))).toBe("2026-11-18");
    expect(sinceDate("2026-01-01")).toBe("2026-01-01");
  });
  it("reads napari hub's older format names", () => {
    const state = readState(new URLSearchParams("readerFileExtensions=TIF"));
    expect([state.format, state.formatMode]).toEqual([".tif", "reads"]);
  });
  it("ignores values it doesn't know", () => {
    const state = readState(
      new URLSearchParams("sort=stars&formatMode=both&updatedSince=2026-13-45&pluginType=toString"),
    );
    expect([state.sort, state.formatMode, state.since, state.types.size]).toEqual(["", "any", "", 0]);
  });
  it("uses best match only while searching", () => {
    expect(effectiveSort(emptyState(), false)).toBe("updated");
    expect(effectiveSort(emptyState(), true)).toBe("best");
    expect(effectiveSort({ ...emptyState(), sort: "best" }, false)).toBe("updated");
    expect(effectiveSort({ ...emptyState(), sort: "name" }, true)).toBe("name");
  });
});
