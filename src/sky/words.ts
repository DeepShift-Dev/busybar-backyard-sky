// Turning angles into what a ten-year-old can use outside: a compass word, a height in fists, a Moon phase name.
//
// A fist held at arm's length covers about 10 degrees of sky for children and adults alike (longer arms, bigger
// fists), the standard naked-eye measure taught in astronomy clubs.

import { moonPhase, rev } from "./astro.ts";

export const COMPASS = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];

/** Degrees of sky a fist at arm's length covers. */
export const FIST = 10;
/** Higher than this, "look straight up" says it better than a compass word. */
export const OVERHEAD = 80;

/** 0..7: north, northeast, ... northwest. */
export function compassIndex(az: number): number {
  return Math.round(rev(az) / 45) % 8;
}

/** Fists above the horizon at arm's length. */
export function fists(alt: number): number {
  return Math.max(0, Math.round(alt / FIST));
}

/** A time rounded to 5 minutes, as the app shows it. */
export function roundTo5(ms: number): number {
  return Math.round(ms / 300000) * 300000;
}

/** The Moon's phase as a name a child knows. The quarters and full and new Moon get 20 degrees of the cycle each. */
export function phaseName(ms: number): string {
  const { angle } = moonPhase(ms);
  if (angle < 10 || angle >= 350) return "New moon";
  if (angle < 80) return "Crescent";
  if (angle < 100) return "First quarter";
  if (angle < 170) return "Gibbous";
  if (angle < 190) return "Full moon";
  if (angle < 260) return "Gibbous";
  if (angle < 280) return "Last quarter";
  return "Crescent";
}
