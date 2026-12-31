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
    if (options.before) await options.before(page);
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

/** Type in the header's search and wait for its suggestions. */
async function headerSearch(page, text) {
  await page.keyboard.press("/");
  await page.keyboard.type(text);
  await page.locator(".suggestions a.plugin").first().waitFor({ timeout: 15_000 });
}

console.log("axe and script errors:");
const plugins = pluginPages();
const scans = [];
const queue = (name, p, options) => scans.push({ name, run: () => scan(name, p, options) });
for (const theme of ["light", "dark"]) {
  queue(`home (${theme})`, "", { theme });
  queue(`home, filters in use (${theme})`, "?pluginType=reader&python=3.12&updatedSince=year&conda=yes", {
    theme,
  });
  queue(`home, phone (${theme})`, "", { theme, width: 390 });
  queue(`home, phone, filters open (${theme})`, "", {
    theme,
    width: 390,
    before: (page) => page.locator(".filters-button").click(),
  });
  for (const plugin of plugins) queue(`${plugin.path}, ${plugin.why} (${theme})`, plugin.path, { theme });
  for (const width of [1280, 390]) {
    queue(`header search open, ${width}px (${theme})`, plugins[0].path, {
      theme,
      width,
      before: (page) => headerSearch(page, "segment"),
    });
  }
  queue(`404 (${theme})`, "plugins/no-such-plugin", { theme });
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

await behaviour("a click on a plugin works right after typing a file format", async () => {
  const { page, close: done } = await open("");
  await page.locator("#format").fill("tif");
  await page.evaluate(() => scrollTo(0, 1500));
  const plugins = page.locator("#plugins > li:not([hidden]) h3 a");
  const inView = await plugins.evaluateAll((links) =>
    links.findIndex((link) => link.getBoundingClientRect().top > innerHeight / 2),
  );
  const { x, y } = await plugins.nth(inView).boundingBox();
  const address = await plugins.nth(inView).getAttribute("href");
  await page.mouse.click(x + 5, y + 5);
  await page.waitForURL((u) => u.pathname === address, { timeout: 5_000 });
  await done();
});

await behaviour("filters and search from the address", async () => {
  const { page, close: done } = await open("?q=tiff&pluginType=reader&sort=name");
  await page.locator('#plugins[data-state="results"]').waitFor({ timeout: 15_000 });
  const types = await page
    .locator("#plugins > li:not([hidden])")
    .evaluateAll((cards) => cards.map((c) => c.dataset.types));
  expect(types.length > 0 && types.every((t) => t.split(" ").includes("reader")), "a non-reader is shown");
  const titles = await page
    .locator("#plugins > li:not([hidden])")
    .evaluateAll((cards) => cards.map((c) => c.dataset.title));
  expect(titles.join("\n") === [...titles].sort((a, b) => a.localeCompare(b)).join("\n"), "not sorted by name");
  expect((await page.locator("#sort").inputValue()) === "name", "sort control doesn't show name");
  await done();
});

await behaviour("a short window can scroll to the last filter, at the top of the page and further down", async () => {
  const { page, close: done } = await open("", { height: 420 });
  const last = page.locator(".filters input[name=conda]");
  const inView = () =>
    last.evaluate((box) => {
      const { top, bottom, left } = box.getBoundingClientRect();
      return top >= 0 && bottom <= innerHeight && document.elementFromPoint(left + 2, (top + bottom) / 2) === box;
    });
  for (const start of [0, 3000]) {
    await page.evaluate((y) => scrollTo(0, y), start);
    await page.locator(".filters").evaluate((filters) => (filters.scrollTop = 0));
    expect(!(await inView()), "the window isn't short enough to test");
    const { x, y } = await page.locator(".filters").boundingBox();
    await page.mouse.move(x + 100, Math.max(y, 0) + 60);
    for (let i = 0; i < 20 && !(await inView()); i++) {
      await page.mouse.wheel(0, 100);
      await page.evaluate(() => new Promise((frame) => requestAnimationFrame(() => requestAnimationFrame(frame))));
    }
    expect(await inView(), `the wheel doesn't reach the last filter from ${start}px`);
  }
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
    if (width === 390) {
      await page.evaluate(() => scrollTo(0, 3000));
      await page.locator(".filters-button").click({ timeout: 2_000 });
      const box = await page.locator(".filters").boundingBox();
      expect(box.y >= 0 && box.y < 400, `the filters open at ${box.y}px`);
    }
    await done();
  }
});

await behaviour("filters in use: each can be removed, by keyboard too", async () => {
  const { page, close: done } = await open("?pluginType=reader&python=3.12&conda=yes");
  const chips = page.locator(".chips button");
  expect((await chips.count()) === 3, `${await chips.count()} chips for 3 filters`);
  await page.getByRole("button", { name: "Remove Reader" }).click();
  expect(!(await page.locator("input[value=reader]").isChecked()), "Reader is still ticked");
  expect(
    (await page.evaluate(() => document.activeElement.textContent)).includes("Python 3.12"),
    "focus isn't on the next chip",
  );
  await page.keyboard.press("Enter");
  expect((await page.locator("#python").inputValue()) === "", "Python is still set");
  await page.keyboard.press("Enter");
  expect(await page.locator(".active").isHidden(), "an empty row is left");
  expect(await page.locator(".count").evaluate((count) => count === document.activeElement), "focus is lost");
  expect(new URL(page.url()).search === "", "filters left in the address");
  await done();
});

await behaviour("an option's count is what choosing it shows", async () => {
  const { page, close: done } = await open("?q=tracking&updatedSince=year");
  await page.locator('#plugins[data-state="results"]').waitFor({ timeout: 15_000 });
  for (const option of ["input[value=reader]", "input[name=conda]"]) {
    const n = await page
      .locator("label", { has: page.locator(option) })
      .locator(".n")
      .textContent();
    await page.locator(option).check();
    const shown = await page.locator("#plugins > li:not([hidden])").count();
    expect(String(shown) === n, `${option} says ${n}, shows ${shown}`);
  }
  await done();
});

await behaviour("updated: a period, then a date", async () => {
  const { page, close: done } = await open("");
  const oldest = () =>
    page.locator("#plugins > li:not([hidden])").evaluateAll((cards) => cards.map((c) => c.dataset.updated).sort()[0]);
  await page.locator("#period").selectOption("year");
  expect(
    (await oldest()) >= new Date(Date.now() - 366 * 86_400_000).toISOString().slice(0, 10),
    `${await oldest()} in the past year`,
  );
  expect(new URL(page.url()).searchParams.get("updatedSince") === "year", "period not in the address");
  await page.locator("#period").selectOption("date");
  await page.locator("#updatedSince").fill("2024-01-01");
  await page.locator("#updatedSince").dispatchEvent("change");
  expect((await oldest()) >= "2024-01-01", "an older plugin is shown");
  await page.reload();
  expect((await page.locator("#updatedSince").inputValue()) === "2024-01-01", "date not read from the address");
  await page.locator(".clear").click();
  expect((await page.locator("#period").inputValue()) === "", "clearing keeps the date");
  await done();
});

await behaviour("a row's thumbnail is right of its name, its details always under it", async () => {
  const { page, close: done } = await open("");
  for (const row of ["#plugins > li:has(img)", "#plugins > li:not(:has(img))"]) {
    const card = page.locator(row).first();
    if (!(await card.count())) continue; // no thumbnails were made
    await card.scrollIntoViewIfNeeded();
    const [name, details] = [await card.locator("h3").boundingBox(), await card.locator(".details").boundingBox()];
    expect(details.x === name.x && details.y > name.y, "the details aren't under the name");
    if (row.includes("not(")) continue;
    const thumb = await card.locator("img").boundingBox();
    expect(thumb.x >= name.x + name.width && Math.abs(thumb.y - name.y) < 16, "the thumbnail isn't beside the name");
  }
  await done();
});

await behaviour("with scripting off, the list without the controls", async () => {
  const { page, close: done } = await open("", { scripting: false });
  expect(await page.locator("#plugins > li").first().isVisible(), "no plugins");
  for (const control of ["#q", "#filters", "#sort"])
    expect(await page.locator(control).isHidden(), `${control} is shown`);
  await done();
});

await behaviour("header search: arrow keys open a plugin, Enter the full results", async () => {
  const { page, close: done } = await open(plugins[0].path);
  const loaded = () =>
    page.evaluate(() =>
      performance.getEntriesByType("resource").some((r) => /\/pagefind\/|search-plugins/.test(r.name)),
    );
  expect(!(await loaded()), "the search loaded before anyone used it");
  await headerSearch(page, "segmentation");
  const suggested = await page.locator(".suggestions a.plugin").evaluateAll((links) => links.map((a) => a.href));
  const all = await page.locator(".suggestions a.all").textContent();
  await page.keyboard.press("ArrowDown");
  expect(
    (await page.locator('.suggestions [aria-selected="true"]').getAttribute("href")) === new URL(suggested[0]).pathname,
    "arrow down doesn't pick the first",
  );
  await page.keyboard.press("Enter");
  await page.waitForURL(suggested[0], { timeout: 5_000 });

  await headerSearch(page, "segmentation");
  await page.keyboard.press("Enter");
  await page.locator('#plugins[data-state="results"]').waitFor({ timeout: 15_000 });
  expect(new URL(page.url()).searchParams.get("q") === "segmentation", "search not in the address");
  const shown = await page.locator("#plugins > li:not([hidden]) h3 a").evaluateAll((links) => links.map((a) => a.href));
  expect(all.includes(String(shown.length)), `"${all}" but ${shown.length} shown`);
  expect(
    suggested.every((address, i) => shown[i] === address),
    "suggestions and results are in different orders",
  );
  expect((await page.locator(".header-search").count()) === 0, "the home page has two search boxes");
  await done();
});

await behaviour("header search: Escape, no match, a suggestion clicked", async () => {
  const { page, close: done } = await open(plugins[0].path);
  await headerSearch(page, "ndevio");
  await page.keyboard.press("Escape");
  expect(await page.locator(".suggestions").isHidden(), "Escape leaves the list open");
  expect((await page.locator("#header-q").inputValue()) === "ndevio", "the first Escape cleared the box");
  await page.locator("#header-q").fill("漢字");
  // (Pagefind falls back to near matches, so most nonsense finds something.)
  await page.locator(".suggestions a.all", { hasText: "No plugins match" }).waitFor({ timeout: 15_000 });
  await page.locator("#header-q").fill("ndevio");
  await page.locator('.suggestions a.plugin[href$="plugins/ndevio"]').click({ timeout: 15_000 });
  await page.waitForURL(url("plugins/ndevio"), { timeout: 5_000 });
  await done();
});

await behaviour('"/" focuses the search box; Ctrl+/ and typing elsewhere don\'t', async () => {
  const plugin = pluginPages()[0].path;
  for (const [p, box] of [
    ["", "#q"],
    [plugin, "#header-q"],
  ]) {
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
  ["404", "plugins/no-such-plugin"],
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

await behaviour("a missing plugin page offers a search", async () => {
  const { page, status, close: done } = await open("plugins/napari-no-such-plugin");
  expect(status === 404, `status ${status}`);
  const link = await page.locator(".search-link").getAttribute("href");
  expect(link?.endsWith("?q=napari%20no%20such%20plugin"), `link ${link}`);
  await done();
});

await behaviour("another spelling of a plugin goes to its page", async () => {
  const { page, close: done } = await open("plugins/Napari_Animation");
  await page.waitForURL((u) => u.pathname === `${base}plugins/napari-animation`, { timeout: 15_000 });
  await done();
});

for (const address of ["plugins", "plugins/"]) {
  await behaviour(`/${address} goes to the home page with its search`, async () => {
    const { page, close: done } = await open(`${address}?search=tiff`);
    await page.waitForURL((u) => u.pathname === base && u.searchParams.get("q") === "tiff", { timeout: 15_000 });
    await done();
  });
}

await browser.close();
close();
if (problems.length) {
  console.error(`${problems.length} problem(s)`);
  process.exit(1);
}
console.log("All pages pass.");
