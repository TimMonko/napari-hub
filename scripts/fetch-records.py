"""Download plugin-api's v1 records into a folder the prototypes can read.

    python scripts/fetch-records.py [OUT]

Writes OUT/plugins.json and OUT/plugins/<name>.json (default .data/records)
from $PLUGIN_API_URL (default: the Cloudflare preview of plugin-api). Then
build with PLUGIN_API_RECORDS=OUT. Standard library only.
"""

import json
import os
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import Request, urlopen

API = os.environ.get(
    "PLUGIN_API_URL", "https://plugin-api-preview.npe2api-worker.workers.dev/api"
).rstrip("/")
HEADERS = {"User-Agent": "napari-hub-prototypes"}


def get(path: str, attempts: int = 4) -> bytes:
    for attempt in range(attempts):
        try:
            with urlopen(Request(f"{API}/v1/{path}", headers=HEADERS), timeout=30) as r:
                return r.read()
        except OSError:
            if attempt == attempts - 1:
                raise
            time.sleep(2**attempt)


def main():
    start = time.perf_counter()
    out = Path(sys.argv[1] if len(sys.argv) > 1 else ".data/records")
    (out / "plugins").mkdir(parents=True, exist_ok=True)
    cards_raw = get("plugins.json")
    names = [card["name"] for card in json.loads(cards_raw)]

    def fetch(name: str) -> None:
        (out / "plugins" / f"{name}.json").write_bytes(get(f"plugins/{name}.json"))

    with ThreadPoolExecutor(16) as pool:
        list(pool.map(fetch, names))
    (out / "plugins.json").write_bytes(cards_raw)
    print(f"{len(names)} records from {API}/v1 in {time.perf_counter() - start:.1f} s")


if __name__ == "__main__":
    main()
