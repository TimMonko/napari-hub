---
title: The plugin ecosystem
layout: page.njk
permalink: ecosystem.html
root: ""
charts: true
---

There are {{ records.cards | length }} napari plugins on PyPI;
{{ records.onConda }} of them are on conda-forge.

## New plugins each year

{% chart "new_plugins_by_year" %}
