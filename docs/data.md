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
