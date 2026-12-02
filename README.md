# Backyard Sky

What is worth looking at in tonight's sky from your town, worked out on a BUSY Bar with no network: the Moon, the
five planets you can see without a telescope and the next meteor shower. Each one comes with which way to face,
how high to look (in fists held at arm's length) and when. Simple enough for a ten-year-old to read at a glance.
Astronomy only.

![The catalog's screenshots in order: tonight's summary, the Moon, Jupiter, the Geminids on their peak night, Now and the fist tip, with the back displays of the first four](media/screens.png)

*The catalog's screenshots, in the same order. Taken in the BUSY Bar Emulator with the settings at their defaults
(town on Auto, so the app guesses Los Angeles from the bar's time zone), at 7:30 pm on the Geminids' peak night,
13 December 2026. Left, the front display; right, for the first four, the back display: the view when you face the
card's way, with the horizon, fist lines and the Moon and planets where they will be.*

App id `io.github.deepshift-dev.bkyardsk`, category Info & Feeds. The catalog description is [CATALOG.md](CATALOG.md);
how accurate it is, and why a town is plenty without GPS, is [GATE.md](GATE.md).

## Using it

| Control | Does |
| --- | --- |
| Turn the wheel | Next or previous card (a soft click answers every control) |
| OK | Back to the first card |
| Start/Pause | Tonight, or Now: what is up at this moment, followed minute by minute; turning the wheel goes on from Now into tonight's cards, leaving out any body Now already shows |
| Back | Leave the app |

No control has a hold of its own: a press held a moment longer counts as a press. No press is lost: one during the
opening animation cuts it short and does its job, one during a message puts it away and does its job, and one while
the app works out a new town waits for it. While the town is a guess, a note comes first instead (see Settings), and a
press only puts it away.

The cards follow the night, evening first: **Tonight** (when it gets dark, how many things to see tonight), then
**the Moon** (its picture shows the phase, lit on the side your hemisphere sees lit) and **each planet**: those up this
evening, brightest first, then those up later in the night, in time order; **the next meteor shower**; then **Hidden**
(planets not out tonight, and why: near the Sun, up by day, too low, or seen only before dawn), and **Set town** last
while the town is a guess (where to set it: one turn back from Tonight). The app is about the night, not the morning:
a body seen only in the last three hours before dawn has no card. Each body's time is its best moment before bedtime
(10:30 pm); one not well up by then is shown the first time it is two fists up later in the night. A card first well
up after midnight says "After midnight" first while it is still evening. Opened in the last three hours before dawn,
the app shows each body that is up at its first good moment from then. Line 2 of a card changes every 2.4 seconds:
where to face, how high, when, then extras such as "Next to Mars" or "Rises 10:25pm". The back display always names the controls on its last
two lines (`START: NOW   OK: FIRST   TURN: NEXT`, then `BACK: LEAVE`). The status lights blink gold at launch on a
special night: a meteor shower's peak, or the Moon beside a planet.

First launch: an opening animation while the night is worked out, then three tips: "Turn / next thing to see",
"Press Start / sky right now", and "How high?", which shows how to measure in fists in five short steps (arm out, a
fist, its bottom on the horizon, its top is 1 fist up, stack fists to count), with the same in sentences on the back
display. The two about a control show a picture of that button beside the words, the wheel or the Start/Pause plate as
seen from above, with the control's name in blue. They move on by themselves; any control moves on to the next tip (or
the fist tip's next step) and does nothing else, and Back puts them away and stays in the app. They show until they
have been seen to the end once (an app closed partway through shows them again), or at every launch with Show tips on
Always.

## Settings (the bar's web page, Apps)

- **Your town:** turn off Auto-detect location, type your town in Search city and pick it from the list (not listed:
  the nearest bigger town; within 100 km is close enough). With auto-detect on, the app receives no coordinates;
  it then guesses from the city of the bar's time zone. At every launch a note says so ("Guessed" over "Los Angeles",
  then where to set it, about 6 seconds, the whole path on the back display) and then gives way to Tonight;
  every summary says "Guess" too.
- **24-hour clock**, and **Sounds**: a soft click on every control.
- **Show tips:** Once (the default: the tips show the first time the app opens) or Always (every time it opens).

A change made in the web page shows within 5 seconds.

## How it is built

Strict TypeScript, no network; busy-lib supplies types and font tables, and none of its code runs on the bar. Everything in `src/sky/` and `src/deck.ts` is pure:
the same code runs on the bar and in the tests.

| Module | Job |
| --- | --- |
| `src/sky/astro.ts` | Positions of the Sun, Moon and planets: Paul Schlyter's published low-precision method ("How to compute planetary positions"), topocentric for the Moon; planet brightness |
| `src/sky/track.ts` | Each body sampled every 2 hours (Moon) or 4 (the rest) and interpolated, so the bar can scan a night cheaply; rising and setting found by root finding |
| `src/sky/tonight.ts` | Which night is "tonight", when it is dark, and when and where each body can be seen |
| `src/sky/showers.ts` | The International Meteor Organization's working list; each peak found every year from the Sun's longitude |
| `src/sky/places.ts`, `words.ts`, `units.ts` | The bar's time-zone cities; compass words, fists and Moon phase names; time units |
| `src/deck.ts` | The cards and their phrases, from a night's plan |
| `src/settings.ts` | The settings, checked (a town out of range is refused) |
| `src/views.ts` | The two displays: front card, and the back display's half-sky view |
| `src/night.ts` | Tonight's plan for the place, kept between redraws and made again when stale, and the cards from it |
| `src/input.ts` | What a control means: turning the wheel, OK, Start/Pause, Back as intents, a held press counting as a press (pure, tested) |
| `src/tips.ts` | The tips: each control moves on one card, one turn of the wheel counts once, Back ends them, seen only once ended (tested) |
| `src/buttons.ts` | Pictures of the bar's own buttons for the tips, one small pixel picture each, and the control names in button blue (`#66CCFF`) on the front, the same in every app of this family |
| `src/main.ts` | Only the wiring: state, what each control does, when to draw, start-up and a clean exit on Back |
| `shared/device.ts` | The six calls the app makes to the bar (draw, clear, its settings, the time zone, Wi-Fi status, the click), with plain `fetch` under busy-lib's method names (see Memory below) |
| `src/screen.ts`, `later.ts`, `bar.ts`, `sound.ts`, `clock.ts`, `widths.ts`, `colors.ts` | One draw request in flight with only changed elements sent, a new frame swapped in by one request per display when it fits (the elements going away go first, moved off the display, and are cleared after, so old and new never show together; at most 20 elements a request), a frame the bar refuses kept and sent again (see Firmware 1.5.1 below), and a whole redraw with no clear first after Back puts the tips away (firmware 1.3.1 clears an app's elements on Back); every timer of the app, one-shot or repeating, none ever cleared after it fired; what the app asks the bar; the click; local time; font widths; the app's colours |

The slow part, working out the night (about a second on the bar), happens while the opening animation plays, when
the town changes (with "Working it out..." on screen) and every half hour: never in answer to a button.

**Firmware 1.5.1.** While a BUSY or custom timer runs, firmware 1.5.1 refuses an app's draws and clears (409).
The screen then keeps the newest frame and sends it again, whole, every 5 seconds until the bar takes it, without
logging the expected refusal. `tools/test_screen.ts` plays this with a stand-in bar: the app is emulator-tested on
firmware 1.5.1 and 1.4.1, but in the emulator a BUSY session closes the app instead of refusing its draws.

**Memory.** busy-lib's own client loads all 52 of the bar's API calls and keeps that code in memory the whole time an
app runs. The app makes only six, so `shared/device.ts` makes them itself and keeps busy-lib for its types (with
busy-lib's client the peak was about 139 KiB). Emulator-tested on firmware 1.5.1 and 1.4.1, across a first launch
with the tips and the guess note, every card, Now and a whole turn of the wheel, the heap peak is 102 to 106 KiB of
the 128 KiB the manifest asks for (the bar's default).

## Tests (no bar needed)

The emulator's own Node 24 runs the `.ts` files as they are
(`"$HOME/Applications/BUSY Bar Emulator.app/Contents/Resources/node/bin/node"`, or `npm test` with Node 24):

- `tools/test_rules.ts`: words and times, settings checks, which night is tonight, polar nights and the midnight
  sun, every shower's peak date against IMO's 2027 calendar, and every phrase fitting the 72-pixel display.
- `tools/test_accuracy.ts`: positions and rising and setting times against NASA JPL Horizons answers kept in
  `tests/reference/` (fetched once by `tools/fetch_reference.py`). Results: `tests/accuracy-results.md`.
- `tools/test_location.ts`: what a wrong location changes. Results: `tests/location-results.md`.
- `npm test` only checks; `npm run results` prints every table and rewrites the two results files.
- `tools/test_screen.ts`: the screen helper against a stand-in bar: the one-request swap (old elements moved off in
  the same request and first, cleared after, at most 20 elements a request), a bar that refuses draws and clears, as firmware
  1.5.1 does while a timer runs, and one that takes the elements away on Back, as firmware 1.3.1 does.
- `tools/test_tips.ts`: the tips: one card (or fist step) per press, one per turn of the wheel, running out, Back, a
  close midway.
- `tools/test_rules.ts` also checks held presses, that every help line keeps the shared format and fits, that each
  tip's two lines fit the 56 px beside its button picture with the control's name in blue and lined up, the card
  order (the evening first, then later in the night, the meteor shower; no card for a body seen only before dawn,
  which the Hidden card names; Set town last; Now's cards then tonight's), the "After midnight" words, and the guess
  note.
- `tools/show_cards.ts <lat> <lon> <ISO time> [town]`: the cards for any place and moment.

Type check: `npx tsc` (or `busy-emulator typecheck`). Special nights in the emulator: `busy-emulator time set
2026-12-13T19:30:00-08:00` (the Geminids over Los Angeles), then `busy-emulator time reset` afterwards.

## Art and sound

Every picture but the tips' buttons (`src/buttons.ts`) is drawn by `tools/make_art.py`: the planet globes are rendered and turned pixel by pixel (Jupiter's
belts and red spot, Mars's dark lands and polar cap, Saturn's rings), the Moon comes in 16 phases for each
hemisphere, and the back display's small pictures and skyline are PNGs. The animations are packed with the BUSY Bar
firmware's own encoder. The same tool draws the two app icons (a crescent Moon and a star) and writes them into
`src/appmeta`. The font width tables are `tools/make_widths.py` from busy-lib's font maps. The only sound, a soft
click on every control, is two struck notes computed by `tools/make_sounds.py` and set at the soft level for frequent
taps (-20 dBFS).

Letter widths are measured from the BUSY Bar's built-in fonts (SIL Open Font License 1.1, based on Ark Pixel Font, © 2021 TakWolf, © 2024-2026 Flipper FZCO).

## Support

Questions, bugs and ideas are welcome: open an issue in this repository on GitHub.

## Licence

MIT: see [LICENSE](LICENSE).
