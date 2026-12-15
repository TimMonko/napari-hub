// After Pagefind has indexed _site/, write _site/pagefind/ids.json: each
// result id (a fragment file's name) -> the plugin's name. The home page
// uses it to rank its cards without fetching every result's data.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const dir = path.resolve("_site/pagefind/fragment");
const ids = {};
for (const file of fs.readdirSync(dir)) {
  const raw = zlib.gunzipSync(fs.readFileSync(path.join(dir, file))).toString("utf-8");
  const { url } = JSON.parse(raw.replace(/^pagefind_dcd/, ""));
  const name = url.match(/plugins\/([^/]+?)(\.html)?$/)?.[1];
  if (name) ids[file.replace(/\.pf_fragment$/, "")] = name;
}
fs.writeFileSync(path.resolve("_site/pagefind/ids.json"), JSON.stringify(ids));
console.log(`Wrote ${Object.keys(ids).length} Pagefind ids`);
