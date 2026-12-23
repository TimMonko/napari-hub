# Search and filters

The home page has every plugin's row in it from the start, so it works without
JavaScript. Searching and filtering hide and reorder those rows.

## Filters

Each row carries what the filters need as `data-*` attributes. The rules are plain
functions in `src/lib/finder.ts`, so they can be tested without a browser. The
choices can be written as an address (`?pluginType=reader&python=3.12`) and read
back, so a link shows the same list.
`src/scripts/finder.ts` connects the rules to the page.

To add a filter: add it to the state, `matches`, `readState`, `writeState` and
`cardAttributes` in `src/lib/finder.ts`, with a test.
Then add its control to `src/components/Finder.astro` and `src/scripts/finder.ts`.

## Search

[Pagefind](https://pagefind.app) makes a search index when the site is built, so
there is no search server. `integrations/pagefind.ts` indexes one small document per
plugin: its name and summary count most, then its authors and README.

Pagefind only decides which plugins match, and in what order. `pagefind/ids.json`
says which plugin each result is, so a search fetches nothing per result. The build
fails unless every plugin has a page, a row and a search entry.

`pixi run dev` uses the last build's index, so run `pixi run build` once first.

## Search in the header

Every other page has the search in its header. It suggests six plugins while you
type, and Enter opens the home page with that search, where the filters are. It
loads nothing until someone goes to the box.
