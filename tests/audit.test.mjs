import test from "node:test";
import assert from "node:assert/strict";

import {
  AUDIT_WARN_THRESHOLD,
  MAX_SYSTEM_AUDIT_ENTRIES,
  appendAuditEntry,
  collectUnifiedAuditEntries,
  computeAuditSummary,
  createAuditEntry,
  filterAuditEntries,
} from "../src/lib/rules/auditLog.js";
import { hasPermission } from "../src/lib/rules/rbacRules.js";
import { migrateStoreV8ToV9 } from "../src/lib/migrations/v8ToV9.js";

test("audit:view permission is restricted to Admin and Incident Manager", () => {
  assert.equal(hasPermission("Admin", "audit:view"), true);
  assert.equal(hasPermission("Incident Manager", "audit:view"), true);
  assert.equal(hasPermission("Resolver", "audit:view"), false);
  assert.equal(hasPermission("Service Desk Agent", "audit:view"), false);
  assert.equal(hasPermission("Major Incident Manager", "audit:view"), false);
  assert.equal(hasPermission("Requester", "audit:view"), false);
});

test("appendAuditEntry is immutable, bounded, and signals nearLimit/dropped", () => {
  const existing = Array.from({ length: MAX_SYSTEM_AUDIT_ENTRIES }, (_, i) => ({ id: `old-${i}` }));
  const entry = createAuditEntry({ action: "settings.priorityMatrix", targetType: "setting", targetId: "priorityMatrix" });
  const res = appendAuditEntry(existing, entry, MAX_SYSTEM_AUDIT_ENTRIES);

  assert.equal(existing.length, MAX_SYSTEM_AUDIT_ENTRIES, "input array must not be mutated");
  assert.equal(res.entries.length, MAX_SYSTEM_AUDIT_ENTRIES);
  assert.equal(res.dropped, 1);
  assert.equal(res.nearLimit, true);
  assert.equal(res.entries[0].action, "settings.priorityMatrix");
  assert.ok(AUDIT_WARN_THRESHOLD < MAX_SYSTEM_AUDIT_ENTRIES);
});

test("collectUnifiedAuditEntries merges incident + system entries newest-first and computes summary", () => {
  const nowMs = Date.parse("2026-12-24T12:00:00.000Z");
  const incidents = [
    {
      id: "INC-000101",
      audit: [
        { id: "a1", at: "2026-12-24T11:00:00.000Z", actorId: "usr-04", field: "state", oldValue: "Resolved", newValue: "In Progress (Reopened)", source: "ui" },
        { id: "a2", at: "2026-12-24T10:00:00.000Z", actorId: "usr-system", field: "slaResolution.breachedAt", oldValue: "—", newValue: "100% breach fired", source: "system" },
      ],
    },
  ];
  const systemAudit = [
    { id: "s1", at: "2026-12-24T11:30:00.000Z", actorId: "usr-17", role: "Admin", action: "settings.slaDefinitions", targetType: "setting", targetId: "slaDefinitions", field: "slaDefinitions", oldValue: "{}", newValue: "{}", source: "ui" },
  ];

  const unified = collectUnifiedAuditEntries({
    incidents,
    systemAudit,
    userMap: { "usr-04": { name: "Karthik", role: "Incident Manager" }, "usr-17": { name: "Admin User", role: "Admin" } },
  });

  assert.equal(unified.length, 3);
  assert.equal(unified[0].action, "settings.slaDefinitions");
  assert.equal(unified[1].action, "incident.reopen");
  assert.equal(unified[2].action, "sla.breach");

  const summary = computeAuditSummary(unified, nowMs);
  assert.equal(summary.changesToday, 3);
  assert.equal(summary.reopens, 1);
  assert.equal(summary.slaBreaches, 1);
  assert.equal(summary.settingsChanges, 1);

  const filtered = filterAuditEntries(unified, { source: "system" }, nowMs);
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].action, "sla.breach");
});

test("migrateStoreV8ToV9 adds systemAudit idempotently", () => {
  const v8 = { incidents: [{ id: "INC-1" }] };
  const once = migrateStoreV8ToV9(v8);
  assert.deepEqual(once.systemAudit, []);
  const twice = migrateStoreV8ToV9(once);
  assert.deepEqual(twice, once);
});
