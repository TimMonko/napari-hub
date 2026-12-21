"""Put the prototypes' builds together in _pages/, for GitHub Pages.

    pixi run pages          builds every prototype, then runs this
    pixi run serve-pages    python scripts/pages.py serve: _pages/ on
                            http://localhost:8200/napari-hub/, as online

Copies each build into _pages/<folder>/ and writes _pages/index.html from
index.html with the build time. Standard library only.
"""

import shutil
import sys
from datetime import datetime, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "_pages"
BASE = "/napari-hub"  # where GitHub Pages serves it; see pixi.toml for others
BUILDS = {  # folder in _pages: the prototype's build
    "astro": "astro/dist",
    "astro-v2": "astro-v2/dist",
    "jinja": "jinja/_site",
    "eleventy": "eleventy/_site",
}


def assemble() -> None:
    shutil.rmtree(OUT, ignore_errors=True)
    OUT.mkdir()
    for folder, build in BUILDS.items():
        shutil.copytree(ROOT / build, OUT / folder)
    built = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    index = (ROOT / "index.html").read_text(encoding="utf-8")
    (OUT / "index.html").write_text(index.replace("{{ built }}", built), encoding="utf-8")
    print(f"Wrote {OUT.relative_to(ROOT)}/ with {', '.join(BUILDS)}")


class Handler(SimpleHTTPRequestHandler):
    """Serves _pages/ under BASE, so links work as they do online."""

    def translate_path(self, path: str) -> str:
        if path == BASE or path.startswith(BASE + "/"):
            path = path[len(BASE) :] or "/"
        return super().translate_path(path)


def serve(port: int = 8200) -> None:
    print(f"Serving {OUT.relative_to(ROOT)}/ on http://localhost:{port}{BASE}/")
    ThreadingHTTPServer(("", port), partial(Handler, directory=OUT)).serve_forever()


if __name__ == "__main__":
    serve() if sys.argv[1:] == ["serve"] else assemble()
