import test from "node:test";
import assert from "node:assert/strict";
import {
  GREET_DURATION_MS,
  GREET_INTERVAL_MS,
  computeGreetingPlacement,
  createGreetingScheduler,
} from "../src/lib/copilot/greetingScheduler.js";

function createFakeClock() {
  let nowMs = 0;
  let nextId = 1;
  const timers = new Map();

  return {
    now: () => nowMs,
    setTimer(fn, ms) {
      const id = nextId++;
      timers.set(id, { fn, at: nowMs + Math.max(0, ms) });
      return id;
    },
    clearTimer(id) {
      timers.delete(id);
    },
    activeCount: () => timers.size,
    advanceTo(targetMs) {
      while (true) {
        let earliestId = null;
        let earliest = null;
        for (const [id, t] of timers.entries()) {
          if (t.at <= targetMs && (!earliest || t.at < earliest.at)) {
            earliest = t;
            earliestId = id;
          }
        }
        if (!earliest) break;
        timers.delete(earliestId);
        nowMs = earliest.at;
        earliest.fn();
      }
      nowMs = targetMs;
    },
  };
}

test("greeting fires exactly at 30s, 60s, and 90s with 5s inside each cycle (single timer)", () => {
  const clock = createFakeClock();
  const shownAt = [];
  const hiddenAt = [];

  const scheduler = createGreetingScheduler({
    intervalMs: GREET_INTERVAL_MS,
    durationMs: GREET_DURATION_MS,
    now: clock.now,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
    onShow: (t) => shownAt.push(t),
    onHide: () => hiddenAt.push(clock.now()),
  });

  // Always uses a single active timer
  assert.equal(clock.activeCount(), 1);

  clock.advanceTo(95_000);
  assert.deepEqual(shownAt, [30_000, 60_000, 90_000]);
  assert.deepEqual(hiddenAt, [35_000, 65_000, 95_000]);
  assert.equal(clock.activeCount(), 1);

  scheduler.stop();
  assert.equal(clock.activeCount(), 0);
});

test("skips greetings while panel is open or DND is on without resetting the 30s schedule", () => {
  const clock = createFakeClock();
  let skip = false;
  const shownAt = [];

  const scheduler = createGreetingScheduler({
    intervalMs: 30_000,
    durationMs: 5_000,
    shouldSkip: () => skip,
    now: clock.now,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
    onShow: (t) => shownAt.push(t),
  });

  clock.advanceTo(30_000);
  assert.deepEqual(shownAt, [30_000]);

  // Open panel / enable DND during 60s mark
  skip = true;
  clock.advanceTo(60_000);
  assert.deepEqual(shownAt, [30_000]);

  // Close panel / disable DND — next greeting still fires on schedule at 90s
  skip = false;
  clock.advanceTo(90_000);
  assert.deepEqual(shownAt, [30_000, 90_000]);

  scheduler.stop();
});

test("does not burst missed greetings after tab was hidden", () => {
  const clock = createFakeClock();
  let tabHidden = true;
  const shownAt = [];

  const scheduler = createGreetingScheduler({
    intervalMs: 30_000,
    durationMs: 5_000,
    shouldSkip: () => tabHidden,
    now: clock.now,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
    onShow: (t) => shownAt.push(t),
  });

  // Tab stays hidden across 30s, 60s, and 90s
  clock.advanceTo(100_000);
  assert.deepEqual(shownAt, []);

  // Tab becomes visible at 100s -> waits cleanly until next 30s slot (120s), no burst
  tabHidden = false;
  clock.advanceTo(125_000);
  assert.deepEqual(shownAt, [120_000]);

  scheduler.stop();
});

test("greeting bubble stays inside viewport and flips sides across 320 to 1920px", () => {
  const widths = [320, 375, 768, 1024, 1366, 1920];
  for (const vw of widths) {
    // Bottom-right corner -> opens left & above
    const br = computeGreetingPlacement({
      robotRect: { left: vw - 94, right: vw - 12, top: 650, bottom: 746, width: 82, height: 96 },
      viewportWidth: vw,
      viewportHeight: 768,
    });
    assert.equal(br.horizontal, "right");
    assert.equal(br.vertical, "top");
    assert.ok(br.maxWidth <= vw - 24);

    // Top-left corner -> flips right & below
    const tl = computeGreetingPlacement({
      robotRect: { left: 12, right: 94, top: 12, bottom: 108, width: 82, height: 96 },
      viewportWidth: vw,
      viewportHeight: 768,
    });
    assert.equal(tl.horizontal, "left");
    assert.equal(tl.vertical, "bottom");
    assert.ok(tl.maxWidth <= vw - 24);
  }
});
