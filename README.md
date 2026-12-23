# napari hub

Every napari plugin in one searchable list, with a page each. It's a static site,
built with [Astro](https://astro.build) from
[plugin-api](https://github.com/napari/plugin-api)'s records.

Online, rebuilt every four hours: https://napari.org/napari-hub/

## Run it

You need [pixi](https://pixi.sh). It installs everything else.

| Command | What it does |
|---|---|
| `pixi run dev` | The site on http://localhost:4321, updating as you edit |
| `pixi run build` | Build the site into `dist/` |
| `pixi run preview` | Build, then serve it on http://localhost:8205 |
| `pixi run serve` | Serve the last build on http://localhost:8205 |
| `pixi run format` | Fix and format the code |
| `pixi run lint` | File checks, formatting, unused code |
| `pixi run check` | Check the types |
| `pixi run test` | Unit tests |
| `pixi run links` | Check the last build's internal links and sitemap |
| `pixi run check-pages` | Check the last build in Chromium (`pixi run browsers` downloads that, once) |
| `pixi run hooks` | Run the lint hooks on each of your commits (once per clone) |
| `pixi run brand` | Copy napari's colours, icons and logo into `src/brand/` (the other tasks run it) |
| `pixi run thumbnails` | Make the plugins' thumbnails, or add new plugins' (a minute the first time, then 20 s) |

## Read more

| Page | Says |
|---|---|
| [docs/checks.md](docs/checks.md) | What CI checks, and how to run it here |
| [docs/deploying.md](docs/deploying.md) | Where the site goes, and pull request previews |
| [docs/look.md](docs/look.md) | Colours, icons and the logo, and where they come from |
| [docs/data.md](docs/data.md) | What we read from plugin-api, and how it's shown |
| [docs/search.md](docs/search.md) | How search and the filters work |
| [docs/thumbnails.md](docs/thumbnails.md) | For plugin authors: which README image the home page shows |

## Where things are

```
src/
  pages/                a file per address
    index.astro         home
    plugins/[name].astro  one page per plugin
    plugins.astro       the old hub's /plugins: goes to the home page
    404.astro           not found, with a search for a missing plugin's name
    robots.txt.ts       points search engines at the sitemap
    pagefind-records.json.ts  what the search index reads (deleted after the build)
    search-plugins.json.ts    names and summaries, for the header search's suggestions
  layouts/Base.astro    every page's frame
  components/           the pieces pages are made of; each styles itself
  content.config.ts     the fields we use from plugin-api's records
  loaders/plugin-api.ts reads those records
  lib/                  plain functions
    paths.ts            links that work under any base path
    facts.ts            what we say about a plugin
    finder.ts           the filter and sort rules
    search.ts           what Pagefind indexes for a plugin
    thumbnails.ts       a plugin's thumbnail, if it has one
  scripts/              what runs in the browser: search and filters
  styles/global.css     the one global stylesheet
  brand/                made by scripts/brand.py
  generated/            made by scripts/thumbnails.py
public/thumbnails/      made by scripts/thumbnails.py
integrations/pagefind.ts  builds the search index after the pages
scripts/                build steps and checks
tests/                  unit tests
astro.config.mjs        Astro's settings
pixi.toml               the commands above, and the tools they need
```

Everything git ignores is in the one `.gitignore`, under the command that makes it.
You can delete any of it; the command makes it again.

## Versions

Two lockfiles pin everything:

- **npm** (`package-lock.json`): Astro and the other npm packages. To add or update one,
  `pixi run npm install <package>` and commit `package.json` with the lockfile.
  Dependabot opens a pull request each week, for releases at least a week old.
- **pixi** (`pixi.lock`): Node and the other tools. `pixi update` moves them all,
  `pixi update <name>` one.
  A pull request does it each month (`update-pixi.yml`); GitHub holds its checks until
  a maintainer approves them.

To know when updating:

- `overrides` in `package.json` moves svgo's `css-select` and `css-what`, because the
  versions svgo asks for have advisories. Drop it once svgo has `css-select` 7.
- TypeScript stays at 6 until `@astrojs/check` supports 7.

## License

BSD 3-Clause, as napari: see [LICENSE](LICENSE).
