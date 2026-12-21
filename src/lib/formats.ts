// File formats from a plugin's reader patterns and writer extensions.

/** Reader filename patterns as extensions: "*.TIF" -> ".tif"; "*", "*.*" and the like are left out. */
export function readFormats(patterns: readonly string[]): string[] {
  const formats = new Set<string>();
  for (const pattern of patterns) {
    const ext = pattern
      .trim()
      .toLowerCase()
      .replace(/^\*+|\*+$/g, "");
    if (ext.startsWith(".") && ext.length > 1 && !/[*/:?[\]]/.test(ext)) formats.add(ext);
  }
  return [...formats].sort();
}

/** Writer extensions, lower case, with their dot: "TIF" -> ".tif". */
export function writtenFormats(extensions: readonly string[]): string[] {
  const formats = new Set<string>();
  for (const extension of extensions) {
    const ext = extension.trim().toLowerCase().replace(/^\.+/, "");
    if (ext && !/[*/:?[\] ]/.test(ext)) formats.add(`.${ext}`);
  }
  return [...formats].sort();
}
