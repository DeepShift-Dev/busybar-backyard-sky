// How much does a wrong location change what the app tells a person?
//
//   "$HOME/Applications/BUSY Bar Emulator.app/Contents/Resources/node/bin/node" tools/test_location.ts
//
// For 8 cities and an afternoon every 9 days from Dec 2026 to Dec 2030, the app's plan for tonight is made for the
// city and for places 50, 100 and 200 km north, east, south and west of it, as if the person lived there but the
// bar had the city. Also for real towns whose bar would fall back on its time-zone city (rough mode).
// With --write (npm run results) it prints every table and rewrites tests/location-results.md; otherwise it only runs.

import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { type Place, rev } from "../src/sky/astro.ts";
import { HOUR, MINUTE } from "../src/sky/units.ts";
import { type Plan, plan } from "../src/sky/tonight.ts";
import { COMPASS, compassIndex, fists, roundTo5 } from "../src/sky/words.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

const CITIES: Record<string, Place> = {
  Boston: { lat: 42.3584, lon: -71.0598 },
  "Los Angeles": { lat: 34.0522, lon: -118.2437 },
  Denver: { lat: 39.7392, lon: -104.9903 },
  London: { lat: 51.5085, lon: -0.1257 },
  Tokyo: { lat: 35.6895, lon: 139.6917 },
  Singapore: { lat: 1.2897, lon: 103.8501 },
  Sydney: { lat: -33.8688, lon: 151.2093 },
  "Cape Town": { lat: -33.9258, lon: 18.4232 },
};
// Rough local time for each city, enough to pick an afternoon: hours from UTC.
const UTC_OFFSET: Record<string, number> = {
  Boston: -5, "Los Angeles": -8, Denver: -7, London: 0, Tokyo: 9, Singapore: 8, Sydney: 10, "Cape Town": 2,
};

function moved(p: Place, km: number, bearing: number): Place {
  const b = (bearing * Math.PI) / 180;
  const dLat = (km * Math.cos(b)) / 111.2;
  const dLon = (km * Math.sin(b)) / (111.2 * Math.cos((p.lat * Math.PI) / 180));
  return { lat: p.lat + dLat, lon: p.lon + dLon };
}

function stats(xs: number[]) {
  const s = xs.map(Math.abs).sort((a, b) => a - b);
  if (s.length === 0) return { n: 0, median: 0, p95: 0, max: 0 };
  const at = (q: number) => s[Math.min(s.length - 1, Math.floor(q * (s.length - 1) + 0.5))];
  return { n: s.length, median: at(0.5), p95: at(0.95), max: s[s.length - 1] };
}

type Tally = {
  rise: number[];
  alt: number[];
  az: number[];
  dusk: number[];
  bodies: number;
  visibleFlip: number;
  compassChanged: number;
  fistsChanged: number;
  pointings: number;
  timeChanged: number;
  times: number;
};
const newTally = (): Tally => ({
  rise: [], alt: [], az: [], dusk: [], bodies: 0, visibleFlip: 0, compassChanged: 0, fistsChanged: 0, pointings: 0, timeChanged: 0, times: 0,
});

/** Compares the plan for where the person is (truth) with the plan the bar makes for where it thinks it is. */
function compare(truth: Plan, bar: Plan, t: Tally): void {
  if (truth.night.kind === "dark" && bar.night.kind === "dark" && !truth.night.started) {
    t.dusk.push((bar.night.from - truth.night.from) / MINUTE);
  }
  for (let i = 0; i < truth.sightings.length; i++) {
    const a = truth.sightings[i];
    const b = bar.sightings[i];
    t.bodies++;
    if (a.up !== b.up) t.visibleFlip++;
    if (!a.up || !b.up) continue;
    // Where the bar says to look at its best time, against where the body really is then, from where the person is.
    const really = truth.track.seen(a.body, b.best, truth.place);
    const said = b.bestSeen;
    t.alt.push(said.alt - really.alt);
    let dz = said.az - really.az;
    dz = rev(dz + 180) - 180;
    t.az.push(dz * Math.cos((really.alt * Math.PI) / 180));
    t.pointings++;
    if (compassIndex(said.az) !== compassIndex(really.az)) t.compassChanged++;
    if (fists(said.alt) !== fists(really.alt)) t.fistsChanged++;
    for (const k of ["rise", "set"] as const) {
      const x = a[k];
      const y = b[k];
      if (x === null || y === null) continue;
      t.rise.push((y - x) / MINUTE);
      t.times++;
      if (Math.abs(roundTo5(y) - roundTo5(x)) > 5 * MINUTE) t.timeChanged++;
    }
  }
}

/** Only `npm run results` (--write) prints every table and rewrites the results file; a test run leaves it alone. */
const WRITE = process.argv.includes("--write");
const lines: string[] = [];
const out = (s = "") => {
  lines.push(s);
  if (WRITE || s.startsWith("FAIL")) console.log(s);
};

const dates: number[] = [];
for (let t = Date.UTC(2026, 11, 1); t < Date.UTC(2030, 11, 1); t += 9 * 24 * HOUR) dates.push(t);

out("## A wrong location: how much does the answer change?");
out();
out(`${Object.keys(CITIES).length} cities (${Object.keys(CITIES).join(", ")}), ${dates.length} afternoons (every 9 days, Dec 2026 to`);
out("Dec 2030), the Moon and five planets. The bar plans tonight for the city; the person stands 50, 100 or 200 km north,");
out("east, south or west of it. Rise/set: minutes between what the bar says and the truth there. Pointing: where the");
out("bar says to look at its best time against where the body really is then (degrees; a fist at arm's length is ~10).");
out();
out("| Error | Rise/set median | 95% | max | Dusk max | Height max | Direction max | Visible yes/no flips | Compass word changes | Fists change | Shown time off by >5 min |");
out("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");

const t0 = Date.now();
for (const km of [10, 50, 100, 200]) {
  const t = newTally();
  for (const [name, city] of Object.entries(CITIES)) {
    for (const day of dates) {
      const now = day + (15 - UTC_OFFSET[name]) * HOUR;
      const bar = plan(city, now);
      for (const bearing of [0, 90, 180, 270]) compare(plan(moved(city, km, bearing), now), bar, t);
    }
  }
  const r = stats(t.rise);
  const pct = (x: number, n: number) => `${((100 * x) / Math.max(1, n)).toFixed(1)}%`;
  out(
    `| ${km} km | ${r.median.toFixed(1)} min | ${r.p95.toFixed(1)} min | ${r.max.toFixed(1)} min | ${stats(t.dusk).max.toFixed(1)} min | ` +
      `${stats(t.alt).max.toFixed(2)} deg | ${stats(t.az).max.toFixed(2)} deg | ${pct(t.visibleFlip, t.bodies)} | ` +
      `${pct(t.compassChanged, t.pointings)} | ${pct(t.fistsChanged, t.pointings)} | ${pct(t.timeChanged, t.times)} |`,
  );
}
out();
console.log(`(${((Date.now() - t0) / 1000).toFixed(0)} s)`);
out('"Visible yes/no flips": a body counted as worth looking at tonight in one place and not');
out("in the other; these are bodies right at the edge (8 degrees above the horizon for 15 minutes in the dark).");

// ---- Rough mode: the bar's time-zone city instead of the town
out();
out("## Rough mode: the bar's time-zone city instead of the town");
out();
out("With no town set, the app could fall back on the city the bar's time zone is named after (the bar has 115).");
out("Real towns and the time-zone city their owner would pick:");
out();
out("| Town | Time-zone city | Distance | Rise/set median | 95% | max | Height max | Direction max | Visible flips | Compass changes |");
out("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
const ROUGH: [string, Place, string, Place, number][] = [
  ["Worcester, MA", { lat: 42.2626, lon: -71.8023 }, "Boston", CITIES.Boston, -5],
  ["Dallas", { lat: 32.7831, lon: -96.8067 }, "Houston", { lat: 29.7633, lon: -95.3633 }, -6],
  ["Glasgow", { lat: 55.8652, lon: -4.2576 }, "London", CITIES.London, 0],
  ["Toronto", { lat: 43.7001, lon: -79.4163 }, "New York", { lat: 40.7143, lon: -74.006 }, -5],
  ["Melbourne", { lat: -37.814, lon: 144.9633 }, "Sydney", CITIES.Sydney, 10],
  ["Seattle", { lat: 47.6062, lon: -122.3321 }, "Los Angeles", CITIES["Los Angeles"], -8],
  ["Miami", { lat: 25.7743, lon: -80.1937 }, "New York", { lat: 40.7143, lon: -74.006 }, -5],
];
for (const [town, at, tzName, tzCity, offset] of ROUGH) {
  const t = newTally();
  for (const day of dates) {
    const now = day + (15 - offset) * HOUR;
    compare(plan(at, now), plan(tzCity, now), t);
  }
  const km = distanceKm(at, tzCity);
  const r = stats(t.rise);
  const pct = (x: number, n: number) => `${((100 * x) / Math.max(1, n)).toFixed(1)}%`;
  out(
    `| ${town} | ${tzName} | ${km.toFixed(0)} km | ${r.median.toFixed(1)} min | ${r.p95.toFixed(1)} min | ${r.max.toFixed(1)} min | ` +
      `${stats(t.alt).max.toFixed(1)} deg | ${stats(t.az).max.toFixed(1)} deg | ${pct(t.visibleFlip, t.bodies)} | ${pct(t.compassChanged, t.pointings)} |`,
  );
}

// ---- One night, side by side
out();
out("## One night side by side");
out();
out("Springfield, Massachusetts, with the bar set to Boston (127 km away), Thursday 26 November 2026 from 3 pm. What");
out("the screen would say, and what is true in Springfield:");
out();
const springfield = { lat: 42.1015, lon: -72.5898 };
const now = Date.UTC(2026, 10, 26, 20);
const bar = plan(CITIES.Boston, now);
const truth = plan(springfield, now);
const hhmm = (ms: number) => {
  const d = new Date(roundTo5(ms) - 5 * HOUR);
  return `${d.getUTCHours()}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
};
out("| Body | Bar (Boston) | Truth in Springfield |");
out("| --- | --- | --- |");
out(`| Dark from | ${hhmm(bar.night.from)} | ${hhmm(truth.night.from)} |`);
for (let i = 0; i < bar.sightings.length; i++) {
  const b = bar.sightings[i];
  const a = truth.sightings[i];
  const say = (s: typeof b, p: Plan) => {
    if (!s.up) return "not tonight";
    const where = p === bar ? s.bestSeen : truth.track.seen(s.body, b.best, truth.place);
    const ev = [s.rise !== null ? `rises ${hhmm(s.rise)}` : "", s.set !== null ? `sets ${hhmm(s.set)}` : ""].filter(Boolean).join(", ");
    return `${hhmm(b.best)}: ${COMPASS[compassIndex(where.az)]}, ${fists(where.alt)} fists up (${where.alt.toFixed(1)} deg, az ${where.az.toFixed(1)})${ev ? "; " + ev : ""}`;
  };
  out(`| ${b.body} | ${say(b, bar)} | ${say(a, truth)} |`);
}

function distanceKm(a: Place, b: Place): number {
  const r = Math.PI / 180;
  const c = Math.sin(a.lat * r) * Math.sin(b.lat * r) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.cos((a.lon - b.lon) * r);
  return 6371 * Math.acos(Math.min(1, c));
}

if (WRITE) writeFileSync(`${ROOT}tests/location-results.md`, `# Location error test results\n\nMade by tools/test_location.ts.\n\n${lines.join("\n")}\n`);
console.log("location: study run");
