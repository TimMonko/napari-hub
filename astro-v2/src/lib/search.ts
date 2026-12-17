// What Pagefind indexes for a plugin: a small HTML document per record
// (not the built page), so the plugin page's markup can change freely.
// Pagefind reads the text (name and summary weighted up, the README's own
// headings as they are) and the filters from the facts list. It only ranks
// and filters: the home page already has every card, and sorts them itself.
import type { Plugin } from "../content.config";
import { FILTERS } from "./facts";

const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** An empty element that gives Pagefind key:value from attributes, adding no text. */
const tag = (kind: "filter" | "meta", key: string, value: string) =>
  `<span data-pagefind-${kind}="${key}[data-value]" data-value="${escape(value)}"></span>`;

// Every record says what it is (filter kind: plugin, later page) and where
// it is from (meta site), so a search that merges this index, such as
// napari.org's, can leave plugins out (Pagefind's mergeIndex takes
// mergeFilter: { kind: "page" }) or weigh the whole index down (indexWeight).
export function searchDocument(plugin: Plugin): string {
  const filters = FILTERS.flatMap((filter) => filter.values(plugin).map((value) => tag("filter", filter.key, value)));
  return `<!doctype html><html lang="en"><body><main data-pagefind-body>
<h1 data-pagefind-weight="10">${escape(plugin.display_name)}</h1>
<p data-pagefind-weight="8">${escape(plugin.name)}</p>
<p data-pagefind-weight="5">${escape(plugin.summary)}</p>
<p data-pagefind-weight="3">${escape(plugin.authors.join(", "))}</p>
${tag("meta", "title", plugin.display_name)}${tag("meta", "site", "napari hub")}${tag("filter", "kind", "plugin")}
${filters.join("")}
<div>${plugin.readme_html}</div>
</main></body></html>`;
}
