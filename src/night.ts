// Tonight's plan for the place, kept between redraws, and the cards made from it. No device imports.

import { bedtime, nearestMidnight } from "./clock.ts";
import { type Card, type Options, type Where, nowCards, tonightCards, townCard } from "./deck.ts";
import { type ShowerNight, nextShower } from "./sky/showers.ts";
import { type Plan, plan as makePlan } from "./sky/tonight.ts";
import { HOUR, MINUTE } from "./sky/units.ts";

/** Tonight's list, or what is up at this moment. */
export type Mode = "tonight" | "now";

/** The plan is made again this often, and at dawn, so the list moves on to the next night. */
const REPLAN_EVERY = 30 * MINUTE;
/** The Now cards need positions this far ahead (for "sets at"); past it the plan is made again. */
const TRACK_MARGIN = 2 * HOUR;

export interface Night {
  readonly plan: Plan | null;
  /** The slow part (about a second on the bar): the plan and the next meteor shower for a place, or none. */
  replan(where: Where | null, now: number): void;
  /** True when the plan should be made again: old, past dawn, or Now has run past its positions. */
  stale(now: number, mode: Mode): boolean;
  /** The cards for a mode, from the plan: Now's first and then tonight's, so the wheel goes on from Now. Quick. */
  cards(mode: Mode, where: Where | null, options: Options, now: number): Card[];
}

export function createNight(): Night {
  let plan: Plan | null = null;
  let shower: ShowerNight | null = null;
  let plannedAt = 0;
  return {
    get plan() {
      return plan;
    },
    replan(where, now) {
      plan = where ? makePlan(where.place, now, (night) => bedtime(night.from)) : null;
      shower = where ? nextShower(where.place, now, nearestMidnight) : null;
      plannedAt = now;
    },
    stale(now, mode) {
      if (!plan) return false;
      if (mode === "now" && now > plan.track.end - TRACK_MARGIN) return true;
      return now - plannedAt >= REPLAN_EVERY || now >= plan.night.to;
    },
    cards(mode, where, options, now) {
      if (!where || !plan) return [townCard(null, options, now)];
      const tonight = tonightCards(plan, shower, where, options);
      // While the app is only guessing the place, the card that says how to set it comes last: out of the way, and one
      // turn back from the first card.
      if (where.guess) tonight.push(townCard(where, options, now));
      if (mode !== "now") return tonight;
      // Now's cards are few by day: the wheel goes on from them into tonight's, leaving out tonight's card for any body
      // Now already shows, so the Moon is never there twice (at another moment, in another place and phase).
      const current = nowCards(plan, now, options);
      const shown = new Set(current.map((c) => c.focus));
      return [...current, ...tonight.filter((c) => c.focus === null || !shown.has(c.focus))];
    },
  };
}
