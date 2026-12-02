// Cheap positions for a stretch of time: each body's geocentric position is worked out every two hours (the Moon) or
// four hours (the Sun and the planets) and interpolated in between. Seeing it from a place on the Earth is
// then a few multiplications, so the bar can scan a whole night in fine steps.
//
// No device imports: Node runs this in the tests as it is.

import {
  type Body,
  type Equatorial,
  type Place,
  type Seen,
  type Vec,
  geocentric,
  horizonAltitude,
  horizontal,
  topocentric,
} from "./astro.ts";
import { HOUR } from "./units.ts";


type Samples = { step: number; xyz: number[] };

export class Track {
  readonly start: number;
  readonly end: number;
  private readonly samples: { [body: string]: Samples } = {};

  constructor(start: number, hours: number, bodies: Body[]) {
    this.start = start;
    this.end = start + hours * HOUR;
    for (const body of bodies) {
      const step = (body === "moon" ? 2 : 4) * HOUR;
      const xyz: number[] = [];
      for (let t = start; t <= this.end + step; t += step) {
        const v = geocentric(body, t);
        xyz.push(v[0], v[1], v[2]);
      }
      this.samples[body] = { step, xyz };
    }
  }

  /** Geocentric equatorial position, interpolated; worked out in full outside the sampled stretch. */
  geocentric(body: Body, ms: number): Vec {
    const s = this.samples[body];
    if (!s || ms < this.start || ms > this.end) return geocentric(body, ms);
    const f = (ms - this.start) / s.step;
    const k = Math.floor(f);
    const u = f - k;
    const a = s.xyz;
    const i = k * 3;
    return [a[i] + (a[i + 3] - a[i]) * u, a[i + 1] + (a[i + 4] - a[i + 1]) * u, a[i + 2] + (a[i + 5] - a[i + 2]) * u];
  }

  equatorial(body: Body, ms: number, place?: Place): Equatorial {
    return topocentric(body, this.geocentric(body, ms), ms, place);
  }

  seen(body: Body, ms: number, place: Place): Seen {
    return horizontal(this.equatorial(body, ms, place), place, ms);
  }

  /** Degrees above the altitude at which the body rises and sets: positive while it is up. */
  above(body: Body, ms: number, place: Place): number {
    const eq = this.equatorial(body, ms, place);
    return horizontal(eq, place, ms).alt - horizonAltitude(body, eq.dist);
  }
}

export type Crossing = { ms: number; up: boolean };

/**
 * The times between `from` and `to` at which f changes sign, found by sampling every `step` ms and refining by the
 * Illinois method to about a second. `up`: f goes from below zero to above it.
 */
export function crossings(f: (ms: number) => number, from: number, to: number, step: number): Crossing[] {
  const out: Crossing[] = [];
  let t0 = from;
  let f0 = f(from);
  while (t0 < to) {
    const t1 = Math.min(to, t0 + step);
    const f1 = f(t1);
    if (f0 < 0 !== f1 < 0) out.push({ ms: refine(f, t0, f0, t1, f1), up: f1 >= 0 });
    t0 = t1;
    f0 = f1;
  }
  return out;
}

/** The moment between a and b where f crosses zero, given f(a) = fa and f(b) = fb of opposite signs. */
export function refine(f: (ms: number) => number, a: number, fa: number, b: number, fb: number): number {
  let side = 0;
  for (let k = 0; k < 12 && b - a > 1000; k++) {
    const c = (a * fb - b * fa) / (fb - fa);
    const fc = f(c);
    if (fc < 0 === fb < 0) {
      b = c;
      fb = fc;
      if (side === -1) fa /= 2;
      side = -1;
    } else {
      a = c;
      fa = fc;
      if (side === 1) fb /= 2;
      side = 1;
    }
  }
  return (a * fb - b * fa) / (fb - fa);
}
