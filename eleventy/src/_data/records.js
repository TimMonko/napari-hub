// plugin-api's records: the cards (plugins.json) and each full record
// (plugins/<name>.json), from ../.data/records (`pixi run records` in the
// top folder). Set PLUGIN_API_RECORDS to use other records.
import fs from "node:fs";
import path from "node:path";
import { readFormats, writtenFormats } from "../../eleventy.config.js";

const dir =
  process.env.PLUGIN_API_RECORDS ?? path.resolve("../.data/records");
const read = (file) => JSON.parse(fs.readFileSync(path.join(dir, file), "utf-8"));

export default function () {
  const cards = read("plugins.json").sort((a, b) => (b.last_updated ?? "").localeCompare(a.last_updated ?? ""));
  // File formats, most common first, for the format filter's suggestions.
  const counts = {};
  for (const c of cards) {
    for (const f of new Set([...readFormats(c.reads), ...writtenFormats(c.writes)])) counts[f] = (counts[f] ?? 0) + 1;
  }
  return {
    cards,
    formats: Object.keys(counts).sort((a, b) => counts[b] - counts[a]),
    full: cards.map((card) => read(path.join("plugins", `${card.name}.json`))),
    onConda: cards.filter((card) => card.conda_name).length,
    pythonVersions: [...new Set(cards.flatMap((c) => c.python_versions))].sort(
      (a, b) => Number(b.split(".")[1]) - Number(a.split(".")[1]),
    ),
  };
}
