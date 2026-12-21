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

## Development

When starting the dev server, use background mode:

```
astro dev --background
```

Manage the background server with `astro dev stop`, `astro dev status`, and `astro dev logs`.

## Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)
