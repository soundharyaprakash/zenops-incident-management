import test from "node:test";
import assert from "node:assert/strict";

import {
  htmlToPlainText,
  isAutoReplyEmail,
  stripQuotedRepliesAndSignatures,
} from "../src/lib/rules/intake.js";
import {
  buildNotification,
  resolveEffectiveChannels,
} from "../src/lib/rules/notifications.js";
import {
  DEFAULT_BUSINESS_CALENDAR,
  explainSlaCalculation,
} from "../src/lib/rules/slaEngine.js";

test("stripQuotedRepliesAndSignatures removes quoted text, reply headers, and signatures", () => {
  const email = [
    "Thanks, the issue is still happening.",
    "> Old quoted line",
    "",
    "On Mon, Dec 21, 2026 at 10:00 AM Agent wrote:",
    "Previous reply text",
  ].join("\n");
  const stripped = stripQuotedRepliesAndSignatures(email);
  assert.equal(stripped, "Thanks, the issue is still happening.");

  const withSig = "Please check server.\n--\nBest regards,\nAlice";
  assert.equal(stripQuotedRepliesAndSignatures(withSig), "Please check server.");

  const withIphone = "Still broken\nSent from my iPhone";
  assert.equal(stripQuotedRepliesAndSignatures(withIphone), "Still broken");

  // Works inside htmlToPlainText too
  const html = "<p>Fresh update</p><p>Sent from my Android</p>";
  assert.equal(htmlToPlainText(html), "Fresh update");
});

test("isAutoReplyEmail ignores Precedence: bulk", () => {
  assert.equal(isAutoReplyEmail({ headers: { Precedence: "bulk" } }), true);
  assert.equal(isAutoReplyEmail({ headers: { precedence: "junk" } }), true);
  assert.equal(isAutoReplyEmail({ headers: { Precedence: "first-class" } }), false);
});

test("resolveEffectiveChannels enforces admin allowedChannels and maxChannelsPerUser", () => {
  const policy = { allowedChannels: ["in_app", "email"], maxChannelsPerUser: 1 };
  const userPrefs = { channels: ["teams", "email", "in_app"] };
  assert.deepEqual(resolveEffectiveChannels(userPrefs, policy), ["email"]);

  const built = buildNotification(
    "created",
    { id: "INC-000801", shortDescription: "Test", isMajor: false },
    { channels: ["email"] }
  );
  assert.equal(built.notification, null);
  assert.equal(built.deliveryEntries.length, 1);
  assert.equal(built.deliveryEntries[0].channel, "email");
});

test("explainSlaCalculation reports calendar mode, hours, holidays in window, and paused minutes", () => {
  const cal = {
    ...DEFAULT_BUSINESS_CALENDAR,
    holidays: ["2026-01-05", "2026-12-25"],
  };
  const sla = {
    calendar: "IST Business Hours",
    is24x7: false,
    targetMinutes: 480,
    startedAt: "2026-01-02T09:30:00.000Z",
    dueAt: "2026-01-06T09:30:00.000Z",
    pausedTotalMs: 90 * 60_000,
    isPaused: false,
  };
  const exp = explainSlaCalculation(sla, cal, Date.parse("2026-01-04T00:00:00.000Z"));
  assert.equal(exp.modeLabel, "Business Hours");
  assert.equal(exp.calendarTimezone, "Asia/Kolkata");
  assert.deepEqual(exp.holidaysInWindow, ["2026-01-05"]);
  assert.equal(exp.pausedMinutes, 90);
});
