// Pagefind's input, written at build time: one document per plugin
// (src/lib/search.ts). integrations/pagefind.ts indexes it, then deletes it.
import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { searchDocument } from "../lib/search";

export const GET: APIRoute = async () => {
  const plugins = await getCollection("plugins");
  const records = plugins.map(({ data }) => ({ name: data.name, html: searchDocument(data) }));
  return new Response(JSON.stringify(records));
};
