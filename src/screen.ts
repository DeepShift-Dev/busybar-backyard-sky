// The app's one way to the displays. It keeps a single request in flight, sends only the elements that changed,
// and takes away the ones a new frame no longer has.
//
// A new frame replaces the old one in a single draw: the elements it no longer has go in the same request, moved off
// the display (x OFF_X), so the bar never shows old and new together, nor a gap between them. They are cleared after,
// which shows nothing. (A draw can only add or replace elements; only a clear removes them.)
//
// A request can be refused. Firmware 1.5.1 answers 409 to an app's draws and clears while a BUSY or custom timer
// runs (the timer's screen holds the displays). Nothing breaks: the newest frame is kept and sent again, after a
// clear and whole, every RETRY_MS until the bar takes it. Those refusals are expected, so they are not reported.
//
// Firmware 1.3.1 takes an app's elements away on a short Back. When the app stays (Back puts the tips away), it calls
// reset(): the next frame is sent whole, with no clear first (on later firmware nothing was taken away, and a clear
// would leave the display empty for a moment), and a request already on its way when the elements went is not
// reported.

import type { DisplayClearParams, DisplayDrawParams } from "@busy-app/busy-lib";
import { later } from "./later.ts";

export type Element = NonNullable<DisplayDrawParams["elements"]>[number];

/** The two calls the screen makes: the app's device client (shared/device.ts), or a stand-in in the tests. */
export interface Displays {
  DisplayDraw(params: DisplayDrawParams): Promise<void>;
  DisplayClear(params?: DisplayClearParams): Promise<void>;
}

/** The bar's middle priority for an app's drawing: a BUSY session or the system can still take the screen. */
const PRIORITY = 50;
/** How long a frame the bar did not take waits before it is sent again. */
export const RETRY_MS = 5000;
/** Where an element the new frame no longer has goes until it is cleared: far off the left of both displays. */
export const OFF_X = -1000;
/**
 * Elements a draw request carries at most, the house limit, so a whole card change on the back display does not have to
 * fit the heap at once. The elements going away come first, so the old frame goes at once when they fit in one
 * request (a card change has at most 14); the changed elements follow, in as many requests as they need.
 */
export const MAX_PER_REQUEST = 20;

/** Whether the bar refused a request because something of higher priority holds the displays. */
export function refused(err: unknown): boolean {
  if (err === null || typeof err !== "object") return false;
  const { status, message } = err as { status?: unknown; message?: unknown };
  return status === 409 || (typeof message === "string" && /low priority/i.test(message));
}

export interface Screen {
  /**
   * Shows this frame. Frames asked for while one is being sent are skipped, except the newest.
   * With `led`, the status lights blink in that colour (#RRGGBBAA) as the frame goes out.
   */
  show(frame: Element[], led?: string): void;
  /** The bar may have taken the elements away (firmware 1.3.1 does on Back): the next frame goes whole. */
  reset(): void;
  /** Stops sending. */
  close(): void;
}

export function createScreen(app: string, displays: Displays, report: (err: unknown) => void): Screen {
  /** What the displays show, as far as the app knows: element id to the JSON last sent. */
  let shown = new Map<string, string>();
  let wanted: Element[] | null = null;
  let busy = false;
  let closed = false;
  /** After a failed request the displays are in an unknown state: the next frame clears them and is sent whole. */
  let clearFirst = false;
  /** After a reset: the next frame sends every element again, over what is there, and moves the rest off. */
  let whole = false;
  /** From a failed request until one goes through: a run of the same failure is reported once. */
  let failing = false;
  /** A blink waiting for a draw that goes through. */
  let blink: string | undefined;
  /** Counts resets: a request sent before the latest one may fail for that reason alone. */
  let resets = 0;
  const retry = later();

  async function send(frame: Element[]): Promise<void> {
    if (clearFirst) {
      // Done before the clear goes out, so a reset during it still clears again next time.
      clearFirst = false;
      shown = new Map();
      await displays.DisplayClear({ application_name: app });
    }
    const fresh = whole;
    whole = false;
    const next = new Map<string, string>();
    const changed: Element[] = [];
    for (const element of frame) {
      const json = JSON.stringify(element);
      next.set(element.id, json);
      if (fresh || shown.get(element.id) !== json) changed.push(element);
    }
    const gone: string[] = [];
    const away: Element[] = [];
    shown.forEach((json, id) => {
      if (next.has(id)) return;
      gone.push(id);
      // The element as last drawn, its type kept (the bar refuses a different type under the same id), moved off.
      away.push({ ...(JSON.parse(json) as Element), x: OFF_X });
    });
    // The front display first, then the back: the front is what the eyes on the wheel are watching, and its request
    // is small. Each display's change is one request when it fits (what goes, moved off, and what changed), so it
    // swaps at once. The blink rides on the first draw; with nothing to draw it is sent on the frame's first element.
    let led = frame.length > 0 ? blink : undefined;
    for (const back of [false, true]) {
      const mine = (element: Element): boolean => (element.display === "back") === back;
      const batch = [...away.filter(mine), ...changed.filter(mine)];
      if (batch.length === 0 && led !== undefined && !back) batch.push(frame[0]);
      for (let at = 0; at < batch.length; at += MAX_PER_REQUEST) {
        const elements = batch.slice(at, at + MAX_PER_REQUEST);
        if (led === undefined) {
          await displays.DisplayDraw({ application_name: app, priority: PRIORITY, elements });
          continue;
        }
        await displays.DisplayDraw({ application_name: app, priority: PRIORITY, led_notification_color: led, elements });
        // A blink the bar refused stays for the frame it takes.
        if (blink === led) blink = undefined;
        led = undefined;
      }
    }
    // Off the display already: the clear shows nothing.
    if (gone.length > 0) await displays.DisplayClear({ application_name: app, element_ids: gone });
    shown = next;
  }

  async function pump(): Promise<void> {
    if (busy || retry.pending) return;
    busy = true;
    while (wanted !== null && !closed) {
      const frame = wanted;
      wanted = null;
      const sentAfter = resets;
      try {
        await send(frame);
        failing = false;
      } catch (err) {
        if (wanted === null) wanted = frame;
        // Not worth a word when the app is closing: firmware 1.3.1 takes the app's elements away on Back, and
        // removing one of them again is refused.
        if (closed) break;
        // Overtaken by a reset: the elements it named had gone. Not a fault, and the frame goes again at once, whole.
        if (sentAfter !== resets) {
          whole = true;
          continue;
        }
        // The displays are in an unknown state now: the newest frame goes again, after a clear.
        clearFirst = true;
        if (!failing && !refused(err)) report(err);
        failing = true;
        retry.set(RETRY_MS, () => void pump());
        break;
      }
    }
    busy = false;
  }

  return {
    show(frame: Element[], led?: string): void {
      if (led !== undefined) blink = led;
      wanted = frame;
      void pump();
    },
    reset(): void {
      resets += 1;
      whole = true;
    },
    close(): void {
      closed = true;
      retry.clear();
    },
  };
}
