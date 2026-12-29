import test from "node:test";
import assert from "node:assert/strict";
import { canTransition } from "../src/lib/rules/stateMachine.js";
import { migrateStoreV3ToV4 } from "../src/lib/migrations/v3ToV4.js";

const baseIncident = (overrides = {}) => ({
  id: "INC-000200",
  state: "New",
  assignmentGroupId: "grp-net",
  assignedToId: null,
  businessServiceId: "svc-vpn",
  incidentType: "Service failure",
  ciId: "ci-vpn-gw",
  onHoldReason: "",
  resolutionCode: "",
  resolutionNotes: "",
  isMajor: false,
  pirId: null,
  ...overrides,
});

test("all allowed transitions pass with valid guards", () => {
  assert.equal(canTransition(baseIncident({ state: "New" }), "Assigned", { validateGuards: true }).allowed, true);
  assert.equal(
    canTransition(baseIncident({ state: "Assigned", assignedToId: "usr-08" }), "In Progress", { validateGuards: true }).allowed,
    true
  );
  assert.equal(
    canTransition(baseIncident({ state: "In Progress", assignedToId: "usr-08" }), "On Hold", {
      validateGuards: true,
      onHoldReason: "Awaiting caller",
    }).allowed,
    true
  );
  assert.equal(canTransition(baseIncident({ state: "On Hold", assignedToId: "usr-08" }), "In Progress", { validateGuards: true }).allowed, true);
  assert.equal(
    canTransition(baseIncident({ state: "In Progress", assignedToId: "usr-08" }), "Resolved", {
      validateGuards: true,
      resolutionCode: "Fixed",
      resolutionNotes: "Restarted tunnel.",
    }).allowed,
    true
  );
  assert.equal(canTransition(baseIncident({ state: "Resolved" }), "Closed", { validateGuards: true }).allowed, true);
  assert.equal(
    canTransition(baseIncident({ state: "Resolved" }), "In Progress", {
      validateGuards: true,
      reopenWindowExpired: false,
    }).allowed,
    true
  );
  for (const st of ["New", "Assigned", "In Progress", "On Hold", "Resolved"]) {
    // Note: Resolved cannot be Cancelled per lifecycle spec (only open states)
    if (st === "Resolved") continue;
    assert.equal(
      canTransition(baseIncident({ state: st }), "Cancelled", {
        validateGuards: true,
        reason: "Duplicate ticket",
      }).allowed,
      true
    );
  }
});

test("blocked transitions return INVALID_TRANSITION", () => {
  const skipped = [
    ["New", "In Progress"],
    ["New", "On Hold"],
    ["New", "Resolved"],
    ["New", "Closed"],
    ["Assigned", "On Hold"],
    ["Assigned", "Resolved"],
    ["On Hold", "Resolved"],
    ["Resolved", "Cancelled"],
    ["Closed", "In Progress"],
    ["Closed", "New"],
    ["Cancelled", "New"],
  ];
  for (const [from, to] of skipped) {
    const res = canTransition(baseIncident({ state: from }), to, { validateGuards: true });
    assert.equal(res.allowed, false, `Expected ${from} -> ${to} to be blocked`);
    assert.equal(res.code, "INVALID_TRANSITION");
  }
});

test("guards enforce required fields, PIR, reopen window, and system-only Assigned -> Closed", () => {
  // New -> Assigned requires assignmentGroupId
  assert.equal(
    canTransition(baseIncident({ state: "New", assignmentGroupId: null }), "Assigned", { validateGuards: true }).code,
    "INVALID_TRANSITION"
  );
  // Assigned -> In Progress requires assignedToId
  assert.equal(
    canTransition(baseIncident({ state: "Assigned", assignedToId: null }), "In Progress", { validateGuards: true }).code,
    "INVALID_TRANSITION"
  );
  // Assigned -> Closed is SYSTEM ONLY when alert resolved and unassigned
  assert.equal(
    canTransition(baseIncident({ state: "Assigned", assignedToId: null }), "Closed", { validateGuards: true }).allowed,
    false
  );
  assert.equal(
    canTransition(baseIncident({ state: "Assigned", assignedToId: "usr-08" }), "Closed", {
      system: true,
      alertResolved: true,
    }).allowed,
    false
  );
  assert.equal(
    canTransition(baseIncident({ state: "Assigned", assignedToId: null }), "Closed", {
      system: true,
      alertResolved: true,
    }).allowed,
    true
  );
  // On Hold requires hold reason
  assert.equal(
    canTransition(baseIncident({ state: "In Progress", assignedToId: "usr-08" }), "On Hold", {
      validateGuards: true,
      onHoldReason: "",
    }).code,
    "INVALID_TRANSITION"
  );
  // Resolved requires business service, CI (for failure type), code, notes
  assert.equal(
    canTransition(baseIncident({ state: "In Progress", ciId: null }), "Resolved", {
      validateGuards: true,
      resolutionCode: "Fixed",
      resolutionNotes: "Done",
    }).code,
    "INVALID_TRANSITION"
  );
  // Reopen blocked when window expired
  assert.equal(
    canTransition(baseIncident({ state: "Resolved" }), "In Progress", {
      validateGuards: true,
      reopenWindowExpired: true,
    }).code,
    "INVALID_TRANSITION"
  );
  // Major incident cannot close without PIR
  assert.equal(
    canTransition(baseIncident({ state: "Resolved", isMajor: true, pirId: null }), "Closed", {
      validateGuards: true,
    }).code,
    "INVALID_TRANSITION"
  );
  assert.equal(
    canTransition(baseIncident({ state: "Resolved", isMajor: true, pirId: "PIR-001" }), "Closed", {
      validateGuards: true,
    }).allowed,
    true
  );
  // Cancelled requires reason
  assert.equal(
    canTransition(baseIncident({ state: "New" }), "Cancelled", {
      validateGuards: true,
      reason: "   ",
    }).code,
    "INVALID_TRANSITION"
  );
});

test("v3 -> v4 migration converts Reopened to In Progress, preserves history, migrates views, and is idempotent", () => {
  const v3Sample = {
    incidents: [
      {
        id: "INC-000107",
        state: "Reopened",
        reopenCount: 1,
        audit: [{ id: "a-1", field: "state", oldValue: "Resolved", newValue: "Reopened" }],
      },
      {
        id: "INC-000108",
        state: "Reopened",
        reopenCount: 0,
        audit: [],
      },
    ],
    savedViews: [
      { id: "v-open", name: "Open", filters: { states: ["New", "In Progress", "Reopened"] } },
      { id: "v-reopen", name: "Reopened Only", filters: { states: ["Reopened"] } },
    ],
  };

  const once = migrateStoreV3ToV4(v3Sample);
  assert.equal(once.incidents[0].state, "In Progress");
  assert.equal(once.incidents[0].reopenCount, 1);
  assert.equal(once.incidents[0].audit.length, 1);
  assert.equal(once.incidents[1].state, "In Progress");
  assert.equal(once.incidents[1].reopenCount, 1);

  assert.deepEqual(once.savedViews[0].filters.states, ["New", "In Progress"]);
  assert.equal(once.savedViews[1].filters.states, undefined);
  assert.equal(once.savedViews[1].filters.reopenedOnly, true);

  const twice = migrateStoreV3ToV4(once);
  assert.deepEqual(twice, once);
});
