import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  hasPermission,
  isRequesterRole,
  isOwnIncident,
  filterIncidentForRole,
} from "../src/lib/rules/rbacRules.js";
import { calcPriority, validatePriorityOverride } from "../src/lib/rules/calcPriority.js";
import { resolveAssignmentGroup, normalizeRoutingRules } from "../src/lib/rules/routing.js";
import { canTransition } from "../src/lib/rules/stateMachine.js";
import {
  DEFAULT_BUSINESS_CALENDAR,
  addBusinessMinutes,
  resolveCalendarForSla,
  selectSlaDefinition,
} from "../src/lib/rules/slaEngine.js";
import { buildNotification } from "../src/lib/rules/notifications.js";

test("Requester has portal read/create/comment permissions and is blocked from admin/agent actions", () => {
  assert.equal(isRequesterRole("Requester"), true);
  assert.equal(hasPermission("Requester", "incident:read"), true);
  assert.equal(hasPermission("Requester", "incident:create"), true);
  assert.equal(hasPermission("Requester", "incident:comment"), true);

  for (const perm of [
    "audit:view",
    "settings:read",
    "settings:write",
    "incident:assign",
    "incident:update",
    "incident:resolve",
    "major:command",
  ]) {
    assert.equal(
      hasPermission("Requester", perm),
      false,
      `Requester must not have ${perm}`
    );
  }
});

test("Requester sees only own incidents with public comments only", () => {
  const own = {
    id: "INC-000901",
    callerId: "usr-22",
    affectedUserId: "usr-22",
    journal: [
      { id: "j1", type: "comment", body: "Public update" },
      { id: "j2", type: "work_note", body: "Internal agent note" },
    ],
    audit: [{ id: "a1", field: "state", oldValue: "New", newValue: "Assigned" }],
  };
  const other = {
    id: "INC-000902",
    callerId: "usr-10",
    affectedUserId: "usr-10",
    journal: [{ id: "j3", type: "comment", body: "Secret" }],
    audit: [],
  };

  const filteredOwn = filterIncidentForRole(own, "Requester", "usr-22");
  assert.ok(filteredOwn);
  assert.equal(filteredOwn.journal.length, 1);
  assert.equal(filteredOwn.journal[0].type, "comment");
  assert.equal(filteredOwn.audit.length, 0);

  assert.equal(filterIncidentForRole(other, "Requester", "usr-22"), null);
});

test("Portal routes exist and Requester-created ticket routes with SLA and notification", () => {
  const root = process.cwd();
  assert.equal(fs.existsSync(path.join(root, "src/app/portal/page.jsx")), true);
  assert.equal(fs.existsSync(path.join(root, "src/app/portal/incidents/new/page.jsx")), true);

  // Simulate exact createIncident() pipeline for a Requester without agent-only permissions
  const role = "Requester";
  const currentUserId = "usr-01";
  assert.equal(hasPermission(role, "incident:create"), true);
  assert.equal(hasPermission(role, "incident:assign"), false);
  assert.equal(
    validatePriorityOverride({ priorityOverridden: false, priorityOverrideReason: "" }).valid,
    true
  );

  const priority = calcPriority(3, 2);
  assert.equal(priority, 4);

  const rules = normalizeRoutingRules([]);
  const route = resolveAssignmentGroup({
    ci: null,
    service: { id: "svc-mail", name: "Email", defaultGroupId: "grp-win" },
    category: "Software",
    routingRules: rules,
  });
  assert.ok(route.groupId, "Routing must resolve a group for Requester portal ticket");
  assert.equal(
    canTransition({ state: "New", assignmentGroupId: route.groupId }, "Assigned", {
      assignmentGroupId: route.groupId,
    }).allowed,
    true
  );

  const slaDef = selectSlaDefinition([], priority, "svc-mail", {});
  const cal = resolveCalendarForSla({ calendar: slaDef.calendar }, DEFAULT_BUSINESS_CALENDAR);
  const nowMs = Date.now();
  const dueAt = new Date(addBusinessMinutes(nowMs, slaDef.resolutionMin, cal)).toISOString();

  const created = {
    id: "INC-000999",
    shortDescription: "Unable to access VPN from home",
    callerId: currentUserId,
    affectedUserId: currentUserId,
    priority,
    state: "Assigned",
    assignmentGroupId: route.groupId,
    slaResolution: { targetMinutes: slaDef.resolutionMin, dueAt },
    journal: [{ id: "j1", type: "comment", body: "Incident created via Portal." }],
    audit: [{ id: "a1", field: "state", oldValue: "New", newValue: "Assigned" }],
  };

  assert.equal(isOwnIncident(created, currentUserId), true);
  const visibleToRequester = filterIncidentForRole(created, role, currentUserId);
  assert.ok(visibleToRequester);
  assert.equal(visibleToRequester.id, "INC-000999");
  assert.equal(visibleToRequester.journal.length, 1);
  assert.equal(visibleToRequester.audit.length, 0);

  const notif = buildNotification("created", created);
  assert.ok(notif?.notification, "Created notification must be generated");
  assert.equal(notif.notification.incidentId, "INC-000999");
});
