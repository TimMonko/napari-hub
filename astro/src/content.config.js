// The plugins collection: plugin-api's records, one entry per plugin.
//
// Every fact comes from the record (api/v1/plugins/<name>.json); the
// schema below lists only the fields this site uses, and Astro checks them
// at build time.
import fs from "node:fs";
import path from "node:path";
import { defineCollection, z } from "astro:content";

const RECORDS =
  process.env.PLUGIN_API_RECORDS ??
  path.resolve("../.data/records"); // `pixi run records` in the top folder

const link = z.object({ label: z.string(), url: z.string(), kind: z.string() });

const plugins = defineCollection({
  loader: () => {
    const cards = JSON.parse(fs.readFileSync(path.join(RECORDS, "plugins.json"), "utf-8"));
    return cards.map((card) => ({
      id: card.name,
      ...JSON.parse(fs.readFileSync(path.join(RECORDS, "plugins", `${card.name}.json`), "utf-8")),
    }));
  },
  schema: z.object({
    name: z.string(),
    display_name: z.string(),
    summary: z.string(),
    version: z.string(),
    first_released: z.string().nullable(),
    last_updated: z.string().nullable(),
    authors: z.array(z.string()),
    license: z.string().nullable(),
    links: z.array(link),
    plugin_types: z.array(z.string()),
    python_versions: z.array(z.string()),
    requires_python: z.string().nullable(),
    reads: z.array(z.string()),
    writes: z.array(z.string()),
    operating_systems: z.array(z.string()),
    requirements: z.array(z.string()),
    conda_name: z.string().nullable(),
    readme_html: z.string(),
  }),
});

export const collections = { plugins };
