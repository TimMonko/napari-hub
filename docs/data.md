# The plugins' data

Everything about a plugin comes from
[plugin-api](https://github.com/napari/plugin-api): the hub only decides how to show
it. A fact that's wrong, or that another client would want too, belongs there.

## Reading it

Every build asks plugin-api for its list of plugins and then each plugin's record
(`src/loaders/plugin-api.ts`, 2 to 3 seconds).

- `PLUGIN_API_URL` picks another deployment of the API.
- `PLUGIN_API_RECORDS` picks a folder with `plugins.json` and `plugins/<name>.json`,
  to build without the network.

`src/content.config.ts` lists the fields we use, and Astro checks every record
against it. `tests/schema.test.ts` checks that list against plugin-api's own
schema, so a field renamed there fails a test that says which one.

## Facts

`src/lib/facts.ts` lists what a plugin's page says, in order. To add a fact, add it
to `FACTS`. When a plugin has no value for one, the page shows the fact's
`fallback`, such as "Not declared", or leaves the fact out if it has none.
`applies` leaves out a fact that isn't about the plugin at all, such as Reads for a
plugin that isn't a reader.

## READMEs

plugin-api turns each README into safe HTML, and we put that in the page as it is.

As a second line of defence, every page has a Content Security Policy
(`security.csp` in `astro.config.mjs`) that only lets our own scripts run. If a
`<script>` ever got through, the browser would refuse it. Astro lists the scripts
in our components by itself; one added to the HTML some other way is blocked.
To add one from another site, such as analytics, allow it in `security.csp` first:
its address in `scriptDirective`, and a `connect-src` for where it sends data.

## Thumbnails

`pixi run thumbnails` makes a small picture per plugin from its README.
[thumbnails.md](thumbnails.md) says how it chooses, for plugin authors.

`dev` and `preview` make them once if there are none. `build` doesn't, so run
`thumbnails` first if you want them, and again to pick up new plugins. Every deploy
makes the new ones too, and keeps them between runs.
