// What the hub says about a plugin, in order, as the plugin page's facts.
// (The home page's filters are in lib/finder.ts: they need more than a
// list of values, such as "updated since" and formats matched by prefix.)
import type { Plugin } from "../content.config";
import { readFormats, writtenFormats } from "./formats";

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
  /** Shown when there are no values; with none, the fact is left out. */
  fallback?: string;
  /** Long lists show this many, with the rest behind "show all". */
  limit?: number;
}

const one = (value: string | null | undefined): string[] => (value ? [value] : []);

export const FACTS: Fact[] = [
  { label: "Version", values: (p) => [p.version], fallback: "Unknown" },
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
    values: (p) => (p.python_versions.length ? p.python_versions : one(p.requires_python)),
    fallback: "Not declared",
  },
  { label: "Operating systems", values: (p) => p.operating_systems, fallback: "Not declared" },
  {
    label: "On conda-forge",
    values: (p) => one(p.latest_conda),
    fallback: "No",
  },
  {
    label: "Reads",
    values: (p) => readFormats(p.reads),
    fallback: "None",
    limit: 12,
  },
  {
    label: "Writes",
    values: (p) => writtenFormats(p.writes),
    fallback: "None",
    limit: 12,
  },
  { label: "Requirements", values: (p) => p.requirements, fallback: "None", limit: 12 },
];
