#!/usr/bin/env python3
"""
Fetches reference positions from NASA JPL Horizons and official rise/set times from the US Naval Observatory,
for the accuracy test (tools/test_accuracy.ts). Run once; the answers are kept in tests/reference/.

    python3 tools/fetch_reference.py

Only public city coordinates are sent. Horizons: apparent RA/Dec of date and airless azimuth/elevation for an
observer on the WGS-84 ellipsoid. USNO: Sun and Moon rise, set and transit (upper limb, standard refraction).
"""

import json
import time
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "tests" / "reference"

BODIES = {"sun": "10", "moon": "301", "mercury": "199", "venus": "299", "mars": "499", "jupiter": "599", "saturn": "699"}

CITIES = {
    "boston": (42.3584, -71.0598),
    "los_angeles": (34.0522, -118.2437),
    "london": (51.5085, -0.1257),
    "sydney": (-33.8688, 151.2093),
    "reykjavik": (64.1355, -21.8954),
    "singapore": (1.2897, 103.8501),
}

# Dates across the years the app will be used, with four times of day each.
POSITION_DATES = ["2024-03-20", "2025-08-12", "2026-11-25", "2027-06-21", "2028-12-31", "2030-05-15"]
POSITION_HOURS = [0, 6, 12, 18]

# Rise/set windows: 30 hours from local noon, elevation every 5 minutes.
RISE_CITIES = ["boston", "london", "sydney", "reykjavik"]
RISE_DATES = ["2026-11-25", "2027-06-21", "2028-12-31"]
STEP_MIN = 5
WINDOW_H = 30

HORIZONS = "https://ssd.jpl.nasa.gov/api/horizons.api"
USNO = "https://aa.usno.navy.mil/api/rstt/oneday"


def jd(dt: datetime) -> float:
    return dt.timestamp() / 86400 + 2440587.5


def get(url: str, params: dict) -> str:
    query = urllib.parse.urlencode(params, quote_via=urllib.parse.quote)
    req = urllib.request.Request(f"{url}?{query}", headers={"User-Agent": "sky-accuracy-test/1.0"})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read().decode()
        except Exception as e:  # noqa: BLE001
            if attempt == 3:
                raise
            print("  retry:", e)
            time.sleep(3 + attempt * 3)
    raise RuntimeError("unreachable")


def horizons(body: str, lat: float, lon: float, extra: dict) -> list[list[str]]:
    params = {
        "format": "text",
        "COMMAND": f"'{BODIES[body]}'",
        "OBJ_DATA": "'NO'",
        "MAKE_EPHEM": "'YES'",
        "EPHEM_TYPE": "'OBSERVER'",
        "CENTER": "'coord@399'",
        "COORD_TYPE": "'GEODETIC'",
        "SITE_COORD": f"'{lon},{lat},0'",
        "QUANTITIES": "'2,4'",
        "APPARENT": "'AIRLESS'",
        "ANG_FORMAT": "'DEG'",
        "CSV_FORMAT": "'YES'",
        "TIME_TYPE": "'UT'",
        "CAL_FORMAT": "'JD'",
        "EXTRA_PREC": "'YES'",
    }
    params.update(extra)
    text = get(HORIZONS, params)
    if "$$SOE" not in text:
        raise RuntimeError(f"Horizons gave no ephemeris for {body}:\n{text[:1500]}")
    rows = text.split("$$SOE", 1)[1].split("$$EOE", 1)[0].strip().splitlines()
    return [[c.strip() for c in row.split(",")] for row in rows]


def fetch_positions() -> None:
    out = []
    tlist = []
    for day in POSITION_DATES:
        for h in POSITION_HOURS:
            dt = datetime.fromisoformat(day).replace(hour=h, tzinfo=timezone.utc)
            tlist.append(f"{jd(dt):.6f}")
    for city, (lat, lon) in CITIES.items():
        for body in BODIES:
            print("positions", city, body)
            rows = horizons(body, lat, lon, {"TLIST": " ".join(f"'{t}'" for t in tlist), "TLIST_TYPE": "'JD'"})
            for r in rows:
                out.append({
                    "city": city, "lat": lat, "lon": lon, "body": body, "jd": float(r[0]),
                    "ra": float(r[3]), "dec": float(r[4]), "az": float(r[5]), "el": float(r[6]),
                })
            time.sleep(0.4)
    (OUT / "positions.json").write_text(json.dumps(out, indent=0))
    print(len(out), "positions")


def fetch_windows() -> None:
    out = []
    for city in RISE_CITIES:
        lat, lon = CITIES[city]
        for day in RISE_DATES:
            noon = datetime.fromisoformat(day).replace(hour=12, tzinfo=timezone.utc) - timedelta(hours=lon / 15)
            noon = noon.replace(minute=(noon.minute // STEP_MIN) * STEP_MIN, second=0, microsecond=0)
            stop = noon + timedelta(hours=WINDOW_H)
            for body in BODIES:
                print("window", city, day, body)
                rows = horizons(body, lat, lon, {
                    "START_TIME": f"'JD {jd(noon):.6f}'",
                    "STOP_TIME": f"'JD {jd(stop):.6f}'",
                    "STEP_SIZE": f"'{STEP_MIN} m'",
                })
                out.append({
                    "city": city, "lat": lat, "lon": lon, "body": body, "date": day,
                    "jd": [float(r[0]) for r in rows], "el": [float(r[6]) for r in rows],
                })
                time.sleep(0.4)
    (OUT / "windows.json").write_text(json.dumps(out))
    print(len(out), "windows")


def fetch_usno() -> None:
    out = []
    for city in RISE_CITIES:
        lat, lon = CITIES[city]
        for day in RISE_DATES:
            print("usno", city, day)
            text = get(USNO, {"date": day, "coords": f"{lat},{lon}", "tz": "0"})
            out.append({"city": city, "lat": lat, "lon": lon, "date": day, "answer": json.loads(text)})
            time.sleep(0.6)
    (OUT / "usno.json").write_text(json.dumps(out, indent=1))
    print(len(out), "usno days")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    import sys
    parts = sys.argv[1:] or ["positions", "windows", "usno"]
    if "usno" in parts:
        try:
            fetch_usno()
        except Exception as e:  # noqa: BLE001
            print("USNO failed:", e)
    if "positions" in parts:
        fetch_positions()
    if "windows" in parts:
        fetch_windows()
