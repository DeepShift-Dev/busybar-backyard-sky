// The app's rules, checked without a bar: words, times, settings, nights near the poles, meteor shower dates, and
// that every phrase fits the front display.
//
//   node tools/test_rules.ts        (the emulator's Node 24 runs .ts files as they are; see the README)

import { bedtime, nearestMidnight, timeText } from "../src/clock.ts";
import type { TextElement } from "@busy-app/busy-lib";
import { BUTTON_BLUE, controlParts } from "../src/buttons.ts";
import { guessNote, nowCards, partOfNight, tonightCards } from "../src/deck.ts";
import { decode } from "../src/input.ts";
import { createNight } from "../src/night.ts";
import { parseSettings } from "../src/settings.ts";
import { SHOWERS, nextShower, peakTime } from "../src/sky/showers.ts";
import { plan } from "../src/sky/tonight.ts";
import { DAY } from "../src/sky/units.ts";
import { compassIndex, fists } from "../src/sky/words.ts";
import { TIPS } from "../src/tips.ts";
import { HELP_W, TEXT_W, TIP_HELP, TIP_W, cardHelp, tipFrame } from "../src/views.ts";
import { boldWidth, smallWidth } from "../src/widths.ts";

// Times print in the bar's time zone; the tests use one with summer time.
process.env.TZ = "America/New_York";

let failures = 0;
function check(what: string, ok: boolean, detail = ""): void {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}${detail && !ok ? `: ${detail}` : ""}`);
}
const at = (iso: string): number => Date.parse(iso);

// ---- Words
check("compass: due north", compassIndex(0) === 0 && compassIndex(359) === 0);
check("compass: 44 degrees is northeast", compassIndex(44) === 1);
check("compass: 202 degrees is south (to 202.5)", compassIndex(202) === 4);
check("fists: 4 degrees is under one fist", fists(4) === 0);
check("fists: 15 degrees rounds to two", fists(15) === 2);
check("fists: never negative", fists(-5) === 0);

// ---- Times, as shown
check("12-hour: on the hour", timeText(at("2026-11-25T20:00:00-05:00"), false) === "8pm");
check("12-hour: rounded to 5 minutes", timeText(at("2026-11-25T20:03:00-05:00"), false) === "8:05pm");
check("12-hour: midnight in words", timeText(at("2026-11-26T00:01:00-05:00"), false) === "midnight");
check("12-hour: noon", timeText(at("2026-11-25T12:00:00-05:00"), false) === "12pm");
check("24-hour", timeText(at("2026-11-25T20:05:00-05:00"), true) === "20:05");
check("summer time is followed", timeText(at("2027-07-01T21:30:00-04:00"), false) === "9:30pm");
const ten30 = bedtime(at("2026-11-25T16:46:00-05:00"));
check("bedtime is 10:30 pm the same evening", timeText(ten30, false) === "10:30pm" && ten30 > at("2026-11-25T16:46:00-05:00"));
check("bedtime of a night begun after midnight is already past", bedtime(at("2026-11-26T01:00:00-05:00")) < at("2026-11-26T01:00:00-05:00"));

// ---- Settings
const boston = { mode: "fixed", name: "Boston, Massachusetts, United States", lat: 42.35843, lon: -71.05977 };
const fixed = parseSettings({ location: boston }, "Los Angeles");
check("a fixed town is used, by its first name", fixed.where?.name === "Boston" && fixed.where.guess === false);
check("auto: the time zone's city is a guess", parseSettings({ location: { mode: "auto", name: "Auto" } }, "Los Angeles").where?.guess === true);
check("auto and no time zone: no place", parseSettings({ location: { mode: "auto", name: "Auto" } }, null).where === null);
check("a latitude out of range is refused", parseSettings({ location: { ...boston, lat: 123 } }, null).where === null);
check("NaN is refused", parseSettings({ location: { ...boston, lon: Number.NaN } }, null).where === null);
check("a broken value is refused", parseSettings({ location: "Boston" }, null).where === null);
check("defaults: 12-hour clock, sounds on, tips once", (() => { const s = parseSettings({}, null); return !s.hour24 && s.sounds && !s.tipsAlways; })());
check("Show tips on Always", parseSettings({ show_tips: "always" }, null).tipsAlways);
check("Show tips on Once, or a value the app does not know", !parseSettings({ show_tips: "once" }, null).tipsAlways && !parseSettings({ show_tips: 1 }, null).tipsAlways);

// ---- Controls
check("a wheel click turns by one", decode({ key: "encoder", action: "clockwise", delta: 1 })?.kind === "turn");
check("OK goes to the first card", decode({ key: "ok", action: "short" })?.kind === "first");
check("Start switches Tonight and Now", decode({ key: "start", action: "short" })?.kind === "toggle");
check("Back leaves", decode({ key: "back", action: "short" })?.kind === "leave");
check("a press or release alone does nothing", decode({ key: "start", action: "press" }) === null && decode({ key: "ok", action: "release" }) === null);
check("a held press counts once, like a short one", decode({ key: "start", action: "long" })?.kind === "toggle" && decode({ key: "ok", action: "long" })?.kind === "first");
check("a press still held repeats nothing", decode({ key: "start", action: "repeat" }) === null && decode({ key: "ok", action: "repeat" }) === null);

// ---- Help lines: capitals, CONTROL: ACTION pairs three spaces apart, Start first, Back always, within the room
const HELPS = [cardHelp("tonight"), cardHelp("now"), TIP_HELP];
const PAIRS = /^[A-Z]+: [A-Z ]+?(   [A-Z]+: [A-Z ]+?)*$/;
for (const [one, two] of HELPS) {
  check(`help fits: ${one}`, smallWidth(one) <= HELP_W && smallWidth(two) <= HELP_W, `${smallWidth(one)}, ${smallWidth(two)} of ${HELP_W}`);
  check(`help format: ${one} / ${two}`, PAIRS.test(one) && PAIRS.test(two) && one.startsWith("START: ") && two.includes("BACK: "));
}

// ---- Tips: a card about a control has the button's picture and two lines of at most TIP_W px of letters beside it,
// naming the control as the bar labels it; a card about an idea keeps the card layout, whose words fit or scroll.
// Every back sentence fits the back display's room.
const NAMED = { turn: /^Turn\b/, start: /\bStart\b/, holdStart: /^Hold Start\b/, ok: /\bOK\b/, hold: /^Hold OK\b/, back: /^Back\b/ };
for (const tip of TIPS) {
  if (tip.kind === "control") {
    const [a, b] = [smallWidth(tip.title) - 1, smallWidth(tip.lines[0]) - 1];
    check(`tip fits beside its picture: ${tip.title} / ${tip.lines[0]}`, a <= TIP_W && b <= TIP_W, `${a}, ${b} of ${TIP_W}`);
    check(`tip names its button: ${tip.title}`, NAMED[tip.button].test(tip.title));
  } else {
    for (const line of tip.lines) check(`idea tip line fits: ${line}`, smallWidth(line) <= TEXT_W, `${smallWidth(line)} of ${TEXT_W}`);
  }
  for (const line of tip.back) check(`tip's back line fits: ${line}`, smallWidth(line) <= HELP_W, `${smallWidth(line)} of ${HELP_W}`);
}
check("tips: the wheel, then Start/Pause, then the fist", TIPS.map((t) => (t.kind === "control" ? t.button : t.icon)).join() === "turn,start,hint-fist");
check("the fist tip explains it in steps", TIPS[2].lines.length >= 4 && TIPS[2].back.length >= 4);

// ---- Button words: on the front, a control's name is drawn in button blue and the rest of its line in the line's own
// colour, the parts side by side with no gap and no overlap; a line naming no control is one element as before.
const CONTROL_WORD = /^(Hold Start|Hold OK|Start\/Pause|Start|OK|Back|Turn)$/;
for (const tip of TIPS) {
  const front = tipFrame(tip, 0).filter((e): e is TextElement => e.type === "text" && e.display !== "back");
  for (const y of [...new Set(front.map((e) => e.y))]) {
    const parts = front.filter((e) => e.y === y).sort((p, q) => (p.x ?? 0) - (q.x ?? 0));
    const words = parts.map((e) => e.text).join(" ");
    check(`button words in blue: ${words}`, parts.every((e) => (CONTROL_WORD.test(e.text) ? e.color === BUTTON_BLUE : e.color !== BUTTON_BLUE)));
    // Each part starts where the one before ends: its letters' advances and one space.
    check(`button words line up: ${words}`, parts.every((e, i) => i === 0 || e.x === (parts[i - 1].x ?? 0) + smallWidth(`${parts[i - 1].text} `)));
    const right = (parts.at(-1)?.x ?? 0) + smallWidth(parts.at(-1)?.text ?? "") - 1;
    check(`button words fit: ${words}`, tip.kind === "idea" || right <= 15 + TIP_W, `ends at ${right}`);
  }
}
const pressStart = TIPS.find((t) => t.kind === "control" && t.button === "start");
check("Press Start: 'Start' in blue, 'Press' in white", pressStart !== undefined && tipFrame(pressStart, 0).some((e) => e.type === "text" && e.text === "Start" && e.color === BUTTON_BLUE) && tipFrame(pressStart, 0).some((e) => e.type === "text" && e.text === "Press" && e.color === "#FFFFFFFF"));
check("controlParts splits around names", JSON.stringify(controlParts("Hold OK to Start")) === JSON.stringify([{ text: "Hold OK", control: true }, { text: " to ", control: false }, { text: "Start", control: true }]));

// ---- The cards for a place
const night = createNight();
const options = { hour24: false, address: "http://192.168.1.20", name: "Backyard Sky" };
const guessed = { place: { lat: 34.05, lon: -118.24 }, name: "Los Angeles", guess: true };
night.replan(guessed, at("2026-11-25T15:00:00-08:00"));
const guessedTonight = night.cards("tonight", guessed, options, at("2026-11-25T15:00:00-08:00"));
check("while guessing, Tonight comes first and the Set town card last", guessedTonight[0].key === "summary" && guessedTonight.at(-1)?.key === "town");
check("only one Set town card", guessedTonight.filter((c) => c.key === "town").length === 1);
// 3 PM in Los Angeles: daylight, so Now has few cards of its own.
const guessedNow = night.cards("now", guessed, options, at("2026-11-25T15:00:00-08:00"));
const firstTonight = guessedNow.findIndex((c) => c.key === "summary");
check("Now starts with its own card", guessedNow[0].key === "now");
const inNow = new Set(guessedNow.slice(0, firstTonight).map((c) => c.focus));
check("the wheel goes on from Now's cards into tonight's, less the bodies Now shows", firstTonight > 0 && guessedNow.slice(0, firstTonight).every((c) => c.key.startsWith("now")) && guessedNow.slice(firstTonight).map((c) => c.key).join() === guessedTonight.filter((c) => c.focus === null || !inNow.has(c.focus)).map((c) => c.key).join(), guessedNow.map((c) => c.key).join());
check("no card twice in Now's list", new Set(guessedNow.map((c) => c.key)).size === guessedNow.length);
// A test run (Dec 1) found "the moon is being listed twice, in two different phases and in two different directions"
// (Moon now, then tonight's Moon at its best time). No body may show twice in Now's list, by day or by night.
const newYork = { place: { lat: 40.71, lon: -74.01 }, name: "New York", guess: false };
for (const iso of ["2026-12-01T08:00:00-05:00", "2026-12-01T20:00:00-05:00", "2026-12-13T21:30:00-05:00", "2027-06-10T22:00:00-04:00"]) {
  night.replan(newYork, at(iso));
  const list = night.cards("now", newYork, options, at(iso));
  const bodies = list.filter((c) => c.focus !== null).map((c) => c.focus);
  check(`no body twice on Now: ${iso}`, new Set(bodies).size === bodies.length, list.map((c) => c.title).join(", "));
}
night.replan(newYork, at("2026-12-01T08:00:00-05:00"));
check("by day the Moon shows once on Now: as it is now", night.cards("now", newYork, options, at("2026-12-01T08:00:00-05:00")).filter((c) => c.focus === "moon").map((c) => c.key).join() === "now-moon");
// A test run (Dec 1) asked "What does Morning Sky at 5:30AM mean?": "The focus is on night, not morning." Tonight's
// list puts the evening first, then later in the night in time order, then the meteor shower; a body not up by
// bedtime is shown when it is first well up before the last hours of the night; a card whose time could puzzle says
// when in words, first. Asked whether cards seen only before dawn should stay last or go, the answer was "Leave
// them out": a planet seen only before dawn is named on the Hidden card instead, and has no card of its own.
process.env.TZ = "America/Los_Angeles";
const la = { place: { lat: 34.05, lon: -118.24 }, name: "Los Angeles", guess: false };
const PART_ORDER = ["evening", "later", "dawn"];
for (const iso of ["2026-12-01T12:00:00-08:00", "2026-12-01T19:30:00-08:00", "2026-12-01T23:30:00-08:00"]) {
  const p = plan(la.place, at(iso), (n) => bedtime(n.from));
  const list = tonightCards(p, nextShower(la.place, at(iso), nearestMidnight), la, options);
  const bodies = list.filter((c) => c.focus !== null);
  const parts = bodies.map((c) => PART_ORDER.indexOf(partOfNight(p, c.at)));
  check(`the evening first, then later in the night: ${iso}`, parts.every((x, i) => i === 0 || x >= parts[i - 1]), list.map((c) => c.title).join(", "));
  check(`no card for a body seen only before dawn: ${iso}`, bodies.every((c) => partOfNight(p, c.at) !== "dawn"), list.map((c) => c.title).join(", "));
  const later = bodies.filter((c) => partOfNight(p, c.at) === "later").map((c) => c.at);
  check(`later in the night in time order: ${iso}`, later.every((t, i) => i === 0 || t >= later[i - 1]));
  check(`no "Morning sky", no "Before dawn" card: ${iso}`, list.every((c) => !c.pages.includes("Morning sky") && c.pages[0] !== "Before dawn"));
}
const laNoon = plan(la.place, at("2026-12-01T12:00:00-08:00"), (n) => bedtime(n.from));
const laList = tonightCards(laNoon, null, la, options);
check("Dec 1 in Los Angeles: Saturn (the evening) first; Venus (only before dawn) has no card", laList.filter((c) => c.focus !== null).map((c) => c.title).join() === "Saturn,Jupiter,Mars,Moon", laList.map((c) => c.title).join());
const laHidden = laList.find((c) => c.key === "hidden");
check("Venus is named on the Hidden card: before dawn", laHidden !== undefined && laHidden.pages.join("|").includes("Venus|Before dawn") && laHidden.head.join(" ").includes("Venus (before dawn)"), laHidden?.pages.join(" | "));
const jupiter = laList.find((c) => c.key === "jupiter");
check("Jupiter, rising at 10:25pm, is shown before midnight, not at its highest before dawn", jupiter !== undefined && jupiter.at < at("2026-12-02T00:00:00-08:00") && jupiter.pages.includes("Rises 10:25pm"));
check("Mars, first well up just after midnight, says so", laList.find((c) => c.key === "mars")?.pages[0] === "After midnight");
check("the summary counts tonight's things only", laList[0].pages.includes("4 things tonight") && !laList[0].pages.some((x) => x.includes("dawn")));
// Opened in the hours before dawn there is nothing earlier: every body shows at its first good moment, Venus too.
const laLate = plan(la.place, at("2026-12-02T03:30:00-08:00"), (n) => bedtime(n.from));
const lateList = tonightCards(laLate, null, la, options);
check("opened at 3:30 am: bodies up now shown now, Venus with a card", lateList.find((c) => c.key === "jupiter")?.at === laLate.now && lateList.some((c) => c.key === "venus"));
process.env.TZ = "America/New_York";

night.replan(guessed, at("2026-11-25T15:00:00-08:00"));
const note = guessNote(guessed, options);
check("guess note: that it is a guess, the town, how to change it", note.title === "Guessed" && note.lines[0] === "Los Angeles" && note.lines.length === 3 && note.back.at(-1)?.includes("> Apps > Backyard Sky > Your town") === true);
// The title stands still in bold; the town's name scrolls if long; the rest fits.
check("guess note title fits in bold", boldWidth(note.title) <= TEXT_W, `${boldWidth(note.title)} of ${TEXT_W}`);
for (const line of note.lines.slice(1)) check(`guess note line fits: ${line}`, smallWidth(line) <= TEXT_W, `${smallWidth(line)} of ${TEXT_W}`);
night.replan(null, at("2026-11-25T15:00:00-08:00"));
check("no place: only the Set town card", night.cards("tonight", null, options, at("2026-11-25T15:00:00-08:00")).length === 1);

// ---- Which night
const bostonPlace = { lat: 42.3584, lon: -71.0598 };
const nearDawn = plan(bostonPlace, at("2026-11-26T06:09:00-05:00")).night;
check("ten minutes before dawn, tonight is the coming night", !nearDawn.started && nearDawn.from > at("2026-11-26T12:00:00-05:00"));
const lateEvening = plan(bostonPlace, at("2026-11-25T23:00:00-05:00")).night;
check("late in the evening, tonight is the night going on", lateEvening.started && lateEvening.to < at("2026-11-26T07:00:00-05:00"));

// ---- Nights near the poles
const reykjavik = { lat: 64.1355, lon: -21.8954 };
const svalbard = { lat: 78.2232, lon: 15.6267 };
check("Reykjavik at midsummer: a bright night", plan(reykjavik, at("2027-06-21T15:00:00Z")).night.kind === "bright");
check("Svalbard at midsummer: midnight sun", plan(svalbard, at("2027-06-21T12:00:00Z")).night.kind === "midnight-sun");
check("Svalbard at midwinter: polar night", plan(svalbard, at("2026-12-21T12:00:00Z")).night.kind === "polar-night");
const midsun = plan(svalbard, at("2027-06-21T12:00:00Z"));
check("midnight sun: only the Moon can be up", midsun.sightings.every((s) => !s.up || s.body === "moon"));

// ---- Meteor showers: peak dates against IMO's 2027 calendar (Table 5, maximum dates for 2027, UT)
const IMO_2027: Record<string, string> = {
  Quadrantids: "2027-01-04", Lyrids: "2027-04-23", "Eta Aquariids": "2027-05-06", "Delta Aquariids": "2027-07-31",
  Perseids: "2027-08-13", Orionids: "2027-10-22", Leonids: "2027-11-18", Geminids: "2027-12-14", Ursids: "2027-12-23",
};
for (const s of SHOWERS) {
  const peak = peakTime(s, at("2027-01-01T00:00:00Z") - (s.name === "Quadrantids" ? 30 * DAY : 0));
  const imo = at(`${IMO_2027[s.name]}T12:00:00Z`);
  check(`${s.name} peaks on IMO's date`, Math.abs(peak - imo) <= DAY, new Date(peak).toISOString());
}
// A bar keeps its town's time zone, so each place is tried in its own.
process.env.TZ = "Australia/Sydney";
const fromSydney = nextShower({ lat: -33.8688, lon: 151.2093 }, at("2027-01-10T00:00:00Z"), nearestMidnight);
check("from Sydney in January the Lyrids come next", fromSydney?.shower.name === "Lyrids", fromSydney?.shower.name);
process.env.TZ = "America/New_York";
const fromBoston = nextShower({ lat: 42.3584, lon: -71.0598 }, at("2027-12-24T12:00:00-05:00"), nearestMidnight);
check("from Boston at Christmas the Quadrantids come next", fromBoston?.shower.name === "Quadrantids", fromBoston?.shower.name);

// ---- Every phrase fits the front display's room for text, apart from names and lists that scroll on purpose
const ROOM = TEXT_W;
const SCROLLS = /^(Guess: |http|Moon by |Next to |In the web page|.+, .+)/;
const places = [
  { place: { lat: 42.3584, lon: -71.0598 }, name: "Boston", zone: "America/New_York" },
  { place: { lat: -33.8688, lon: 151.2093 }, name: "Sydney", zone: "Australia/Sydney" },
  { place: { lat: 51.5085, lon: -0.1257 }, name: "London", zone: "Europe/London" },
  { place: { lat: 1.2897, lon: 103.8501 }, name: "Singapore", zone: "Asia/Singapore" },
];
const tooWide = new Set<string>();
const misordered = new Set<string>();
let phrases = 0;
for (const { place, name, zone } of places) {
  process.env.TZ = zone;
  for (let t = at("2026-12-01T20:00:00Z"); t < at("2028-12-01T20:00:00Z"); t += 23 * DAY) {
    const p = plan(place, t, (night) => bedtime(night.from));
    const tonight = tonightCards(p, nextShower(place, t, nearestMidnight), { place, name, guess: false }, options);
    // The night's order, and no card for a body seen only before dawn, in every season.
    const parts = tonight.filter((c) => c.focus !== null).map((c) => PART_ORDER.indexOf(partOfNight(p, c.at)));
    if (!parts.every((x, i) => x < 2 && (i === 0 || x >= parts[i - 1]))) {
      misordered.add(`${name} ${new Date(t).toISOString().slice(0, 10)}`);
    }
    // The summary's back lines stand still: no scrolling on the first card's back.
    for (const line of tonight[0].head.slice(1)) if (smallWidth(line) > HELP_W) tooWide.add(line);
    const cards = [...tonight, ...nowCards(p, t, options)];
    for (const c of cards) {
      for (const phrase of c.pages) {
        phrases++;
        if (smallWidth(phrase) > ROOM && !SCROLLS.test(phrase)) tooWide.add(phrase);
      }
    }
  }
}
check(`all ${phrases} phrases fit or scroll on purpose, and the summary's back lines fit`, tooWide.size === 0, [...tooWide].join(" | "));
check("in every season and place: the evening first, then later, and no before-dawn card", misordered.size === 0, [...misordered].join(", "));

console.log(failures === 0 ? "\nALL RULES HOLD" : `\n${failures} FAILED`);
process.exit(failures === 0 ? 0 : 1);
