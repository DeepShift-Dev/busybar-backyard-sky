// The app's settings as the bar hands them over, checked: the town (or a guess from the time zone), the clock style,
// the click and when the tips show. Pure, so the rules can be tested without a bar.

import type { Place } from "./sky/astro.ts";
import { timeZonePlace } from "./sky/places.ts";
import type { Where } from "./deck.ts";

/** `tipsAlways`: Show tips is on Always (the default, Once, shows them until they have been seen). */
export type Settings = { where: Where | null; hour24: boolean; sounds: boolean; tipsAlways: boolean };

/** The town from a geolocation setting the person fixed in the web page; null for "auto" or a broken value. */
function fixedTown(value: unknown): { name: string; place: Place } | null {
  if (typeof value !== "object" || value === null || !("mode" in value) || value.mode !== "fixed") return null;
  if (!("lat" in value) || !("lon" in value)) return null;
  const { lat, lon } = value;
  // Written so that NaN fails too.
  if (typeof lat !== "number" || typeof lon !== "number" || !(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) return null;
  const full = "name" in value && typeof value.name === "string" ? value.name : "";
  // "Boston, Massachusetts, United States" is shown as "Boston".
  return { name: full.split(",")[0].trim() || "your town", place: { lat, lon } };
}

/** The settings from the bar's values and the name of its time zone (null if the bar would not say). */
export function parseSettings(values: Record<string, unknown>, timeZone: string | null): Settings {
  const town = fixedTown(values.location);
  const guess = !town && timeZone ? timeZonePlace(timeZone) : null;
  const where: Where | null = town
    ? { ...town, guess: false }
    : guess && timeZone
      ? { place: guess, name: timeZone, guess: true }
      : null;
  return { where, hour24: values.hour24 === true, sounds: values.sounds !== false, tipsAlways: values.show_tips === "always" };
}

/** A key that changes only when the place does: a new place means working the sky out again. */
export function placeKey(s: Settings): string {
  return s.where ? `${s.where.place.lat},${s.where.place.lon},${s.where.name}` : "";
}
