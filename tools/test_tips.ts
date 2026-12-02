// The tips, with no bar needed:   node tools/test_tips.ts
//
// Each control moves on one card (or one line of the fist card) and does nothing else; one turn of the wheel (several
// clicks) moves on once; the cards move on by themselves too; Back ends them; they count as seen only when they have
// ended.
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { LINE_MS, TIP_MS, TIPS, TURN_GUARD_MS, createTips } from "../src/tips.ts";

function setUp() {
  let clock = 0;
  const log = { changes: 0, done: 0 };
  const tips = createTips(
    () => (log.changes += 1),
    () => (log.done += 1),
    () => clock,
  );
  const wait = (ms: number): void => {
    clock += ms;
    mock.timers.tick(ms);
  };
  return { tips, log, wait };
}

test("each press moves on one card, or one line of the fist card, and the last one ends the tips", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const { tips, log } = setUp();
    tips.start();
    assert.equal(tips.card, TIPS[0]);
    tips.step(false);
    assert.equal(tips.card, TIPS[1]);
    tips.step(false);
    assert.equal(tips.card, TIPS[2]);
    assert.equal(tips.line, 0);
    for (let line = 1; line < TIPS[2].lines.length; line += 1) {
      tips.step(false);
      assert.equal(tips.card, TIPS[2]);
      assert.equal(tips.line, line, "each press shows the fist card's next line");
    }
    assert.equal(log.done, 0);
    tips.step(false);
    assert.equal(tips.card, null);
    assert.equal(log.done, 1);
    tips.step(false);
    assert.equal(log.done, 1, "a press after the end does nothing more");
  } finally {
    mock.timers.reset();
  }
});

test("one turn of the wheel moves on one card, not several", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const { tips, wait } = setUp();
    tips.start();
    wait(TURN_GUARD_MS);
    // A turn of four clicks, 65 ms apart.
    for (let click = 0; click < 4; click += 1) {
      tips.step(true);
      wait(65);
    }
    assert.equal(tips.card, TIPS[1]);
    wait(TURN_GUARD_MS);
    tips.step(true);
    assert.equal(tips.card, TIPS[2], "a later turn moves on again");
  } finally {
    mock.timers.reset();
  }
});

test("the cards move on by themselves and then end", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const { tips, log, wait } = setUp();
    tips.start();
    wait(TIP_MS);
    assert.equal(tips.card, TIPS[1]);
    wait(TIP_MS);
    assert.equal(tips.card, TIPS[2]);
    // The fist card's lines take turns, then the tips end.
    for (let line = 1; line < TIPS[2].lines.length; line += 1) {
      wait(LINE_MS);
      assert.equal(tips.line, line);
    }
    assert.equal(log.done, 0);
    wait(LINE_MS);
    assert.equal(tips.card, null);
    assert.equal(log.done, 1);
  } finally {
    mock.timers.reset();
  }
});

test("Back ends the tips at once, and they count as seen", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const { tips, log, wait } = setUp();
    tips.start();
    tips.end();
    assert.equal(tips.card, null);
    assert.equal(log.done, 1);
    wait(TIP_MS * 5);
    assert.equal(log.done, 1, "no card comes back afterwards");
  } finally {
    mock.timers.reset();
  }
});

test("an app closed partway through does not count them as seen", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const { tips, log, wait } = setUp();
    tips.start();
    tips.step(false);
    tips.stop();
    const changes = log.changes;
    wait(TIP_MS * 5);
    assert.equal(tips.card, null);
    assert.equal(log.done, 0);
    assert.equal(log.changes, changes, "nothing more is drawn");
  } finally {
    mock.timers.reset();
  }
});
