// What Pagefind indexes for a plugin: a small HTML document per record
// (not the built page), so the plugin page's markup can change freely.
// Pagefind reads the text (name and summary weighted up, the README's own
// headings as they are), the filters and sort keys from the facts list, and
// the metadata the home page needs. The card's HTML is added by
// integrations/pagefind.ts, from the built home page.
import type { Plugin } from "../content.config";
import { FILTERS, SORTS } from "./facts";

const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** An empty element that gives Pagefind key:value from attributes, adding no text. */
const tag = (kind: "filter" | "meta" | "sort", key: string, value: string) =>
  `<span data-pagefind-${kind}="${key}[data-value]" data-value="${escape(value)}"></span>`;

export function searchDocument(plugin: Plugin): string {
  const filters = FILTERS.flatMap((filter) => filter.values(plugin).map((value) => tag("filter", filter.key, value)));
  const sorts = Object.entries(SORTS).map(([key, value]) => tag("sort", key, value(plugin)));
  return `<!doctype html><html lang="en"><body><main data-pagefind-body>
<h1 data-pagefind-weight="10">${escape(plugin.display_name)}</h1>
<p data-pagefind-weight="8">${escape(plugin.name)}</p>
<p data-pagefind-weight="5">${escape(plugin.summary)}</p>
<p data-pagefind-weight="3">${escape(plugin.authors.join(", "))}</p>
${tag("meta", "title", plugin.display_name)}${tag("meta", "name", plugin.name)}${tag("meta", "kind", "plugin")}
${filters.join("")}${sorts.join("")}
<div>${plugin.readme_html}</div>
</main></body></html>`;
}
