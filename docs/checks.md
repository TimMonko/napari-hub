# Checks

`.github/workflows/checks.yml` runs these on pull requests and on pushes to
`main`. To check locally, run them in this order:

| Command | What it checks |
|---|---|
| `pixi run lint` | Files, formatting and unused code, with every hook in `prek.toml` |
| `pixi run check` | Types (`astro check`) |
| `pixi run build` | The site builds |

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
