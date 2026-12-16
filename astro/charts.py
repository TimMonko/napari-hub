"""Write each chart as a Vega-Lite spec: charts/<name>.json.

A chart is a function here that takes the plugin cards and returns an
Altair chart. A page shows it with <Chart name="<name>" />; Astro reads the
JSON at build time and the browser draws it with vega-embed. Python stays
out of the Astro build: only this step needs it.

    python charts.py [RECORDS]
"""

import json
import os
import sys
from pathlib import Path

import altair as alt
import pandas as pd

HERE = Path(__file__).parent
DEFAULT_RECORDS = HERE.parent.parent / "plugin-api.worktrees" / "record" / "site" / "api" / "v1"


def new_plugins_by_year(cards: list[dict]) -> alt.Chart:
    df = pd.DataFrame(cards)
    df["year"] = pd.to_datetime(df["first_released"]).dt.year
    df["on conda-forge"] = df["conda_name"].notna()
    by_year = df.groupby(["year", "on conda-forge"]).size().reset_index(name="plugins")
    return (
        alt.Chart(by_year)
        .mark_bar()
        .encode(
            x=alt.X("year:O", title="First released"),
            y=alt.Y("plugins:Q", title="Plugins"),
            color=alt.Color("on conda-forge:N", title="On conda-forge"),
            tooltip=["year", "on conda-forge", "plugins"],
        )
        .properties(width="container", height=320, background="transparent")
    )


CHARTS = [new_plugins_by_year]


def main():
    records = Path(sys.argv[1] if len(sys.argv) > 1 else os.environ.get("PLUGIN_API_RECORDS", DEFAULT_RECORDS))
    cards = json.loads((records / "plugins.json").read_text(encoding="utf-8"))
    out = HERE / "charts"
    out.mkdir(exist_ok=True)
    for chart in CHARTS:
        (out / f"{chart.__name__}.json").write_text(chart(cards).to_json(), encoding="utf-8")
    print(f"Wrote {len(CHARTS)} chart(s) to charts/")


if __name__ == "__main__":
    main()
