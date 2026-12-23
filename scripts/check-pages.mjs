// Check the built site in a browser (Chromium, through Playwright):
//
// - axe (WCAG 2.2 A and AA, and axe's best practices) in light and dark
//   mode, with no script errors;
// - what people click and type works;
// - each page's own CSS and JavaScript stay small, and its layout still.
//
// docs/checks.md says more.
//
//   node scripts/check-pages.mjs        (pixi run check-pages, after a build)
//
// HUB_BASE as for the build. First time: `npx playwright install chromium`.
import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "playwright";
import { serve } from "./serve.mjs";

const dist = path.resolve(import.meta.dirname, "..", "dist");
const base = (process.env.HUB_BASE ?? "/").replace(/\/?$/, "/");
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa", "best-practice"];

/** Plugin pages that show the facts' different cases, found in the build (plugins come and go). */
function pluginPages() {
  const dir = path.join(dist, "plugins");
  const files = fs.readdirSync(dir).sort();
  const find = (test) => files.find((file) => test(fs.readFileSync(path.join(dir, file), "utf-8")));
  const picks = {
    "long README and extras": find((html) => html.length > 150_000 && html.includes(">Extras</dt>")),
    "no README": find((html) => html.includes('class="missing"')),
    "reads no listed format": find((html) => html.includes("No file extension declared")),
    "a category": find((html) => html.includes(">Category</dt>")),
  };
  return Object.entries(picks)
    .filter(([, file]) => file)
    .map(([why, file]) => ({ why, path: `plugins/${file.replace(/\.html$/, "")}` }));
}

const problems = [];
const fail = (message) => {
  problems.push(message);
  console.error(`  FAIL ${message}`);
};

const { origin, close } = await serve(dist, base);
// Playwright's Chromium (`pixi run browsers`), or with CHECK_PAGES_CHANNEL
// an installed browser: CI uses the runner's Chrome, which needs no
// download and no system packages (installing those took minutes on slow
// Ubuntu mirrors).
const browser = await chromium.launch({ channel: process.env.CHECK_PAGES_CHANNEL || undefined });
const url = (p) => `${origin}${base}${p}`;

async function open(p, { theme, width = 1280, height = 900, scripting = true, measure = false } = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    javaScriptEnabled: scripting,
    colorScheme: theme ?? "light",
  });
  if (theme) await context.addInitScript((t) => localStorage.setItem("theme", t), theme);
  // Nothing from other sites (README images, badges): the checks don't
  // depend on them, and their failures aren't the site's.
  await context.route(
    (u) => u.origin !== origin,
    (route) => route.abort(),
  );
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(`script error: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error" && !message.text().startsWith("Failed to load resource"))
      errors.push(`console: ${message.text()}`);
  });
  const assets = [];
  page.on("response", (response) => {
    const type = response.request().resourceType();
    const own = response.url().startsWith(origin) && !response.url().includes("/pagefind/");
    if (measure && own && (type === "script" || type === "stylesheet")) {
      assets.push(response.body().then((body) => ({ url: response.url(), bytes: body.length })));
    }
    // The page itself may be the 404; anything it loads must be there.
    if (response.status() >= 400 && response.request().resourceType() !== "document") {
      errors.push(`${response.status()} for ${response.url()}`);
    }
  });
  const response = await page.goto(url(p), { waitUntil: "load" });
  return {
    page,
    errors,
    status: response?.status(),
    assets: () => Promise.all(assets),
    close: () => context.close(),
  };
}

/** axe and script errors on one page: the problems found, empty if none. */
async function scan(name, p, options = {}) {
  const { page, errors, close: done } = await open(p, options);
  try {
    const builder = new AxeBuilder({ page }).withTags(TAGS);
    // The home page's rows all come from one template: the first 24 are
    // enough, and all 720 made each home scan take 15 s instead of 2.
    builder.exclude("#plugins > li:nth-child(n+25)");
    builder.exclude(".readme"); // the plugin authors' HTML
    const { violations } = await builder.analyze();
    return [
      ...violations.map(
        (v) =>
          `${name}: axe ${v.id} (${v.impact}) on ${v.nodes.length} element(s): ${v.help}\n         ${v.nodes[0].target.join(" ")}`,
      ),
      ...errors.map((error) => `${name}: ${error}`),
    ];
  } catch (error) {
    return [`${name}: ${error.message.split("\n")[0]}`];
  } finally {
    await done();
  }
}

console.log("axe and script errors:");
const plugins = pluginPages();
const scans = [];
const queue = (name, p, options) => scans.push({ name, run: () => scan(name, p, options) });
for (const theme of ["light", "dark"]) {
  queue(`home (${theme})`, "", { theme });
  queue(`home, phone (${theme})`, "", { theme, width: 390 });
  for (const plugin of plugins) queue(`${plugin.path}, ${plugin.why} (${theme})`, plugin.path, { theme });
}
// Each scan has its own browser context, so a few run at once; their
// results print in the order above.
const found = new Array(scans.length);
let next = 0;
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (next < scans.length) {
      const i = next++;
      found[i] = await scans[i].run();
    }
  }),
);
scans.forEach(({ name }, i) => {
  if (found[i].length) found[i].forEach(fail);
  else console.log(`  ok  ${name}`);
});

console.log("behaviour:");
async function behaviour(name, check) {
  try {
    await check();
    console.log(`  ok  ${name}`);
  } catch (error) {
    fail(`${name}: ${error.message.split("\n")[0]}`);
  }
}
const expect = (condition, message) => {
  if (!condition) throw new Error(message);
};

await behaviour("search ranks and narrows the cards", async () => {
  const { page, close: done } = await open("");
  const current = await page.locator('.site-header [aria-current="page"]').textContent();
  expect(current === "Browse plugins", `header marks ${current} as this page`);
  const total = await page.locator("#plugins > li").count();
  await page.locator("#q").fill("segmentation");
  await page.locator('#plugins[data-state="results"]').waitFor({ timeout: 15_000 });
  const shown = await page.locator("#plugins > li:not([hidden])").count();
  expect(shown > 0 && shown < total, `${shown} of ${total} cards shown`);
  expect(new URL(page.url()).searchParams.get("q") === "segmentation", "search not in the address");
  await done();
});

await behaviour("a search that can't load says so, and the next one works", async () => {
  const { page, close: done } = await open("");
  const says = (text) => page.locator(".count", { hasText: text }).waitFor({ timeout: 15_000 });
  await page.locator("#q").fill("segmentation");
  await says("match “segmentation”");
  await page.context().route("**/pagefind/**", (route) => route.abort());
  await page.locator("#q").fill("zebrafish");
  await says("Search isn't available");
  await page.context().unroute("**/pagefind/**");
  await page.locator("#q").fill("tracking");
  await says("match “tracking”");
  expect((await page.locator("#plugins > li:not([hidden])").count()) > 0, "no plugin found");
  await done();
});

await behaviour("further down, the search is in view and a new one starts at the top", async () => {
  for (const width of [1280, 390]) {
    const { page, close: done } = await open("", { width });
    await page.evaluate(() => scrollTo(0, 5000));
    await page.locator("#q").click({ timeout: 2_000 });
    expect((await page.evaluate(() => scrollY)) > 4000, `${width}px: the search scrolled away`);
    await page.locator("#q").pressSequentially("tracking");
    await page.locator('#plugins[data-state="results"]').waitFor({ timeout: 15_000 });
    const { top } = await page
      .locator("#plugins > li:not([hidden])")
      .first()
      .evaluate((li) => li.getBoundingClientRect());
    expect(top > 0 && top < 900, `${width}px: the first result is at ${top}px`);
    await done();
  }
});

await behaviour("with scripting off, the list without the controls", async () => {
  const { page, close: done } = await open("", { scripting: false });
  expect(await page.locator("#plugins > li").first().isVisible(), "no plugins");
  expect(await page.locator("#q").isHidden(), "the search is shown");
  await done();
});

await behaviour('"/" focuses the search box; Ctrl+/ and typing elsewhere don\'t', async () => {
  for (const [p, box] of [["", "#q"]]) {
    const { page, close: done } = await open(p);
    const focused = () => page.evaluate(() => document.activeElement?.id ?? "");
    await page.keyboard.press("Control+/");
    expect((await focused()) !== box.slice(1), `${p || "home"}: Ctrl+/ focused the search`);
    await page.keyboard.press("/");
    expect((await focused()) === box.slice(1), `${p || "home"}: "/" didn't focus the search`);
    expect((await page.locator(box).inputValue()) === "", `${p || "home"}: "/" was typed into the box`);
    await done();
  }
});

await behaviour("theme toggle cycles and is remembered", async () => {
  const { page, close: done } = await open("");
  const toggle = page.locator(".theme-toggle");
  const modes = [];
  for (let i = 0; i < 3; i++) {
    await toggle.click();
    modes.push(await page.evaluate(() => document.documentElement.dataset.theme ?? "auto"));
  }
  expect(modes.join() === "light,dark,auto", `modes ${modes.join()}`);
  await toggle.click(); // light
  await page.reload();
  expect((await page.evaluate(() => document.documentElement.dataset.theme)) === "light", "not remembered");
  await done();
});

// The hub's own weight and layout, as Lighthouse would judge them, without
// running Lighthouse: the hub's own CSS and JavaScript a page loads
// (uncompressed), and how far the layout shifts while it loads (Core Web
// Vitals: under 0.1).
const ASSET_BUDGET = 40_000;
for (const [name, p] of [
  ["home", ""],
  [`${plugins[0].path}`, plugins[0].path],
]) {
  await behaviour(
    `${name}: the hub's CSS and JavaScript under ${ASSET_BUDGET / 1000} kB, layout shift under 0.1`,
    async () => {
      const { page, assets, close: done } = await open(p, { measure: true });
      const shift = await page.evaluate(
        () =>
          new Promise((resolve) => {
            let total = 0;
            new PerformanceObserver((list) => {
              for (const entry of list.getEntries()) if (!entry.hadRecentInput) total += entry.value;
            }).observe({ type: "layout-shift", buffered: true });
            setTimeout(() => resolve(total), 500);
          }),
      );
      const loaded = await assets();
      const bytes = loaded.reduce((sum, a) => sum + a.bytes, 0);
      console.log(`      ${(bytes / 1000).toFixed(1)} kB in ${loaded.length} files, shift ${shift.toFixed(3)}`);
      expect(
        bytes <= ASSET_BUDGET,
        `${bytes} bytes: ${loaded.map((a) => `${a.url.split("/").pop()} ${a.bytes}`).join(", ")}`,
      );
      expect(shift < 0.1, `layout shift ${shift.toFixed(3)}`);
      await done();
    },
  );
}

await browser.close();
close();
if (problems.length) {
  console.error(`${problems.length} problem(s)`);
  process.exit(1);
}
console.log("All pages pass.");
