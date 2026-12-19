// A small picture per plugin, from its README, for the home page's cards:
// public/pictures/<name>.webp and src/generated/pictures.json (both
// git-ignored). READMEs link full-size screenshots and GIFs of many MB; a
// list of them needs thumbnails, and the visitor's browser then asks no
// other site for anything.
//
//   pixi run pictures      (again later: only new addresses are fetched)
//
// READMEs come from PLUGIN_API_RECORDS if set, else from the API. Addresses
// looked at and not usable are kept in src/generated/pictures-rejected.json.
// Delete src/generated to make everything again.
//
// The rule is automatic: the first README image that isn't a badge or logo
// by its address, is at least 320 x 180, not a banner or a strip, opaque
// (logos rarely are) and has something in the middle (many screenshots and
// GIFs start on an empty napari window). GIFs give the first of a few frames
// that has.
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { pictureCandidates } from "../src/lib/pictures.ts";

const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "public", "pictures");
const manifest = path.join(root, "src", "generated", "pictures.json");
const rejects = path.join(root, "src", "generated", "pictures-rejected.json");
const records = process.env.PLUGIN_API_RECORDS;
const api = `${(process.env.PLUGIN_API_URL ?? "https://plugin-api-preview.npe2api-worker.workers.dev/api").replace(/\/$/, "")}/v1`;
const MAX_BYTES = 15_000_000;
const WIDTH = 640; // twice the size shown, for sharp screens
const TRIES = 4; // candidates looked at per plugin

async function pool(items, size, work) {
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => { while (next < items.length) await work(items[next++]); }));
}
const record = async (file) => {
  if (records) return JSON.parse(await fs.readFile(path.join(records, file), "utf-8"));
  const response = await fetch(`${api}/${file}`);
  if (!response.ok) throw new Error(`${response.status} for ${file}`);
  return response.json();
};

/** The image's bytes, or null if it's gone or too big; throws if it may work later. */
async function download(src) {
  const response = await fetch(src, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok && ![404, 410].includes(response.status)) throw new Error(`${response.status} for ${src}`);
  if (!response.ok || Number(response.headers.get("content-length") ?? 0) > MAX_BYTES) {
    await response.body?.cancel();
    return null;
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    if ((size += chunk.length) > MAX_BYTES) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/**
 * Whether an image's middle is an empty napari window: nothing bright in any
 * colour, only the dim logo and its hints. (Dim pictures, such as red nuclei,
 * are bright in one colour.)
 */
async function isEmpty(middle) {
  const { data, info } = await middle.removeAlpha().toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
  const brightness = [];
  for (let i = 0; i < data.length; i += info.channels) brightness.push(Math.max(...data.subarray(i, i + info.channels)));
  brightness.sort((a, b) => a - b);
  return brightness[Math.floor(brightness.length * 0.995)] < 95;
}

/** The thumbnail, or null if the image isn't a usable picture. */
async function thumbnail(bytes) {
  const { pages = 1, width = 0, height = 0, pageHeight } = await sharp(bytes).metadata();
  const tall = pageHeight ?? height;
  const shape = width / tall;
  if (width < 320 || tall < 180 || shape < 0.6 || shape > 3) return null;
  const middle = { left: Math.round(width * 0.3), top: Math.round(tall * 0.25), width: Math.round(width * 0.35), height: Math.round(tall * 0.5) };
  for (const page of new Set([0.5, 0.75, 0.95, 0.25].map((part) => Math.floor((pages - 1) * part)))) {
    const frame = () => sharp(bytes, { page });
    if (!(await frame().stats()).isOpaque) return null;
    if (await isEmpty(frame().extract(middle))) continue;
    return frame().resize({ width: WIDTH, withoutEnlargement: true }).webp({ quality: 72 }).toBuffer({ resolveWithObject: true });
  }
  return null;
}

await fs.mkdir(out, { recursive: true });
await fs.mkdir(path.dirname(manifest), { recursive: true });
const before = JSON.parse(await fs.readFile(manifest, "utf-8").catch(() => "{}"));
const rejected = new Set(JSON.parse(await fs.readFile(rejects, "utf-8").catch(() => "[]")));
const pictures = {};
let withCandidates = 0, reused = 0, failed = 0, bytesOut = 0;
const cards = await record("plugins.json");
await pool(cards, 8, async ({ name }) => {
  const { readme_html } = await record(`plugins/${name}.json`);
  const candidates = pictureCandidates(readme_html).slice(0, TRIES);
  if (!candidates.length) return;
  withCandidates++;
  const file = path.join(out, `${name}.webp`);
  if (before[name] && candidates.includes(before[name].src) && (await fs.stat(file).catch(() => null))) {
    pictures[name] = before[name];
    reused++;
    return;
  }
  let silent; // a server that didn't answer isn't asked for this plugin's other images
  for (const src of candidates) {
    if (rejected.has(src) || new URL(src).host === silent) continue;
    try {
      const bytes = await download(src);
      const made = bytes && (await thumbnail(bytes).catch(() => null)); // null too if sharp can't read it
      if (!made) {
        rejected.add(src);
        continue;
      }
      await fs.writeFile(file, made.data);
      bytesOut += made.data.length;
      pictures[name] = { src, width: made.info.width, height: made.info.height };
      return;
    } catch {
      failed++; // try the next, and this one again next time
      silent = new URL(src).host;
    }
  }
});
const sorted = Object.fromEntries(Object.entries(pictures).sort(([a], [b]) => a.localeCompare(b)));
await fs.writeFile(manifest, `${JSON.stringify(sorted, null, 1)}\n`);
await fs.writeFile(rejects, `${JSON.stringify([...rejected].sort(), null, 1)}\n`);
console.log(`${cards.length} plugins, ${withCandidates} with a candidate, ${Object.keys(pictures).length} pictures (${reused} reused), ${failed} images without an answer, ${(bytesOut / 1e6).toFixed(1)} MB written`);
