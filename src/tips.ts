// The tips: three short cards, one control or idea each, after the opening animation. They follow each other by
// themselves; any control moves on at once (to the card's next line, or the next card) and does nothing else, so
// nothing is skipped by accident; Back puts them away and stays in the app. They are marked seen only once they have
// ended, so an app closed partway through shows them again next time. The Show tips setting can ask for them at every
// launch.

import type { Button } from "./buttons.ts";
import { later } from "./later.ts";

/**
 * A card that teaches a control shows a picture of that button beside two lines: the control, then what it does.
 * A card that teaches an idea (how high "3 fists up" is) keeps the app's card layout, with an animation of its own,
 * and steps through its lines one at a time. `back`: the same said in sentences on the back display, one per line.
 */
export type Tip =
  | { readonly kind: "control"; readonly button: Button; readonly title: string; readonly lines: readonly [string]; readonly back: readonly string[] }
  | { readonly kind: "idea"; readonly icon: string; readonly title: string; readonly lines: readonly string[]; readonly back: readonly string[] };

export const TIPS: readonly Tip[] = [
  { kind: "control", button: "turn", title: "Turn", lines: ["next thing to see"], back: ["Turn the wheel for the next thing to see."] },
  { kind: "control", button: "start", title: "Press Start", lines: ["sky right now"], back: ["Press Start for the sky right now,", "and again for tonight's list."] },
  {
    kind: "idea",
    icon: "hint-fist",
    title: "How high?",
    lines: ["Hold arm out", "Make a fist", "Fist on horizon", "Top: 1 fist up", "Stack to count"],
    back: [
      "Hold your arm out straight and make a fist.",
      "Put the bottom of the fist on the horizon:",
      "its top is 1 fist up. Put fist on fist to",
      "count higher: 3 fists up is three fists.",
      "9 fists up is straight overhead.",
    ],
  },
];

/** How long a card of one line stays when no control moves it on; each line of a longer card stays LINE_MS. */
export const TIP_MS = 2600;
export const LINE_MS = 2200;
/**
 * A wheel turn this soon after a card or line came up does not move it on: one turn of the wheel sends several clicks,
 * and the rest of a turn that moved on once must not skip the next.
 */
export const TURN_GUARD_MS = 600;

export interface Tips {
  /** The card showing, or null when none is. */
  readonly card: Tip | null;
  /** Which of the card's lines shows. */
  readonly line: number;
  /** Shows the cards from the first. */
  start(): void;
  /**
   * A control used while a card shows: its next line, else the next card, or the end after the last. A turn too soon
   * counts for nothing.
   */
  step(turn: boolean): void;
  /** Puts them away (Back): they count as seen. */
  end(): void;
  /** Stops them without counting them as seen: the app is closing. */
  stop(): void;
}

/** `onChange` runs whenever another card (or none) should be drawn; `onDone` once, when the cards have ended. */
export function createTips(onChange: () => void, onDone: () => void, now: () => number = Date.now): Tips {
  const timer = later();
  let at = -1;
  let line = 0;
  let shownAt = 0;
  const finish = (): void => {
    if (at < 0) return;
    at = -1;
    timer.clear();
    onDone();
  };
  /** Shows what is now at `at` and `line`, and books the next step. */
  const showNow = (): void => {
    shownAt = now();
    timer.set(TIPS[at].lines.length > 1 ? LINE_MS : TIP_MS, next);
  };
  const next = (): void => {
    if (at >= 0 && line + 1 < TIPS[at].lines.length) {
      line += 1;
      showNow();
    } else if (at + 1 < TIPS.length) {
      at += 1;
      line = 0;
      showNow();
    } else {
      finish();
    }
    onChange();
  };
  return {
    get card() {
      return at >= 0 ? TIPS[at] : null;
    },
    get line() {
      return line;
    },
    start() {
      at = -1;
      line = 0;
      next();
    },
    step(turn) {
      if (at < 0) return;
      if (turn && now() - shownAt < TURN_GUARD_MS) return;
      next();
    },
    end() {
      if (at < 0) return;
      finish();
      onChange();
    },
    stop() {
      at = -1;
      timer.clear();
    },
  };
}

const KEY = "tips";
const SEEN = "seen";

/** Whether this launch shows the tips: always with Show tips on Always, else until they have been seen once. */
export function tipsThisLaunch(always: boolean): boolean {
  if (always) return true;
  try {
    return localStorage.getItem(KEY) !== SEEN;
  } catch {
    // Storage that cannot be read: no tips rather than tips on every launch.
    return false;
  }
}

/** Remembers that the tips were seen: written once in the app's life. */
export function markTipsSeen(): void {
  try {
    if (localStorage.getItem(KEY) !== SEEN) localStorage.setItem(KEY, SEEN);
  } catch {
    // Not remembered: the tips show once more next time, which does no harm.
  }
}
