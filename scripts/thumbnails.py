"""Make a small picture per plugin, from its README, for the home page's list.

    pixi run thumbnails      (again later: only new addresses are fetched)

`pixi run dev` and `pixi run preview` run it with --if-missing: once, when
there are none yet.

Writes public/thumbnails/<name>.webp and src/generated/thumbnails.json (both
git-ignored). READMEs link full-size screenshots and GIFs of many MB; a list
of them needs thumbnails, and the visitor's browser then asks no other site
for anything.

The rule is automatic: the first README image that isn't a badge or logo by
its address, is at least 320 x 180, not a banner or a strip, opaque (logos
rarely are) and has something in the middle (many screenshots and GIFs start
on an empty napari window). GIFs give the first of a few frames that has.
docs/thumbnails.md explains it to plugin authors: keep the two the same.

READMEs come from PLUGIN_API_RECORDS if set, else from the API. Addresses
looked at and not usable are kept in src/generated/thumbnails-rejected.json.
Delete src/generated to make everything again.
"""

from __future__ import annotations

import html
import io
import json
import os
import re
import sys
import time
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from http.client import HTTPException
from pathlib import Path
from queue import Empty, SimpleQueue
from threading import Thread
from typing import cast
from urllib.error import HTTPError
from urllib.parse import quote
from urllib.request import (
    HTTPRedirectHandler,
    Request,
    build_opener,
    urlopen,
)

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "thumbnails"
MANIFEST = ROOT / "src" / "generated" / "thumbnails.json"
REJECTED = ROOT / "src" / "generated" / "thumbnails-rejected.json"
RECORDS = os.environ.get("PLUGIN_API_RECORDS")
# The same default as DEFAULT_API_URL in src/loaders/plugin-api.ts; `or`, as
# a workflow passes an unset repository variable as "".
API = (
    os.environ.get("PLUGIN_API_URL")
    or "https://plugin-api.npe2api-worker.workers.dev/api"
).rstrip("/")
HEADERS = {"User-Agent": "napari-hub"}

MAX_BYTES = 15_000_000
TIMEOUT = 15  # seconds, for a whole image
# Anyone can put an image in a README, also a small file that unpacks to
# gigabytes. So: only these formats, and only so many pixels to decode.
FORMATS = ("PNG", "JPEG", "GIF", "WEBP")
MAX_PIXELS = 40_000_000  # in one frame
MAX_DECODED = 1_000_000_000  # in all of a GIF's frames up to the one we want
TRIES = 4  # candidates looked at per plugin
WIDTH = 640  # over twice the size shown, for sharp screens

NOT_A_PICTURE = re.compile(
    r"badge|shields\.io|codecov|zenodo|logo|icon|\.svg|readthedocs\.org/projects"
    r"|api\.napari-hub|pepy\.tech|star-history|contrib\.rocks|bmc-button|colab-",
    re.IGNORECASE,
)


def candidates(readme_html: str) -> list[str]:
    """Image addresses that may be pictures, in order: badges and logos left out.

    >>> candidates('<img src="https://img.shields.io/x.png"><img alt="a" '
    ...     'src="https://a.org/logo.png"><img src="shot.png">'
    ...     '<img src="https://a.org/shot.png?a=1&amp;b=2">')
    ['https://a.org/shot.png?a=1&b=2']
    """
    found = re.findall(r'<img\b[^>]*?\ssrc="(https://[^"]+)"', readme_html)
    addresses = dict.fromkeys(html.unescape(src) for src in found)
    return [src for src in addresses if not NOT_A_PICTURE.search(src)]


def read(file: str):
    """A file of plugin-api's v1 records, from PLUGIN_API_RECORDS or the API."""
    if RECORDS:
        return json.loads((Path(RECORDS) / file).read_bytes())
    request = Request(f"{API}/v1/{file}", headers=HEADERS)
    for wait in (1, 4):
        try:
            with urlopen(request, timeout=30) as response:
                return json.load(response)
        except (OSError, HTTPException):
            time.sleep(wait)
    with urlopen(request, timeout=30) as response:
        return json.load(response)


def plugin_names() -> list[str]:
    return sorted(card["name"] for card in read("plugins.json"))


def readme_html(name: str) -> str:
    return read(f"plugins/{name}.json")["readme_html"]


class HttpsOnly(HTTPRedirectHandler):
    """Follows a redirect only to another https address, as the READMEs' are."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not newurl.startswith("https://"):
            raise HTTPError(newurl, 404, "a redirect to no https address", headers, fp)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


open_image = build_opener(HttpsOnly).open


def download(src: str) -> bytes | None:
    """The image, or None if it's gone or too big; raises if it may work later."""
    end = time.monotonic() + TIMEOUT
    request = Request(quote(src, safe="%/:=&?~#+!$,;'@()*[]"), headers=HEADERS)
    try:
        with open_image(request, timeout=TIMEOUT) as response:
            data = bytearray()
            # read1 gives what has arrived; read would wait for all 64 kB.
            while chunk := response.read1(1 << 16):
                data += chunk
                if len(data) > MAX_BYTES:
                    return None
                if time.monotonic() > end:
                    raise TimeoutError(src)
            return bytes(data)
    except HTTPError as error:
        if error.code in (404, 410):
            return None
        raise


def within(
    seconds: float, get: Callable[[str], bytes | None], src: str
) -> bytes | None:
    """get(src), or a TimeoutError. A server that sends its headers bit by bit gets
    past urlopen's own timeout; the thread left waiting for it ends with the script."""
    answers: SimpleQueue[bytes | Exception | None] = SimpleQueue()

    def run() -> None:
        try:
            answers.put(get(src))
        except Exception as error:
            answers.put(error)

    Thread(target=run, daemon=True).start()
    try:
        answer = answers.get(timeout=seconds)
    except Empty:
        raise TimeoutError(src) from None
    if isinstance(answer, Exception):
        raise answer
    return answer


def is_empty(middle: Image.Image) -> bool:
    """Whether an image's middle is an empty napari window.

    Nothing is bright in any colour there, only the dim logo and its hints.
    (Dim pictures, such as red nuclei, are bright in one colour.)
    """
    red, green, blue = middle.split()
    histogram = ImageChops.lighter(ImageChops.lighter(red, green), blue).histogram()
    return sum(histogram[95:]) < 0.005 * sum(histogram)


def lowest_alpha(image: Image.Image) -> int:
    """The most transparent pixel's opacity: 255 if none is see-through."""
    alpha = image.convert("RGBA").getchannel("A")
    lowest, _ = cast("tuple[int, int]", alpha.getextrema())  # one band: (low, high)
    return lowest


def thumbnail(data: bytes) -> Image.Image | None:
    """The thumbnail, or None if the image isn't a usable picture."""
    image = Image.open(io.BytesIO(data), formats=FORMATS)
    width, height = image.size
    if width < 320 or height < 180 or not 0.6 <= width / height <= 3:
        return None
    if width * height > MAX_PIXELS:
        return None
    last = min(getattr(image, "n_frames", 1) - 1, MAX_DECODED // (width * height))
    for frame in dict.fromkeys(int(last * part) for part in (0.5, 0.75, 0.95, 0.25)):
        image.seek(frame)
        if image.has_transparency_data and lowest_alpha(image) < 255:
            return None
        picture = image.convert("RGB")
        middle = (
            round(0.3 * width),
            round(0.25 * height),
            round(0.65 * width),
            round(0.75 * height),
        )
        if is_empty(picture.crop(middle)):
            continue
        picture.thumbnail((WIDTH, height), Image.Resampling.LANCZOS)
        return picture
    return None


def load(path: Path, default):
    return json.loads(path.read_bytes()) if path.exists() else default


def save(path: Path, value) -> None:
    path.write_text(json.dumps(value, indent=1) + "\n", encoding="utf-8")


def main() -> None:
    if "--if-missing" in sys.argv[1:] and MANIFEST.exists():
        return
    start = time.perf_counter()
    OUT.mkdir(parents=True, exist_ok=True)
    MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    before = load(MANIFEST, {})
    rejected = set(load(REJECTED, []))
    unanswered = []

    def make(name: str) -> dict | None:
        """The plugin's entry in the manifest, its picture written."""
        file = OUT / f"{name}.webp"
        old = before.get(name) if file.exists() else None
        try:
            found = candidates(readme_html(name))[:TRIES]
        except (OSError, HTTPException) as error:
            print(f"{name}: {error}")
            return old
        silent = None  # a server that didn't answer isn't asked again for this plugin
        for src in found:
            if old and src == old["src"]:
                return old
            server = src.split("/")[2]
            if src in rejected or server == silent:
                continue
            try:
                data = within(TIMEOUT + 5, download, src)
            except (OSError, HTTPException):
                unanswered.append(src)  # asked again next time
                silent = server
                continue
            except ValueError:  # not a possible address, such as https://a..b/
                data = None
            try:
                picture = thumbnail(data) if data else None
            except Exception:  # Pillow raises many kinds for files it can't read
                picture = None
            if picture is None:
                rejected.add(src)
                continue
            picture.save(file, quality=72)
            return {"src": src, "width": picture.width, "height": picture.height}
        return None

    names = plugin_names()
    with ThreadPoolExecutor(8) as pool:
        entries = zip(names, pool.map(make, names), strict=True)
        made = {name: entry for name, entry in entries if entry}
    for file in OUT.glob("*.webp"):
        if file.stem not in made:
            file.unlink()
    save(MANIFEST, made)
    save(REJECTED, sorted(rejected))
    reused = sum(before.get(name) is entry for name, entry in made.items())
    seconds = time.perf_counter() - start
    print(
        f"{len(made)} of {len(names)} plugins have a thumbnail ({reused} reused), "
        f"{len(unanswered)} images without an answer, {seconds:.0f} s"
    )


if __name__ == "__main__":
    main()
