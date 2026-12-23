# Search and filters

The home page has every plugin's row in it from the start, so it works without
JavaScript. Searching and filtering hide and reorder those rows.

## Filters

Each row carries what the filters need as `data-*` attributes. The rules are plain
functions in `src/lib/finder.ts`, so they can be tested without a browser. The
choices can be written as an address (`?pluginType=reader&python=3.12`) and read
back, so a link shows the same list.

To add a filter: add it to the state, `matches`, `readState`, `writeState` and
`cardAttributes` in `src/lib/finder.ts`, with a test.
