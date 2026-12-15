"""Charts for the prose pages: each takes the records, returns an Altair chart.

A page shows one with a fenced block:

    ```chart
    new_plugins_by_year
    ```
"""

import altair as alt
import pandas as pd


def new_plugins_by_year(records: list[dict]) -> alt.Chart:
    cards = pd.DataFrame(records)
    cards["year"] = pd.to_datetime(cards["first_released"]).dt.year
    cards["on conda-forge"] = cards["conda_name"].notna()
    by_year = cards.groupby(["year", "on conda-forge"]).size().reset_index(name="plugins")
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
