# Backyard Sky: the gate

The worry: the bar has no GPS, so can the app know enough about where you are to say anything useful about
tonight's sky? Checked on Nov 25, 2026 with the emulator, the primary docs and NASA JPL Horizons.

## Verdict: PASS

A town picked once in the bar's web page is far more precise than naked-eye viewing needs. The bar stores the town
centre to 5 decimals (about 1 m). Standing 10 km from that centre moves every time the app shows by under 1 minute
and every direction by under 0.2 degrees, against a fist at arm's length of about 10 degrees. The sky maths
matches JPL Horizons within 7 arcminutes, a quarter of the Moon's width. The app is worth building.

## 1. Location: what the app actually reads

- **The setting exists and is documented.** developer.busy.app lists the `geolocation` field type ("Geographic
  coordinates"); its schema gives `mode` (`auto` or `fixed`), `name`, and `lat`/`lon` in fixed mode only. The docs
  say location "can only be changed in the web interface".
- **Tested in the emulator, firmware 1.4.1 and 1.3.1** (probe app, `loadValues()`):
  - Default, auto mode: `{"mode":"auto","name":"Auto"}`. **No coordinates.** Auto mode is not usable offline.
  - A town set: `{"mode":"fixed","name":"Boston, Massachusetts, United States","lat":42.35843,"lon":-71.05977}`.
    Plain numbers, full precision, identical on both firmwares.
- **How a person sets it:** in the web page's Apps tab, turn off "Auto-detect location" and type a town in
  "Search city". The search is BUSY's own geocoder (`apps-api.busy.app/weather/v1/locations`). It returns town
  centres to 5 decimals and knows small towns (tried: Bozeman MT, Marbury AL, six Springfields). When the switch is
  turned off, the page pre-fills the city of the bar's time zone ("Based on your time zone").
- **Time zone, the fallback.** The bar keeps a time zone chosen from 115 named cities (e.g. "Los Angeles", offset
  "-08:00", DST applied). In the app, `new Date().getTimezoneOffset()` gave 480 and local `getHours()` were right,
  and `device.TimeGet()` gave `2026-11-25T21:19:26-08:00`. `device.TimeTimezoneGet()` also answered with the
  city name, but the docs' list of endpoints an app may call has only `time`, not `time/timezone`. The app must
  not depend on it: try it, and fall back to the offset alone if the bar refuses.

## 2. Accuracy of the sky maths

`src/sky/astro.ts`: Paul Schlyter's published low-precision method (orbital elements of the date, 12 lunar
longitude terms, Jupiter-Saturn terms), topocentric for the Moon. `tools/test_accuracy.ts` compares it with NASA
JPL Horizons (`tools/fetch_reference.py`; answers kept in `tests/reference/`). Full results:
`tests/accuracy-results.md`. The US Naval Observatory's API refused connections from here, so Horizons is the
only reference.

**Positions:** 6 cities (Boston, Los Angeles, London, Sydney, Reykjavik, Singapore) x 24 moments, 2024 to 2030.

| Body | Worst error on the sky | Worst altitude error |
| --- | --- | --- |
| Sun | 0.5 arcmin | 0.01 deg |
| Moon | 6.7 arcmin | 0.10 deg |
| Mercury, Venus, Mars, Jupiter | 0.6 to 0.8 arcmin | 0.015 deg |
| Saturn | 1.6 arcmin | 0.03 deg |

**Rise and set times:** 4 cities x 3 nights x 7 bodies, 212 events, through the interpolated code path the bar
runs. Worst errors: planets and Sun 0.16 minutes (10 seconds), Moon 0.9 minutes. No event missed or invented.

## 3. What a wrong location changes

`tools/test_location.ts`: 8 cities on four continents, an afternoon every 9 days from Dec 2026 to Dec 2030 (163
nights), the Moon and five planets. The bar plans tonight for the city; the person stands 10 to 200 km north,
east, south or west of it. Full results: `tests/location-results.md`.

| Person stands | Rise/set times off by (95% / worst) | Direction off by (worst) | Height off by (worst) | Compass word differs | Fist count differs |
| --- | --- | --- | --- | --- | --- |
| 10 km away | 0.6 / 0.7 min | 0.15 deg | 0.09 deg | 0.1% | 0.5% |
| 50 km | 2.9 / 3.4 min | 0.7 deg | 0.5 deg | 0.7% | 2.8% |
| 100 km | 5.8 / 7.0 min | 1.5 deg | 0.9 deg | 1.3% | 5.3% |
| 200 km | 11.5 / 14.5 min | 4.3 deg | 1.8 deg | 2.4% | 10.6% |

Where the word or fist count differs, the body sits right on the boundary between two words, so both are right.
Whether a body is worth looking at tonight at all flipped in 0.1% (50 km) to 0.5% (200 km) of cases, all of them
bodies just at the cut-off (8 degrees up for 15 minutes in the dark).

**Example:** Springfield MA with the bar set to Boston (127 km), the night of Nov 26, 2026. Every body gets the same
compass word and fist count in both places. Times differ by 5 to 10 minutes (Moon rises 6:05 pm vs 6:15 pm).

**The claim holds: a town-level location is plenty.** Even 200 km off, everything stays within a quarter of an
hour and half a fist.

## 4. With no town set: rough mode from the time zone

| Town | Bar's time-zone city | Distance | Times off (worst) | Direction off (worst) |
| --- | --- | --- | --- | --- |
| Worcester MA | Boston | 62 km | 3.5 min | 0.8 deg |
| Dallas | Houston | 363 km | 15 min | 3.2 deg |
| Glasgow, Toronto, Melbourne | London, New York, Sydney | 555 to 713 km | 36 to 56 min | 6 to 7.5 deg |
| Seattle, Miami | Los Angeles, New York | 1,545 to 1,757 km | 75 min | 14 to 16 deg |

Rough mode still tells you what is up tonight and roughly where. Its times can be an hour off, though. So the app
shows the guess and says so: with no town set, a short note at each launch names the time-zone city as a guess and
says where to set the town, the Tonight card says "Guess", and a Set town card at the end of the list gives the web
page's address. If only the offset can be read (no time-zone name), the app shows only the Set town card, with no
guess.

## Evidence files

- `src/sky/astro.ts`, `src/sky/track.ts`, `src/sky/tonight.ts`, `src/sky/words.ts`: the maths and the planner
- `tools/fetch_reference.py`, `tests/reference/`: JPL Horizons answers
- `tools/test_accuracy.ts` -> `tests/accuracy-results.md`
- `tools/test_location.ts` -> `tests/location-results.md`
- Run the tests with the emulator's Node: `"$HOME/Applications/BUSY Bar Emulator.app/Contents/Resources/node/bin/node" tools/test_accuracy.ts`

## After the gate

The app was built on this foundation (see the [README](README.md)). The planner was later made faster (one pass
over the night, positions sampled every 2 hours for the Moon and 4 for the rest); the accuracy test was run again on
that code and gave the same results.
