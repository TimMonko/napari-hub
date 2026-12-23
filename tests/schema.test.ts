// The site's schema (src/content.config.ts) against plugin-api's own
// (v1/schema.json): every field the site reads must exist, and accept every
// type plugin-api may send. Fails when plugin-api renames, drops or retypes
// a field the hub uses. What's inside links and extras is only checked by the build.
import fs from "node:fs/promises";
import path from "node:path";
import { expect, test } from "vitest";
import { z } from "astro/zod";
import { pluginSchema } from "../src/content.config";
import { DEFAULT_API_URL } from "../src/loaders/plugin-api";

type JsonSchema = {
  type?: string | string[];
  anyOf?: JsonSchema[];
  $ref?: string;
  enum?: unknown[];
  items?: JsonSchema;
  properties?: Record<string, JsonSchema>;
};

async function apiSchema(): Promise<JsonSchema> {
  const dir = process.env.PLUGIN_API_RECORDS;
  if (dir) return JSON.parse(await fs.readFile(path.join(dir, "schema.json"), "utf-8"));
  const url = process.env.PLUGIN_API_URL || DEFAULT_API_URL;
  const response = await fetch(`${url}/v1/schema.json`);
  if (!response.ok) throw new Error(`${response.status} for ${response.url}`);
  return response.json();
}

/** The JSON types a schema allows, with $refs as "object". */
function types(schema: JsonSchema): Set<string> {
  if (schema.anyOf) return new Set(schema.anyOf.flatMap((s) => [...types(s)]));
  if (schema.$ref) return new Set(["object"]);
  return new Set([schema.type ?? "any"].flat());
}

test("every field the site uses accepts what plugin-api sends", async () => {
  const theirs = (await apiSchema()).properties ?? {};
  const ours = (z.toJSONSchema(pluginSchema, { io: "input" }) as JsonSchema).properties ?? {};
  for (const [field, schema] of Object.entries(ours)) {
    expect(theirs, `plugin-api has no field "${field}"`).toHaveProperty(field);
    const sent = types(theirs[field]);
    const accepted = types(schema);
    expect(
      [...sent].filter((t) => !accepted.has(t)),
      `"${field}": plugin-api sends types the site rejects`,
    ).toEqual([]);
    const theirItems = theirs[field].items?.enum;
    if (theirItems) expect(schema.items?.enum, `"${field}": item values`).toEqual(expect.arrayContaining(theirItems));
  }
}, 30_000); // fetches over the network, sometimes on a cold start
