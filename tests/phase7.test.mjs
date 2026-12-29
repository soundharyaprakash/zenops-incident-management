import test from "node:test";
import assert from "node:assert/strict";

import {
  MODULE_LINK_TYPES,
  getChangesLast7Days,
  getRepeatIncidentsForProblem,
  isEmailSenderAuthorized,
  removeModuleLinkFromList,
  shouldAutoCloseResolved,
  validateAndAddModuleLink,
} from "../src/lib/rules/moduleLinks.js";
import { canTransition } from "../src/lib/rules/stateMachine.js";
import { migrateStoreV7ToV8 } from "../src/lib/migrations/v7ToV8.js";

test("typed module links enforce valid types, reject self-links and duplicates, and support removal", () => {
  assert.equal(MODULE_LINK_TYPES.length, 6);
  const inc = { id: "INC-000101", moduleLinks: [] };

  const self = validateAndAddModuleLink(inc, { type: "related_problem", targetId: "INC-000101" });
  assert.equal(self.ok, false);
  assert.equal(self.code, "SELF_LINK");

  const added = validateAndAddModuleLink(inc, {
    type: "caused_by_change",
    targetId: "CHG-000321",
    label: "PAN-OS hotfix",
  });
  assert.equal(added.ok, true);
  assert.equal(added.links.length, 1);

  const dup = validateAndAddModuleLink(
    { ...inc, moduleLinks: added.links },
    { type: "caused_by_change", targetId: "chg-000321" }
  );
  assert.equal(dup.ok, false);
  assert.equal(dup.code, "DUPLICATE_LINK");

  const removed = removeModuleLinkFromList(added.links, added.link.id);
  assert.equal(removed.ok, true);
  assert.equal(removed.links.length, 0);
});

test("email sender authorization allows caller, affected user, or agent only", () => {
  const inc = { id: "INC-000200", callerId: "usr-01", affectedUserId: "usr-02" };
  assert.equal(isEmailSenderAuthorized(inc, { id: "usr-01", role: "Requester" }), true);
  assert.equal(isEmailSenderAuthorized(inc, { id: "usr-02", role: "Requester" }), true);
  assert.equal(isEmailSenderAuthorized(inc, { id: "usr-04", role: "Resolver" }), true);
  assert.equal(isEmailSenderAuthorized(inc, { id: "usr-99", role: "Requester" }), false);
  assert.equal(isEmailSenderAuthorized(inc, null), false);
});

test("Assigned -> Closed succeeds with system + alertResolved when no person picked it up", () => {
  const unaccepted = { id: "INC-000300", state: "Assigned", assignmentGroupId: "grp-net", assignedToId: null };
  assert.equal(canTransition(unaccepted, "Closed", { system: true, alertResolved: true }).allowed, true);
  assert.equal(canTransition(unaccepted, "Closed", { system: true }).allowed, false);
  const accepted = { ...unaccepted, assignedToId: "usr-04" };
  assert.equal(canTransition(accepted, "Closed", { system: true, alertResolved: true }).allowed, false);
});

test("shouldAutoCloseResolved respects autoCloseDays and autoCloseAt", () => {
  const nowMs = Date.parse("2026-01-10T12:00:00.000Z");
  assert.equal(
    shouldAutoCloseResolved(
      { state: "Resolved", resolvedAt: "2026-01-06T12:00:00.000Z" },
      nowMs,
      3
    ),
    true
  );
  assert.equal(
    shouldAutoCloseResolved(
      { state: "Resolved", resolvedAt: "2026-01-09T12:00:00.000Z" },
      nowMs,
      3
    ),
    false
  );
  assert.equal(
    shouldAutoCloseResolved({ state: "In Progress", resolvedAt: "2026-01-01T00:00:00.000Z" }, nowMs, 3),
    false
  );
});

test("repeat incidents lookup and CI changes in last 7 days work accurately", () => {
  const inc = { id: "INC-1", ciId: "ci-a", category: "Network" };
  const list = [
    inc,
    { id: "INC-2", ciId: "ci-a", category: "Software" },
    { id: "INC-3", ciId: "ci-b", category: "Network" },
    { id: "INC-4", ciId: "ci-c", category: "Database" },
  ];
  assert.deepEqual(
    getRepeatIncidentsForProblem(list, inc).map((i) => i.id),
    ["INC-2", "INC-3"]
  );

  const nowMs = Date.parse("2026-12-24T00:00:00.000Z");
  const ci = {
    recentChanges: [
      { id: "CHG-1", deployedAt: "2026-12-20T00:00:00.000Z" },
      { id: "CHG-2", deployedAt: "2026-12-01T00:00:00.000Z" },
    ],
  };
  assert.deepEqual(getChangesLast7Days(ci, nowMs).map((c) => c.id), ["CHG-1"]);
});

test("migrateStoreV7ToV8 adds moduleLinks, survey, and pendingEmailReviews idempotently", () => {
  const v7 = { incidents: [{ id: "INC-000700" }] };
  const once = migrateStoreV7ToV8(v7);
  assert.deepEqual(once.incidents[0].moduleLinks, []);
  assert.equal(once.incidents[0].survey, null);
  assert.deepEqual(once.pendingEmailReviews, []);
  const twice = migrateStoreV7ToV8(once);
  assert.deepEqual(twice, once);
});
