// What the hub says about a plugin, in order, as the plugin page's facts.
// (The home page's filters are in lib/finder.ts.)
import type { Plugin } from "../content.config";

export const TYPE_LABELS: Record<Plugin["plugin_types"][number], string> = {
  widget: "Widget",
  reader: "Reader",
  writer: "Writer",
  sample_data: "Sample data",
  theme: "Theme",
};

export interface Fact {
  /** The label on the plugin page. */
  label: string;
  /** The values; an empty list shows the fallback. */
  values: (plugin: Plugin) => string[];
  /** Whether the fact is about this plugin at all (Reads, for a reader); if not, it's left out. */
  applies?: (plugin: Plugin) => boolean;
  /** A few words after the values, such as why one may surprise. */
  note?: (plugin: Plugin) => string | undefined;
  /** Shown when there are no values; with none, the fact is left out. */
  fallback?: string;
  /** Long lists show this many, with the rest behind "show all". */
  limit?: number;
  /** Named groups, each folded under its name (an extra and what it adds); values are the names. */
  groups?: (plugin: Plugin) => { name: string; values: string[] }[];
}

const one = (value: string | null | undefined): string[] => (value ? [value] : []);

const FACTS: Fact[] = [
  { label: "PyPI version", values: (p) => one(p.version), fallback: "Unknown" },
  {
    label: "Last updated",
    values: (p) => one(p.last_updated),
    fallback: "Unknown",
  },
  { label: "First released", values: (p) => one(p.first_released), fallback: "Unknown" },
  { label: "License", values: (p) => one(p.license), fallback: "Not declared" },
  {
    label: "Plugin type",
    values: (p) => p.plugin_types.map((t) => TYPE_LABELS[t]),
    fallback: "None declared",
  },
  // Few plugins declare one, so it shows only when declared.
  { label: "Category", values: (p) => p.categories },
  {
    label: "Python versions",
    values: (p) => p.python_versions,
    fallback: "Not declared",
  },
  { label: "Operating systems", values: (p) => p.operating_systems, fallback: "Not declared" },
  {
    label: "conda-forge version",
    values: (p) => one(p.latest_conda),
    note: (p) => (p.conda_current === false ? "behind PyPI" : undefined),
    fallback: "Unavailable",
  },
  // Only for readers and writers. Some match no extension ("*", a folder
  // name): they read or write, but no format can be listed.
  {
    label: "Reads",
    applies: (p) => p.plugin_types.includes("reader"),
    values: (p) => p.read_formats,
    fallback: "No file extension declared",
    limit: 12,
  },
  {
    label: "Writes",
    applies: (p) => p.plugin_types.includes("writer"),
    values: (p) => p.write_formats,
    fallback: "No file extension declared",
    limit: 12,
  },
  { label: "Requirements", values: (p) => p.requirements, fallback: "None", limit: 12 },
  {
    label: "Extras",
    values: (p) => p.extras.map((extra) => extra.name),
    groups: (p) => p.extras.map((extra) => ({ name: extra.name, values: extra.requirements })),
  },
];

/** The facts a plugin's page shows, with their values: a fact is left out when it doesn't apply, or when it has no values and no fallback. */
export function factsFor(plugin: Plugin): { fact: Fact; values: string[] }[] {
  return FACTS.filter((fact) => fact.applies?.(plugin) ?? true)
    .map((fact) => ({ fact, values: fact.values(plugin) }))
    .filter(({ fact, values }) => values.length > 0 || fact.fallback !== undefined);
}
