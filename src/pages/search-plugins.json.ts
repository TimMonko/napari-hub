// What the header search shows for a plugin: { name: [title, summary] }.
// Fetched when someone heads for the search box; Pagefind does the ranking.
import type { APIRoute } from "astro";
import { getCollection } from "astro:content";

export const GET: APIRoute = async () => {
  const plugins = await getCollection("plugins");
  return new Response(
    JSON.stringify(Object.fromEntries(plugins.map(({ data }) => [data.name, [data.display_name, data.summary]]))),
  );
};
