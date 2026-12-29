import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_ROUTING_RULES,
  DEFAULT_ON_CALL_SCHEDULE,
  resolveAssignmentGroup,
  normalizeRoutingRules,
  getOnCallAssignee,
  evaluateEscalation,
} from "../src/lib/rules/routing.js";
import { computeSlaStatus, resumeSlaAfterReopen } from "../src/lib/rules/slaEngine.js";

test("routing order: CI -> Business Service -> Category -> Default (first match wins)", () => {
  const ci = { id: "ci-vpn-gw", name: "VPN-GW", supportGroupId: "grp-net" };
  const service = { id: "svc-sap", name: "ERP (SAP)", defaultGroupId: "grp-app" };

  // 1. CI wins over service and category
  const r1 = resolveAssignmentGroup({ ci, service, category: "Security", routingRules: DEFAULT_ROUTING_RULES });
  assert.equal(r1.groupId, "grp-net");
  assert.equal(r1.ruleId, "rr-ci");

  // 2. Service wins over category when no CI
  const r2 = resolveAssignmentGroup({ ci: null, service, category: "Security", routingRules: DEFAULT_ROUTING_RULES });
  assert.equal(r2.groupId, "grp-app");
  assert.equal(r2.ruleId, "rr-service");

  // 3. Category wins when no CI and no service
  const r3 = resolveAssignmentGroup({ ci: null, service: null, category: "Security", routingRules: DEFAULT_ROUTING_RULES });
  assert.equal(r3.groupId, "grp-sec");
  assert.equal(r3.ruleId, "rr-cat-sec");

  // 4. Default group fallback
  const r4 = resolveAssignmentGroup({ ci: null, service: null, category: "Hardware", routingRules: DEFAULT_ROUTING_RULES });
  assert.equal(r4.groupId, "grp-sd");
  assert.equal(r4.ruleId, "rr-default");
});

test("manual group selection always wins and is never overwritten", () => {
  const r = resolveAssignmentGroup({
    ci: { id: "ci-vpn-gw", supportGroupId: "grp-net" },
    service: { id: "svc-sap", defaultGroupId: "grp-app" },
    category: "Security",
    manualGroupId: "grp-dba",
    routingRules: DEFAULT_ROUTING_RULES,
  });
  assert.equal(r.groupId, "grp-dba");
  assert.equal(r.source, "manual");
});

test("normalizeRoutingRules keeps default rule enabled and always present", () => {
  const badRules = [
    { id: "rr-ci", name: "CI Rule", type: "ci", targetGroupId: "CI.supportGroupId", priority: 1, enabled: true },
    { id: "rr-default", name: "Default", type: "default", targetGroupId: "grp-win", priority: 2, enabled: false },
  ];
  const normalized = normalizeRoutingRules(badRules);
  const def = normalized.find((r) => r.isDefault);
  assert.ok(def);
  assert.equal(def.enabled, true);
  assert.equal(def.targetGroupId, "grp-win");
  assert.equal(normalized[normalized.length - 1].isDefault, true);
});

test("on-call lookup and escalation firing only once when unaccepted past response target", () => {
  const onCall = getOnCallAssignee(DEFAULT_ON_CALL_SCHEDULE, "grp-net", "L2");
  assert.equal(onCall.onCallUserId, "usr-09");

  const startMs = Date.UTC(2026, 11, 24, 10, 0, 0);
  const incident = {
    id: "INC-000500",
    state: "Assigned",
    assignmentGroupId: "grp-net",
    assignedToId: null,
    escalationLevel: "L1",
    escalationHistory: ["L1"],
    slaResponse: {
      startedAt: new Date(startMs).toISOString(),
      targetMinutes: 15,
      stoppedAt: null,
      pausedTotalMs: 0,
    },
  };

  // Before response target (10m elapsed < 15m): no escalation
  assert.equal(evaluateEscalation(incident, startMs + 10 * 60_000).shouldEscalate, false);

  // After response target (20m elapsed >= 15m): escalates L1 -> L2
  const esc = evaluateEscalation(incident, startMs + 20 * 60_000);
  assert.equal(esc.shouldEscalate, true);
  assert.equal(esc.nextLevel, "L2");
  assert.equal(esc.onCallUserId, "usr-09");

  // Re-evaluating with L2 already in escalationHistory must NOT fire L2 again
  const alreadyEscalated = {
    ...incident,
    escalationLevel: "L1",
    escalationHistory: ["L1", "L2"],
  };
  assert.equal(evaluateEscalation(alreadyEscalated, startMs + 25 * 60_000).shouldEscalate, false);

  // Accepted incident (assignedToId set) must NOT escalate
  const accepted = { ...incident, assignedToId: "usr-08" };
  assert.equal(evaluateEscalation(accepted, startMs + 60 * 60_000).shouldEscalate, false);

  // Burst prevention: L2 escalated 10s ago must wait another FULL 15m period before L3
  const l2JustNow = {
    ...incident,
    escalationLevel: "L2",
    escalationHistory: ["L1", "L2"],
    lastEscalatedAt: new Date(startMs + 20 * 60_000).toISOString(),
  };
  assert.equal(evaluateEscalation(l2JustNow, startMs + 20 * 60_000 + 10_000).shouldEscalate, false);
  assert.equal(evaluateEscalation(l2JustNow, startMs + 34 * 60_000).shouldEscalate, false);
  const l3Due = evaluateEscalation(l2JustNow, startMs + 36 * 60_000);
  assert.equal(l3Due.shouldEscalate, true);
  assert.equal(l3Due.nextLevel, "L3");
});

test("reopening a Resolved incident does NOT count time spent in Resolved against resolution SLA", () => {
  const openedMs = Date.UTC(2026, 11, 24, 9, 0, 0);
  const resolvedMs = openedMs + 60 * 60_000; // 1h elapsed before Resolved
  const reopenedMs = resolvedMs + 2 * 60 * 60_000; // spent 2h in Resolved

  const slaWhileResolved = {
    targetMinutes: 240, // 4h target
    startedAt: new Date(openedMs).toISOString(),
    stoppedAt: new Date(resolvedMs).toISOString(),
    pausedTotalMs: 0,
    isPaused: false,
    pausedAt: null,
  };

  const reopenedSla = resumeSlaAfterReopen(slaWhileResolved, reopenedMs);
  assert.equal(reopenedSla.stoppedAt, null);
  assert.equal(reopenedSla.pausedTotalMs, 2 * 60 * 60_000);

  // Immediately upon reopening, elapsed must still be 1h (remaining 3h), NOT 3h!
  const status = computeSlaStatus(reopenedSla, reopenedMs);
  assert.equal(status.elapsedMs, 60 * 60_000);
  assert.equal(status.remainingMs, 180 * 60_000);
  assert.equal(status.isBreached, false);
});
