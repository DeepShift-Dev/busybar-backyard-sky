// Backyard Sky: what is worth looking at in tonight's sky from your town, worked out on the bar with no network.
//
//   Start: Tonight or Now   OK: first card   Turn: next or previous card   Back: leave
//
// This file only wires the parts together: the state of the app, what each control does to it, and when to draw.
// The slow part, working out the night (about a second on the bar), runs while the opening animation plays, when
// the town changes and every half hour: never in answer to a button. No press is lost: one during the opening cuts
// it short, one during a message puts it away, and both then do their job; one while the app works waits for it.
// While the town is only a guess, a note says so (and how to set it) over the first card, at every launch: a press
// during the opening or the note only makes way for it, so the note is not missed.

import { device } from "@shared/device";
import manifest from "./appmeta/manifest.json";
import { readSettings, timeZoneName, webAddress } from "./bar.ts";
import { GOLD, SKY_BLUE } from "./colors.ts";
import { type Card, type Options, guessNote, townPath } from "./deck.ts";
import { type Intent, decode } from "./input.ts";
import { every, later } from "./later.ts";
import { type Mode, createNight } from "./night.ts";
import { createScreen } from "./screen.ts";
import { type Settings, parseSettings, placeKey } from "./settings.ts";
import { MINUTE } from "./sky/units.ts";
import { click } from "./sound.ts";
import { createTips, markTipsSeen, tipsThisLaunch } from "./tips.ts";
import { backMessage, cardFrame, cardHelp, intro, messageFrame, tipFrame } from "./views.ts";

const APP = manifest.id;
/** Each phrase on line 2 stays this long (3 s until Nov 30, when a test run asked for "a little faster"). */
const PAGE_MS = 2400;
/** A change made in the web page shows within this. */
const SETTINGS_MS = 4000;
/** The Now cards follow the sky this often; tonight's plan is checked for age this often. */
const NOW_MS = MINUTE;
const REPLAN_CHECK_MS = 5 * MINUTE;
/** The opening animation's length: tools/make_art.py draws 44 frames at 25 a second. */
const INTRO_MS = 1700;
/** Each line of a message stays this long; after its last, the message goes. */
const NOTICE_MS = 2000;
/** Time for a "working it out" frame to go out before the slow part holds the app. */
const BEFORE_SLOW_MS = 100;

/**
 * A short message in place of the card: front title and lines in turn, the back display's title and lines, `busy`
 * while the app works something out, `alone` when a press only puts it away (the guess note).
 */
type Notice = { icon: string; title: string; lines: string[]; back: string[]; busy: boolean; alone: boolean };

function report(err: unknown): void {
  console.error(`${APP}: ${err instanceof Error ? err.message : String(err)}`);
}

function main(): void {
  const screen = createScreen(APP, device, report);
  const night = createNight();
  const timers = { page: every(), now: every(), settings: every(), replan: every(), start: later(), notice: every(), slow: later() };
  const tips = createTips(
    () => draw(),
    () => {
      markTipsSeen();
      startCards();
    },
  );

  let stopped = false;
  let planned = false; // the night is worked out, so the cards can show
  let ready = false; // the opening is over, run out or cut short
  let withTips = false;
  let early: Intent | null = null; // a press during the opening, before the night was worked out
  let held: Intent | null = null; // a press while the app works something out
  let mode: Mode = "tonight";
  let cards: Card[] = [];
  let index = 0;
  let page = 0;
  let notice: Notice | null = null;
  let noticeLine = 0;
  let blinkNext = false;
  let stale = false; // the place changed while the cards were not showing
  let restyled = false; // the clock style changed while the cards were not showing
  let settings: Settings = parseSettings({}, null);
  let timeZone: string | null = null;
  let options: Options = { hour24: false, address: null, name: manifest.name };

  // ---- Drawing

  function draw(): void {
    if (stopped) return;
    const help = cardHelp(mode);
    if (notice) return screen.show(messageFrame(notice.icon, notice.title, notice.lines[noticeLine], SKY_BLUE, help, notice.back));
    const tip = tips.card;
    if (tip) return screen.show(tipFrame(tip, tips.line));
    const shown = cards[index];
    if (!shown) return;
    screen.show(cardFrame(shown, page, night.plan, help), blinkNext ? GOLD : undefined);
    blinkNext = false;
  }

  /** Shows card `at` from its first phrase, the phrases then taking turns. */
  function show(at: number): void {
    index = at;
    page = 0;
    draw();
    timers.page.start(PAGE_MS, () => {
      page += 1;
      draw();
    });
  }

  /** Puts a message up, drawn at once unless `quiet` (the caller draws); its lines take turns, then it goes. */
  function say(next: Notice, quiet = false): void {
    notice = next;
    noticeLine = 0;
    if (!quiet) draw();
    timers.notice.start(NOTICE_MS, () => {
      noticeLine += 1;
      if (noticeLine >= next.lines.length) {
        timers.notice.clear();
        notice = null;
        // The card under the guess note starts from its first phrase.
        if (next.alone) return show(index);
      }
      draw();
    });
  }

  function tell(icon: string, title: string, line: string, busy: boolean, head = line): void {
    say({ icon, title, lines: [line], back: [title, head], busy, alone: false });
  }

  // ---- The night

  /** The cards for the mode; the wheel stays on the same card where it can. */
  function deal(): void {
    const keep = cards[index]?.key;
    cards = night.cards(mode, settings.where, options, Date.now());
    index = Math.max(0, cards.findIndex((c) => c.key === keep));
  }

  function replan(): void {
    night.replan(settings.where, Date.now());
    deal();
  }

  /** Plans again for a new place, saying so first, since the bar is busy for a moment. */
  function replanVisibly(): void {
    tell("compass", "New town", "Working it out...", true);
    timers.slow.set(BEFORE_SLOW_MS, () => {
      replan();
      // A press that came while the app was busy does its job now.
      const press = held;
      held = null;
      openCards(press);
    });
  }

  /** Reads the settings: a new place means a new plan; a new clock style is applied at once. */
  async function followSettings(): Promise<void> {
    const next = await readSettings(timeZone);
    // A bar that did not answer this time changes nothing.
    if (!next || stopped) return;
    const moved = placeKey(next) !== placeKey(settings);
    const clockChanged = next.hour24 !== settings.hour24;
    settings = next;
    options = { ...options, hour24: next.hour24 };
    // During the opening and the tips, changes wait for the cards (startCards).
    const cardsShowing = ready && !tips.card;
    if (moved && cardsShowing) replanVisibly();
    else if (moved) stale = true;
    else if (clockChanged && cardsShowing) {
      deal();
      draw();
    } else if (clockChanged) restyled = true;
  }

  // ---- Start-up

  async function boot(): Promise<void> {
    screen.show([...intro(), ...backMessage(manifest.name, "Working out tonight's sky...")]);
    const started = Date.now();
    timeZone = await timeZoneName();
    options = { ...options, address: await webAddress() };
    // Settings the bar does not hand over: the defaults, Show tips on Once among them.
    settings = (await readSettings(timeZone)) ?? parseSettings({}, timeZone);
    options = { ...options, hour24: settings.hour24 };
    if (stopped) return;
    replan();
    planned = true;
    blinkNext = cards.some((c) => c.special);
    withTips = tipsThisLaunch(settings.tipsAlways);
    timers.settings.start(SETTINGS_MS, () => void followSettings().catch(report));
    timers.replan.start(REPLAN_CHECK_MS, () => {
      if (!ready || tips.card || notice || !night.stale(Date.now(), "tonight")) return;
      replan();
      draw();
    });
    // A press during the opening has waited for the night: the opening ends now.
    if (early) return begin(early);
    timers.start.set(Math.max(0, INTRO_MS - (Date.now() - started)), () => begin(null));
  }

  /** The opening is over: the tips come first when due (a press only cut the opening short), else the cards and the press. */
  function begin(press: Intent | null): void {
    timers.start.clear();
    ready = true;
    early = null;
    if (withTips) return tips.start();
    startCards(press);
  }

  function startCards(press: Intent | null = null): void {
    if (stopped) return;
    if (stale) replan();
    else if (restyled) deal();
    stale = false;
    restyled = false;
    openCards(press);
  }

  /**
   * The first card, and the press that was waiting, if any. While the town is only a guess, the guess note comes
   * over the first card instead, and the press only made way for it.
   */
  function openCards(press: Intent | null): void {
    timers.notice.clear();
    notice = null;
    const guess = settings.where?.guess ? settings.where : null;
    if (guess) say({ icon: "compass", ...guessNote(guess, options), busy: false, alone: true }, true);
    show(0);
    if (!guess && press) act(press);
  }

  // ---- Controls

  function toggleMode(): void {
    if (!settings.where) return tell("compass", "Set town first", "In the web page", false, townPath(options));
    mode = mode === "tonight" ? "now" : "tonight";
    cards = [];
    deal();
    show(0);
    if (mode === "tonight") return timers.now.clear();
    timers.now.start(NOW_MS, () => {
      if (night.stale(Date.now(), "now")) replan();
      else deal();
      draw();
    });
  }

  function act(intent: Intent): void {
    // A true modulo: one event may turn back further than the list is long.
    if (intent.kind === "turn") show((((index + intent.delta) % cards.length) + cards.length) % cards.length);
    else if (intent.kind === "first") show(0);
    else if (intent.kind === "toggle") toggleMode();
  }

  function quit(): void {
    stopped = true;
    for (const timer of Object.values(timers)) timer.clear();
    tips.stop();
    screen.close();
    // No clearing of the displays: the bar takes them back as the app ends (and 1.3.1 clears them on Back itself).
    // The listener is the last thing keeping the app alive: let go of it once this callback has returned.
    later().set(0, unbind);
  }

  const unbind = listen("input", (event) => {
    const intent = decode(event);
    if (stopped || !intent) return;
    if (intent.kind === "leave") {
      if (!tips.card) return quit();
      // Back puts the tips away and stays. Firmware 1.3.1 has just taken the app's elements away: draw them all again.
      screen.reset();
      return tips.end();
    }
    click(APP, settings.sounds);
    if (!ready) {
      // During the opening: it ends now, or as soon as the night is worked out.
      if (planned) begin(intent);
      else early = intent;
      return;
    }
    if (notice?.busy) {
      held = intent;
      return;
    }
    if (notice) {
      // A message is put away, and the press does its job too; the guess note only gives way to the card under it.
      timers.notice.clear();
      const alone = notice.alone;
      notice = null;
      if (alone) return show(index);
    }
    if (tips.card) return tips.step(intent.kind === "turn");
    act(intent);
  });

  void boot().catch(report);
}

main();
