import { describe, expect, test } from "vitest";
import type { Plugin } from "../src/content.config";
import { factsFor } from "../src/lib/facts";

const plugin = (overrides: Partial<Plugin> = {}): Plugin => ({
  name: "demo",
  display_name: "Demo",
  summary: "",
  version: "1.0",
  first_released: null,
  last_updated: null,
  authors: [],
  license: null,
  links: [],
  plugin_types: [],
  categories: [],
  python_versions: [],
  operating_systems: [],
  read_formats: [],
  write_formats: [],
  requirements: [],
  extras: [],
  latest_conda: null,
  conda_current: null,
  readme_html: "",
  ...overrides,
});

const note = (p: Plugin, label: string) =>
  factsFor(p)
    .find(({ fact }) => fact.label === label)
    ?.fact.note?.(p);

const shown = (p: Plugin) =>
  Object.fromEntries(factsFor(p).map(({ fact, values }) => [fact.label, values.length ? values : fact.fallback]));

describe("factsFor", () => {
  test("a fact with a fallback shows it when empty", () => {
    expect(shown(plugin())).toMatchObject({ License: "Not declared", "conda-forge version": "Unavailable" });
  });
  test("a fact with no fallback is left out when empty", () => {
    expect(shown(plugin())).not.toHaveProperty("Category");
    expect(shown(plugin())).not.toHaveProperty("Extras");
    expect(shown(plugin({ categories: ["Segmentation"] }))).toHaveProperty("Category", ["Segmentation"]);
  });
  test("conda-forge says when it's behind PyPI", () => {
    const label = "conda-forge version";
    expect(note(plugin({ latest_conda: "1.0", conda_current: false }), label)).toBe("behind PyPI");
    expect(note(plugin({ latest_conda: "1.0", conda_current: true }), label)).toBeUndefined();
    expect(note(plugin(), label)).toBeUndefined();
  });
  test("Reads and Writes show only for readers and writers", () => {
    expect(shown(plugin({ plugin_types: ["widget"] }))).not.toHaveProperty("Reads");
    expect(shown(plugin({ plugin_types: ["widget"] }))).not.toHaveProperty("Writes");
    const io = shown(plugin({ plugin_types: ["reader", "writer"], read_formats: [".tif"], write_formats: [".zarr"] }));
    expect(io).toMatchObject({ Reads: [".tif"], Writes: [".zarr"] });
  });
  test("a reader of any path reads, but declares no extension", () => {
    expect(shown(plugin({ plugin_types: ["reader"], read_formats: [] }))).toHaveProperty(
      "Reads",
      "No file extension declared",
    );
  });
});
