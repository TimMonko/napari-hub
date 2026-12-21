"""Build the napari hub into _site/ from plugin-api's records and site.toml.

    python build.py [RECORDS]

RECORDS is a folder with plugins.json and plugins/<name>.json; by default
$PLUGIN_API_RECORDS, else ../.data/records (`pixi run records` in the top
folder downloads them).

What the site says lives in site.toml (navigation, plugin types, the facts
on a plugin page) and pages/*.md (prose, with charts from charts.py). The
templates lay it out. This script only wires them together.
"""

import asyncio
import gzip
import html
import json
import os
import shutil
import sys
import time
import tomllib
from collections import Counter
from pathlib import Path

from jinja2 import Environment, FileSystemLoader, StrictUndefined
from markdown_it import MarkdownIt
from pagefind.index import IndexConfig, PagefindIndex

import charts

HERE = Path(__file__).parent
OUT = HERE / "_site"
DEFAULT_RECORDS = HERE.parent / ".data" / "records"  # `pixi run records` in the top folder


def read_formats(patterns: list[str]) -> list[str]:
    """Reader filename patterns as extensions: "*.TIF" -> ".tif"; "*" is left out."""
    formats = set()
    for pattern in patterns:
        ext = pattern.strip().lower().lstrip("*").rstrip("*")
        if ext.startswith(".") and len(ext) > 1 and not set("*/:?[") & set(ext):
            formats.add(ext)
    return sorted(formats)


def written_formats(extensions: list[str]) -> list[str]:
    """Writer extensions, lower case, with their dot: "TIF" -> ".tif"."""
    return sorted({"." + e.strip().lower().lstrip(".") for e in extensions if e.strip(". ")})


def markdown_with_charts(records: list[dict]) -> MarkdownIt:
    """Markdown where a ```chart fence names a function in charts.py."""
    md = MarkdownIt("commonmark")
    default_fence = md.renderer.rules["fence"]

    def fence(tokens, idx, options, env):
        token = tokens[idx]
        if token.info.strip() != "chart":
            return default_fence(tokens, idx, options, env)
        chart = getattr(charts, token.content.strip())(records)
        env["charts"] = env.get("charts", 0) + 1
        spec = html.escape(chart.to_json(), quote=True)
        return f'<div class="chart" style="width:100%" data-chart="{spec}"></div>\n'

    md.renderer.rules["fence"] = fence
    return md


def front_matter(text: str) -> tuple[dict, str]:
    """`key: value` lines between --- fences, and the rest."""
    if not text.startswith("---"):
        return {}, text
    head, body = text[3:].split("\n---", 1)
    meta = dict(line.split(":", 1) for line in head.strip().splitlines() if ":" in line)
    return {k.strip(): v.strip() for k, v in meta.items()}, body


async def index_site() -> None:
    """Index the plugin pages with Pagefind's Python API."""
    async with PagefindIndex(IndexConfig(output_path=str(OUT / "pagefind"))) as index:
        await index.add_directory(str(OUT), glob="plugins/*.html")


def pagefind_ids() -> dict[str, str]:
    """Plugin name -> its Pagefind result id (the fragment file's name).

    The home page's cards carry it, so search results map to cards without
    fetching each result. Pagefind doesn't document this format, so the
    build fails if a plugin has no id.
    """
    ids = {}
    for path in (OUT / "pagefind" / "fragment").glob("*.pf_fragment"):
        data = gzip.decompress(path.read_bytes()).removeprefix(b"pagefind_dcd")
        url = json.loads(data)["url"]
        ids[url.rsplit("/", 1)[-1].removesuffix(".html")] = path.stem
    return ids


def main():
    start = time.perf_counter()
    records_dir = Path(
        sys.argv[1] if len(sys.argv) > 1 else os.environ.get("PLUGIN_API_RECORDS", DEFAULT_RECORDS)
    )
    config = tomllib.loads((HERE / "site.toml").read_text(encoding="utf-8"))
    site = config["site"]
    # A fact's optional settings, empty unless site.toml sets them.
    for spec in config["plugin_page"]["facts"]:
        for key in ("fallback", "labels", "query", "filter"):
            spec.setdefault(key, None)
    env = Environment(
        loader=FileSystemLoader(HERE / "templates"),
        autoescape=True,
        undefined=StrictUndefined,
        trim_blocks=True,
        lstrip_blocks=True,
    )
    env.globals["site"] = site

    cards = json.loads((records_dir / "plugins.json").read_text(encoding="utf-8"))
    records = [
        json.loads((records_dir / "plugins" / f"{c['name']}.json").read_text(encoding="utf-8"))
        for c in cards
    ]

    if OUT.exists():
        shutil.rmtree(OUT)
    shutil.copytree(HERE / "static", OUT / "static")
    (OUT / "plugins").mkdir()

    plugin_template = env.get_template("plugin.html")
    for record in records:
        page = plugin_template.render(plugin=record, page_spec=config["plugin_page"], root="../")
        (OUT / "plugins" / f"{record['name']}.html").write_text(page, encoding="utf-8")

    # Prose pages: Jinja first (so a page can say {{ plugins | length }}),
    # then Markdown.
    md = markdown_with_charts(cards)
    for source in sorted((HERE / "pages").glob("*.md")):
        meta, text = front_matter(source.read_text(encoding="utf-8"))
        text = env.from_string(text).render(plugins=cards)
        md_env = {}
        body = md.render(text, md_env)
        page = env.get_template("page.html").render(
            title=meta.get("title", source.stem), body=body, charts=md_env.get("charts", 0), root=""
        )
        (OUT / f"{source.stem}.html").write_text(page, encoding="utf-8")

    asyncio.run(index_site())
    ids = pagefind_ids()
    missing = [r["name"] for r in records if r["name"] not in ids]
    if missing:
        raise SystemExit(f"No Pagefind id for {len(missing)} plugins: {missing[:5]}")

    home_cards = [
        {
            "record": card,
            "pagefind_id": ids[card["name"]],
            "reads": read_formats(card["reads"]),
            "writes": written_formats(card["writes"]),
        }
        for card in sorted(cards, key=lambda c: c["last_updated"] or "", reverse=True)
    ]
    formats = Counter(f for c in home_cards for f in {*c["reads"], *c["writes"]})
    pythons = sorted(
        {v for c in cards for v in c["python_versions"]},
        key=lambda v: int(v.split(".")[1]),
        reverse=True,
    )
    home = env.get_template("index.html").render(
        cards=home_cards,
        formats=[f for f, _ in formats.most_common()],
        python_versions=pythons,
        root="",
    )
    (OUT / "index.html").write_text(home, encoding="utf-8")
    print(f"{len(records)} plugin pages, prose pages and the home page in {time.perf_counter() - start:.1f} s")


if __name__ == "__main__":
    main()
