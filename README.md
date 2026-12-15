# napari-hub prototypes

Several builds of the same hub, compared side by side before one is chosen.
Every prototype reads the same data: plugin-api's records (`api/v1`:
`plugins.json` and `plugins/<name>.json`), built locally in
`../plugin-api.worktrees/record/site/api/v1`. Set `PLUGIN_API_RECORDS`
to use another copy.

| Folder | Stack | Preview |
|---|---|---|
| `quarto/` | (dropped 2026-12-15) Quarto website, napari-quarto-theme, Pagefind | `pixi run preview` → http://localhost:8201 |
| `astro/` | Astro, the Jinja prototype's markup and CSS as components, Pagefind | `pixi run preview` → http://localhost:8202 |
| `eleventy/` | Eleventy, Nunjucks templates, the same `site.toml`; Altair charts written to JSON by `charts.py` and embedded with a `{% chart %}` shortcode; Pagefind | `pixi run preview` → http://localhost:8204 |
| `jinja/` | `site.toml` (nav, types, plugin-page facts), Jinja templates, Markdown pages with Altair charts (`charts.py`), Pagefind | `pixi run preview` → http://localhost:8203 |

Each prototype builds the same three things: the plugin list with filters,
a plugin page, and an ecosystem page with one Altair plot.

## Online

https://timmonko.github.io/napari-hub/ has the Astro, Jinja and Eleventy
prototypes, rebuilt daily and on every push to `main` by
`.github/workflows/pages.yml` (records from TimMonko/plugin-api's
`preview/pages` branch and npe2api's daily index). Build the same folder
locally with `scripts/build-pages.sh [out] [base]`.
