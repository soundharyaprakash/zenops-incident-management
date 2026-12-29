import test from "node:test";
import assert from "node:assert/strict";

import {
  getActiveAlerts,
  getActiveMajors,
  getAllMajors,
  getCountForView,
  getMyOpenIncidents,
  getOpenIncidents,
  getRoleVisibleIncidents,
  getSlaSummary,
} from "../src/lib/selectors/index.js";
import { DEFAULT_BUSINESS_CALENDAR } from "../src/lib/rules/slaEngine.js";

const nowMs = Date.parse("2026-12-24T10:00:00.000Z");

const SAMPLE_INCIDENTS = [
  {
    id: "INC-000001",
    state: "In Progress",
    priority: 1,
    isMajor: true,
    callerId: "usr-01",
    affectedUserId: "usr-01",
    assignedToId: "usr-04",
    locationId: "loc-in-maa-dc1",
    slaResolution: {
      startedAt: "2026-12-20T09:00:00.000Z",
      dueAt: "2026-12-21T09:00:00.000Z", // breached
      targetMinutes: 240,
      is24x7: true,
      isPaused: false,
      pausedTotalMs: 0,
      stoppedAt: null,
    },
  },
  {
    id: "INC-000002",
    state: "Assigned",
    priority: 2,
    isMajor: false,
    callerId: "usr-02",
    affectedUserId: "usr-02",
    assignedToId: "usr-04",
    locationId: "loc-in-blr-dc1",
    slaResolution: {
      startedAt: "2026-12-24T09:30:00.000Z",
      dueAt: "2026-12-24T18:00:00.000Z", // on track
      targetMinutes: 480,
      is24x7: true,
      isPaused: false,
      pausedTotalMs: 0,
      stoppedAt: null,
    },
  },
  {
    id: "INC-000003",
    state: "Resolved",
    priority: 1,
    isMajor: true,
    callerId: "usr-01",
    affectedUserId: "usr-01",
    assignedToId: "usr-04",
    locationId: "loc-in-maa-dc1",
    slaResolution: {
      startedAt: "2026-12-20T09:00:00.000Z",
      stoppedAt: "2026-12-20T11:00:00.000Z",
      targetMinutes: 240,
      is24x7: true,
      isPaused: false,
      pausedTotalMs: 0,
    },
  },
];

const SAMPLE_ALERTS = [
  { id: "ALT-1", status: "Open", locationId: "loc-in-maa-dc1" },
  { id: "ALT-2", status: "Ignored", locationId: "loc-in-maa-dc1" },
  { id: "ALT-3", status: "Incident created", locationId: "loc-in-blr-dc1" },
];

test("selectors give identical counts across sidebar, dashboard, and pages (Admin, full scope)", () => {
  const visible = getRoleVisibleIncidents(SAMPLE_INCIDENTS, "Admin", "usr-04");
  const open = getOpenIncidents(visible);
  const myWork = getMyOpenIncidents(visible, "usr-04");
  const activeMajors = getActiveMajors(visible);
  const allMajors = getAllMajors(visible);
  const sla = getSlaSummary(visible, nowMs, DEFAULT_BUSINESS_CALENDAR);
  const activeAlerts = getActiveAlerts(SAMPLE_ALERTS);

  assert.equal(open.length, 2);
  assert.equal(myWork.length, 2);
  assert.equal(activeMajors.length, 1);
  assert.equal(allMajors.length, 2);
  assert.equal(sla.breached, 1);
  assert.equal(activeAlerts.length, 2); // excludes Ignored
});

test("location filter keeps sidebar, dashboard, alerts, and saved views in sync", () => {
  const chennaiInc = SAMPLE_INCIDENTS.filter((i) => i.locationId === "loc-in-maa-dc1");
  const chennaiAlerts = SAMPLE_ALERTS.filter((a) => a.locationId === "loc-in-maa-dc1");

  const openCount = getOpenIncidents(chennaiInc).length;
  const viewCount = getCountForView(
    { filters: { states: ["New", "Assigned", "In Progress", "On Hold"] } },
    chennaiInc,
    "usr-04",
    nowMs,
    DEFAULT_BUSINESS_CALENDAR
  );
  assert.equal(openCount, 1);
  assert.equal(viewCount, openCount);
  assert.equal(getActiveAlerts(chennaiAlerts).length, 1); // ALT-1 only (ALT-2 is Ignored)
});

test("Requester role isolates Queue, My Work, Major, SLA, and Saved Views consistently", () => {
  const reqVisible = getRoleVisibleIncidents(SAMPLE_INCIDENTS, "Requester", "usr-01");
  assert.equal(reqVisible.length, 2); // INC-000001 (open) & INC-000003 (resolved)
  assert.equal(getOpenIncidents(reqVisible).length, 1);
  assert.equal(getActiveMajors(reqVisible).length, 1);
  assert.equal(getAllMajors(reqVisible).length, 2);
  assert.equal(getSlaSummary(reqVisible, nowMs, DEFAULT_BUSINESS_CALENDAR).breached, 1);

  const reqViewCount = getCountForView(
    { filters: { states: ["New", "Assigned", "In Progress", "On Hold"] } },
    reqVisible,
    "usr-01",
    nowMs,
    DEFAULT_BUSINESS_CALENDAR
  );
  assert.equal(reqViewCount, getOpenIncidents(reqVisible).length);
});
