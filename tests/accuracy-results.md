# Accuracy test results

Made by tools/test_accuracy.ts.

## Positions against JPL Horizons

6 cities (Boston, Los Angeles, London, Sydney, Reykjavik, Singapore), 24 moments from 2024 to 2030, seen from the
city (topocentric). Sky angle in arcminutes (60 arcmin = 1 degree; the full Moon is 31 arcmin wide); altitude and
azimuth in degrees (azimuth error scaled by cos(altitude), the real angle on the sky).

| Body | n | Sky angle median | 95% | max | Altitude max | Azimuth max |
| --- | --- | --- | --- | --- | --- | --- |
| sun | 144 | 0.25' | 0.48' | 0.48' | 0.007 deg | 0.007 deg |
| moon | 144 | 0.84' | 6.41' | 6.66' | 0.102 deg | 0.104 deg |
| mercury | 144 | 0.18' | 0.63' | 0.64' | 0.009 deg | 0.009 deg |
| venus | 144 | 0.46' | 0.63' | 0.64' | 0.010 deg | 0.010 deg |
| mars | 144 | 0.51' | 0.69' | 0.70' | 0.012 deg | 0.013 deg |
| jupiter | 144 | 0.59' | 0.81' | 0.81' | 0.015 deg | 0.015 deg |
| saturn | 144 | 0.36' | 1.61' | 1.61' | 0.025 deg | 0.026 deg |

## Rising and setting times against JPL Horizons

4 cities (Boston, London, Sydney, Reykjavik) x 3 nights (2026-11-25, 2027-06-21, 2028-12-31), 30 hours from local
noon each. Horizons' elevation every 5 minutes, interpolated to the app's horizon; the app's times come from its
interpolated Track, the code the bar runs. Differences in minutes.

| Body | events | median | 95% | max | missed | extra |
| --- | --- | --- | --- | --- | --- | --- |
| sun | 31 | 0.02 | 0.05 | 0.08 | 0 | 0 |
| moon | 25 | 0.09 | 0.73 | 0.87 | 0 | 0 |
| mercury | 31 | 0.03 | 0.04 | 0.06 | 0 | 0 |
| venus | 33 | 0.02 | 0.05 | 0.08 | 0 | 0 |
| mars | 27 | 0.01 | 0.03 | 0.05 | 0 | 0 |
| jupiter | 30 | 0.01 | 0.04 | 0.05 | 0 | 0 |
| saturn | 35 | 0.01 | 0.13 | 0.16 | 0 | 0 |

<details><summary>Every event</summary>

```
boston 2026-11-25 sun set  2026-11-25T21:15Z  +0.03 min
boston 2026-11-25 sun rise 2026-11-26T11:48Z  +0.02 min
boston 2026-11-25 sun set  2026-11-26T21:14Z  +0.03 min
boston 2027-06-21 sun set  2027-06-22T00:24Z  +0.02 min
boston 2027-06-21 sun rise 2027-06-22T09:07Z  +0.04 min
boston 2028-12-31 sun set  2028-12-31T21:21Z  +0.01 min
boston 2028-12-31 sun rise 2029-01-01T12:13Z  +0.00 min
boston 2028-12-31 sun set  2029-01-01T21:22Z  +0.01 min
london 2026-11-25 sun set  2026-11-25T15:59Z  +0.03 min
london 2026-11-25 sun rise 2026-11-26T07:36Z  +0.01 min
london 2026-11-25 sun set  2026-11-26T15:58Z  +0.04 min
london 2027-06-21 sun set  2027-06-21T20:21Z  +0.01 min
london 2027-06-21 sun rise 2027-06-22T03:43Z  +0.05 min
london 2028-12-31 sun set  2028-12-31T16:01Z  +0.01 min
london 2028-12-31 sun rise 2029-01-01T08:06Z  -0.00 min
london 2028-12-31 sun set  2029-01-01T16:02Z  +0.02 min
sydney 2026-11-25 sun set  2026-11-25T08:45Z  +0.02 min
sydney 2026-11-25 sun rise 2026-11-25T18:38Z  +0.03 min
sydney 2027-06-21 sun set  2027-06-21T06:53Z  +0.04 min
sydney 2027-06-21 sun rise 2027-06-21T21:00Z  +0.02 min
sydney 2027-06-21 sun set  2027-06-22T06:53Z  +0.04 min
sydney 2028-12-31 sun set  2028-12-31T09:09Z  +0.00 min
sydney 2028-12-31 sun rise 2028-12-31T18:47Z  +0.01 min
reykjavik 2026-11-25 sun set  2026-11-25T16:00Z  +0.04 min
reykjavik 2026-11-25 sun rise 2026-11-26T10:31Z  +0.00 min
reykjavik 2026-11-25 sun set  2026-11-26T15:58Z  +0.05 min
reykjavik 2027-06-21 sun set  2027-06-22T00:03Z  -0.04 min
reykjavik 2027-06-21 sun rise 2027-06-22T02:55Z  +0.08 min
reykjavik 2028-12-31 sun set  2028-12-31T15:42Z  +0.03 min
reykjavik 2028-12-31 sun rise 2029-01-01T11:18Z  -0.01 min
reykjavik 2028-12-31 sun set  2029-01-01T15:44Z  +0.02 min
boston 2026-11-25 moon rise 2026-11-25T21:55Z  -0.68 min
boston 2026-11-25 moon set  2026-11-26T14:23Z  -0.20 min
boston 2027-06-21 moon rise 2027-06-22T02:28Z  -0.02 min
boston 2027-06-21 moon set  2027-06-22T12:17Z  +0.04 min
boston 2028-12-31 moon rise 2028-12-31T21:28Z  -0.05 min
boston 2028-12-31 moon set  2029-01-01T12:53Z  +0.14 min
london 2026-11-25 moon rise 2026-11-25T16:07Z  -0.73 min
london 2026-11-25 moon set  2026-11-26T10:19Z  -0.07 min
london 2026-11-25 moon rise 2026-11-26T17:16Z  -0.87 min
london 2027-06-21 moon rise 2027-06-21T22:12Z  -0.01 min
london 2027-06-21 moon set  2027-06-22T06:50Z  +0.06 min
london 2028-12-31 moon rise 2028-12-31T15:50Z  -0.07 min
london 2028-12-31 moon set  2029-01-01T08:37Z  +0.16 min
london 2028-12-31 moon rise 2029-01-01T17:09Z  -0.09 min
sydney 2026-11-25 moon rise 2026-11-25T09:48Z  -0.40 min
sydney 2026-11-25 moon set  2026-11-25T19:29Z  -0.61 min
sydney 2027-06-21 moon rise 2027-06-21T08:44Z  +0.06 min
sydney 2027-06-21 moon set  2027-06-21T23:13Z  +0.01 min
sydney 2028-12-31 moon rise 2028-12-31T08:50Z  -0.01 min
sydney 2028-12-31 moon set  2028-12-31T18:56Z  -0.02 min
reykjavik 2027-06-21 moon rise 2027-06-22T01:09Z  -0.08 min
reykjavik 2027-06-21 moon set  2027-06-22T06:57Z  +0.14 min
reykjavik 2028-12-31 moon rise 2028-12-31T15:15Z  -0.20 min
reykjavik 2028-12-31 moon set  2029-01-01T11:42Z  +0.34 min
reykjavik 2028-12-31 moon rise 2029-01-01T17:09Z  -0.28 min
boston 2026-11-25 mercury set  2026-11-25T20:26Z  +0.03 min
boston 2026-11-25 mercury rise 2026-11-26T10:09Z  +0.04 min
boston 2026-11-25 mercury set  2026-11-26T20:25Z  +0.03 min
boston 2027-06-21 mercury set  2027-06-22T00:14Z  +0.01 min
boston 2027-06-21 mercury rise 2027-06-22T09:32Z  +0.03 min
boston 2028-12-31 mercury set  2028-12-31T22:52Z  +0.01 min
boston 2028-12-31 mercury rise 2029-01-01T13:29Z  -0.01 min
london 2026-11-25 mercury set  2026-11-25T15:22Z  +0.03 min
london 2026-11-25 mercury rise 2026-11-26T05:46Z  +0.04 min
london 2026-11-25 mercury set  2026-11-26T15:21Z  +0.03 min
london 2027-06-21 mercury set  2027-06-21T20:03Z  +0.01 min
london 2027-06-21 mercury rise 2027-06-22T04:18Z  +0.04 min
london 2028-12-31 mercury set  2028-12-31T17:35Z  +0.01 min
london 2028-12-31 mercury rise 2029-01-01T09:18Z  -0.01 min
london 2028-12-31 mercury set  2029-01-01T17:37Z  +0.01 min
sydney 2026-11-25 mercury set  2026-11-25T07:09Z  +0.03 min
sydney 2026-11-25 mercury rise 2026-11-25T17:45Z  +0.03 min
sydney 2026-11-25 mercury set  2026-11-26T07:11Z  +0.03 min
sydney 2027-06-21 mercury set  2027-06-21T07:17Z  +0.03 min
sydney 2027-06-21 mercury rise 2027-06-21T20:59Z  +0.02 min
sydney 2027-06-21 mercury set  2027-06-22T07:11Z  +0.03 min
sydney 2028-12-31 mercury set  2028-12-31T10:26Z  -0.01 min
sydney 2028-12-31 mercury rise 2028-12-31T20:19Z  +0.00 min
reykjavik 2026-11-25 mercury set  2026-11-25T16:00Z  +0.02 min
reykjavik 2026-11-25 mercury rise 2026-11-26T08:04Z  +0.04 min
reykjavik 2026-11-25 mercury set  2026-11-26T15:56Z  +0.03 min
reykjavik 2027-06-21 mercury set  2027-06-21T22:57Z  -0.01 min
reykjavik 2027-06-21 mercury rise 2027-06-22T04:18Z  +0.06 min
reykjavik 2028-12-31 mercury set  2028-12-31T17:31Z  +0.02 min
reykjavik 2028-12-31 mercury rise 2029-01-01T12:13Z  -0.02 min
reykjavik 2028-12-31 mercury set  2029-01-01T17:37Z  +0.02 min
boston 2026-11-25 venus set  2026-11-25T19:29Z  +0.01 min
boston 2026-11-25 venus rise 2026-11-26T08:30Z  +0.01 min
boston 2026-11-25 venus set  2026-11-26T19:27Z  +0.02 min
boston 2027-06-21 venus set  2027-06-21T23:16Z  +0.04 min
boston 2027-06-21 venus rise 2027-06-22T08:14Z  +0.05 min
boston 2028-12-31 venus set  2028-12-31T19:56Z  +0.03 min
boston 2028-12-31 venus rise 2029-01-01T10:48Z  +0.02 min
boston 2028-12-31 venus set  2029-01-01T19:57Z  +0.03 min
london 2026-11-25 venus set  2026-11-25T14:33Z  +0.01 min
london 2026-11-25 venus rise 2026-11-26T03:59Z  +0.01 min
london 2026-11-25 venus set  2026-11-26T14:31Z  +0.02 min
london 2027-06-21 venus set  2027-06-21T19:09Z  +0.04 min
london 2027-06-21 venus rise 2027-06-22T02:53Z  +0.05 min
london 2028-12-31 venus set  2028-12-31T14:36Z  +0.03 min
london 2028-12-31 venus rise 2029-01-01T06:39Z  +0.02 min
london 2028-12-31 venus set  2029-01-01T14:37Z  +0.03 min
sydney 2026-11-25 venus set  2026-11-25T05:40Z  +0.01 min
sydney 2026-11-25 venus rise 2026-11-25T16:44Z  +0.01 min
sydney 2026-11-25 venus set  2026-11-26T05:38Z  +0.01 min
sydney 2027-06-21 venus set  2027-06-21T05:55Z  +0.05 min
sydney 2027-06-21 venus rise 2027-06-21T19:57Z  +0.04 min
sydney 2027-06-21 venus set  2027-06-22T05:56Z  +0.05 min
sydney 2028-12-31 venus set  2028-12-31T07:39Z  +0.02 min
sydney 2028-12-31 venus rise 2028-12-31T17:24Z  +0.03 min
sydney 2028-12-31 venus set  2029-01-01T07:41Z  +0.02 min
reykjavik 2026-11-25 venus set  2026-11-25T15:31Z  +0.02 min
reykjavik 2026-11-25 venus rise 2026-11-26T05:55Z  +0.01 min
reykjavik 2026-11-25 venus set  2026-11-26T15:29Z  +0.02 min
reykjavik 2027-06-21 venus set  2027-06-21T22:29Z  +0.03 min
reykjavik 2027-06-21 venus rise 2027-06-22T02:28Z  +0.08 min
reykjavik 2028-12-31 venus set  2028-12-31T14:20Z  +0.04 min
reykjavik 2028-12-31 venus rise 2029-01-01T09:51Z  +0.01 min
reykjavik 2028-12-31 venus set  2029-01-01T14:20Z  +0.03 min
boston 2026-11-25 mars set  2026-11-25T17:30Z  +0.01 min
boston 2026-11-25 mars rise 2026-11-26T03:41Z  +0.02 min
boston 2026-11-25 mars set  2026-11-26T17:27Z  +0.00 min
boston 2027-06-21 mars set  2027-06-22T04:22Z  +0.01 min
boston 2027-06-21 mars rise 2027-06-22T15:34Z  +0.02 min
boston 2028-12-31 mars rise 2029-01-01T04:14Z  -0.03 min
boston 2028-12-31 mars set  2029-01-01T16:23Z  -0.00 min
london 2026-11-25 mars set  2026-11-25T13:07Z  +0.00 min
london 2026-11-25 mars rise 2026-11-25T22:38Z  +0.03 min
london 2026-11-25 mars set  2026-11-26T13:04Z  +0.01 min
london 2027-06-21 mars set  2027-06-21T23:48Z  +0.01 min
london 2027-06-21 mars rise 2027-06-22T10:42Z  +0.03 min
london 2028-12-31 mars rise 2028-12-31T23:30Z  -0.03 min
london 2028-12-31 mars set  2029-01-01T11:41Z  +0.00 min
sydney 2026-11-25 mars rise 2026-11-25T14:22Z  +0.01 min
sydney 2026-11-25 mars set  2026-11-26T01:12Z  +0.02 min
sydney 2027-06-21 mars set  2027-06-21T12:57Z  +0.02 min
sydney 2027-06-21 mars rise 2027-06-22T01:22Z  +0.01 min
sydney 2028-12-31 mars rise 2028-12-31T13:31Z  -0.01 min
sydney 2028-12-31 mars set  2029-01-01T01:32Z  -0.03 min
reykjavik 2026-11-25 mars set  2026-11-25T15:25Z  -0.00 min
reykjavik 2026-11-25 mars rise 2026-11-25T23:14Z  +0.03 min
reykjavik 2026-11-25 mars set  2026-11-26T15:22Z  -0.01 min
reykjavik 2027-06-21 mars set  2027-06-22T01:35Z  +0.01 min
reykjavik 2027-06-21 mars rise 2027-06-22T11:48Z  +0.03 min
reykjavik 2028-12-31 mars rise 2029-01-01T00:53Z  -0.05 min
reykjavik 2028-12-31 mars set  2029-01-01T13:11Z  +0.01 min
boston 2026-11-25 jupiter set  2026-11-25T17:15Z  -0.01 min
boston 2026-11-25 jupiter rise 2026-11-26T03:26Z  -0.00 min
boston 2026-11-25 jupiter set  2026-11-26T17:11Z  -0.01 min
boston 2027-06-21 jupiter set  2027-06-22T03:26Z  -0.01 min
boston 2027-06-21 jupiter rise 2027-06-22T13:29Z  -0.00 min
boston 2028-12-31 jupiter set  2028-12-31T17:07Z  -0.01 min
boston 2028-12-31 jupiter rise 2029-01-01T06:02Z  -0.04 min
boston 2028-12-31 jupiter set  2029-01-01T17:04Z  -0.01 min
london 2026-11-25 jupiter set  2026-11-25T12:52Z  -0.01 min
london 2026-11-25 jupiter rise 2026-11-25T22:23Z  -0.00 min
london 2026-11-25 jupiter set  2026-11-26T12:48Z  -0.01 min
london 2027-06-21 jupiter set  2027-06-21T23:05Z  -0.01 min
london 2027-06-21 jupiter rise 2027-06-22T08:24Z  -0.00 min
london 2028-12-31 jupiter set  2028-12-31T12:13Z  -0.01 min
london 2028-12-31 jupiter rise 2029-01-01T01:30Z  -0.04 min
london 2028-12-31 jupiter set  2029-01-01T12:09Z  -0.01 min
sydney 2026-11-25 jupiter rise 2026-11-25T14:07Z  -0.01 min
sydney 2026-11-25 jupiter set  2026-11-26T00:57Z  -0.00 min
sydney 2027-06-21 jupiter set  2027-06-21T11:04Z  -0.01 min
sydney 2027-06-21 jupiter rise 2027-06-22T00:17Z  -0.01 min
sydney 2028-12-31 jupiter set  2028-12-31T03:14Z  -0.03 min
sydney 2028-12-31 jupiter rise 2028-12-31T14:21Z  -0.02 min
sydney 2028-12-31 jupiter set  2029-01-01T03:11Z  -0.03 min
reykjavik 2026-11-25 jupiter set  2026-11-25T15:09Z  -0.01 min
reykjavik 2026-11-25 jupiter rise 2026-11-25T23:00Z  -0.00 min
reykjavik 2026-11-25 jupiter set  2026-11-26T15:05Z  -0.01 min
reykjavik 2027-06-21 jupiter set  2027-06-22T01:28Z  -0.01 min
reykjavik 2027-06-21 jupiter rise 2027-06-22T08:55Z  +0.00 min
reykjavik 2028-12-31 jupiter rise 2029-01-01T03:23Z  -0.05 min
reykjavik 2028-12-31 jupiter set  2029-01-01T13:09Z  +0.00 min
boston 2026-11-25 saturn rise 2026-11-25T18:53Z  -0.01 min
boston 2026-11-25 saturn set  2026-11-26T07:03Z  -0.02 min
boston 2026-11-25 saturn rise 2026-11-26T18:49Z  -0.01 min
boston 2027-06-21 saturn set  2027-06-21T18:56Z  -0.12 min
boston 2027-06-21 saturn rise 2027-06-22T05:51Z  -0.05 min
boston 2027-06-21 saturn set  2027-06-22T18:53Z  -0.12 min
boston 2028-12-31 saturn rise 2028-12-31T17:31Z  +0.00 min
boston 2028-12-31 saturn set  2029-01-01T06:54Z  -0.00 min
boston 2028-12-31 saturn rise 2029-01-01T17:27Z  +0.00 min
london 2026-11-25 saturn rise 2026-11-25T14:08Z  -0.01 min
london 2026-11-25 saturn set  2026-11-26T02:22Z  -0.02 min
london 2026-11-25 saturn rise 2026-11-26T14:04Z  -0.01 min
london 2027-06-21 saturn set  2027-06-21T14:25Z  -0.13 min
london 2027-06-21 saturn rise 2027-06-22T00:56Z  -0.03 min
london 2027-06-21 saturn set  2027-06-22T14:21Z  -0.13 min
london 2028-12-31 saturn rise 2028-12-31T12:32Z  +0.00 min
london 2028-12-31 saturn set  2029-01-01T02:26Z  -0.01 min
london 2028-12-31 saturn rise 2029-01-01T12:28Z  +0.00 min
sydney 2026-11-25 saturn rise 2026-11-25T04:12Z  -0.02 min
sydney 2026-11-25 saturn set  2026-11-25T16:11Z  -0.01 min
sydney 2026-11-25 saturn rise 2026-11-26T04:08Z  -0.02 min
sydney 2027-06-21 saturn set  2027-06-21T03:19Z  -0.06 min
sydney 2027-06-21 saturn rise 2027-06-21T15:54Z  -0.10 min
sydney 2027-06-21 saturn set  2027-06-22T03:16Z  -0.06 min
sydney 2028-12-31 saturn rise 2028-12-31T03:53Z  -0.00 min
sydney 2028-12-31 saturn set  2028-12-31T14:58Z  +0.00 min
sydney 2028-12-31 saturn rise 2029-01-01T03:49Z  -0.00 min
reykjavik 2026-11-25 saturn rise 2026-11-25T15:31Z  -0.01 min
reykjavik 2026-11-25 saturn set  2026-11-26T03:53Z  -0.02 min
reykjavik 2026-11-25 saturn rise 2026-11-26T15:27Z  -0.01 min
reykjavik 2027-06-21 saturn set  2027-06-21T16:19Z  -0.16 min
reykjavik 2027-06-21 saturn rise 2027-06-22T01:55Z  +0.00 min
reykjavik 2027-06-21 saturn set  2027-06-22T16:16Z  -0.16 min
reykjavik 2028-12-31 saturn set  2029-01-01T04:32Z  -0.01 min
reykjavik 2028-12-31 saturn rise 2029-01-01T13:16Z  +0.01 min
```

</details>
