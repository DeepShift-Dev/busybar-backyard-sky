// The major annual meteor showers, from the International Meteor Organization's 2027 Meteor Shower Calendar
// (Table 5, Working List of Visual Meteor Showers, imo.net/calendar). The peak is timed by the Sun's longitude
// (J2000), so it is found again every year. Showers with a ZHR under 10 are left out, and so are the variable
// Draconids.
//
// No device imports: Node runs this in the tests as it is.

import { type Place, DEG, equatorial, horizontal, moonPhase, sunLongitudeJ2000 } from "./astro.ts";
import { DAY, HOUR, wrap180 } from "./units.ts";

export type Shower = {
  name: string;
  /** Peak: the Sun's longitude, J2000, degrees. */
  peak: number;
  /** Activity: days of the Sun's longitude before and after the peak (from IMO's activity dates). */
  before: number;
  after: number;
  /** Radiant at the peak, degrees. */
  ra: number;
  dec: number;
  /** Zenithal hourly rate at the peak. */
  zhr: number;
};

export const SHOWERS: Shower[] = [
  { name: "Quadrantids", peak: 283.15, before: 7, after: 8, ra: 230, dec: 49, zhr: 80 },
  { name: "Lyrids", peak: 32.32, before: 9, after: 7, ra: 271, dec: 34, zhr: 18 },
  { name: "Eta Aquariids", peak: 45.5, before: 17, after: 22, ra: 338, dec: -1, zhr: 50 },
  { name: "Delta Aquariids", peak: 128, before: 19, after: 23, ra: 340, dec: -16, zhr: 25 },
  { name: "Perseids", peak: 140, before: 27, after: 11, ra: 48, dec: 58, zhr: 110 },
  { name: "Orionids", peak: 208, before: 20, after: 16, ra: 95, dec: 16, zhr: 20 },
  { name: "Leonids", peak: 235.27, before: 12, after: 12, ra: 152, dec: 22, zhr: 15 },
  { name: "Geminids", peak: 262.2, before: 10, after: 6, ra: 112, dec: 33, zhr: 150 },
  { name: "Ursids", peak: 270.7, before: 6, after: 3, ra: 217, dec: 76, zhr: 10 },
];

/** The Sun this far below the horizon makes a sky dark enough for meteors. */
const DARK_ENOUGH = -9;
/** A radiant lower than this all night sends too few meteors to go out for. */
const MIN_RADIANT = 15;
/** The peak night is searched from this long before local midnight to this long after, every half hour. */
const EVENING = 4 * HOUR;
const MORNING = 6 * HOUR;
const SEARCH_STEP = HOUR / 2;
/** Rates are rounded to this, since they are a guide, not a count. */
const RATE_ROUNDING = 5;
/** Degrees the Sun moves along the ecliptic in a day, on average. */
const SUN_PER_DAY = 0.98565;

/** The moment of a shower's next peak, or of the one just past if it was less than `grace` days ago. */
export function peakTime(s: Shower, now: number, grace = 1.2): number {
  let delta = wrap180(s.peak - sunLongitudeJ2000(now));
  if (delta < -grace * SUN_PER_DAY) delta += 360;
  let t = now + (delta / SUN_PER_DAY) * DAY;
  for (let k = 0; k < 3; k++) {
    t += (wrap180(s.peak - sunLongitudeJ2000(t)) / SUN_PER_DAY) * DAY;
  }
  return t;
}

export type ShowerNight = {
  shower: Shower;
  /** The peak moment. */
  peak: number;
  /** The radiant's highest point in the dark on the peak night: degrees, its direction then, and when. */
  radiantAlt: number;
  radiantAz: number;
  best: number;
  /** Meteors an hour from a dark place at the best time: ZHR times the sine of the radiant's height. */
  rate: number;
  /** The Moon's lit part on the peak night, 0..1. */
  moonLit: number;
  /** Active now (within IMO's activity dates). */
  active: boolean;
};

/**
 * The next shower worth looking for from this place: its radiant gets 15 degrees up between 8 pm and 6 am on the
 * peak night, while the Sun is 9 degrees or more below the horizon. `nearestMidnight(ms)` gives the local midnight nearest a moment.
 */
export function nextShower(place: Place, now: number, nearestMidnight: (ms: number) => number): ShowerNight | null {
  // In date order: the first one that can be seen from here is the answer.
  const order = SHOWERS.map((shower) => ({ shower, peak: peakTime(shower, now) })).sort((a, b) => a.peak - b.peak);
  for (const { shower: s, peak } of order) {
    // The night of the peak: from 8 pm to 6 am around the local midnight nearest the peak.
    const midnight = nearestMidnight(peak);
    let best = midnight;
    let radiantAlt = -90;
    let radiantAz = 0;
    for (let t = midnight - EVENING; t <= midnight + MORNING; t += SEARCH_STEP) {
      const r = horizontal({ ra: s.ra, dec: s.dec, dist: 1 }, place, t);
      if (r.alt <= radiantAlt) continue;
      // Only the dark hours count: no meteors to see in twilight or under the midnight sun.
      if (horizontal(equatorial("sun", t), place, t).alt > DARK_ENOUGH) continue;
      radiantAlt = r.alt;
      radiantAz = r.az;
      best = t;
    }
    if (radiantAlt < MIN_RADIANT) continue;
    const rel = wrap180(sunLongitudeJ2000(now) - s.peak);
    return {
      shower: s,
      peak,
      radiantAlt,
      radiantAz,
      best,
      rate: Math.round((s.zhr * Math.sin(radiantAlt * DEG)) / RATE_ROUNDING) * RATE_ROUNDING,
      moonLit: moonPhase(midnight).lit,
      active: rel >= -s.before * SUN_PER_DAY && rel <= s.after * SUN_PER_DAY,
    };
  }
  return null;
}
