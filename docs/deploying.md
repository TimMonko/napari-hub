# Deploying

The build is plain files in `dist/`, so any static host works. Two settings say
where it will live:

- `HUB_BASE`: the path it's served under (default `/`), such as `/napari-hub/`.
- `HUB_SITE`: the origin, for each page's canonical link (default
  `https://napari.org`).

`.github/workflows/pages.yml` builds the site and puts it on the `gh-pages`
branch, which GitHub Pages serves. It runs on every push to `main`, and every four
hours to pick up new plugins and releases, half an hour after plugin-api starts its
own update. GitHub may start a scheduled run late, or skip one. Each deploy replaces
the branch with a single commit, so it doesn't grow.

## Pull request previews

Every pull request gets its own copy of the site, linked in a comment:

1. Checks builds it for `/napari-hub/pr-preview/pr-<number>/`, hidden from search
   engines (`HUB_NOINDEX=1`), and keeps the build as an artifact.
2. `preview.yml` copies that build into `gh-pages` and comments the address. It
   can write to the repository, so it never runs the pull request's code, and it
   checks that the build belongs to the pull request's newest commit.
3. The next deploy removes the previews of closed pull requests.

A preview is served from the hub's own address, so it could do anything the hub
can. For a pull request from someone without write access, somebody who has it
looks at the changes first, then adds the label `preview`. That runs Checks again,
previews that commit and takes the label off, so each new push needs another look.

GitHub runs `preview.yml` from `main`, so a change to it works only once merged.

A new repository needs a label called `preview`, and one setting: Settings → Pages →
deploy from the `gh-pages` branch, once the first deploy has made it.

## Addresses

Plugin pages are files like `plugins/ndevio.html`, linked without `.html`. The
host has to serve both; GitHub Pages and Cloudflare do.
