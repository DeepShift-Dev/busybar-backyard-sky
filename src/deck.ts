// The cards the wheel turns through: tonight's (or right now's) sky as short phrases a child can read.
//
// No device imports: Node runs this in the tests as it is.

import { type Body, type Place, PLANETS, elongation, isPlanet, moonPhase, separation } from "./sky/astro.ts";
import type { ShowerNight } from "./sky/showers.ts";
import { type Plan, type Sighting, GLARE, sunAltitude, visibleNow } from "./sky/tonight.ts";
import { crossings } from "./sky/track.ts";
import { DAY, HOUR, MINUTE } from "./sky/units.ts";
import { COMPASS, OVERHEAD, compassIndex, fists, phaseName } from "./sky/words.ts";
import { dateText, localHour, midnightOf, nearestMidnight, timeText } from "./clock.ts";
import { AMBER, SKY_BLUE, WHITE } from "./colors.ts";

export type Card = {
  /** Stable id: which card this is, kept across a new plan so the wheel stays on it. */
  key: string;
  /** The animation beside the words (src/animations/<icon>.anim). */
  icon: string;
  title: string;
  /** Title colour; the words carry the meaning, the colour only helps. */
  color: string;
  /** Line 2: phrases shown in turn. */
  pages: string[];
  /** The back display shows the sky at this moment, facing this way (azimuth), with this body picked out. */
  at: number;
  facing: number;
  focus: Body | null;
  /** The back display's header, one to three lines: what the card is about, then what the front has no room for. */
  head: string[];
  /** What the back chart shows: the Moon and planets, only a shower's radiant (nights away), or nothing. */
  chart: "sky" | "radiant" | "none";
  /** The chart's moment in words, written in its corner. */
  atText: string;
  /** A meteor shower's radiant to mark on the chart. */
  radiant?: { ra: number; dec: number };
  /** Something worth a gold blink of the status lights: a shower's peak tonight, or the Moon beside a planet. */
  special: boolean;
};

export const NAMES: Record<Body, string> = {
  sun: "Sun",
  moon: "Moon",
  mercury: "Mercury",
  venus: "Venus",
  mars: "Mars",
  jupiter: "Jupiter",
  saturn: "Saturn",
};

/** Each body's own colour, as in its picture. */
const BODY_COLORS: Record<Body, string> = {
  sun: "#FFE070FF",
  moon: "#F4F0D8FF",
  mercury: "#C8B8A8FF",
  venus: "#FFF0A8FF",
  mars: "#FF7848FF",
  jupiter: "#F0C890FF",
  saturn: "#F0D070FF",
};

/** Two bodies this close (degrees) are "next to" each other: wider for the Moon, which is easy to find. */
const NEAR_MOON = 6;
const NEAR_PLANET = 4;
/** Magnitude at or below which a planet is "very bright" (Venus, Jupiter, Mars at its best). */
const VERY_BRIGHT = -2;
/** A rising or setting this close to the start or end of the night is not worth a phrase. */
const EVENT_MARGIN = 20 * MINUTE;
/** The summary's chart shows the sky this long after dusk, when the first planets come out. */
const AFTER_DUSK = 45 * MINUTE;
/** Within this many degrees of the Sun, a hidden planet is "near the Sun" rather than "up by day". */
const NEAR_SUN = GLARE + 8;
/** The Moon's lit part above which it spoils a meteor shower, and below which it does not. */
const BRIGHT_MOON = 0.6;
const DARK_MOON = 0.25;
/** How far ahead the Now cards look for a setting, and for dusk. */
const NOW_LOOK_AHEAD = 30 * HOUR;
const NOW_STEP = 10 * MINUTE;
/** The Sun's altitude at sunset and at the end of civil twilight, for the Now card's words. */
const SUNSET_ALT = -0.8;
const DUSK_ALT = -6;

export type Where = {
  place: Place;
  /** "Boston", or the time-zone city when guessing. */
  name: string;
  guess: boolean;
};

/** `name`: the app's name as the bar's web page lists it (the manifest's). */
export type Options = { hour24: boolean; address: string | null; name: string };

/** "Look southeast", or "Look straight up". */
function look(az: number, alt: number): string {
  return alt >= OVERHEAD ? "Look straight up" : `Look ${COMPASS[compassIndex(az)]}`;
}

/** "3 fists up", "1 fist up", "Very low". */
function howHigh(alt: number): string {
  const n = fists(alt);
  if (n === 0) return "Very low";
  return n === 1 ? "1 fist up" : `${n} fists up`;
}

/** "southeast, 3 fists up (27 deg)": the whole position in one line, for the back display. */
export function whereText(az: number, alt: number): string {
  return `${COMPASS[compassIndex(az)]}, ${howHigh(alt).toLowerCase()} (${Math.round(alt)} deg)`;
}

function capitalised(text: string): string {
  return text.length > 0 ? text[0].toUpperCase() + text.slice(1) : text;
}

/** The direction most of tonight's sky is in: south in the north, north in the south. */
function equatorward(place: Place): number {
  return place.lat >= 0 ? 180 : 0;
}

/** 0..15: which of the Moon pictures matches its phase (0 new, 8 full). */
export function moonPicture(ms: number): number {
  return Math.round(moonPhase(ms).angle / 22.5) % 16;
}

/** The Moon's picture for its phase, lit on the side people in that hemisphere see lit. */
export function moonIcon(ms: number, place: Place): string {
  return `moon${moonPicture(ms)}${place.lat < 0 ? "s" : ""}`;
}

/** The Moon or a planet close beside this one at a moment, among those up. */
function neighbour(plan: Plan, body: Body, at: number, ups: Sighting[]): Body | null {
  const here = plan.track.equatorial(body, at, plan.place);
  for (const s of ups) {
    if (s.body === body) continue;
    const limit = s.body === "moon" || body === "moon" ? NEAR_MOON : NEAR_PLANET;
    if (separation(here, plan.track.equatorial(s.body, at, plan.place)) <= limit) return s.body;
  }
  return null;
}

/** Nights from tonight to the night of a moment: 0 tonight, 1 tomorrow, -1 last night. */
export function nightsUntil(plan: Plan, ms: number): number {
  return Math.round((nearestMidnight(ms) - midnightOf(plan.night.from, plan.night.to)) / DAY);
}

/**
 * When in the night a best time falls: this evening (by bedtime), later in the night, or in the hours before dawn
 * (plan.dawnHours). The list keeps the first two in that order and leaves the morning out (a test run, Dec 1: "The
 * focus is on night, not morning"; asked about the before-dawn cards: "Leave them out").
 */
export type Part = "evening" | "later" | "dawn";

export function partOfNight(plan: Plan, ms: number): Part {
  if (ms >= plan.dawnHours) return "dawn";
  return ms > plan.bedtime ? "later" : "evening";
}

/**
 * Words that say when, first on a card whose time could puzzle: "After midnight", while it is still before midnight.
 * (A planet's "Morning sky" left a test run asking what it meant; planets seen only before dawn now have no card.)
 */
function whenWords(plan: Plan, ms: number): string | null {
  const midnight = midnightOf(plan.night.from, plan.night.to);
  return partOfNight(plan, ms) === "later" && ms > midnight && plan.now < midnight ? "After midnight" : null;
}

function bodyCard(plan: Plan, s: Sighting, ups: Sighting[], o: Options): Card {
  const name = NAMES[s.body];
  const when = timeText(s.best, o.hour24);
  const near = neighbour(plan, s.body, s.best, ups);
  const pages = [look(s.bestSeen.az, s.bestSeen.alt), howHigh(s.bestSeen.alt), `At ${when}`];
  const facts: string[] = [];
  const part = whenWords(plan, s.best);
  if (part) {
    pages.unshift(part);
    facts.push(part.toLowerCase());
  }
  if (s.body === "moon") {
    const phase = phaseName(s.best);
    pages.push(phase);
    facts.push(`${phase}, ${Math.round(moonPhase(s.best).lit * 100)}% lit`);
  }
  if (near) pages.push(near === "moon" ? "By the Moon" : `Next to ${NAMES[near]}`);
  if (s.rise !== null && s.rise > plan.night.from + EVENT_MARGIN) {
    pages.push(`Rises ${timeText(s.rise, o.hour24)}`);
    facts.push(`rises ${timeText(s.rise, o.hour24)}`);
  } else if (s.set !== null && s.set < plan.night.to - EVENT_MARGIN) {
    pages.push(`Sets ${timeText(s.set, o.hour24)}`);
    facts.push(`sets ${timeText(s.set, o.hour24)}`);
  } else {
    facts.push("up all night");
  }
  if (isPlanet(s.body) && s.mag <= VERY_BRIGHT) {
    pages.push("Very bright");
    facts.push("very bright");
  }
  if (s.body === "mercury") pages.push("Hard to spot");
  if (near) facts.push(`next to ${NAMES[near]}`);
  return {
    key: s.body,
    icon: s.body === "moon" ? moonIcon(s.best, plan.place) : s.body,
    title: name,
    color: BODY_COLORS[s.body],
    pages,
    at: s.best,
    facing: s.bestSeen.az,
    focus: s.body,
    head: [`${name} at ${when}`, capitalised(whereText(s.bestSeen.az, s.bestSeen.alt)), capitalised(facts.join(", "))],
    chart: "sky",
    atText: when,
    special: s.body === "moon" && near !== null,
  };
}

function showerCard(plan: Plan, n: ShowerNight, o: Options): Card {
  const name = n.shower.name;
  const nights = nightsUntil(plan, n.peak);
  const date = dateText(nearestMidnight(n.peak) - 12 * HOUR);
  const moon = n.moonLit > BRIGHT_MOON ? "Bright Moon" : n.moonLit < DARK_MOON ? "No Moon: good" : "Half Moon";
  const best = timeText(n.best, o.hour24);
  const common = { key: "shower", icon: "meteors", title: name, color: SKY_BLUE, focus: null, radiant: { ra: n.shower.ra, dec: n.shower.dec } };
  if (nights === 0) {
    return {
      ...common,
      pages: ["Meteors tonight", `Best ${best}`, "Look anywhere", `${n.rate} an hour`, moon],
      at: n.best,
      facing: n.radiantAz,
      head: [`${name}: tonight!`, `Best ${best}, up to ${n.rate} an hour if dark. ${moon}.`],
      chart: "sky",
      atText: best,
      special: true,
    };
  }
  if (nights < 0) {
    const later = n.best + DAY;
    return {
      ...common,
      pages: ["Day after peak", "Fewer tonight", `Best ${timeText(later, o.hour24)}`, "Look anywhere"],
      at: later,
      facing: n.radiantAz,
      head: [`${name}: peak was last night`, "Fewer tonight, but still worth a look"],
      chart: "radiant",
      atText: timeText(later, o.hour24),
      special: false,
    };
  }
  const late = localHour(n.best) < 12 ? "After midnight" : `From ${best}`;
  const pages = [`Night of ${date}`, nights === 1 ? "Tomorrow night" : `In ${nights} nights`, `${n.rate} an hour`, late, moon];
  if (n.active) pages.splice(2, 0, "A few already");
  return {
    ...common,
    pages,
    at: n.best,
    facing: n.radiantAz,
    head: [`${name}: night of ${date}`, `Up to ${n.rate} an hour if dark. ${moon}.`],
    chart: "radiant",
    atText: `${date}, ${best}`,
    special: false,
  };
}

/** The planets with no card tonight, and why: up only before dawn (`s.up`), near the Sun, up by day, or too low. */
function hiddenCard(plan: Plan, hidden: Sighting[]): Card {
  const why = (s: Sighting): string =>
    s.up
      ? "before dawn"
      : isPlanet(s.body) && elongation(s.body, plan.night.from) < NEAR_SUN
        ? "near the Sun"
        : s.bestSeen.alt <= 0
          ? "up by day"
          : "too low";
  const reasons = hidden.map(why);
  // The names, then why, for each reason in turn: "Mercury, Venus" / "Near the Sun" / "Saturn" / "Up by day".
  const pages: string[] = [];
  for (const reason of reasons.filter((r, i) => reasons.indexOf(r) === i)) {
    pages.push(hidden.filter((_s, i) => reasons[i] === reason).map((s) => NAMES[s.body]).join(", "), capitalised(reason));
  }
  return {
    key: "hidden",
    icon: "hidden",
    title: "Hidden",
    color: AMBER,
    pages,
    at: plan.night.from,
    facing: equatorward(plan.place),
    focus: null,
    head: ["Not out tonight", hidden.map((s, i) => `${NAMES[s.body]} (${reasons[i]})`).join(", ")],
    chart: "none",
    atText: "",
    special: false,
  };
}

/** Where the town is set: the bar's own web page, by its address when known, e.g. "http://192.168.1.20 > Apps > ...". */
export function townPath(o: Options): string {
  return `${o.address ?? "Bar's web page"} > Apps > ${o.name} > Your town`;
}

/**
 * The note shown over the first card while the town is a guess from the bar's time zone: the guess, that it is one,
 * how to change it; then it gives way to the cards by itself. Front: a title and lines in turn. Back: a title and
 * lines, the whole way to the setting among them.
 */
export function guessNote(where: Where, o: Options): { title: string; lines: string[]; back: string[] } {
  return {
    title: "Guessed",
    lines: [where.name, "Set yours in the", "bar's web page"],
    back: ["Your town: a guess", `${where.name}, from the bar's time zone.`, `Set yours: ${townPath(o)}`],
  };
}

/** The card that says how to set the town: last in the list while the app is guessing, or alone. */
export function townCard(where: Where | null, o: Options, now: number): Card {
  const pages = ["In the web page", o.address ?? "of your BUSY Bar", "Apps tab, then", o.name];
  if (where?.guess) pages.push(`Guess: ${where.name}`);
  return {
    key: "town",
    icon: "compass",
    title: "Set town",
    color: SKY_BLUE,
    pages,
    at: now,
    facing: 180,
    focus: null,
    head: ["Set your town", townPath(o)],
    chart: "none",
    atText: "",
    special: false,
  };
}

function nightText(plan: Plan, o: Options): string {
  const n = plan.night;
  if (n.kind === "midnight-sun") return "Sun up all night";
  if (n.kind === "bright") return "Bright night";
  if (n.kind === "polar-night") return "Dark all day";
  return n.started ? "Dark now" : `Dark at ${timeText(n.from, o.hour24)}`;
}

/** "3 things tonight", "1 thing tonight", "Quiet sky". */
function countText(n: number): string {
  return n === 0 ? "Quiet sky" : n === 1 ? "1 thing tonight" : `${n} things tonight`;
}

/**
 * Tonight's cards: summary; the Moon and planets up this evening, brightest first; those up later in the night, in
 * time order; the next meteor shower; hidden planets, among them any seen only before dawn (which have no card).
 */
export function tonightCards(plan: Plan, shower: ShowerNight | null, where: Where, o: Options): Card[] {
  const ups = plan.sightings.filter((s) => s.up);
  const inPart = (part: Part): Sighting[] => ups.filter((s) => partOfNight(plan, s.best) === part);
  const brightest = (a: Sighting, b: Sighting): number => a.mag - b.mag;
  const evening = inPart("evening").sort(brightest);
  const later = inPart("later").sort((a, b) => a.best - b.best || brightest(a, b));
  const shown = [...evening, ...later];
  const hidden = plan.sightings.filter((s) => isPlanet(s.body) && !shown.includes(s));
  const card = (s: Sighting): Card => bodyCard(plan, s, shown, o);
  const meteors = shower ? showerCard(plan, shower, o) : null;
  const showerTonight = meteors?.special === true;
  const moon = shown.find((s) => s.body === "moon");
  const moonNear = moon ? neighbour(plan, "moon", moon.best, shown) : null;
  const dark = nightText(plan, o);
  const count = countText(shown.length + (showerTonight ? 1 : 0));
  const pages = [dark, count];
  if (moonNear) pages.push(`Moon by ${NAMES[moonNear]}`);
  if (showerTonight) pages.push("Meteors tonight");
  pages.push(where.guess ? `Guess: ${where.name}` : where.name);
  const n = plan.night;
  const at = n.started ? plan.now : n.from + AFTER_DUSK;
  const span = n.kind === "dark" ? `Dark ${timeText(n.from, o.hour24)} to ${timeText(n.to, o.hour24)}` : dark;
  const summary: Card = {
    key: "summary",
    icon: "tonight",
    title: "Tonight",
    color: WHITE,
    pages,
    at,
    facing: equatorward(plan.place),
    focus: null,
    head: [`Tonight in ${where.name}${where.guess ? "?" : ""}`, `${span}. ${count}.`],
    chart: "sky",
    atText: n.started ? "now" : timeText(at, o.hour24),
    special: showerTonight || moonNear !== null,
  };
  const out = [summary, ...shown.map(card)];
  if (meteors) out.push(meteors);
  if (hidden.length > 0) out.push(hiddenCard(plan, hidden));
  return out;
}

/** When a body next sets within the plan's stretch, or null. */
function nextSetting(plan: Plan, body: Body, now: number): number | null {
  const until = Math.min(now + NOW_LOOK_AHEAD, plan.track.end);
  return crossings((ms) => plan.track.above(body, ms, plan.place), now, until, NOW_STEP).find((c) => !c.up)?.ms ?? null;
}

function nowBodyCard(plan: Plan, body: Body, now: number, o: Options): Card {
  const seen = plan.track.seen(body, now, plan.place);
  const sets = nextSetting(plan, body, now);
  const setting = sets === null ? "Up for hours yet" : `Sets ${timeText(sets, o.hour24)}`;
  const pages = [look(seen.az, seen.alt), howHigh(seen.alt), setting];
  if (body === "moon") pages.push(phaseName(now));
  const name = NAMES[body];
  return {
    key: `now-${body}`,
    icon: body === "moon" ? moonIcon(now, plan.place) : body,
    title: name,
    color: BODY_COLORS[body],
    pages,
    at: now,
    facing: seen.az,
    focus: body,
    head: [`${name} now`, capitalised(whereText(seen.az, seen.alt)), setting],
    chart: "sky",
    atText: "now",
    special: false,
  };
}

/** What is up at this moment, by the same rules as tonight's list; the Moon shows in daylight too. */
export function nowCards(plan: Plan, now: number, o: Options): Card[] {
  const bodies: Body[] = ["moon", ...PLANETS];
  const cards = bodies.filter((b) => visibleNow(plan, b, now)).map((b) => nowBodyCard(plan, b, now, o));
  const sunAlt = sunAltitude(plan.track, plan.place, now);
  const sky = sunAlt > SUNSET_ALT ? "Daylight" : sunAlt > DUSK_ALT ? "Twilight" : "Dark sky";
  const pages = [sky];
  if (sunAlt > DUSK_ALT) {
    const until = Math.min(now + NOW_LOOK_AHEAD, plan.track.end);
    const dusk = crossings((ms) => sunAltitude(plan.track, plan.place, ms) - DUSK_ALT, now, until, NOW_STEP).find((c) => !c.up);
    if (dusk) pages.push(`Dark at ${timeText(dusk.ms, o.hour24)}`);
  }
  pages.push(cards.length === 0 ? "Nothing up yet" : cards.length === 1 ? "1 thing up now" : `${cards.length} things up now`);
  if (cards.length === 0) {
    const next = plan.sightings.filter((s) => s.up && s.from > now).sort((a, b) => a.from - b.from)[0];
    if (next) pages.push(`Next: ${NAMES[next.body]}`, `At ${timeText(next.from, o.hour24)}`);
  }
  const summary: Card = {
    key: "now",
    icon: "now",
    title: "Now",
    color: WHITE,
    pages,
    at: now,
    facing: equatorward(plan.place),
    focus: null,
    head: [`Right now: ${sky.toLowerCase()}`, pages.slice(1).join(". ")],
    chart: "sky",
    atText: "now",
    special: false,
  };
  return [summary, ...cards];
}
