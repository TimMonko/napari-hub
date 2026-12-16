"""Copy napari's brand files and logo from the installed packages into src/brand/.

pixi installs napari-sphinx-theme (colours, code colours, icons) and
napari-resources (logos); pixi.lock pins both. This copies what the site
uses, so components import it like any other source file and Vite bundles it:

    src/brand/napari-tokens.css   palette and light/dark roles
    src/brand/pygments.css        code colours
    src/brand/icons/*.svg         icons in currentColor
    src/brand/logo.svg            the napari logo, light and dark in one file
    src/brand/SOURCE.md           which package versions (and commit) it came from

src/brand/ is generated: git ignores it, `pixi run brand` rewrites it.

The logo: napari-resources ships it twice, for light and dark backgrounds.
The two files differ only in fill colours, so this writes one SVG with
each differing fill as light-dark(<light>, <dark>), to inline in the
page, where it follows the page's color-scheme like everything else. To
make it safe to inline, Inkscape's editor data goes, the <style> classes
become plain fill attributes (inline <style> would apply to the whole
page), and ids get a prefix.
"""

from __future__ import annotations

import json
import re
import shutil
import xml.etree.ElementTree as ET
from importlib import metadata
from pathlib import Path

import napari_resources
import napari_sphinx_theme

OUT = Path(__file__).parent.parent / "src" / "brand"
THEME_BRAND = Path(napari_sphinx_theme.__file__).parent / "static" / "brand"
LOGO = ("gradient", "plain")  # napari-resources' variant and template
SVG = "http://www.w3.org/2000/svg"
XLINK = "http://www.w3.org/1999/xlink"
ID_PREFIX = "napari-logo-"
EDITOR_NAMESPACES = (
    "http://www.inkscape.org/namespaces/inkscape",
    "http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd",
    "http://www.w3.org/1999/02/22-rdf-syntax-ns#",
    "http://creativecommons.org/ns#",
    "http://purl.org/dc/elements/1.1/",
)


def _is_editor_data(name: str) -> bool:
    return any(name.startswith("{" + ns + "}") for ns in EDITOR_NAMESPACES)


def clean_svg(path: Path) -> str:
    """An SVG safe to inline: no editor data, no <style>, prefixed ids."""
    ET.register_namespace("", SVG)
    ET.register_namespace("xlink", XLINK)
    root = ET.parse(path).getroot()

    # The <style> block's simple ".x { fill: ...; }" rules, by class.
    class_fill: dict[str, str] = {}
    for style in root.iter(f"{{{SVG}}}style"):
        for name, fill in re.findall(r"\.([\w-]+)\s*\{\s*fill:\s*([^;}]+);?\s*\}", style.text or ""):
            class_fill[name] = fill.strip()

    for parent in list(root.iter()):
        for child in list(parent):
            if _is_editor_data(child.tag) or child.tag in (f"{{{SVG}}}style", f"{{{SVG}}}metadata"):
                parent.remove(child)
    for el in root.iter():
        for name in [n for n in el.attrib if _is_editor_data(n)]:
            del el.attrib[name]
        classes = el.attrib.pop("class", "").split()
        if "fill" not in el.attrib and "fill:" not in el.attrib.get("style", ""):
            for name in classes:
                if name in class_fill:
                    el.set("fill", class_fill[name])

    ids = {el.get("id") for el in root.iter() if el.get("id")}
    for el in root.iter():
        if el.get("id"):
            el.set("id", ID_PREFIX + el.get("id"))
        for name, value in el.attrib.items():
            el.set(name, re.sub(r"url\(#([^)]+)\)", lambda m: f"url(#{ID_PREFIX}{m[1]})" if m[1] in ids else "none", value))
        for href in ("href", f"{{{XLINK}}}href"):
            value = el.get(href)
            if value and value.startswith("#"):
                el.set(href, "#" + ID_PREFIX + value[1:])

    for name in ("width", "height", "version"):
        root.attrib.pop(name, None)
    root.set("aria-hidden", "true")
    root.set("focusable", "false")
    text = ET.tostring(root, encoding="unicode")
    return re.sub(r">\s+<", "><", text)


def merge_light_dark(light: str, dark: str) -> str:
    """One SVG from two that differ only in #hex colours: light-dark() where they do."""
    hex_colour = re.compile(r"#[0-9a-fA-F]{3,8}\b")
    if hex_colour.sub("#", light) != hex_colour.sub("#", dark):
        raise SystemExit("the light and dark logos differ in more than colours")
    dark_colours = iter(hex_colour.findall(dark))

    def pick(match: re.Match[str]) -> str:
        theirs = next(dark_colours)
        return match[0] if match[0].lower() == theirs.lower() else f"light-dark({match[0]}, {theirs})"

    merged = hex_colour.sub(pick, light)
    # light-dark() is CSS, so it can't stay in a presentation attribute.
    return re.sub(r'\b(fill|stroke)="(light-dark\([^"]+\))"', r'style="\1: \2"', merged)


def source(dist: str) -> str:
    """'name version', plus the commit when it was installed from git."""
    line = f"{dist} {metadata.version(dist)}"
    direct = metadata.distribution(dist).read_text("direct_url.json")
    if direct:
        vcs = json.loads(direct).get("vcs_info", {})
        if vcs:
            line += f" (git {vcs.get('requested_revision')} {vcs['commit_id']})"
    return line


def main() -> None:
    shutil.rmtree(OUT, ignore_errors=True)
    (OUT / "icons").mkdir(parents=True)
    for name in ("napari-tokens.css", "pygments.css"):
        shutil.copy2(THEME_BRAND / name, OUT / name)
    for icon in sorted((THEME_BRAND / "icons").glob("*.svg")):
        shutil.copy2(icon, OUT / "icons" / icon.name)

    light = clean_svg(napari_resources.logo_path(*LOGO, mode="light"))
    dark = clean_svg(napari_resources.logo_path(*LOGO, mode="dark"))
    (OUT / "logo.svg").write_text(merge_light_dark(light, dark) + "\n", encoding="utf-8")

    (OUT / "SOURCE.md").write_text(
        "Generated by scripts/brand.py (`pixi run brand`); don't edit.\n\n"
        f"- {source('napari-sphinx-theme')}\n"
        f"- {source('napari-resources')}: logo {'-'.join(LOGO)}\n",
        encoding="utf-8",
    )
    print(f"Wrote {OUT.relative_to(Path.cwd()) if OUT.is_relative_to(Path.cwd()) else OUT}")


if __name__ == "__main__":
    main()
