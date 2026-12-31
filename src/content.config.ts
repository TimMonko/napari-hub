// The site's content: plugin-api's records.
//
// The schema lists only the fields this site uses, so it says what the hub
// depends on; Astro checks every record against it at build time.
// tests/schema.test.ts checks it against plugin-api's own schema.json.
import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { DEFAULT_API_URL, pluginApiLoader } from "./loaders/plugin-api";

// `||`, not `??`: a workflow passes an unset repository variable as "".
const PLUGIN_API_URL = process.env.PLUGIN_API_URL || DEFAULT_API_URL;

const date = z.iso.date().nullable();

// plugin-api can add a value to a fixed list at any time (its docs/v1.md), so one
// the site has no words for is left out instead of stopping the build.
const PLUGIN_TYPES = ["reader", "writer", "widget", "sample_data", "theme"] as const;
type PluginType = (typeof PLUGIN_TYPES)[number];
const isPluginType = (value: string): value is PluginType => (PLUGIN_TYPES as readonly string[]).includes(value);

export const pluginSchema = z.object({
  name: z.string(),
  display_name: z.string(),
  summary: z.string(),
  version: z.string(),
  first_released: date,
  last_updated: date,
  authors: z.array(z.string()),
  license: z.string().nullable(),
  links: z.array(z.object({ label: z.string(), url: z.url(), kind: z.string() })),
  plugin_types: z.array(z.string()).transform((types) => types.filter(isPluginType)),
  categories: z.array(z.string()),
  python_versions: z.array(z.string()),
  operating_systems: z.array(z.string()),
  read_formats: z.array(z.string()),
  write_formats: z.array(z.string()),
  requirements: z.array(z.string()),
  extras: z.array(z.object({ name: z.string(), requirements: z.array(z.string()) })),
  latest_conda: z.string().nullable(),
  conda_current: z.boolean().nullable(),
  readme_html: z.string(),
});

export type Plugin = z.infer<typeof pluginSchema>;

export const collections = {
  plugins: defineCollection({
    loader: pluginApiLoader({ url: PLUGIN_API_URL, dir: process.env.PLUGIN_API_RECORDS || undefined }),
    schema: pluginSchema,
  }),
};
