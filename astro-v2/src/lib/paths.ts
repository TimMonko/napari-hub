// Internal links. Pages link without ".html" (plugins/ndevio); the host
// serves plugins/ndevio.html for it, and old .html links keep working.

/** The site's base path, always ending in "/". */
export const base = import.meta.env.BASE_URL.replace(/\/?$/, "/");

/** A path inside the site: href("plugins/ndevio") -> "/napari-hub/astro-v2/plugins/ndevio". */
export function href(path = ""): string {
  return base + path.replace(/^\//, "");
}
