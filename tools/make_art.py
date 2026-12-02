#!/usr/bin/env python3
"""
Draws the app's pictures: every .anim under src/animations, every .png under src/images and the two app icons in
src/appmeta.

    BUSY_FIRMWARE_SCRIPTS=<busybar-firmware>/scripts python3 tools/make_art.py [--sheets <folder>]

Everything is drawn by this code. The planets are small spheres rendered pixel by pixel: each pixel's spot on the
globe is worked out, coloured from a made-up map of that planet (Jupiter's belts and red spot, Mars's dark lands and
polar cap, Saturn's rings) and shaded by a light from the upper left, then the globe turns frame by frame and loops
without a seam. The Moon comes in 16 phases, each for the northern and the southern hemisphere (a waxing Moon is lit
on the right in the north and on the left in the south).

The frames are packed with the BUSY Bar firmware's own encoder, scripts/seq2anim.py of the busybar-firmware
repository: point BUSY_FIRMWARE_SCRIPTS at that folder. The back display's small pictures (the Moon in its phases,
the planets, a skyline) are plain PNG files. Needs Pillow. Deterministic: the same files every run. --sheets also
writes each animation as one enlarged picture, to look at without a bar.

The app icons follow BUSY's icon rules: the front icon (8x8) is a waxing crescent Moon, lit on the right, with a
gold star in its hollow, each in three tones lit from the top right; the back icon (11x11) is the same picture in
one grey, #888888, with no shading. This tool writes them itself, because `busy-emulator icon` saves the back icon
white.
"""

import math
import os
import random
import sys
import types
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
APP = HERE.parent
ENCODER = Path(os.environ.get("BUSY_FIRMWARE_SCRIPTS", APP.parent / ".tools/firmware-encoder/scripts"))
OUT = APP / "src/animations"
FPS = 25
S = 14  # icon size

CLEAR = (0, 0, 0, 0)


def rgb(h):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def mix(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def scale(c, k):
    return tuple(max(0, min(255, round(v * k))) for v in c)


def put(im, x, y, c, alpha=255):
    if 0 <= x < im.width and 0 <= y < im.height:
        im.putpixel((x, y), (*c, alpha))


# ---- Spheres

LIGHT = (-0.55, -0.45, 0.70)
_l = math.sqrt(sum(v * v for v in LIGHT))
LIGHT = tuple(v / _l for v in LIGHT)


def sphere(im, cx, cy, r, texture, turn, light=LIGHT, dark=0.22, limb=True, tilt=0.0):
    """Draws a globe of radius r centred at (cx, cy) (pixel centres at +0.5), turned by `turn` degrees."""
    ct, st = math.cos(math.radians(tilt)), math.sin(math.radians(tilt))
    for py in range(int(cy - r - 1), int(cy + r + 2)):
        for px in range(int(cx - r - 1), int(cx + r + 2)):
            dx = (px + 0.5 - cx) / r
            dy = (py + 0.5 - cy) / r
            d2 = dx * dx + dy * dy
            if d2 > 1.0:
                continue
            nz = math.sqrt(1 - d2)
            # Tilt the globe's axis in the picture plane.
            tx, ty = dx * ct + dy * st, -dx * st + dy * ct
            lat = math.degrees(math.asin(max(-1, min(1, -ty))))
            lon = math.degrees(math.atan2(tx, nz)) + turn
            c = texture(lon % 360, lat)
            lam = dx * light[0] + dy * light[1] + nz * light[2]
            k = dark + (1 - dark) * max(0.0, lam)
            if limb:
                k *= 0.82 + 0.18 * nz
            put(im, px, py, scale(c, k))


def spot(lon, lat, clon, clat, rlon, rlat):
    d = ((lon - clon + 180) % 360) - 180
    return (d / rlon) ** 2 + ((lat - clat) / rlat) ** 2 < 1


def mercury_map(lon, lat):
    c = rgb("#A89C90")
    for (a, b, r) in ((40, 20, 22), (130, -30, 18), (220, 10, 26), (300, 40, 16), (190, -50, 14), (80, -10, 12)):
        if spot(lon, lat, a, b, r, r * 0.8):
            return rgb("#776C64")
    if spot(lon, lat, 260, -20, 10, 8):
        return rgb("#D8CCC0")
    return c


def venus_map(lon, lat):
    w = math.sin(math.radians(lat * 3 + 40 * math.sin(math.radians(lon))))
    return mix(rgb("#F2E2A8"), rgb("#D8BC78"), 0.5 + 0.5 * w)


def mars_map(lon, lat):
    if lat > 66 or lat < -72:
        return rgb("#F4F0EC")
    if spot(lon, lat, 300, 10, 40, 22) or spot(lon, lat, 60, -20, 30, 18) or spot(lon, lat, 160, 25, 25, 12):
        return rgb("#8A3C24")
    return rgb("#D86A38") if (lon // 30 + lat // 30) % 2 else rgb("#CC6030")


JUP_BANDS = [(90, "#EADCC0"), (40, "#D8C0A0"), (28, "#B07850"), (17, "#ECDCC0"), (7, "#C89870"), (-7, "#F0E2C8"),
             (-17, "#B88058"), (-30, "#EADCC0"), (-40, "#C8A07C"), (-90, "#E0D0B8")]


def jupiter_map(lon, lat):
    if spot(lon, lat, 0, -23, 26, 7):
        return rgb("#D0603C")
    for top, col in JUP_BANDS:
        if lat <= top:
            c = rgb(col)
        else:
            break
    wob = math.sin(math.radians(lon * 3 + lat * 7))
    return scale(c, 1 + 0.05 * wob)


def saturn_map(lon, lat):
    t = 0.5 + 0.5 * math.sin(math.radians(lat * 9))
    return mix(rgb("#F0D890"), rgb("#C8A060"), t * 0.6)


def moon_map(lon, lat):
    # Made-up seas, roughly where the real ones sit on the near side (centre of the disk is lon 180 here).
    for (a, b, r1, r2) in ((150, 25, 22, 14), (195, 20, 18, 12), (215, 0, 16, 18), (165, -5, 14, 10), (230, 30, 10, 8)):
        if spot(lon, lat, a, b, r1, r2):
            return rgb("#8C8C90")
    if spot(lon, lat, 185, -45, 5, 4):
        return rgb("#F4F4F4")
    return rgb("#D8D8D0")


def moon_frame(angle, south, twinkle):
    im = Image.new("RGBA", (S, S), CLEAR)
    a = math.radians(angle)
    side = -1 if south else 1
    light = (side * math.sin(a), 0.0, -math.cos(a))
    cx = cy = 7.0
    r = 6.0
    for py in range(S):
        for px in range(S):
            dx = (px + 0.5 - cx) / r
            dy = (py + 0.5 - cy) / r
            d2 = dx * dx + dy * dy
            if d2 > 1:
                continue
            nz = math.sqrt(1 - d2)
            lon = (math.degrees(math.atan2(dx, nz)) + 180) % 360
            lat = math.degrees(math.asin(-dy))
            c = moon_map(lon, lat)
            lam = dx * light[0] + dy * light[1] + nz * light[2]
            # Thin crescents get a little extra width, or they vanish at 14 pixels; the new Moon stays dark.
            edge = 0.0 if angle % 360 == 0 else 0.28 * math.cos(a) if math.cos(a) > 0 else 0.0
            lam += edge
            if lam > 0.06:
                k = 0.7 + 0.3 * min(1, lam * 1.6)
                put(im, px, py, scale(c, k))
            elif lam > -0.06:
                put(im, px, py, scale(c, 0.35))
            else:
                put(im, px, py, (34, 34, 44))  # earthshine
    # Two faint stars that twinkle in the corners.
    for (x, y, ph) in ((0, 0, 0.0), (13, 12, 0.5)):
        b = 0.25 + 0.75 * max(0, math.sin(2 * math.pi * (twinkle + ph)))
        if im.getpixel((x, y))[3] == 0:
            put(im, x, y, scale((200, 210, 255), b))
    return im


# ---- Little scenes

def stars(rng, n, w, h):
    return [(rng.randrange(w), rng.randrange(h), rng.random(), rng.uniform(0.5, 1)) for _ in range(n)]


def draw_stars(im, field, t, avoid=None):
    for (x, y, ph, b) in field:
        if avoid and avoid(x, y):
            continue
        k = b * (0.35 + 0.65 * (0.5 + 0.5 * math.sin(2 * math.pi * (t + ph))))
        put(im, x, y, scale((210, 220, 255), k))


def planet_frames(name, frames):
    out = []
    for f in range(frames):
        turn = 360 * f / frames
        im = Image.new("RGBA", (S, S), CLEAR)
        if name == "mercury":
            sphere(im, 7, 7, 3.6, mercury_map, turn)
        elif name == "venus":
            sphere(im, 7, 7, 5.2, venus_map, turn, dark=0.3)
        elif name == "mars":
            sphere(im, 7, 7, 4.6, mars_map, turn)
        elif name == "jupiter":
            sphere(im, 7, 7, 6.4, jupiter_map, turn, dark=0.28)
        elif name == "saturn":
            saturn(im, turn)
        out.append(im)
    return out


def saturn(im, turn):
    cx, cy, r = 7.0, 7.0, 3.9
    tilt = -18

    def ring_pixels(front):
        ct, st = math.cos(math.radians(tilt)), math.sin(math.radians(tilt))
        for py in range(S):
            for px in range(S):
                x = px + 0.5 - cx
                y = py + 0.5 - cy
                # Undo the tilt, then the ring's foreshortening (seen from 22 degrees above its plane).
                u = x * ct + y * st
                v = (-x * st + y * ct) / 0.38
                d = math.sqrt(u * u + v * v)
                if not (5.0 <= d <= 7.4):
                    continue
                if (v > 0) != front:
                    continue
                band = rgb("#E6CC90") if d < 6.3 else rgb("#B89C68")
                if 6.2 < d < 6.5:
                    continue  # the gap
                yield px, py, band

    for px, py, c in ring_pixels(False):
        put(im, px, py, scale(c, 0.8))
    sphere(im, cx, cy, r, saturn_map, turn, tilt=tilt)
    for px, py, c in ring_pixels(True):
        put(im, px, py, c)


def meteors_frames(frames=100):
    """Two meteors in a four-second loop, one at a time: the card stays on screen, so the sky stays calm."""
    rng = random.Random(7)
    field = stars(rng, 9, S, S)
    paths = [(0.0, 13, -1), (0.5, 15, 4)]  # (start phase, start x, start y)
    streak = 0.225  # of the loop: 0.9 seconds a meteor
    out = []
    for f in range(frames):
        t = f / frames
        im = Image.new("RGBA", (S, S), CLEAR)
        draw_stars(im, field, t)
        for (ph, sx, sy) in paths:
            p = (t - ph) % 1.0
            if p > streak:
                continue
            head = p / streak * 20
            for k in range(6):
                d = head - k
                if d < 0:
                    continue
                x = round(sx - d * 0.9)
                y = round(sy + d * 0.7)
                col = (255, 255, 255) if k == 0 else scale(rgb("#80E0FF"), 1 - k / 6)
                put(im, x, y, col)
        out.append(im)
    return out


def tonight_frames(frames=50):
    rng = random.Random(3)
    field = stars(rng, 10, S, 10)
    out = []
    for f in range(frames):
        t = f / frames
        im = Image.new("RGBA", (S, S), CLEAR)
        draw_stars(im, field, t, avoid=lambda x, y: x < 6 and y < 6)
        # A crescent Moon, top left.
        for (x, y) in ((2, 1), (1, 2), (1, 3), (1, 4), (2, 5), (3, 1), (3, 5)):
            put(im, x, y, rgb("#F4F0D8"))
        # Hills.
        for x in range(S):
            h = 10.5 + 1.6 * math.sin(x * 0.55 + 0.4) + 0.8 * math.sin(x * 1.3)
            for y in range(int(h), S):
                put(im, x, y, rgb("#1C3A2C") if y > h + 1 else rgb("#2E5A40"))
        out.append(im)
    return out


def hidden_frames(frames=100):
    out = []
    for f in range(frames):
        t = f / frames
        im = Image.new("RGBA", (S, S), CLEAR)
        for k in range(8):
            a = 2 * math.pi * k / 8 + t * math.pi / 4
            ln = 5.6 + 0.8 * math.sin(2 * math.pi * (t + k / 8))
            put(im, round(7 + math.cos(a) * ln - 0.5), round(7 + math.sin(a) * ln - 0.5), rgb("#FFB040"))
        sphere(im, 7, 7, 3.6, lambda lo, la: rgb("#FFE070"), 0, dark=0.85, limb=False)
        # A small planet that slips behind the Sun.
        x = 13 - 16 * t
        if not (3.5 < x < 10.5):
            put(im, round(x), 7, rgb("#C8B8A8"))
        out.append(im)
    return out


def compass_frames(frames=100):
    out = []
    for f in range(frames):
        t = f / frames
        im = Image.new("RGBA", (S, S), CLEAR)
        for k in range(40):
            a = 2 * math.pi * k / 40
            put(im, round(7 + 6 * math.cos(a) - 0.5), round(7 + 6 * math.sin(a) - 0.5), rgb("#6090B0"))
        swing = math.radians(12 * math.sin(2 * math.pi * t))
        for d in range(1, 6):
            put(im, round(6.5 + d * math.sin(swing)), round(6.5 - d * math.cos(swing)), rgb("#FF5050"))
            put(im, round(6.5 - d * math.sin(swing)), round(6.5 + d * math.cos(swing)), rgb("#D0D8E0"))
        put(im, 6, 6, (255, 255, 255))
        out.append(im)
    return out


def now_frames(frames=100):
    rng = random.Random(11)
    field = stars(rng, 5, S, 6)
    out = []
    for f in range(frames):
        t = f / frames
        im = Image.new("RGBA", (S, S), CLEAR)
        draw_stars(im, field, t)
        # A telescope on its legs, pointing up and right.
        for d in range(7):
            for w in (0, 1):
                put(im, 3 + d, 9 - d + w, rgb("#C8D0E0") if d < 6 else rgb("#80E0FF"))
        put(im, 2, 9, rgb("#C8D0E0"))
        for k in range(4):
            put(im, 6 - k, 9 + k, rgb("#8090A0"))
            put(im, 6 + k, 9 + k, rgb("#8090A0"))
        # The star it points at glows and fades.
        b = 0.55 + 0.45 * (0.5 + 0.5 * math.sin(2 * math.pi * t))
        for (x, y) in ((12, 1), (11, 1), (13, 1), (12, 0), (12, 2)):
            put(im, x, y, scale((255, 240, 160), b if (x, y) != (12, 1) else 1))
        out.append(im)
    return out


# ---- The tips' pictures
#
# The tips about a control show a picture of the bar's own button, drawn by the app itself (src/buttons.ts) from the
# shared button patterns, the same in every app of this family. Only the tip about an idea has an animation here.


def glyph(pattern):
    """Rows of letters from a pattern written as a block of text (the icons use it)."""
    return [line for line in pattern.strip("\n").split("\n")]


def fist_frames(frames=50):
    out = []
    for f in range(frames):
        t = f / frames
        im = Image.new("RGBA", (S, S), CLEAR)
        for x in range(S):
            put(im, x, 13, rgb("#2E5A40"))
        # A fist held out, standing on the horizon: one fist high.
        fist = ["..HHHH.", ".HHHHHh", "HHHHHHh", "HHHHHHh", ".HHHHh.", "..hhh.."]
        for y, row in enumerate(fist):
            for x, ch in enumerate(row):
                if ch != ".":
                    put(im, 1 + x, 7 + y, rgb("#F0C8A0") if ch == "H" else rgb("#C89870"))
        # Bracket showing the fist's height, and a star just above.
        for y in range(7, 13):
            put(im, 10, y, rgb("#80E0FF"))
        put(im, 9, 7, rgb("#80E0FF"))
        put(im, 9, 12, rgb("#80E0FF"))
        b = 0.4 + 0.6 * max(0, math.sin(2 * math.pi * t))
        put(im, 4, 4, scale((255, 240, 160), b))
        put(im, 12, 3, scale((210, 220, 255), 1.4 - b))
        out.append(im)
    return out


def intro_frames(frames=44):
    """72x16, played once: the stars come out, a meteor crosses, the Moon and Saturn appear."""
    rng = random.Random(5)
    field = stars(rng, 34, 72, 16)
    out = []
    for f in range(frames):
        t = f / (frames - 1)
        im = Image.new("RGBA", (72, 16), CLEAR)
        for (x, y, ph, b) in field:
            show = min(1, max(0, (t * 1.6 - ph * 0.6)))
            if show > 0:
                put(im, x, y, scale((210, 220, 255), b * show * (0.6 + 0.4 * math.sin(2 * math.pi * (t * 2 + ph)))))
        # Meteor from upper right to lower left.
        p = (t - 0.15) / 0.55
        if 0 <= p <= 1:
            for k in range(10):
                d = p * 80 - k * 1.2
                x = round(70 - d)
                y = round(1 + d * 0.16)
                put(im, x, y, (255, 255, 255) if k == 0 else scale(rgb("#80E0FF"), 1 - k / 10))
        fade = min(1, max(0, (t - 0.45) / 0.4))
        if fade > 0:
            moon = moon_frame(150, False, 0)
            sat = Image.new("RGBA", (S, S), CLEAR)
            saturn(sat, 40 * t)
            for src, ox in ((moon, 56), (sat, 3)):
                for y in range(S):
                    for x in range(S):
                        r, g, b, a = src.getpixel((x, y))
                        if a and not (src is moon and (x, y) in ((0, 0), (13, 12))):
                            put(im, ox + x, 1 + y, scale((r, g, b), fade))
        out.append(im)
    return out

# ---- The app icons (src/appmeta)
#
# Front, 8x8: a crescent Moon (H highlight, M base, m shadow) and a star (h highlight, Y base, y shadow), lit from the
# top right: highlight on the top and right edges, shadow on the bottom and left. Back, 11x11: the same Moon and star
# in one grey, the Moon filled, the star drawn as lines.

APPMETA = APP / "src/appmeta"

ICON_FRONT = """
...HHH..
.h..MHH.
yYh..MMH
.y...mMH
.....mMH
.....mMH
....mmM.
...mmm..
"""

ICON_FRONT_COLORS = {
    "H": rgb("#FFFFF2"), "M": rgb("#D2CCAE"), "m": rgb("#8A846A"),  # the Moon: pale grey rock
    "h": rgb("#FFF6B0"), "Y": rgb("#FFC020"), "y": rgb("#B87810"),  # the star: gold
}

ICON_BACK = """
.....###...
......###..
..#...####.
..#....####
#####..####
..#....####
..#....####
.......####
......####.
......###..
.....###...
"""

ICON_GREY = rgb("#888888")


def icon(pattern, colors):
    """A picture from rows of letters; every pixel fully opaque or fully clear."""
    rows = glyph(pattern)
    im = Image.new("RGBA", (len(rows[0]), len(rows)), CLEAR)
    for y, row in enumerate(rows):
        for x, mark in enumerate(row):
            if mark != ".":
                put(im, x, y, colors[mark])
    return im


def save_icons():
    APPMETA.mkdir(parents=True, exist_ok=True)
    icon(ICON_FRONT, ICON_FRONT_COLORS).save(APPMETA / "icon_front_8x8.png")
    icon(ICON_BACK, {"#": ICON_GREY}).save(APPMETA / "icon_back_11x11.png")


# ---- Packing

def encoder():
    """The firmware's converter, handed pictures instead of files (as in night-train/tools/make_art.py)."""
    sys.modules.setdefault("colorlog", types.ModuleType("colorlog"))
    sys.path.insert(0, str(ENCODER))
    try:
        import seq2anim
    except ImportError as e:
        raise SystemExit(f"The firmware's encoder was not found in {ENCODER} ({e}). Set BUSY_FIRMWARE_SCRIPTS.")

    class Direct:
        @staticmethod
        def open(picture):
            return picture

    seq2anim.Image = Direct
    return seq2anim.BSBAnimConverter()


def save(convert, name, frames, sheets):
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / f"{name}.anim"
    meta = {"fps": FPS, "color_mode": "argb8888", "sections": []}
    with open(path, "wb") as out:
        convert._do_convert(meta, [f.convert("RGBA") for f in frames], out)
    if sheets:
        w, h = frames[0].size
        step = max(1, len(frames) // 10)
        pick = frames[::step][:10]
        sheet = Image.new("RGBA", (w * len(pick) + len(pick) - 1, h), (40, 40, 40, 255))
        for i, im in enumerate(pick):
            bg = Image.new("RGBA", (w, h), (0, 0, 0, 255))
            bg.alpha_composite(im)
            sheet.paste(bg, (i * (w + 1), 0))
        sheet.resize((sheet.width * 8, sheet.height * 8), Image.NEAREST).save(Path(sheets) / f"{name}.png")
    return path.stat().st_size


# ---- Small pictures for the back display's sky chart (PNG; the back display shows them in grey)

IMAGES = APP / "src/images"
SKYLINE_W, SKYLINE_H = 148, 5


def mini_moon(angle, south):
    """The Moon in 9x9, lit as in moon_frame."""
    im = Image.new("RGBA", (9, 9), CLEAR)
    a = math.radians(angle)
    side = -1 if south else 1
    light = (side * math.sin(a), 0.0, -math.cos(a))
    edge = 0.0 if angle % 360 == 0 else 0.28 * math.cos(a) if math.cos(a) > 0 else 0.0
    for py in range(9):
        for px in range(9):
            dx, dy = (px + 0.5 - 4.5) / 4.3, (py + 0.5 - 4.5) / 4.3
            d2 = dx * dx + dy * dy
            if d2 > 1:
                continue
            nz = math.sqrt(1 - d2)
            lam = dx * light[0] + dy * light[1] + nz * light[2] + edge
            put(im, px, py, (235, 235, 225) if lam > 0.06 else (150, 150, 145) if lam > -0.06 else (55, 55, 60))
    return im


def mini_planets():
    out = {}
    for name, size, r, tex in (("mercury", 3, 1.5, mercury_map), ("venus", 5, 2.5, venus_map), ("mars", 5, 2.3, mars_map),
                               ("jupiter", 7, 3.5, jupiter_map)):
        im = Image.new("RGBA", (size, size), CLEAR)
        sphere(im, size / 2, size / 2, r, tex, 0, dark=0.55, limb=False)
        out[name] = im
    sat = Image.new("RGBA", (11, 5), CLEAR)
    rows = ["....###....", "...#####...", "RR#######RR", "...#####...", "....###...."]
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch == "#":
                put(sat, x, y, rgb("#F0D890"))
            elif ch == "R":
                put(sat, x, y, rgb("#C8B080"))
    out["saturn"] = sat
    return out


def skyline():
    """Roofs and trees along the horizon, a few pixels high: planets lower than about 8 degrees hide behind them."""
    rng = random.Random(21)
    im = Image.new("RGBA", (SKYLINE_W, SKYLINE_H), CLEAR)
    heights = [0] * SKYLINE_W
    x = 0
    while x < SKYLINE_W:
        kind = rng.choice(["house", "tree", "tree", "gap", "bush"])
        if kind == "house":
            w = rng.randint(6, 9)
            wall = rng.randint(2, 3)
            for i in range(w):
                roof = wall + min(i, w - 1 - i, 2)
                if 0 <= x + i < SKYLINE_W:
                    heights[x + i] = max(heights[x + i], min(SKYLINE_H, roof))
            x += w + rng.randint(1, 3)
        elif kind == "tree":
            w = rng.choice([3, 5])
            h = rng.randint(3, SKYLINE_H)
            for i in range(w):
                d = abs(i - w // 2)
                if 0 <= x + i < SKYLINE_W:
                    heights[x + i] = max(heights[x + i], max(1, h - d))
            x += w + rng.randint(0, 2)
        elif kind == "bush":
            for i in range(4):
                if 0 <= x + i < SKYLINE_W:
                    heights[x + i] = max(heights[x + i], 1 + (1 if i in (1, 2) else 0))
            x += 5
        else:
            x += rng.randint(3, 8)
    for x, h in enumerate(heights):
        for y in range(SKYLINE_H - h, SKYLINE_H):
            put(im, x, y, (70, 78, 74))
    return im


def save_images():
    IMAGES.mkdir(parents=True, exist_ok=True)
    count = 0
    for n in range(16):
        for south in (False, True):
            mini_moon(n * 22.5, south).save(IMAGES / f"moon{n}{'s' if south else ''}.png")
            count += 1
    for name, im in mini_planets().items():
        im.save(IMAGES / f"{name}.png")
        count += 1
    skyline().save(IMAGES / "skyline.png")
    return count + 1


def main():
    sheets = None
    if "--sheets" in sys.argv:
        sheets = sys.argv[sys.argv.index("--sheets") + 1]
        Path(sheets).mkdir(parents=True, exist_ok=True)
    convert = encoder()
    total = 0
    jobs = {
        "mercury": lambda: planet_frames("mercury", 100),
        "venus": lambda: planet_frames("venus", 125),
        "mars": lambda: planet_frames("mars", 100),
        "jupiter": lambda: planet_frames("jupiter", 75),
        "saturn": lambda: planet_frames("saturn", 100),
        "meteors": meteors_frames,
        "tonight": tonight_frames,
        "hidden": hidden_frames,
        "compass": compass_frames,
        "now": now_frames,
        "hint-fist": fist_frames,
        "intro": intro_frames,
    }
    for n in range(16):
        for south in (False, True):
            jobs[f"moon{n}{'s' if south else ''}"] = (lambda n=n, south=south: [moon_frame(n * 22.5, south, f / 50) for f in range(50)])
    for name, make in jobs.items():
        total += save(convert, name, make(), sheets if (sheets and not name.startswith("moon")) or (sheets and name in ("moon4", "moon8", "moon12", "moon4s")) else None)
    save_icons()
    print(f"{len(jobs)} animations, {total / 1024:.0f} KiB in all; {save_images()} pictures for the back display; app icons")


if __name__ == "__main__":
    main()
