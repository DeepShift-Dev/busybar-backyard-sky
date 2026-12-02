#!/usr/bin/env python3
"""
Writes src/widths.ts: how many pixels each printable ASCII letter advances in the fonts the app measures.

    python3 tools/make_widths.py

The advances come from busy-lib's own font maps (node_modules/@busy-app/busy-lib/dist/Utils/font/maps). The app
carries them as one short string per font, because registering busy-lib's full maps would cost about 9 KiB of
the bar's heap each. Run it again after updating busy-lib.
"""

import json
from pathlib import Path

APP = Path(__file__).resolve().parent.parent
MAPS = APP / "node_modules/@busy-app/busy-lib/dist/Utils/font/maps"
OUT = APP / "src/widths.ts"
FONTS = ("small", "bold")
DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz"


def advances(font):
    """The advance of every character from space (32) to tilde (126), from the map's run-length table."""
    raw = json.loads((MAPS / f"{font}.json").read_text())["fonts"][font]
    runs, table, prev = raw["runs"], [], raw["firstCode"]
    for i in range(0, len(runs), 5):
        first = prev + runs[i]
        last = first + runs[i + 1]
        table.append((first, last, runs[i + 2]))
        prev = last
    return [next((w for a, b, w in table if a <= c <= b), raw["fallback"][0]) for c in range(32, 127)]


def main():
    tables = {font: "".join(DIGITS[w] for w in advances(font)) for font in FONTS}
    lines = [
        "// How wide a text comes out in the fonts the app measures, from the fonts' own advances (the glyph and the gap",
        "// after it). Written by tools/make_widths.py from busy-lib's font maps; do not edit by hand.",
        "",
        "/** Each font's advance for the printable ASCII letters from space (32) to tilde (126), one base-36 digit each. */",
        "const ADVANCES = {",
    ]
    lines += [f'  {font}: "{table}",' for font, table in tables.items()]
    lines += [
        "};",
        "",
        "/** A letter the tables lack (not printable ASCII) is counted at this width. */",
        "const UNKNOWN = 4;",
        "",
        "function width(text: string, table: string): number {",
        "  let sum = 0;",
        "  for (let at = 0; at < text.length; at += 1) {",
        "    const code = text.charCodeAt(at) - 32;",
        "    sum += code >= 0 && code < table.length ? parseInt(table[code], 36) : UNKNOWN;",
        "  }",
        "  return sum;",
        "}",
        "",
    ]
    for font in FONTS:
        lines += [
            f"/** Width in px of a text in the {font} font, with the one-pixel gap after its last letter. */",
            f"export function {font}Width(text: string): number {{",
            f"  return width(text, ADVANCES.{font});",
            "}",
            "",
        ]
    OUT.write_text("\n".join(lines).rstrip() + "\n")
    for font, table in tables.items():
        print(f"{font}: {table}")


if __name__ == "__main__":
    main()
