# napari hub

Every napari plugin in one searchable list, with a page each. It's a static site,
built with [Astro](https://astro.build) from
[plugin-api](https://github.com/napari/plugin-api)'s records.

## Run it

You need [pixi](https://pixi.sh). It installs everything else.

| Command | What it does |
|---|---|
| `pixi run dev` | The site on http://localhost:4321, updating as you edit |
| `pixi run build` | Build the site into `dist/` |
| `pixi run preview` | Build, then serve it on http://localhost:8205 |
| `pixi run serve` | Serve the last build on http://localhost:8205 |

## Where things are

```
src/
  pages/                a file per address
    index.astro         home
  layouts/Base.astro    every page's frame
astro.config.mjs        Astro's settings
pixi.toml               the commands above, and the tools they need
```

Everything git ignores is in the one `.gitignore`, under the command that makes it.
You can delete any of it; the command makes it again.

## Versions

Two lockfiles pin everything:

- **npm** (`package-lock.json`): Astro and the other npm packages. To add or update one,
  `pixi run npm install <package>` and commit `package.json` with the lockfile.
- **pixi** (`pixi.lock`): Node and the other tools. `pixi update` moves them all,
  `pixi update <name>` one.

To know when updating:

- `overrides` in `package.json` moves svgo's `css-select` and `css-what`, because the
  versions svgo asks for have advisories. Drop it once svgo has `css-select` 7.

## License

BSD 3-Clause, as napari: see [LICENSE](LICENSE).
