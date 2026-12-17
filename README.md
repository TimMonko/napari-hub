# napari-hub prototypes

Several builds of the same hub, compared side by side before one is chosen.
Every prototype reads the same data: plugin-api's records (`api/v1`:
`plugins.json` and `plugins/<name>.json`), built locally in
`../plugin-api.worktrees/record/site/api/v1`. Set `PLUGIN_API_RECORDS`
to use another copy.

| Folder | Stack | Preview |
|---|---|---|
| `quarto/` | (dropped 2026-12-15) Quarto website, napari-quarto-theme, Pagefind | `pixi run preview` → http://localhost:8201 |
| `astro-v2/` | Astro rebuilt the Astro way: scoped component styles, napari's brand files from napari-sphinx-theme and napari-resources, records loaded straight from the API, Pagefind; see [astro-v2/README.md](astro-v2/README.md) | `pixi run preview` → http://localhost:8205 |
| `astro/` | Astro, the Jinja prototype's markup and CSS as components; the same Altair charts (`charts.py`) shown with a `<Chart>` component; Pagefind | `pixi run preview` → http://localhost:8202 |
| `eleventy/` | Eleventy, Nunjucks templates, the same `site.toml`; Altair charts written to JSON by `charts.py` and embedded with a `{% chart %}` shortcode; Pagefind | `pixi run preview` → http://localhost:8204 |
| `jinja/` | `site.toml` (nav, types, plugin-page facts), Jinja templates, Markdown pages with Altair charts (`charts.py`), Pagefind | `pixi run preview` → http://localhost:8203 |

Each prototype builds the same three things: the plugin list with filters,
a plugin page, and an ecosystem page with one Altair plot.

## Plugin manager prototype

`plugin-manager/pixi.toml`: conda-forge napari with the plugin manager from
TimMonko/napari-plugin-manager `proto/plugin-api-record`, reading the
records from the Cloudflare preview. `pixi run branch` once, then `pixi run napari`.

## Online

https://timmonko.github.io/napari-hub/ has the Astro, Jinja and Eleventy
prototypes, rebuilt daily and on every push to `main` by
`.github/workflows/pages.yml`, with the records downloaded from the
plugin-api preview on Cloudflare (`scripts/fetch-records.py`; set
`PLUGIN_API_URL` for another deployment). Build the same folder
locally with `scripts/build-pages.sh [out] [base]`.
