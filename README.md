# napari hub

Every napari plugin in one searchable list, with a page each, built with
[Astro](https://astro.build) from [plugin-api](https://github.com/napari/plugin-api)'s
records, in napari.org's colours. The output is a static site: plain HTML,
one small script on the home page, and a [Pagefind](https://pagefind.app)
search index.

Online, rebuilt daily: https://timmonko.github.io/napari-hub/. The earlier
prototypes it was chosen from (Astro, Jinja, Eleventy and Quarto builds of
the same hub) are kept at the
[`prototypes`](https://github.com/TimMonko/napari-hub/tree/prototypes) tag.

## Run it

You need [pixi](https://pixi.sh). It installs Node and Python; npm
installs Astro and Pagefind.

| Command | What it does |
|---|---|
| `pixi run dev` | Live-reloading site on http://localhost:4321 (makes the thumbnails first if there are none) |
| `pixi run build` | Build `dist/`, with the search index |
| `pixi run preview` | Build, then serve `dist/` on http://localhost:8205 (makes the thumbnails first if there are none) |
| `pixi run serve` | Serve the last build on http://localhost:8205 |
| `pixi run check` | Type-check (`astro check`) |
| `pixi run test` | Unit tests (vitest, and doctest for `scripts/thumbnails.py`) |
| `pixi run thumbnails` | Make or refresh the cards' thumbnails from the plugins' READMEs (about a minute the first time, 20 s after) |
| `pixi run brand` | Copy napari's brand files into `src/brand/` (the other tasks run it) |
| `pixi run links` | Check the last build's internal links and sitemap |
| `pixi run check-pages` | axe and a few behaviours, on the last build, in Chromium |
| `pixi run browsers` | Download that Chromium (once; CI uses the runner's Chrome, `CHECK_PAGES_CHANNEL=chrome`) |
| `pixi run format` | Fix and format the code: ruff for Python, eslint and prettier for the rest |
| `pixi run lint` | Every hook in `prek.toml` on every file: file checks, ruff, pyrefly, eslint, knip, prettier |
| `pixi run hooks` | Run those hooks on each commit (once per clone) |

`pixi run dev` serves the search index from the last build, so run
`pixi run build` once before searching on the dev server.

## Checks

CI (`.github/workflows/checks.yml`, on pull requests and pushes to
`main`) runs `lint`, `check`, `test`, `build`, `links` and `check-pages`;
run them in that order to check locally. The daily deploy
(`pages.yml`) runs `links` and `check-pages` on its build before
deploying it, so new records that break a page leave the site on the last
good build. `zizmor.yml` (security) and `jactionlint.yml` (correctness)
check the workflows, as in napari/napari; locally `uvx zizmor .github` and
`uvx jactionlint`. Every job has a time limit.

- `lint` runs the hooks in `prek.toml` on every file with
  [prek](https://prek.j178.dev) (a faster pre-commit): prek's built-in
  file checks (whitespace, line endings, JSON/TOML/YAML, merge markers,
  keys), then ruff (lint and format) and pyrefly (types) on the Python in
  `scripts/`; eslint (the recommended rules of ESLint, typescript-eslint
  and eslint-plugin-astro) on the TypeScript, scripts and `.astro` files;
  knip, for files, exports and npm packages nothing uses; and last
  prettier (with its Astro plugin) on everything else but Markdown, which
  is written by hand. Each tool runs through pixi, so the version is the
  one in `pixi.lock` or `package-lock.json`; settings are in
  `scripts/pyproject.toml` (ruff, pyrefly), `eslint.config.mjs`, and
  `package.json` (prettier, knip). Text files are
  LF everywhere (`.gitattributes`, `.editorconfig`).

- `scripts/check-links.mjs`: every link and asset the site's own markup
  writes, and every sitemap URL, reaches a file in `dist/` (as the host
  would serve it: `plugins/ndevio` -> `plugins/ndevio.html`). Links inside
  READMEs are the plugin authors' and are only counted.
- `scripts/check-pages.mjs`: axe (WCAG 2.2 A and AA, and axe's best
  practices) on the home page (filters closed, open, and on a phone), the
  404 page, and plugin pages picked from the build for their cases (long
  README with extras, no README, a reader with no listed format, a
  category), in light and dark mode; no script errors or failed requests;
  and search, filters from the address, the header search, the `/` key,
  the theme toggle and the 404's plugin search work. READMEs are left out of axe (the authors' HTML), and
  requests to other sites are blocked, so the checks don't depend on them.
  Code colours inside READMEs come from napari-sphinx-theme's
  `pygments.css`; their dark-mode comment contrast is fixed upstream in
  napari-sphinx-theme#250. The axe scans run four at a time, each in its
  own browser context, and look at the home page's first 24 cards: all
  720 come from one template, and scanning them all took 15 s a scan.
  It also holds the weight budget: the home page, a plugin page and the
  404 each load at most 40 kB of the hub's own CSS and JavaScript (21.7,
  26.5 and 9.7 kB on 2026-12-21; Pagefind's 90 kB, README images and the
  HTML, which grows with the plugins, aren't counted), and their layout
  shifts less than 0.1 while loading (Core Web Vitals' "good"). That is
  what Lighthouse scored us on, measured in the same browser in a second.

Both take `HUB_BASE` like the build, so a build under `/napari-hub/` is
checked under that path.

## Where the data comes from

`src/loaders/plugin-api.ts` reads `plugins.json` from `PLUGIN_API_URL`
(default: the plugin-api preview on Cloudflare) and fetches each plugin's
record, every build (2-3 s), so a build always has what plugin-api
serves. Set `PLUGIN_API_RECORDS` to a folder with
`plugins.json` and `plugins/<name>.json` to build without the network.

`src/content.config.ts` describes the fields the site uses (zod).
`tests/schema.test.ts` checks them against plugin-api's `schema.json`, so a
field renamed upstream fails a test instead of a page.

## How it's put together

```
src/
  content.config.ts          the records' fields the site uses (zod), loaded by loaders/plugin-api.ts
  loaders/plugin-api.ts      reads the records from the API or PLUGIN_API_RECORDS
  pages/
    index.astro              home: every plugin, with search and filters
    plugins/[name].astro     one page per plugin
    404.astro                not found; at a missing plugin's address it offers a search for the name
    robots.txt.ts            robots.txt, pointing at the sitemap
    pagefind-records.json.ts what the search index reads (deleted after the build)
    search-plugins.json.ts   titles and summaries for the header search's suggestions
  components/                each styles itself in a scoped <style>
    Finder.astro             the home page's search, filter sidebar and card list
    HeaderSearch.astro       the search in every other page's header
    PluginCard.astro         one plugin in the list
    FactList.astro           a plugin page's facts panel
    Readme.astro             a plugin's README (sanitized HTML from plugin-api)
    SiteHeader, SiteFooter, ThemeToggle, Logo, Icon, Values, PluginLinks
  layouts/Base.astro         <head>, header, footer, the theme switch
  lib/
    facts.ts                 the facts a plugin page lists, in order
    finder.ts                the home page's filters, sorts and address state
    formats.ts               file formats from reader patterns and writer extensions
    search.ts                what Pagefind indexes for a plugin
    paths.ts                 links that respect the base path
    thumbnails.ts            a plugin's thumbnail, if scripts/thumbnails.py made one
  scripts/
    finder.ts                the home page's script: wires lib/finder.ts to the page
    header-search.ts         the header search's suggestions and keys
    pagefind.ts              loads Pagefind; both searches use it
    slash.ts                 the "/" key that focuses a search box
  styles/global.css          the one global stylesheet: napari tokens, page measures, reset, base type
  brand/                     made by scripts/brand.py; git-ignored
  generated/                 made by scripts/thumbnails.py (which thumbnails exist); git-ignored
public/thumbnails/           made by scripts/thumbnails.py; git-ignored
integrations/pagefind.ts     builds the search index after the pages
astro.config.mjs             base path, the /plugins redirect, the sitemap, the CSP
scripts/
  brand.py                   copies the brand files (pixi run brand)
  check-links.mjs            internal links and sitemap of a build (pixi run links)
  check-pages.mjs            axe and behaviours in Chromium (pixi run check-pages)
  serve.mjs                  serves dist/ as GitHub Pages does, for the checks
  thumbnails.py              README thumbnails for the rows (pixi run thumbnails)
  pyproject.toml             ruff and pyrefly settings for these scripts (not a package)
tests/                       vitest: facts, filters, formats, the records loader, and the schema against plugin-api's
```

Everything git ignores is listed, with the command that makes it, in the
one `.gitignore`. Any of it can be deleted; the command makes it again.

**Content Security Policy.** Astro writes a CSP `<meta>` into every page
(`security.csp` in `astro.config.mjs`): only the site's own scripts run
(Astro hashes its inline ones), plus WebAssembly for Pagefind. READMEs are
sanitized by plugin-api; the CSP is the second line, so a `<script>` or
`onerror` that slipped through would not run. A new inline `<script>`
in a component is hashed automatically; one added to the HTML some other
way is blocked.

**Addresses.** Every page has a canonical link and link-preview (Open
Graph) tags; `sitemap-index.xml` lists the home page and every plugin page
(`@astrojs/sitemap`). `/plugins`, which the old hub linked to, redirects to
the home page. The home page reads its search and filters from the address
(`?q=`, `?pluginType=`, ...), and also the old hub's `?search=` and
`readerFileExtensions`/`writerFileExtensions`.

**Search.** After the build, `integrations/pagefind.ts` indexes one small
document per plugin (name and summary weighted up, then authors and the
README) and writes `pagefind/ids.json`, which maps Pagefind's result ids to
plugin names. The home page has every card already; a search only ranks
them, and filters and sorts run on the cards' `data-*` attributes, so no
result data is fetched. The build fails unless every plugin has a page, a
card and a search entry.

Every other page has the same search in its header. It suggests the first six
plugins while you type; Enter opens the home page with the search filled in,
where the filters are. It loads nothing until someone heads for the box.

**Thumbnails.** `pixi run thumbnails` makes a small thumbnail per plugin from its
README (`public/thumbnails/` and `src/generated/`, git-ignored). `dev` and
`preview` make them once if there are none; `build` doesn't, so run
`pixi run thumbnails` first when you want them in a build, and again to pick
up new plugins. The rule is automatic: the first image that isn't a badge, a logo or an
empty napari window. The daily deploy makes them too, and keeps them between
runs (`.github/workflows/pages.yml`).

**Styles.** `src/styles/global.css` imports napari's tokens
(`src/brand/napari-tokens.css`) and holds the page measures, a reset and
base typography; `Base.astro` imports it once. Everything else is scoped to
its component. Every colour is one of napari's roles
(`--napari-color-background`, `-surface`, `-text-base`, `-text-muted`,
`-border`, `-accent`), the same ones napari.org uses, written once with
`light-dark()`: the theme switch sets `data-theme`, which sets
`color-scheme`, and every colour follows. Browsers without `light-dark()`
get light mode and no switch.

**Brand files.** `scripts/brand.py` copies napari's tokens, code colours,
icons and footer links from napari-sphinx-theme, and the logo from
napari-resources, into `src/brand/`. pixi installs both packages from git
(see `pixi.toml`), and `pixi.lock` pins the commits: `pixi update
napari-sphinx-theme` moves to a newer one. `src/brand/SOURCE.md` says
which commit a build used.

## Common changes

- **A fact on plugin pages:** add it to `FACTS` in `src/lib/facts.ts`.
  When a plugin has no value, a fact shows its `fallback` ("Not declared",
  "Unavailable"); one with no `fallback` (Category, Extras) is left out.
  `applies` leaves a fact out for plugins it isn't about (Reads, unless
  the plugin is a reader). `factsFor` decides, and `tests/facts.test.ts`
  covers it.
- **A filter on the home page:** add it to the state, `matches`,
  `readState`/`writeState` and the card's attributes in `src/lib/finder.ts`
  (with a test in `tests/finder.test.ts`), its control to `Finder.astro`,
  and its wiring to `src/scripts/finder.ts`.
- **A colour:** use one of napari's roles. If none fits, add the role to
  `brand/napari-tokens.css` in napari-sphinx-theme, so every napari site
  shares it, then `pixi update napari-sphinx-theme` and `pixi run brand`.
- **An icon:** the hub uses napari-sphinx-theme's `brand/icons/` only; a new
  one goes there first.

## Deploying

`dist/` is plain files. Pages live at `plugins/<name>.html` and link
without `.html`; GitHub Pages and Cloudflare serve both.

- `HUB_BASE`: the path the site is served under (default `/`), e.g.
  `HUB_BASE=/napari-hub/`.
- `HUB_SITE`: the origin, for canonical links, the sitemap and robots.txt
  (default `https://timmonko.github.io`).

The host should serve `404.html` for missing pages (GitHub Pages and
Cloudflare Pages both do).

`.github/workflows/pages.yml` makes the thumbnails, builds with
`HUB_BASE=/napari-hub/`, checks the build (`links`, `check-pages`) and
publishes it to the `gh-pages` branch, which GitHub Pages serves, daily at
06:00 UTC and on every push to `main`. It keeps the thumbnails between runs
and makes them all again each month. Each deploy replaces the branch with a
single commit, so it doesn't grow.

**Pull request previews.** Checks builds a pull request for
`/napari-hub/pr-preview/pr-<number>/`, with `HUB_NOINDEX=1` (every page
`noindex`) and the daily deploy's thumbnails, checks that build, and keeps
it as an artifact. `.github/workflows/preview.yml` then copies it into
`gh-pages` under `pr-preview/pr-<number>/` and comments the address on the
pull request; the next deploy removes previews of closed pull requests.
It runs no pull request code, and checks the build is the pull request's
current head. Pull requests from people without write access are
previewed once a maintainer adds the `preview` label and reruns their
Checks, since a preview is served from the hub's own address.

## Versions

Astro 7.5.2 (latest on 2026-12-21; `pixi run npx @astrojs/upgrade` moves
Astro and its integrations together), TypeScript 6 (`@astrojs/check`
supports up to 6, so not 7 yet), Node 26 from pixi. `package.json` has an
`overrides` entry for svgo's `css-select` and `css-what`: Astro 7.5.2
pulls in svgo 4.1.0, whose `css-what` 7 has advisories; drop the entry once
svgo moves to `css-select` 7 (still not on 2026-12-21).

Two lockfiles pin everything. `package-lock.json` (npm): `pixi run install`
runs `npm ci`, which installs exactly it and never changes it; to add or
update a package, `pixi run npm install <package>@<version>` and commit both
files. Dependabot (`.github/dependabot.yml`) opens a weekly pull request for
npm packages and the actions the workflows pin by commit, for releases at
least a week old. Astro's anonymous
usage reporting is off in every pixi task (`ASTRO_TELEMETRY_DISABLED` in
`pixi.toml`). `pixi.lock`
(Node, Python, Pillow, the tools and the brand packages): `pixi update`
moves all of them, `pixi update <name>` one, and
`.github/workflows/update-pixi.yml` opens a pull request doing it on the
1st of each month, with a table of the changes; approve its Checks run on
the pull request (GitHub holds runs of pull requests a workflow opened).

## License

BSD 3-Clause, as napari: see [LICENSE](LICENSE).
