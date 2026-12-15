"""Write readme.css: Pygments colours for the READMEs' code, light and dark.

The records' README HTML uses Pygments' classes inside <pre class="highlight">.
"""

from pygments.formatters import HtmlFormatter

light = HtmlFormatter(style="default").get_style_defs("body.quarto-light .readme .highlight")
dark = HtmlFormatter(style="nord").get_style_defs("body.quarto-dark .readme .highlight")
extra = """
.readme img { max-width: 100%; height: auto; }
.readme pre.highlight { padding: 0.75rem; border-radius: 0.25rem; overflow-x: auto; }
"""
open("readme.css", "w", encoding="utf-8").write(light + "\n" + dark + extra)
