// Local time on the bar. The JavaScript runtime knows the bar's time zone: getTimezoneOffset() gives it, with summer
// time (checked on firmware 1.4.1 and 1.3.1).

import { DAY, HOUR, MINUTE } from "./sky/units.ts";
import { roundTo5 } from "./sky/words.ts";

/** The latest a family would go out to look: 10:30 pm. */
const BEDTIME = 22.5 * HOUR;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Local time minus UTC at a moment, in ms. */
export function offsetMs(ms: number): number {
  return -new Date(ms).getTimezoneOffset() * MINUTE;
}

/** A moment's local wall clock as a UTC Date (read it with the getUTC... methods). */
function wall(ms: number): Date {
  return new Date(ms + offsetMs(ms));
}

/** A time rounded to 5 minutes: "8pm", "8:05pm", or "20:05". */
export function timeText(ms: number, hour24: boolean): string {
  const d = wall(roundTo5(ms));
  const h = d.getUTCHours();
  const m = d.getUTCMinutes();
  const mm = m < 10 ? `0${m}` : String(m);
  if (hour24) return `${h}:${mm}`;
  if (h === 0 && m === 0) return "midnight";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${m === 0 ? "" : `:${mm}`}${h < 12 ? "am" : "pm"}`;
}

/** "Dec 13". */
export function dateText(ms: number): string {
  const d = wall(ms);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

/** The local midnight nearest a moment. */
export function nearestMidnight(ms: number): number {
  const off = offsetMs(ms);
  return Math.round((ms + off) / DAY) * DAY - off;
}

/**
 * The local midnight of the night from `from` to `to`: the one nearest its middle. This holds for an ordinary
 * night, a bright summer night near the poles and a polar night alike.
 */
export function midnightOf(from: number, to: number): number {
  return nearestMidnight((from + to) / 2);
}

/** The latest a family would go out on the night that starts at `from`: bedtime that evening, local time. */
export function bedtime(from: number): number {
  const off = offsetMs(from);
  const local = from + off;
  let day = Math.floor(local / DAY) * DAY;
  if (local - day < 12 * HOUR) day -= DAY;
  return day + BEDTIME - off;
}

/** The local hour of a moment, 0..23. */
export function localHour(ms: number): number {
  return wall(ms).getUTCHours();
}
