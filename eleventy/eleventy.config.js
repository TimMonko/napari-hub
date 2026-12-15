// The napari hub, built with Eleventy: Nunjucks templates, site data from
// src/_data/site.toml, plugin data from plugin-api's records (src/_data/).
import fs from "node:fs";
import path from "node:path";
import { parse as parseToml } from "smol-toml";

const escape = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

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
  return [
    ...new Set(
      extensions.filter((e) => e.replace(/[. ]/g, "")).map((e) => "." + e.trim().toLowerCase().replace(/^\.+/, "")),
    ),
  ].sort();
}

export default function (config) {
  config.addDataExtension("toml", (contents) => parseToml(contents));
  config.addPassthroughCopy({ "src/static": "static" });

  config.addFilter("readFormats", readFormats);
  config.addFilter("writtenFormats", writtenFormats);
  // "conda-forge/napari-foo" -> ["conda-forge", "napari-foo"]
  config.addFilter("condaParts", (name) => [name.slice(0, name.indexOf("/")), name.slice(name.indexOf("/") + 1)]);

  // {% icon "github" %}: an SVG from src/_includes/icons/, decorative.
  config.addShortcode("icon", (name) => {
    const svg = fs.readFileSync(path.join("src/_includes/icons", `${name}.svg`), "utf-8");
    return `<span class="icon" aria-hidden="true">${svg.trim()}</span>`;
  });

  // {% chart "name" %}: a Vega-Lite spec that charts.py wrote with Altair.
  config.addShortcode("chart", (name) => {
    const spec = fs.readFileSync(path.join("charts", `${name}.json`), "utf-8");
    return `<div class="chart" style="width:100%" data-chart="${escape(spec)}"></div>`;
  });

  return {
    dir: { input: "src", output: "_site" },
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
  };
}
