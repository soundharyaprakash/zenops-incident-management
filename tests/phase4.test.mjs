import test from "node:test";
import assert from "node:assert/strict";
import {
  CALENDAR_24X7,
  addBusinessMinutes,
  computeSlaStatus,
  pauseSlaClock,
  recalculateSlaForPriority,
  resumeSlaAfterReopen,
  resumeSlaClock,
} from "../src/lib/rules/slaEngine.js";
import { migrateStoreV4ToV5 } from "../src/lib/migrations/v4ToV5.js";

const UTC_BIZ = {
  id: "cal-utc-biz",
  name: "UTC Business Hours",
  is24x7: false,
  timezone: "UTC",
  workDays: [1, 2, 3, 4, 5],
  startHour: 9,
  endHour: 17,
  holidays: [],
};

test("8h target, Mon-Fri 09:00-17:00: opened Fri 15:00 => due Mon 15:00", () => {
  const fri15 = Date.UTC(2026, 11, 25, 15, 0, 0); // Friday Dec 25, 2026
  const dueMs = addBusinessMinutes(fri15, 8 * 60, UTC_BIZ);
  assert.equal(new Date(dueMs).toISOString(), "2026-12-28T15:00:00.000Z"); // Monday Dec 28, 15:00
});

test("paused Fri 16:00, resumed Mon 10:00 => due Mon 17:00", () => {
  const fri15 = Date.UTC(2026, 11, 25, 15, 0, 0);
  const fri16 = Date.UTC(2026, 11, 25, 16, 0, 0);
  const mon10 = Date.UTC(2026, 11, 28, 10, 0, 0);

  const sla = {
    type: "Resolution",
    targetMinutes: 8 * 60,
    startedAt: new Date(fri15).toISOString(),
    calendar: "UTC Business Hours",
    is24x7: false,
    isPaused: false,
    pausedAt: null,
    stoppedAt: null,
    pausedTotalMs: 0,
  };

  const paused = pauseSlaClock(sla, fri16, UTC_BIZ);
  assert.equal(paused.remainingMinutesAtPause, 7 * 60); // 1h used Fri 15-16 => 7h remaining

  const resumed = resumeSlaClock(paused, mon10, UTC_BIZ);
  assert.equal(resumed.dueAt, "2026-12-28T17:00:00.000Z"); // Mon 10:00 + 7h = Mon 17:00
});

test("holiday is skipped when adding business minutes", () => {
  const calWithHoliday = { ...UTC_BIZ, holidays: ["2026-12-28"] }; // Mon Dec 28 holiday
  const fri15 = Date.UTC(2026, 11, 25, 15, 0, 0);
  const dueMs = addBusinessMinutes(fri15, 8 * 60, calWithHoliday);
  assert.equal(new Date(dueMs).toISOString(), "2026-12-29T15:00:00.000Z"); // Tuesday Dec 29, 15:00
});

test("opened after hours starts counting next working day at 09:00", () => {
  const fri19 = Date.UTC(2026, 11, 25, 19, 0, 0); // Friday after 17:00
  const dueMs = addBusinessMinutes(fri19, 2 * 60, UTC_BIZ);
  assert.equal(new Date(dueMs).toISOString(), "2026-12-28T11:00:00.000Z"); // Monday 09:00 + 2h
});

test("24x7 calendar counts straight wall-clock time", () => {
  const fri15 = Date.UTC(2026, 11, 25, 15, 0, 0);
  const dueMs = addBusinessMinutes(fri15, 8 * 60, CALENDAR_24X7);
  assert.equal(new Date(dueMs).toISOString(), "2026-12-25T23:00:00.000Z");
});

test("reopen preserves remaining business time without counting Resolved duration", () => {
  const fri15 = Date.UTC(2026, 11, 25, 15, 0, 0);
  const fri16 = Date.UTC(2026, 11, 25, 16, 0, 0);
  const mon10 = Date.UTC(2026, 11, 28, 10, 0, 0);

  const stopped = {
    type: "Resolution",
    targetMinutes: 8 * 60,
    startedAt: new Date(fri15).toISOString(),
    stoppedAt: new Date(fri16).toISOString(),
    calendar: "UTC Business Hours",
    is24x7: false,
    isPaused: false,
    pausedAt: null,
  };

  const reopened = resumeSlaAfterReopen(stopped, mon10, UTC_BIZ);
  assert.equal(reopened.dueAt, "2026-12-28T17:00:00.000Z");
  const status = computeSlaStatus(reopened, mon10, UTC_BIZ);
  assert.equal(Math.round(status.remainingMs / 60_000), 7 * 60);
});

test("priority change recalculates targetMinutes and dueAt (respecting VIP multiplier)", () => {
  const start = Date.UTC(2026, 11, 28, 9, 0, 0);
  const oldSla = {
    type: "Resolution",
    targetMinutes: 2880,
    startedAt: new Date(start).toISOString(),
    calendar: "UTC Business Hours",
    is24x7: false,
  };
  const p1Def = { priority: 1, responseMin: 15, resolutionMin: 240, calendar: "IST 24x7", is24x7: true, vipMultiplier: 0.7 };
  const updated = recalculateSlaForPriority(oldSla, p1Def, true, start, UTC_BIZ);
  assert.equal(updated.targetMinutes, Math.round(240 * 0.7));
  assert.equal(updated.is24x7, true);
  assert.equal(updated.dueAt, new Date(start + 168 * 60_000).toISOString());
});

test("v4 -> v5 migration updates open incidents only, leaves closed unchanged, and is idempotent", () => {
  const v4 = {
    incidents: [
      {
        id: "INC-000600",
        state: "In Progress",
        slaResponse: { type: "Response", targetMinutes: 30, startedAt: "2026-12-28T09:00:00.000Z", calendar: "IST 24x7" },
        slaResolution: { type: "Resolution", targetMinutes: 480, startedAt: "2026-12-28T09:00:00.000Z", calendar: "IST Business Hours" },
      },
      {
        id: "INC-000601",
        state: "Resolved",
        slaResponse: { type: "Response", targetMinutes: 30, startedAt: "2026-12-28T09:00:00.000Z", calendar: "IST 24x7" },
        slaResolution: { type: "Resolution", targetMinutes: 480, startedAt: "2026-12-28T09:00:00.000Z", calendar: "IST Business Hours" },
      },
    ],
    settings: {},
  };

  const once = migrateStoreV4ToV5(v4);
  assert.equal(once.incidents[0].slaResponse.is24x7, true);
  assert.equal(once.incidents[0].slaResolution.is24x7, false);
  assert.ok(once.incidents[0].slaResolution.dueAt);
  // Resolved incident left completely unchanged
  assert.deepEqual(once.incidents[1], v4.incidents[1]);

  const twice = migrateStoreV4ToV5(once);
  assert.deepEqual(twice, once);
});
