---
title: The plugin ecosystem
---

There are {{ plugins | length }} napari plugins on PyPI;
{{ plugins | selectattr("conda_name") | list | length }} of them are on conda-forge.

## New plugins each year

```chart
new_plugins_by_year
```
