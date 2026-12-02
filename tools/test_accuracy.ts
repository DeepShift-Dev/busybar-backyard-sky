// Compares the app's sky maths with NASA JPL Horizons (tests/reference/, fetched by tools/fetch_reference.py).
//
//   "$HOME/Applications/BUSY Bar Emulator.app/Contents/Resources/node/bin/node" tools/test_accuracy.ts
//
// 1. Positions: 6 cities x 7 bodies x 24 moments (2024-2030). Angle between our topocentric RA/Dec and Horizons'
//    apparent RA/Dec, and the error in altitude and azimuth.
// 2. Rising and setting: 4 cities x 3 nights x 7 bodies. Horizons' airless elevation every 5 minutes, interpolated
//    to the same horizon the app uses (34' refraction, upper limb for the Sun and Moon), against the times the app
//    finds through its interpolated Track (the code path the bar runs).
// Exits non-zero if a limit is broken. With --write (npm run results) it also prints every table and rewrites
// tests/accuracy-results.md.

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { type Body, type Place, DEG, equatorial, horizonAltitude, horizontal, separation } from "../src/sky/astro.ts";
import { Track, crossings } from "../src/sky/track.ts";
import { HOUR, MINUTE } from "../src/sky/units.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const BODIES: Body[] = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn"];
const msOf = (jd: number) => (jd - 2440587.5) * 86400000;

type Pos = { city: string; lat: number; lon: number; body: Body; jd: number; ra: number; dec: number; az: number; el: number };
type Win = { city: string; lat: number; lon: number; body: Body; date: string; jd: number[]; el: number[] };

const positions: Pos[] = JSON.parse(readFileSync(`${ROOT}tests/reference/positions.json`, "utf8"));
const windows: Win[] = JSON.parse(readFileSync(`${ROOT}tests/reference/windows.json`, "utf8"));

function stats(xs: number[]): { n: number; median: number; p95: number; max: number } {
  const s = xs.map(Math.abs).sort((a, b) => a - b);
  const at = (q: number) => s[Math.min(s.length - 1, Math.floor(q * (s.length - 1) + 0.5))];
  return { n: s.length, median: at(0.5), p95: at(0.95), max: s[s.length - 1] };
}

/** Only `npm run results` (--write) prints every table and rewrites the results file; a test run leaves it alone. */
const WRITE = process.argv.includes("--write");
const lines: string[] = [];
const out = (s = "") => {
  lines.push(s);
  if (WRITE || s.startsWith("FAIL")) console.log(s);
};
let failed = false;

// ---- 1. Positions
out("## Positions against JPL Horizons");
out();
out("6 cities (Boston, Los Angeles, London, Sydney, Reykjavik, Singapore), 24 moments from 2024 to 2030, seen from the");
out("city (topocentric). Sky angle in arcminutes (60 arcmin = 1 degree; the full Moon is 31 arcmin wide); altitude and");
out("azimuth in degrees (azimuth error scaled by cos(altitude), the real angle on the sky).");
out();
out("| Body | n | Sky angle median | 95% | max | Altitude max | Azimuth max |");
out("| --- | --- | --- | --- | --- | --- | --- |");
const LIMIT_ARCMIN: Record<Body, number> = { sun: 2, moon: 8, mercury: 5, venus: 5, mars: 5, jupiter: 5, saturn: 5 };
for (const body of BODIES) {
  const sep: number[] = [];
  const dAlt: number[] = [];
  const dAz: number[] = [];
  for (const p of positions.filter((x) => x.body === body)) {
    const ms = msOf(p.jd);
    const place: Place = { lat: p.lat, lon: p.lon };
    const eq = equatorial(body, ms, place);
    sep.push(separation(eq, { ra: p.ra, dec: p.dec, dist: 1 }) * 60);
    const h = horizontal(eq, place, ms);
    dAlt.push(h.alt - p.el);
    let da = h.az - p.az;
    if (da > 180) da -= 360;
    if (da < -180) da += 360;
    dAz.push(da * Math.cos(p.el * DEG));
  }
  const s = stats(sep);
  const a = stats(dAlt);
  const z = stats(dAz);
  out(
    `| ${body} | ${s.n} | ${s.median.toFixed(2)}' | ${s.p95.toFixed(2)}' | ${s.max.toFixed(2)}' | ${a.max.toFixed(3)} deg | ${z.max.toFixed(3)} deg |`,
  );
  if (s.max > LIMIT_ARCMIN[body]) {
    failed = true;
    out(`FAIL: ${body} max ${s.max.toFixed(2)}' > ${LIMIT_ARCMIN[body]}'`);
  }
}

// ---- 2. Rising and setting
out();
out("## Rising and setting times against JPL Horizons");
out();
out("4 cities (Boston, London, Sydney, Reykjavik) x 3 nights (2026-11-25, 2027-06-21, 2028-12-31), 30 hours from local");
out("noon each. Horizons' elevation every 5 minutes, interpolated to the app's horizon; the app's times come from its");
out("interpolated Track, the code the bar runs. Differences in minutes.");
out();
out("| Body | events | median | 95% | max | missed | extra |");
out("| --- | --- | --- | --- | --- | --- | --- |");
const LIMIT_MIN: Record<Body, number> = { sun: 1, moon: 3, mercury: 2, venus: 2, mars: 2, jupiter: 2, saturn: 2 };
const allDiffs: string[] = [];
for (const body of BODIES) {
  const diffs: number[] = [];
  let missed = 0;
  let extra = 0;
  for (const w of windows.filter((x) => x.body === body)) {
    const place: Place = { lat: w.lat, lon: w.lon };
    const start = msOf(w.jd[0]);
    const end = msOf(w.jd[w.jd.length - 1]);
    const track = new Track(start - HOUR, 32, [body]);
    // Reference crossings.
    const ref: { ms: number; up: boolean }[] = [];
    const h0 = (ms: number) => horizonAltitude(body, equatorial(body, ms, place).dist);
    for (let i = 1; i < w.el.length; i++) {
      const t0 = msOf(w.jd[i - 1]);
      const t1 = msOf(w.jd[i]);
      const f0 = w.el[i - 1] - h0(t0);
      const f1 = w.el[i] - h0(t1);
      if (f0 < 0 !== f1 < 0) ref.push({ ms: t0 + ((t1 - t0) * f0) / (f0 - f1), up: f1 >= 0 });
    }
    const ours = crossings((ms) => track.above(body, ms, place), start, end, 10 * MINUTE);
    for (const r of ref) {
      const match = ours.filter((o) => o.up === r.up).sort((a, b) => Math.abs(a.ms - r.ms) - Math.abs(b.ms - r.ms))[0];
      if (!match || Math.abs(match.ms - r.ms) > 30 * MINUTE) {
        missed++;
        continue;
      }
      const d = (match.ms - r.ms) / MINUTE;
      diffs.push(d);
      allDiffs.push(`${w.city} ${w.date} ${body} ${r.up ? "rise" : "set "} ${new Date(r.ms).toISOString().slice(0, 16)}Z  ${d >= 0 ? "+" : ""}${d.toFixed(2)} min`);
    }
    extra += Math.max(0, ours.length - (ref.length - missed));
  }
  const s = stats(diffs);
  out(`| ${body} | ${s.n} | ${s.median.toFixed(2)} | ${s.p95.toFixed(2)} | ${s.max.toFixed(2)} | ${missed} | ${extra} |`);
  if (s.max > LIMIT_MIN[body] || missed > 0 || extra > 0) {
    failed = true;
    out(`FAIL: ${body} max ${s.max.toFixed(2)} min > ${LIMIT_MIN[body]} min, or events missed/extra`);
  }
}
out();
out("<details><summary>Every event</summary>");
out();
out("```");
for (const d of allDiffs) out(d);
out("```");
out();
out("</details>");

if (WRITE) writeFileSync(`${ROOT}tests/accuracy-results.md`, `# Accuracy test results\n\nMade by tools/test_accuracy.ts.\n\n${lines.join("\n")}\n`);
console.log(failed ? "accuracy: SOME LIMITS BROKEN" : "accuracy: all within limits");
process.exit(failed ? 1 : 0);
