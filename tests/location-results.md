# Location error test results

Made by tools/test_location.ts.

## A wrong location: how much does the answer change?

8 cities (Boston, Los Angeles, Denver, London, Tokyo, Singapore, Sydney, Cape Town), 163 afternoons (every 9 days, Dec 2026 to
Dec 2030), the Moon and five planets. The bar plans tonight for the city; the person stands 50, 100 or 200 km north,
east, south or west of it. Rise/set: minutes between what the bar says and the truth there. Pointing: where the
bar says to look at its best time against where the body really is then (degrees; a fist at arm's length is ~10).

| Error | Rise/set median | 95% | max | Dusk max | Height max | Direction max | Visible yes/no flips | Compass word changes | Fists change | Shown time off by >5 min |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 10 km | 0.4 min | 0.6 min | 0.7 min | 0.7 min | 0.09 deg | 0.15 deg | 0.0% | 0.1% | 0.5% | 0.0% |
| 50 km | 1.8 min | 2.9 min | 3.4 min | 3.6 min | 0.46 deg | 0.73 deg | 0.1% | 0.7% | 2.7% | 0.0% |
| 100 km | 3.6 min | 5.8 min | 7.0 min | 7.4 min | 0.92 deg | 1.48 deg | 0.2% | 1.3% | 5.3% | 0.9% |
| 200 km | 7.2 min | 11.5 min | 14.5 min | 15.3 min | 1.83 deg | 4.29 deg | 0.5% | 2.5% | 10.5% | 40.6% |

"Visible yes/no flips": a body counted as worth looking at tonight in one place and not
in the other; these are bodies right at the edge (8 degrees above the horizon for 15 minutes in the dark).

## Rough mode: the bar's time-zone city instead of the town

With no town set, the app could fall back on the city the bar's time zone is named after (the bar has 115).
Real towns and the time-zone city their owner would pick:

| Town | Time-zone city | Distance | Rise/set median | 95% | max | Height max | Direction max | Visible flips | Compass changes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Worcester, MA | Boston | 62 km | 3.0 min | 3.4 min | 3.5 min | 0.6 deg | 0.8 deg | 0.2% | 1.0% |
| Dallas | Houston | 363 km | 5.0 min | 13.0 min | 15.3 min | 3.3 deg | 3.2 deg | 1.0% | 2.4% |
| Glasgow | London | 555 km | 17.6 min | 42.7 min | 56.0 min | 5.0 deg | 6.0 deg | 4.0% | 5.1% |
| Toronto | New York | 555 km | 21.0 min | 32.0 min | 35.7 min | 5.1 deg | 6.3 deg | 2.9% | 5.6% |
| Melbourne | Sydney | 713 km | 26.7 min | 36.7 min | 39.5 min | 6.5 deg | 7.5 deg | 1.7% | 7.7% |
| Seattle | Los Angeles | 1545 km | 22.9 min | 58.8 min | 75.2 min | 14.1 deg | 14.1 deg | 8.7% | 7.7% |
| Miami | New York | 1757 km | 28.8 min | 65.0 min | 74.8 min | 15.9 deg | 16.4 deg | 5.4% | 25.5% |

## One night side by side

Springfield, Massachusetts, with the bar set to Boston (127 km away), Thursday 26 November 2026 from 3 pm. What
the screen would say, and what is true in Springfield:

| Body | Bar (Boston) | Truth in Springfield |
| --- | --- | --- |
| Dark from | 16:45 | 16:50 |
| moon | 2:15: south, 7 fists up (73.5 deg, az 179.8); rises 18:05 | 2:15: south, 7 fists up (73.7 deg, az 174.8); rises 18:15 |
| mercury | not tonight | not tonight |
| venus | 6:20: southeast, 3 fists up (26.9 deg, az 135.0); rises 3:30 | 6:20: southeast, 3 fists up (26.3 deg, az 133.5); rises 3:35 |
| mars | 5:35: south, 6 fists up (61.0 deg, az 181.5); rises 22:40 | 5:35: south, 6 fists up (61.2 deg, az 178.4); rises 22:45 |
| jupiter | 5:15: south, 6 fists up (61.0 deg, az 180.1); rises 22:25 | 5:15: south, 6 fists up (61.2 deg, az 177.0); rises 22:30 |
| saturn | 19:55: south, 5 fists up (48.5 deg, az 180.5); sets 2:00 | 19:55: south, 5 fists up (48.7 deg, az 178.2); sets 2:05 |
