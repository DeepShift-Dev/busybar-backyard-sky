// Tonight's sky from a place: when it is dark, and when and where each body can be seen.
//
// No device imports: Node runs this in the tests as it is.

import {
  type Body,
  type Place,
  type Seen,
  PLANETS,
  elongation,
  horizonAltitude,
  horizontal,
  isPlanet,
  magnitude,
} from "./astro.ts";
import { type Crossing, Track, crossings, refine } from "./track.ts";
import { HOUR, MINUTE } from "./units.ts";

/** The Sun this far below the horizon (civil dusk): the sky is dark enough for the planets. */
export const DARK_SUN = -6;
/** The Sun's centre at rising and setting: refraction plus its half-width. */
const SUNSET_ALT = -0.8333;
/** Planets lower than this hide behind roofs and trees. */
export const MIN_ALT = 8;
/** The Moon is bright enough to see as soon as it clears the rooftops a little. */
export const MOON_MIN_ALT = 3;
/** Closer to the Sun than this, a planet is lost in its glare. */
export const GLARE = 10;
/** Shorter than this above the roofs in the dark is not worth going out for. */
const MIN_SPAN = 15 * MINUTE;
/** Scan step: the Moon, the fastest, climbs at most about 2.5 degrees in it, so no rising is missed. */
const STEP = 10 * MINUTE;
/** A best time this low before bedtime gives way to a later one at least LATER_GAIN degrees higher. */
const LOW_EVENING = 15;
const LATER_GAIN = 10;
/**
 * The last hours of the night are "before dawn". The app is about the night, not the morning (a test run, Dec 1): a
 * body not well up by bedtime is suggested at the first moment it is LOW_EVENING high later in the night, and at its
 * highest before dawn only when it gets that high no earlier.
 */
export const BEFORE_DAWN = 3 * HOUR;
/** The Moon sorts before every planet, the brightest of which is about magnitude -4.6. */
const MOON_MAGNITUDE = -12;

/** With less dark time than this left before dawn, the coming night is the useful one to plan. */
const NEARLY_DAWN = HOUR;
/** How far ahead a night is looked for, and the plan's stretch of positions: an hour back and this far on. */
const LOOK_AHEAD = 36 * HOUR;
const TRACK_HOURS = 38;

export const BODIES: Body[] = ["moon", ...PLANETS];

export type NightKind =
  /** A proper night between dusk and dawn. */
  | "dark"
  /** The Sun sets but the sky never gets past twilight (summer near the poles). */
  | "bright"
  /** The Sun does not set. */
  | "midnight-sun"
  /** The Sun does not rise above twilight: dark all day. */
  | "polar-night";

export type Night = {
  kind: NightKind;
  /** The stretch the plan looks at: from dusk (or now, if it is already dark) to dawn. */
  from: number;
  to: number;
  /** True when the night has already started. */
  started: boolean;
};

export type Sighting = {
  body: Body;
  /** Up above the roofs in the dark tonight, for long enough to go and look. */
  up: boolean;
  /** First and last moment it is up in the dark. */
  from: number;
  to: number;
  /** The moment to suggest (see `pickBest`), and where it is then. */
  best: number;
  bestSeen: Seen;
  /** Rises or sets during the night (null: not during it). */
  rise: number | null;
  set: number | null;
  /** Brightness as a magnitude: lower is brighter. */
  mag: number;
};

export type Plan = {
  place: Place;
  now: number;
  night: Night;
  /** The latest a family would look this night (-Infinity when not given). */
  bedtime: number;
  /**
   * The before-dawn hours start here: BEFORE_DAWN before the night ends, but never before bedtime; Infinity when the
   * plan starts in them.
   */
  dawnHours: number;
  sightings: Sighting[];
  track: Track;
};

/** The Sun's altitude in degrees. */
export function sunAltitude(track: Track, place: Place, ms: number): number {
  return track.seen("sun", ms, place).alt;
}

function findNight(track: Track, place: Place, now: number): Night {
  const dark = (ms: number) => sunAltitude(track, place, ms) - DARK_SUN;
  const ahead = crossings(dark, now, now + LOOK_AHEAD, STEP);
  if (dark(now) < 0) {
    const dawn = ahead.find((c) => c.up);
    if (!dawn || dawn.ms - now > 24 * HOUR) return { kind: "polar-night", from: now, to: now + 18 * HOUR, started: true };
    const nextDusk = ahead.find((c) => !c.up && c.ms > dawn.ms);
    const nextDawn = nextDusk ? ahead.find((c) => c.up && c.ms > nextDusk.ms) : undefined;
    if (dawn.ms - now >= NEARLY_DAWN || !nextDusk || !nextDawn) return { kind: "dark", from: now, to: dawn.ms, started: true };
    return { kind: "dark", from: nextDusk.ms, to: nextDawn.ms, started: false };
  }
  const dusk = ahead.find((c) => !c.up && c.ms - now < 30 * HOUR);
  if (dusk) {
    const dawn = ahead.find((c) => c.up && c.ms > dusk.ms);
    return { kind: "dark", from: dusk.ms, to: dawn ? dawn.ms : dusk.ms + 12 * HOUR, started: false };
  }
  // No dusk: a bright night if the Sun sets at all, else the midnight sun.
  const below = (ms: number) => sunAltitude(track, place, ms) - SUNSET_ALT;
  const sets = crossings(below, now, now + 30 * HOUR, STEP);
  const from = below(now) < 0 ? now : sets.find((c) => !c.up)?.ms;
  if (from === undefined) return { kind: "midnight-sun", from: now, to: now + 24 * HOUR, started: true };
  const sunrise = sets.find((c) => c.up && c.ms > from);
  return { kind: "bright", from, to: sunrise ? sunrise.ms : from + 4 * HOUR, started: from === now };
}

type Sample = { t: number; alt: number; above: number };

/** One pass over the night; the samples also bracket the rising, the setting and the edges of the time up. */
function sampleNight(track: Track, place: Place, night: Night, body: Body): Sample[] {
  const out: Sample[] = [];
  for (let t = night.from; ; t += STEP) {
    if (t > night.to) t = night.to;
    const eq = track.equatorial(body, t, place);
    const alt = horizontal(eq, place, t).alt;
    out.push({ t, alt, above: alt - horizonAltitude(body, eq.dist) });
    if (t >= night.to) break;
  }
  return out;
}

/** Where f's sign changes between neighbouring samples, refined: f(sample) is given by `value`. */
function edges(samples: Sample[], value: (s: Sample) => number, f: (ms: number) => number): Crossing[] {
  const out: Crossing[] = [];
  for (let i = 1; i < samples.length; i++) {
    const a = value(samples[i - 1]);
    const b = value(samples[i]);
    if (a < 0 !== b < 0) out.push({ ms: refine(f, samples[i - 1].t, a, samples[i].t, b), up: b >= 0 });
  }
  return out;
}

/**
 * The moment to suggest: the highest point before bedtime, unless it is low then and much higher later; then the first
 * moment it is LOW_EVENING high before `lateEnd` (the before-dawn hours); else its highest point (before dawn, for a
 * body that rises late).
 */
function pickBest(samples: Sample[], bedtime: number, lateEnd: number, minAlt: number): Sample {
  let best = samples[0];
  let evening: Sample | null = null;
  let later: Sample | null = null;
  for (const s of samples) {
    if (s.alt > best.alt) best = s;
    if (s.t <= bedtime && (!evening || s.alt > evening.alt)) evening = s;
    if (!later && s.t < lateEnd && s.alt >= LOW_EVENING) later = s;
  }
  if (evening && evening.alt >= minAlt && (evening.alt >= LOW_EVENING || best.alt < evening.alt + LATER_GAIN)) return evening;
  return later ?? best;
}

function sighting(track: Track, place: Place, night: Night, body: Body, bedtime: number, lateEnd: number): Sighting {
  const minAlt = body === "moon" ? MOON_MIN_ALT : MIN_ALT;
  const samples = sampleNight(track, place, night, body);
  const overRoofs = (ms: number) => track.seen(body, ms, place).alt - minAlt;
  // The time above the roofs: from its first up-edge (or the start) to the following down-edge (or the end).
  const firstUp = samples.find((s) => s.alt >= minAlt);
  let from = night.from;
  let to = night.from;
  if (firstUp) {
    const roofEdges = edges(samples, (s) => s.alt - minAlt, overRoofs);
    from = roofEdges.find((e) => e.up && e.ms <= firstUp.t)?.ms ?? night.from;
    to = roofEdges.find((e) => !e.up && e.ms > from)?.ms ?? night.to;
  }
  const horizon = edges(samples, (s) => s.above, (ms) => track.above(body, ms, place));
  const best = pickBest(samples, bedtime, lateEnd, minAlt);
  const inGlare = isPlanet(body) && elongation(body, best.t) < GLARE;
  // Under the midnight sun only the Moon can be seen.
  const sunAllows = night.kind !== "midnight-sun" || body === "moon";
  const up = firstUp !== undefined && to - from >= MIN_SPAN && !inGlare && sunAllows;
  return {
    body,
    up,
    from: up ? from : night.from,
    to: up ? to : night.from,
    best: best.t,
    bestSeen: track.seen(body, best.t, place),
    rise: horizon.find((e) => e.up)?.ms ?? null,
    set: horizon.find((e) => !e.up)?.ms ?? null,
    mag: isPlanet(body) ? magnitude(body, night.from) : MOON_MAGNITUDE,
  };
}

/**
 * Tonight's plan. `bedtime(night)` gives the latest moment a family would look, for the best time to suggest (the
 * evening first, then later in the night, the hours before dawn last); without it the best time is simply when each
 * body is highest.
 */
export function plan(place: Place, now: number, bedtime?: (night: Night) => number): Plan {
  const track = new Track(now - HOUR, TRACK_HOURS, ["sun", ...BODIES]);
  const night = findNight(track, place, now);
  const late = bedtime ? bedtime(night) : -Infinity;
  // Opened in the hours before dawn, there is nothing earlier to put first: each body shows at its first good moment.
  const dawnHours = night.from >= night.to - BEFORE_DAWN ? Infinity : Math.max(night.to - BEFORE_DAWN, late);
  const sightings = BODIES.map((b) => sighting(track, place, night, b, late, bedtime ? dawnHours : -Infinity));
  return { place, now, night, bedtime: late, dawnHours, sightings, track };
}

/** Is a planet visible at this moment: high enough, the sky dark enough, and clear of the Sun's glare? */
export function visibleNow(plan: Plan, body: Body, ms: number): boolean {
  const alt = plan.track.seen(body, ms, plan.place).alt;
  if (!isPlanet(body)) return alt >= MOON_MIN_ALT;
  return alt >= MIN_ALT && sunAltitude(plan.track, plan.place, ms) <= DARK_SUN && elongation(body, ms) >= GLARE;
}
