# napari-hub prototypes

Several builds of the same hub, compared side by side before one is chosen.
**`astro-v2/` is the one being built out**; the others are kept to compare
against. Every prototype reads the same data, plugin-api's records
(`api/v1`: `plugins.json` and `plugins/<name>.json`).

Online, rebuilt daily: https://timmonko.github.io/napari-hub/

## What's where

Each folder is a project of its own, with its own `pixi.toml`: `cd` into
it and use its tasks. The top folder only builds them all together for
GitHub Pages.

| Folder | What it is | Work on it |
|---|---|---|
| `astro-v2/` | The hub, built the Astro way: scoped component styles, napari's brand files from napari-sphinx-theme and napari-resources, records loaded from the API, Pagefind. Its own [README](astro-v2/README.md) explains every part | `pixi run dev` (:4321), `pixi run preview` (:8205) |
| `astro/` | Astro, with the Jinja prototype's markup and CSS as components; Altair charts (`charts.py`) in a `<Chart>` component | `pixi run preview` (:8202) |
| `jinja/` | `site.toml` (nav, types, plugin-page facts), Jinja templates, Markdown pages with Altair charts | `pixi run preview` (:8203) |
| `eleventy/` | Eleventy and Nunjucks, the same `site.toml`; Altair charts written to JSON and embedded with a `{% chart %}` shortcode | `pixi run preview` (:8204) |
| `quarto/` | Quarto website (dropped 2026-12-15: 413 s a build) | `pixi run preview` (:8201) |
| `plugin-manager/` | Not a site: conda-forge napari with the plugin manager from TimMonko/napari-plugin-manager `proto/plugin-api-record`, reading the records | `pixi run branch` once, then `pixi run napari` |
| top folder | `pixi.toml` and `scripts/` build every prototype into `_pages/` for GitHub Pages; `index.html` is that site's front page | see below |
| `.github/workflows/` | `pages.yml`: the daily Pages deploy. `astro-v2.yml`: astro-v2's checks on pull requests and pushes | |

Each prototype builds the same three things: the plugin list with filters,
a plugin page, and an ecosystem page with one chart (astro-v2 has no
ecosystem page yet).

## The data

astro-v2 fetches the records from `PLUGIN_API_URL` (default: plugin-api's
preview on Cloudflare,
https://plugin-api-preview.npe2api-worker.workers.dev/api). The other
prototypes read a folder: `pixi run records` in the top folder downloads it
to `.data/records`, where they look by default.

Set `PLUGIN_API_RECORDS` to any folder with `plugins.json` and
`plugins/<name>.json` to make every prototype read that instead.

## All of them together (GitHub Pages)

From the top folder:

| Command | What it does |
|---|---|
| `pixi run pages` | Download the records, build every prototype (with astro-v2's thumbnails) and put them in `_pages/`, as served at `/napari-hub/` |
| `pixi run serve-pages` | Serve `_pages/` on http://localhost:8200/napari-hub/, as online |
| `pixi run records` | Only download the records to `.data/records` |

`pixi run pages <base>` builds for another address (no trailing slash).
`.github/workflows/pages.yml` runs `pixi run pages` daily at 06:00 UTC and
on every push to `main`, and keeps astro-v2's thumbnails between runs.

## Made files

Everything a command makes (builds, environments, records, thumbnails,
brand files) is git-ignored in the one `.gitignore` at the top, listed
under the command that makes it. Any of it can be deleted; the command
makes it again.
