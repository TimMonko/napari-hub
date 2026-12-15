"""Write one Quarto page per plugin from plugin-api's records.

Every fact comes from the record (plugin-api's ``api/hub/v0``); this script
only decides what a plugin page says and in what order. The page body is
Markdown; the README is the record's ready-made HTML.

    python gen.py [RECORDS]

RECORDS is a folder with plugins.json and plugins/<name>.json. By default it
is the local plugin-api build, or $PLUGIN_API_RECORDS.
"""

import json
import os
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).parent
DEFAULT_RECORDS = (
    HERE.parent.parent / "plugin-api.worktrees" / "record" / "site" / "api" / "hub" / "v0"
)
OUT = HERE / "plugins"

TYPE_NAMES = {
    "reader": "Reader",
    "writer": "Writer",
    "widget": "Widget",
    "sample_data": "Sample data",
    "theme": "Theme",
}


def yaml(value) -> str:
    """A YAML value; JSON is valid YAML, and it escapes quotes and colons."""
    return json.dumps(value, ensure_ascii=False)


def listing(items: list[str]) -> str:
    return ", ".join(f"`{item}`" for item in items) if items else "none"


def page(record: dict) -> str:
    links = " · ".join(f"[{link['label']}]({link['url']})" for link in record["links"])
    types = [TYPE_NAMES[t] for t in record["plugin_types"]]
    install = f"```bash\npip install {record['name']}\n```\n"
    if record["conda_name"]:
        channel, package = record["conda_name"].split("/", 1)
        install += f"\nor\n\n```bash\nconda install -c {channel} {package}\n```\n"

    facts = [
        ("Version", f"{record['version']}"),
        ("Last updated", record["last_updated"] or "unknown"),
        ("First released", record["first_released"] or "unknown"),
        ("License", record["license"] or "not declared"),
        ("Plugin type", ", ".join(types) or "none declared"),
        ("Python", ", ".join(record["python_versions"]) or record["requires_python"] or "not declared"),
        ("Reads", listing(record["reads"])),
        ("Writes", listing(record["writes"])),
    ]
    table = "| | |\n|---|---|\n" + "\n".join(f"| {k} | {v} |" for k, v in facts)

    front = {
        "title": record["display_name"],
        "subtitle": record["name"] if record["name"] != record["display_name"] else None,
        "description": record["summary"],
        "author": record["authors"] or None,
        "date": record["last_updated"],
        "categories": types,
    }
    # Pagefind reads filters from the page; one hidden span per value.
    filters = "".join(
        f'<span hidden data-pagefind-filter="type">{t}</span>' for t in types
    )
    header = "\n".join(f"{k}: {yaml(v)}" for k, v in front.items() if v is not None)
    return f"""---
{header}
---

{links}

::: {{.grid}}
::: {{.g-col-12 .g-col-md-7}}
## Install

{install}
:::
::: {{.g-col-12 .g-col-md-5}}
{table}
:::
:::

## Description

```{{=html}}
{filters}
<div class="readme">
{record["readme_html"]}
</div>
```
"""


def main():
    records = Path(sys.argv[1] if len(sys.argv) > 1 else os.environ.get("PLUGIN_API_RECORDS", DEFAULT_RECORDS))
    cards = json.loads((records / "plugins.json").read_text(encoding="utf-8"))
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    for card in cards:
        record = json.loads((records / "plugins" / f"{card['name']}.json").read_text(encoding="utf-8"))
        (OUT / f"{card['name']}.qmd").write_text(page(record), encoding="utf-8")
    # The plots page reads the cards, not the plugin pages.
    shutil.copyfile(records / "plugins.json", HERE / "plugins.json")
    print(f"Wrote {len(cards)} plugin pages to {OUT}")


if __name__ == "__main__":
    main()
