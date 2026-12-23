// What Pagefind indexes for a plugin: a small HTML document per record
// (not the built page), so the plugin page's markup can change freely.
// Pagefind reads the text (name and summary weighted up, the README's own
// headings as they are). It only ranks: the home page has every card and
// filters and sorts them itself (lib/finder.ts).
import type { Plugin } from "../content.config";

const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** An empty element that gives Pagefind key:value from attributes, adding no text. */
const tag = (kind: "filter" | "meta", key: string, value: string) =>
  `<span data-pagefind-${kind}="${key}[data-value]" data-value="${escape(value)}"></span>`;

// Every record says what it is (filter kind: plugin, later page) and where
// it is from (meta site). napari.org search links here (?q=) instead of merging
// this index: Pagefind's mergeFilter adds a value to every record, it can't
// leave plugins out.
export function searchDocument(plugin: Plugin): string {
  return `<!doctype html><html lang="en"><body><main data-pagefind-body>
<h1 data-pagefind-weight="10">${escape(plugin.display_name)}</h1>
<p data-pagefind-weight="8">${escape(plugin.name)}</p>
<p data-pagefind-weight="5">${escape(plugin.summary)}</p>
<p data-pagefind-weight="3">${escape(plugin.authors.join(", "))}</p>
${tag("meta", "title", plugin.display_name)}${tag("meta", "site", "napari hub")}${tag("filter", "kind", "plugin")}
<div>${plugin.readme_html}</div>
</main></body></html>`;
}
