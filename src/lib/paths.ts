// Internal links. Pages link without ".html" (plugins/ndevio); the host
// serves plugins/ndevio.html for it, and old .html links keep working.

/** A built page's address as the site links to it: "/plugins/ndevio.html" -> "/plugins/ndevio", "/index.html" -> "/". */
export function pagePath(pathname: string): string {
  return pathname.replace(/(index)?\.html$/, "");
}
