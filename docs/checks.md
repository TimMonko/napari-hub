# Checks

`.github/workflows/checks.yml` runs these on pull requests and on pushes to
`main`. To check locally, run them in this order:

| Command | What it checks |
|---|---|
| `pixi run lint` | Files, formatting and unused code, with every hook in `prek.toml` |
| `pixi run check` | Types (`astro check`) |
| `pixi run test` | The rules, the records loader, and our schema against plugin-api's |
| `pixi run build` | The site builds |
| `pixi run links` | The last build's internal links and sitemap |
| `pixi run check-pages` | The last build in Chromium: accessibility, behaviour, weight |

The daily deploy checks its build too, so new records that break a page leave the
site on the last good build.

## Lint

[prek](https://prek.j178.dev) (a faster pre-commit) runs its built-in file
checks, then:

- ruff (lint and format) and pyrefly (types) on the Python in `scripts/`;
- eslint, with the recommended rules of ESLint, typescript-eslint and
  eslint-plugin-astro;
- knip, for files, exports and npm packages nothing uses;
- prettier, on everything but Markdown, which is written by hand.

Each tool runs through pixi, so its version is the one in `pixi.lock` or
`package-lock.json`. Settings are in `prek.toml`, `eslint.config.mjs`,
`package.json` (prettier, knip).
The Python tools' are in `scripts/pyproject.toml`.
`pixi run format` fixes what it can, and `pixi run hooks` runs the hooks on each
of your commits.

Two more workflows check the workflows themselves, as in napari/napari:
`zizmor.yml` (security) and `jactionlint.yml` (correctness). Locally:
`uvx zizmor .github` and `uvx jactionlint`.

## Pages

`scripts/check-pages.mjs` opens the built site in Chromium. Download that once
with `pixi run browsers`; CI uses the runner's Chrome.

- **Accessibility:** axe (WCAG 2.2 A and AA, and axe's best practices), in light
  and dark mode, wide and on a phone.
- **Plugin pages:** a few, picked from the build for their different cases.
  READMEs are left out of axe, since they are the plugin authors' HTML.
- **Home page:** axe looks at the first 24 rows. They all come from one template,
  and scanning every row took 15 s a scan.
- **Behaviour:** what people click and type works, and no page has a script error.
- **Weight:** a page loads at most 40 kB of our own CSS and JavaScript, and its
  layout shifts less than 0.1 while loading. Lighthouse judges the same things.
  Pagefind's 90 kB, README images and the HTML aren't counted.

Requests to other sites are blocked, so the checks don't depend on them.

The checks can't see everything: they run in Chromium only. Try a change to the
home page in Firefox too, on its preview. Firefox has frozen on that page before,
and only when the site is served under a path (`/napari-hub/`).

## Links

`scripts/check-links.mjs` checks that every link and asset our own pages write,
and every sitemap address, reaches a file in `dist/`, as the host would serve it.
Links inside READMEs are only counted.

The checks of the build read `HUB_BASE` like the build does, so a build for
`/napari-hub/` is checked under that path.
