#!/usr/bin/env bash
# Build every prototype and put them in one folder for GitHub Pages:
#   <out>/index.html, <out>/astro/, <out>/astro-v2/, <out>/jinja/, <out>/eleventy/
#
#   scripts/build-pages.sh [out] [base]
#
# out:  the folder to write (default _pages)
# base: the path the folder is served at (default /napari-hub, as on
#       https://timmonko.github.io/napari-hub/). Only Astro needs it; the
#       other two use relative links.
# PLUGIN_API_RECORDS: the records folder (plugins.json, plugins/), passed
# through to every build.
set -euo pipefail
cd "$(dirname "$0")/.."
out=${1:-_pages}
base=${2:-/napari-hub}

rm -rf "$out"
mkdir -p "$out"

HUB_BASE="$base/astro/" pixi run --manifest-path astro/pixi.toml build
cp -r astro/dist "$out/astro"

# README thumbnails for astro-v2's cards. The site is fine without them.
pixi run --manifest-path astro-v2/pixi.toml thumbnails || echo "::warning::No new README thumbnails"
HUB_BASE="$base/astro-v2/" pixi run --manifest-path astro-v2/pixi.toml build
cp -r astro-v2/dist "$out/astro-v2"

pixi run --manifest-path jinja/pixi.toml build
cp -r jinja/_site "$out/jinja"

pixi run --manifest-path eleventy/pixi.toml build
cp -r eleventy/_site "$out/eleventy"

built=$(date -u +"%Y-%m-%d %H:%M UTC")
sed "s/{{ built }}/$built/" index.html > "$out/index.html"
echo "Wrote $out/ (served at $base/)"
