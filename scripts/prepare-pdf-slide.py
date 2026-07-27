#!/usr/bin/env python3
"""Prepara um slide HTML isolado para Chrome headless em 1600×900."""

import argparse
import re
from pathlib import Path

STATIC_CSS = """<style id="g4-pdf-page-override">
@page { size: 1600px 900px; margin: 0; }
*, *::before, *::after {
  -webkit-print-color-adjust: exact !important;
  print-color-adjust: exact !important;
  transition: none !important;
}
html, body {
  margin: 0 !important; padding: 0 !important;
  width: 1600px !important; height: 900px !important;
  overflow: hidden !important; background: __BACKGROUND__;
}
.stage { width: 1600px !important; height: 900px !important; overflow: hidden !important; }
.slide {
  position: relative !important; top: 0 !important; left: 0 !important;
  transform: none !important; transform-origin: top left !important;
  margin: 0 !important; width: 1600px !important; height: 900px !important;
}
[data-g4-animation] {
  animation: none !important;
  opacity: 1 !important;
}
[data-g4-animation="fade-up"],
[data-g4-animation="fade-down"],
[data-g4-animation="fade-left"],
[data-g4-animation="fade-right"] { translate: none !important; }
[data-g4-animation="zoom"] { scale: 1 !important; }
[data-g4-animation="wipe"] { clip-path: none !important; }
</style>"""


def static_html_tag(match: re.Match) -> str:
    attrs = match.group(1)
    attrs = re.sub(r"\sdata-g4-render\s*=\s*([\"']).*?\1", "", attrs, flags=re.I)
    class_match = re.search(r"\sclass\s*=\s*([\"'])(.*?)\1", attrs, flags=re.I)
    if class_match:
        classes = class_match.group(2).split()
        if "g4-animation-runtime-static" not in classes:
            classes.append("g4-animation-runtime-static")
        attrs = attrs[:class_match.start()] + f' class="{" ".join(classes)}"' + attrs[class_match.end():]
    else:
        attrs += ' class="g4-animation-runtime-static"'
    return f'<html{attrs} data-g4-render="static">'


def prepare(html: str, background: str) -> str:
    html = re.sub(r"<script\b[^>]*>[\s\S]*?</script\s*>", "", html, flags=re.I)
    html = re.sub(r"<script\b[^>]*/\s*>", "", html, flags=re.I)
    html = re.sub(r"\s*<style\b[^>]*id=[\"']g4-pdf-page-override[\"'][^>]*>[\s\S]*?</style\s*>", "", html, flags=re.I)
    html = re.sub(r"<html\b([^>]*)>", static_html_tag, html, count=1, flags=re.I)
    css = STATIC_CSS.replace("__BACKGROUND__", background)
    if not re.search(r"</head\s*>", html, flags=re.I):
        raise ValueError("slide sem </head>")
    return re.sub(r"</head\s*>", f"{css}\n</head>", html, count=1, flags=re.I)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("input")
    parser.add_argument("output")
    parser.add_argument("--background", choices=["light", "dark"], default="light")
    args = parser.parse_args()
    source = Path(args.input)
    target = Path(args.output)
    background = "#001A2D" if args.background == "dark" else "#F5F4F3"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(prepare(source.read_text(), background))


if __name__ == "__main__":
    main()
