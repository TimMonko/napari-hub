// Small helpers shared by the pages.

export const TYPE_LABELS = {
  widget: "Widget",
  reader: "Reader",
  writer: "Writer",
  sample_data: "Sample data",
  theme: "Theme",
};

/** Reader filename patterns as extensions: "*.TIF" -> ".tif"; "*" and the like are left out. */
export function readFormats(patterns) {
  const formats = new Set();
  for (const pattern of patterns) {
    const ext = pattern.trim().toLowerCase().replace(/^\*+|\*+$/g, "");
    if (ext.startsWith(".") && ext.length > 1 && !/[*/:?[]/.test(ext)) formats.add(ext);
  }
  return [...formats].sort();
}

/** Writer extensions, lower case, with their dot: "TIF" -> ".tif". */
export function writtenFormats(extensions) {
  return [...new Set(extensions.filter((e) => e.replace(/[. ]/g, "")).map((e) => "." + e.trim().toLowerCase().replace(/^\.+/, "")))].sort();
}
