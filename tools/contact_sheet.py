#!/usr/bin/env python3
"""
Puts emulator screenshots into one picture: each front screenshot (72x16, enlarged) beside its back one (160x80).

    python3 tools/contact_sheet.py <folder> <out.png> [front scale] [names...]

A front screenshot NAME.png (or NN-card.png) is paired with NAME-back.png (or NN-back.png). Without names, every
front screenshot in the folder is used, in name order. Needs Pillow.
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw

BACK_SCALE = 2
ROW_GAP = 18


def back_of(front):
    name = front.stem.replace("-card", "-back") if "-card" in front.stem else f"{front.stem}-back"
    return front.with_name(f"{name}.png")


def main():
    src, out = Path(sys.argv[1]), Path(sys.argv[2])
    scale = int(sys.argv[3]) if len(sys.argv) > 3 else 4
    names = sys.argv[4:]
    fronts = [p for p in sorted(src.glob("*.png")) if "back" not in p.name and (not names or p.stem in names)]
    rows = []
    for f in fronts:
        fr = Image.open(f).convert("RGB")
        fr = fr.resize((fr.width * scale, fr.height * scale), Image.NEAREST)
        bk = None
        if back_of(f).exists():
            bk = Image.open(back_of(f)).convert("RGB")
            bk = bk.resize((bk.width * BACK_SCALE, bk.height * BACK_SCALE), Image.NEAREST)
        rows.append((f.stem, fr, bk))
    width = 72 * scale + 12 + 160 * BACK_SCALE + 10
    height = sum(max(fr.height, bk.height if bk else 0) + ROW_GAP for _, fr, bk in rows)
    sheet = Image.new("RGB", (width, height), (30, 30, 30))
    draw = ImageDraw.Draw(sheet)
    y = 0
    for name, fr, bk in rows:
        draw.text((2, y), name, fill=(150, 150, 150))
        sheet.paste(fr, (0, y + 12))
        if bk:
            sheet.paste(bk, (72 * scale + 12, y + 12))
        y += max(fr.height, bk.height if bk else 0) + ROW_GAP
    sheet.save(out)
    print(sheet.size)


if __name__ == "__main__":
    main()
