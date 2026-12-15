# napari-hub prototypes (local only)

Several builds of the same hub, compared side by side before one is chosen.
Every prototype reads the same data: plugin-api's records (`api/hub/v0`:
`plugins.json` and `plugins/<name>.json`), built locally in
`../plugin-api.worktrees/record/site/api/hub/v0`. Set `PLUGIN_API_RECORDS`
to use another copy.

| Folder | Stack | Preview |
|---|---|---|
| `quarto/` | Quarto website, napari-quarto-theme, Pagefind | `pixi run preview` → http://localhost:8201 |
| `astro/` | Astro, the Jinja prototype's markup and CSS as components, Pagefind | `pixi run preview` → http://localhost:8202 |
| `jinja/` | `site.toml` (nav, types, plugin-page facts), Jinja templates, Markdown pages with Altair charts (`charts.py`), Pagefind | `pixi run preview` → http://localhost:8203 |

Each prototype builds the same three things: the plugin list with filters,
a plugin page, and an ecosystem page with one Altair plot.
