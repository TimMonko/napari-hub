// Internal links. Pages link without ".html" (plugins/ndevio); the host
// serves plugins/ndevio.html for it, and old .html links keep working.

/** The site's base path, always ending in "/". */
const base = import.meta.env.BASE_URL.replace(/\/?$/, "/");

/** A path inside the site: href("plugins/ndevio") -> "/napari-hub/plugins/ndevio". */
export function href(path = ""): string {
  return base + path.replace(/^\//, "");
}

/** A built page's address as the site links to it: "/plugins/ndevio.html" -> "/plugins/ndevio", "/index.html" -> "/". */
export function pagePath(pathname: string): string {
  return pathname.replace(/(\/index)?\.html$/, (_, index) => (index ? "/" : ""));
}
