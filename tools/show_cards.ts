// Prints the cards the app would show for a place and a moment, without a bar.
//
//   TZ=America/New_York node tools/show_cards.ts <lat> <lon> <ISO time> [town name]
//   TZ=America/New_York node tools/show_cards.ts 42.3584 -71.0598 2026-11-25T15:00:00-05:00 Boston
//
// Times print in the time zone Node runs in, as the bar prints them in its own: set TZ to the town's zone.
// (node: the emulator's own Node 24, which runs .ts files as they are; see the README.)

import { bedtime, nearestMidnight } from "../src/clock.ts";
import { type Card, nowCards, tonightCards } from "../src/deck.ts";
import { nextShower } from "../src/sky/showers.ts";
import { plan } from "../src/sky/tonight.ts";

const [latText, lonText, when, name = "Here"] = process.argv.slice(2);
const lat = Number(latText);
const lon = Number(lonText);
const now = Date.parse(when ?? "");
if (!(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180) || !Number.isFinite(now)) {
  console.error("usage: node tools/show_cards.ts <lat> <lon> <ISO time> [town name]");
  process.exit(2);
}

const place = { lat, lon };
const options = { hour24: false, address: "http://192.168.1.20", name: "Backyard Sky" };
const tonight = plan(place, now, (night) => bedtime(night.from));
const shower = nextShower(place, now, nearestMidnight);
const print = (c: Card): void => console.log(`[${c.icon}] ${c.title}: ${c.pages.join(" | ")}\n    back: ${c.head.join(" / ")}`);

console.log(`Night: ${tonight.night.kind}, ${new Date(tonight.night.from).toString().slice(0, 21)} to ${new Date(tonight.night.to).toString().slice(0, 21)}`);
tonightCards(tonight, shower, { place, name, guess: false }, options).forEach(print);
console.log("--- Now");
nowCards(tonight, now, options).forEach(print);
