## This project

Read `README.md` first: what the site is, how to run it, and where each
piece lives. Use the pixi tasks (`pixi run check`, `pixi run test`,
`pixi run build`) rather than npm or astro directly; they install the
packages and copy the brand files first. Every component styles itself in a
scoped `<style>`; `src/styles/global.css` is the only global stylesheet.

- Add commands as pixi tasks, with a description, not as shell scripts.
  A step that needs code goes in a script in `scripts/` that the task runs.
- There is one `.gitignore`. Add a made file there, under the command that
  makes it.
- Add or update an npm package with `pixi run npm install <package>` and
  commit `package.json` and `package-lock.json` together; `pixi run install`
  is `npm ci`, which only installs what the lockfile has.
- Run `pixi run format` after editing, and before calling a change done,
  the checks in README.md, "Checks", in that order (`lint`, `check`,
  `test`, `build`, `links`, `check-pages`, `lighthouse`).
- A colour or an icon comes from napari-sphinx-theme's `brand/`; one the hub
  needs and napari lacks is added there first (README.md, "Common changes").

## Development

Start the dev server with `pixi run dev` (http://localhost:4321) as a
background process, and stop it when done. Search works on the dev server
only after one `pixi run build`.

## Documentation

Astro: https://docs.astro.build. The guides that apply here:

- [Routing](https://docs.astro.build/en/guides/routing/) (`src/pages/`)
- [Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Content collections and loaders](https://docs.astro.build/en/guides/content-collections/) (`src/content.config.ts`, `src/loaders/`)
- [Styling](https://docs.astro.build/en/guides/styling/) (scoped `<style>`)
- [Integrations](https://docs.astro.build/en/reference/integrations-reference/) (`integrations/pagefind.ts`)
