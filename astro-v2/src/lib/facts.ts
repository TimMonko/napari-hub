// What the hub says about a plugin, in order: one list drives the plugin
// page's facts and (stage 4) the home page's filters and Pagefind's filters.
// Add a fact here and it appears everywhere it's marked for.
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
  fallback: string;
  /** Long lists show this many, with the rest behind "show all". */
  limit?: number;
  /** A filter on the home page and in Pagefind, by this key. */
  filter?: string;
}

const one = (value: string | null | undefined): string[] => (value ? [value] : []);

export const FACTS: Fact[] = [
  { label: "Version", values: (p) => [p.version], fallback: "Unknown" },
  { label: "Last updated", values: (p) => one(p.last_updated), fallback: "Unknown" },
  { label: "First released", values: (p) => one(p.first_released), fallback: "Unknown" },
  { label: "License", values: (p) => one(p.license), fallback: "Not declared" },
  {
    label: "Plugin type",
    values: (p) => p.plugin_types.map((t) => TYPE_LABELS[t]),
    fallback: "None declared",
    filter: "type",
  },
  { label: "Category", values: (p) => p.categories, fallback: "None declared", filter: "category" },
  {
    label: "Python versions",
    values: (p) => (p.python_versions.length ? p.python_versions : one(p.requires_python)),
    fallback: "Not declared",
    filter: "python",
  },
  { label: "Operating systems", values: (p) => p.operating_systems, fallback: "Not declared" },
  { label: "On conda-forge", values: (p) => one(p.latest_conda), fallback: "No", filter: "conda" },
  { label: "Reads", values: (p) => readFormats(p.reads), fallback: "None", limit: 12, filter: "reads" },
  { label: "Writes", values: (p) => writtenFormats(p.writes), fallback: "None", limit: 12, filter: "writes" },
  { label: "Requirements", values: (p) => p.requirements, fallback: "None", limit: 12 },
];
