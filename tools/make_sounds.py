#!/usr/bin/env python3
"""
Makes Backyard Sky's one sound, src/sounds/click.snd: the soft click that answers every control.

    python3 tools/make_sounds.py

A .snd file is plain sound samples with no header: 16-bit, little-endian, one channel, 44100 a second (what the
BUSY Bar firmware's own converter writes).

The click is two struck notes a fifth apart (F6 and C7) that die away within about 50 ms: short and bright, like a
small bell tapped once, and quiet. It is scaled so that its loudness ("loud" in .tools/sound_levels.py: the RMS over
its length, as it is shorter than 100 ms) is LOUD dBFS, in the house's soft range for wheel ticks and frequent taps
(-24 to -17).
"""

import math
import struct
from pathlib import Path

RATE = 44100
OUT = Path(__file__).resolve().parent.parent / "src/sounds"
LOUD = -20.0  # dBFS
SECONDS = 0.05


def struck(hz: float, decay: float) -> list[float]:
    """A note struck once: a 1 ms rise, then an exponential fall (decay: how many e-folds over the sound)."""
    count = int(RATE * SECONDS)
    rise = int(RATE * 0.001)
    return [min(1.0, i / rise) * math.exp(-decay * i / count) * math.sin(2 * math.pi * hz * i / RATE) for i in range(count)]


def click() -> list[float]:
    low, high = struck(1396.9, 5.0), struck(2093.0, 8.0)
    raw = [a + 0.5 * b for a, b in zip(low, high)]
    raw[-1] = 0.0
    rms = math.sqrt(sum(v * v for v in raw) / len(raw))
    gain = 10 ** (LOUD / 20) / rms
    return [v * gain for v in raw]


def main() -> None:
    samples = click()
    peak = max(abs(v) for v in samples)
    assert peak <= 10 ** (-1 / 20), f"peak {20 * math.log10(peak):.1f} dBFS is above -1"
    OUT.mkdir(parents=True, exist_ok=True)
    data = b"".join(struct.pack("<h", round(v * 32767)) for v in samples)
    (OUT / "click.snd").write_bytes(data)
    print(f"  src/sounds/click.snd: {len(samples) / RATE:.3f} s, {len(data)} bytes, "
          f"loud {LOUD:.1f} dBFS, peak {20 * math.log10(peak):.1f} dBFS")


if __name__ == "__main__":
    main()
