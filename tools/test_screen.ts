// The screen helper against a stand-in bar, with no bar needed:   node tools/test_screen.ts
//
// Firmware 1.5.1 answers 409 to an app's draws and clears while a BUSY or custom timer runs ("Not drawn due to low
// priority", "not cleared due to low priority"). The emulator has only firmware 1.4.1 and 1.3.1, so the refusal is
// played here by a stand-in: the screen must not report it, must not get stuck, and must leave the displays showing
// the newest frame, whole, once the timer ends.
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { type Displays, type Element, MAX_PER_REQUEST, OFF_X, RETRY_MS, createScreen, refused } from "../src/screen.ts";

/** A stand-in bar: what it shows, by element id, every request it was sent, and the blinks it was asked for. */
function standIn() {
  const shown = new Map<string, string>();
  const calls: string[] = [];
  /** Every draw request's elements, as sent. */
  const draws: Element[][] = [];
  const blinks: string[] = [];
  let timer = false;
  const no = (words: string): Error => Object.assign(new Error(words), { status: 409 });
  const displays: Displays = {
    async DisplayDraw(params) {
      calls.push(`draw ${(params.elements ?? []).map((e) => e.id).join(",")}`);
      draws.push(params.elements ?? []);
      if (timer) throw no("Not drawn due to low priority");
      if (params.led_notification_color) blinks.push(params.led_notification_color);
      for (const element of params.elements ?? []) shown.set(element.id, JSON.stringify(element));
    },
    async DisplayClear(params) {
      calls.push(params?.element_ids ? `clear ${params.element_ids.join(",")}` : "clear all");
      if (timer) throw no("not cleared due to low priority");
      if (params?.element_ids) for (const id of params.element_ids) shown.delete(id);
      else shown.clear();
    },
  };
  return {
    displays,
    shown,
    calls,
    draws,
    blinks,
    set timer(on: boolean) {
      timer = on;
    },
  };
}

const dot = (id: string, x: number, display: "front" | "back" = "front"): Element => ({
  id,
  type: "rectangle",
  x,
  y: 0,
  width: 1,
  height: 1,
  fill: "solid",
  fill_colors: ["#FFFFFFFF"],
  border_width: 0,
  align: "top_left",
  display,
});

/** Lets the screen's awaited requests run to their end. */
async function settle(): Promise<void> {
  for (let i = 0; i < 20; i += 1) await Promise.resolve();
}

test("a refusal is told apart from other failures", () => {
  assert.equal(refused(Object.assign(new Error("not cleared due to low priority"), { status: 409 })), true);
  assert.equal(refused(new Error("Not drawn due to low priority")), true);
  assert.equal(refused(Object.assign(new Error("HTTP 500"), { status: 500 })), false);
  assert.equal(refused("409"), false);
});

test("only what changed is drawn, and what a frame no longer has is taken away", async () => {
  const bar = standIn();
  const reports: unknown[] = [];
  const screen = createScreen("app", bar.displays, (err) => reports.push(err));
  screen.show([dot("a", 0), dot("b", 1)]);
  await settle();
  screen.show([dot("a", 0), dot("c", 2)]);
  await settle();
  // One request swaps the frame: the old element moved off the display, and the new one; the clear comes after.
  assert.deepEqual(bar.calls, ["draw a,b", "draw b,c", "clear b"]);
  assert.deepEqual(bar.draws[1][0], { ...dot("b", 1), x: OFF_X }, "the old element as it was, moved off");
  assert.deepEqual([...bar.shown.keys()].sort(), ["a", "c"]);
  assert.deepEqual(reports, []);
  screen.close();
});

test("a frame swaps in one request per display, front first, and the old elements are cleared only after", async () => {
  const bar = standIn();
  const screen = createScreen("app", bar.displays, () => undefined);
  screen.show([dot("f1", 0), dot("b1", 1, "back"), dot("b2", 2, "back")]);
  await settle();
  const before = bar.calls.length;
  screen.show([dot("f2", 0), dot("b1", 1, "back"), dot("b3", 3, "back")]);
  await settle();
  assert.deepEqual(bar.calls.slice(before), ["draw f1,f2", "draw b2,b3", "clear f1,b2"]);
  const [front, back] = bar.draws.slice(-2);
  assert.equal(front[0].x, OFF_X);
  assert.equal(back[0].x, OFF_X);
  assert.deepEqual([...bar.shown.keys()].sort(), ["b1", "b3", "f2"]);
  screen.close();
});

test("a big change: the old elements go first, every request holds at most the limit", async () => {
  const bar = standIn();
  const screen = createScreen("app", bar.displays, () => undefined);
  const many = (from: number): Element[] => Array.from({ length: 30 }, (_, i) => dot(`e${from + i}`, i, "back"));
  screen.show(many(0));
  await settle();
  const before = bar.draws.length;
  screen.show(many(30));
  await settle();
  const sent = bar.draws.slice(before);
  assert.ok(sent.every((r) => r.length <= MAX_PER_REQUEST), `requests of ${sent.map((r) => r.length).join(", ")}`);
  const order = sent.flat();
  assert.equal(order.length, 60);
  assert.ok(order.slice(0, 30).every((e) => e.x === OFF_X && Number(e.id.slice(1)) < 30), "the old elements first, moved off");
  assert.ok(order.slice(30).every((e) => e.x !== OFF_X && Number(e.id.slice(1)) >= 30), "then the new ones");
  assert.equal(bar.calls.at(-1), `clear ${many(0).map((e) => e.id).join(",")}`);
  assert.equal(bar.calls.filter((c) => c.startsWith("clear")).length, 1, "no clear before the draws");
  screen.close();
});

test("while a timer holds the displays, frames wait unreported and go whole when it ends", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const bar = standIn();
    const reports: unknown[] = [];
    const screen = createScreen("app", bar.displays, (err) => reports.push(err));
    screen.show([dot("a", 0), dot("b", 1)]);
    await settle();

    // A timer starts: the next frame is refused.
    bar.timer = true;
    screen.show([dot("a", 0), dot("c", 2)], "#FFD040FF");
    await settle();
    assert.equal(bar.calls.at(-1), "draw b,c");
    // Newer frames wait for the retry instead of pressing the bar.
    screen.show([dot("a", 5), dot("d", 3)]);
    await settle();
    assert.equal(bar.calls.at(-1), "draw b,c");

    // Still held at the retry: refused again, quietly, starting with a clear.
    mock.timers.tick(RETRY_MS);
    await settle();
    assert.equal(bar.calls.at(-1), "clear all");

    // The timer ends: at the next retry the displays are cleared and the newest frame is sent whole, with the blink.
    bar.timer = false;
    const before = bar.calls.length;
    mock.timers.tick(RETRY_MS);
    await settle();
    assert.deepEqual(bar.calls.slice(before), ["clear all", "draw a,d"]);
    assert.deepEqual([...bar.shown.keys()].sort(), ["a", "d"]);
    assert.equal(bar.shown.get("a"), JSON.stringify(dot("a", 5)));
    assert.deepEqual(bar.blinks, ["#FFD040FF"], "a blink the bar refused goes with the frame it takes");
    assert.deepEqual(reports, [], "a refusal is expected, not an error");

    // And it carries on as before.
    screen.show([dot("a", 5)]);
    await settle();
    assert.deepEqual(bar.calls.slice(-2), ["draw d", "clear d"]);
    screen.close();
  } finally {
    mock.timers.reset();
  }
});

test("any other failure is reported once, and the frame still goes when the bar takes it", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    let broken = true;
    const drawn: string[] = [];
    const reports: unknown[] = [];
    const displays: Displays = {
      async DisplayDraw(params) {
        if (broken) throw Object.assign(new Error("HTTP 500"), { status: 500 });
        drawn.push(...(params.elements ?? []).map((e) => e.id));
      },
      async DisplayClear() {
        if (broken) throw Object.assign(new Error("HTTP 500"), { status: 500 });
      },
    };
    const screen = createScreen("app", displays, (err) => reports.push(err));
    screen.show([dot("a", 0)]);
    await settle();
    mock.timers.tick(RETRY_MS);
    await settle();
    assert.equal(reports.length, 1);
    broken = false;
    mock.timers.tick(RETRY_MS);
    await settle();
    assert.deepEqual(drawn, ["a"]);
    screen.close();
  } finally {
    mock.timers.reset();
  }
});

test("after a reset (Back on firmware 1.3.1), the next frame goes whole and an overtaken request is not reported", async () => {
  const shown = new Map<string, string>();
  const calls: string[] = [];
  let gone = false; // the bar has just taken the app's elements away
  let release: () => void = () => undefined;
  const displays: Displays = {
    async DisplayDraw(params) {
      calls.push(`draw ${(params.elements ?? []).map((e) => e.id).join(",")}`);
      for (const element of params.elements ?? []) shown.set(element.id, JSON.stringify(element));
    },
    async DisplayClear(params) {
      calls.push(params?.element_ids ? `clear ${params.element_ids.join(",")}` : "clear all");
      if (params?.element_ids) {
        // The first is held on its way until the test lets it go. Clearing an element that is not there is refused.
        if (!gone) await new Promise<void>((done) => (release = done));
        if (params.element_ids.some((id) => !shown.has(id))) throw new Error("one of element_ids is non-existent");
        for (const id of params.element_ids) shown.delete(id);
      } else shown.clear();
    },
  };
  const reports: unknown[] = [];
  const screen = createScreen("app", displays, (err) => reports.push(err));
  screen.show([dot("a", 0), dot("b", 1)]);
  await settle();
  screen.show([dot("a", 0)]);
  await settle();
  assert.equal(calls.at(-1), "clear b");
  // Back: the bar takes the elements away while that clear is on its way, and the app stays.
  gone = true;
  shown.clear();
  screen.reset();
  screen.show([dot("a", 0), dot("c", 2)]);
  release();
  await settle();
  assert.deepEqual(reports, [], "the refusal came from the reset, not a fault");
  // Whole again with no clear first: the old element moved off (and so there to clear), every element drawn, then the clear.
  assert.deepEqual(calls.slice(-2), ["draw b,a,c", "clear b"]);
  assert.ok(!calls.includes("clear all"));
  assert.deepEqual([...shown.keys()].sort(), ["a", "c"]);
  screen.close();
});

test("after a reset on a bar that took nothing away (firmware 1.4.1, 1.5.1), the display is never cleared whole", async () => {
  const bar = standIn();
  const reports: unknown[] = [];
  const screen = createScreen("app", bar.displays, (err) => reports.push(err));
  screen.show([dot("a", 0), dot("b", 1)]);
  await settle();
  screen.reset();
  screen.show([dot("a", 0), dot("c", 2)]);
  await settle();
  assert.deepEqual(bar.calls, ["draw a,b", "draw b,a,c", "clear b"]);
  assert.equal(bar.draws[1][0].x, OFF_X);
  assert.deepEqual([...bar.shown.keys()].sort(), ["a", "c"]);
  assert.deepEqual(reports, []);
  screen.close();
});

test("after close, nothing more is sent and no retry is left waiting", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const bar = standIn();
    const screen = createScreen("app", bar.displays, () => undefined);
    bar.timer = true;
    screen.show([dot("a", 0)]);
    await settle();
    screen.close();
    const sent = bar.calls.length;
    bar.timer = false;
    mock.timers.tick(RETRY_MS * 3);
    await settle();
    screen.show([dot("b", 1)]);
    await settle();
    assert.equal(bar.calls.length, sent);
  } finally {
    mock.timers.reset();
  }
});
