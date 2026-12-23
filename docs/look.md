# How it looks

The hub should look like napari.org, so its colours, icons and logo come from the
same places:

- [napari-sphinx-theme](https://github.com/napari/napari-sphinx-theme): colours,
  code colours, icons and the footer's links (its `brand/` folder);
- [napari-resources](https://github.com/napari/napari-resources): the logo.

pixi installs both, and `scripts/brand.py` copies what we use into `src/brand/`.
`pixi.lock` pins the commits: `pixi update napari-sphinx-theme` moves to a newer
one, and `src/brand/SOURCE.md` says which one a build used.

## Styles

`src/styles/global.css` is the only global stylesheet: napari's colours, the page's
measures, and plain elements. Every component styles itself in a scoped `<style>`.

**Need a colour?** Use one of napari's roles, such as `--napari-color-text-muted`.
If none fits, add the role to napari-sphinx-theme's `brand/napari-tokens.css`, so
every napari site has it. Icons work the same way.

## Light and dark

Each colour is written once with `light-dark()`, and `color-scheme` picks the side.
It follows the reader's system unless they use the switch in the header, which sets
`data-theme`. Browsers without `light-dark()` get light mode.
