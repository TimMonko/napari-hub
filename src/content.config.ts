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
  plugin_types: z.array(z.enum(["reader", "writer", "widget", "sample_data", "theme"])),
  categories: z.array(z.string()),
  python_versions: z.array(z.string()),
  requires_python: z.string().nullable(),
  operating_systems: z.array(z.string()),
  reads: z.array(z.string()),
  writes: z.array(z.string()),
  widgets: z.array(z.string()),
  sample_data: z.array(z.string()),
  requirements: z.array(z.string()),
  extras: z.array(z.object({ name: z.string(), requirements: z.array(z.string()) })),
  conda_name: z.string().nullable(),
  latest_pypi: z.string().nullable(),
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
