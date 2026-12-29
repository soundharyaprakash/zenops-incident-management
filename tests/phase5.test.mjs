import test from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_BUSINESS_CALENDAR,
  recalculateOpenSlasForCalendar,
} from "../src/lib/rules/slaEngine.js";
import {
  MAX_DELIVERY_LOG,
  MAX_NOTIFICATIONS,
  NOTIFICATION_TEMPLATES,
  appendCapped,
  buildNotification,
  filterNotificationsForRole,
} from "../src/lib/rules/notifications.js";
import {
  filterIncidentForRole,
  hasPermission,
  isRequesterRole,
} from "../src/lib/rules/rbacRules.js";
import { migrateStoreV5ToV6 } from "../src/lib/migrations/v5ToV6.js";

test("recalculateOpenSlasForCalendar updates open non-24x7 dueAt and leaves 24x7 & closed untouched", () => {
  const friday3pmUtc = new Date("2026-01-02T09:30:00.000Z").toISOString(); // Fri 15:00 IST
  const incidents = [
    {
      id: "INC-OPEN-BIZ",
      state: "In Progress",
      slaResponse: {
        id: "r1",
        targetMinutes: 60,
        startedAt: friday3pmUtc,
        dueAt: "2026-01-02T10:30:00.000Z",
        is24x7: false,
      },
      slaResolution: {
        id: "s1",
        targetMinutes: 480, // 8h
        startedAt: friday3pmUtc,
        dueAt: "2026-01-02T17:30:00.000Z",
        is24x7: false,
      },
    },
    {
      id: "INC-OPEN-24X7",
      state: "In Progress",
      slaResolution: {
        id: "s2",
        targetMinutes: 480,
        startedAt: friday3pmUtc,
        dueAt: "2026-01-02T17:30:00.000Z",
        is24x7: true,
      },
    },
    {
      id: "INC-CLOSED",
      state: "Closed",
      slaResolution: {
        id: "s3",
        targetMinutes: 480,
        startedAt: friday3pmUtc,
        dueAt: "2026-01-02T17:30:00.000Z",
        is24x7: false,
      },
    },
  ];

  const holidayCal = {
    ...DEFAULT_BUSINESS_CALENDAR,
    holidays: ["2026-01-05"], // Monday is a holiday -> due Tue 15:00 IST
  };

  const updated = recalculateOpenSlasForCalendar(incidents, holidayCal);
  assert.notEqual(
    updated[0].slaResolution.dueAt,
    incidents[0].slaResolution.dueAt,
    "open business-hours incident dueAt should be recalculated"
  );
  // Tue 2026-01-06 15:00 IST === 2026-01-06T09:30:00.000Z
  assert.equal(updated[0].slaResolution.dueAt, "2026-01-06T09:30:00.000Z");

  // 24x7 & closed untouched
  assert.equal(updated[1].slaResolution.dueAt, incidents[1].slaResolution.dueAt);
  assert.equal(updated[2].slaResolution.dueAt, incidents[2].slaResolution.dueAt);
});

test("notification templates build in-app + email + teams entries and enforce caps", () => {
  const inc = {
    id: "INC-000900",
    shortDescription: "Printer offline on 3rd floor",
    state: "In Progress",
    isMajor: false,
  };

  for (const event of [
    "created",
    "assigned",
    "state_changed",
    "comment_added",
    "sla_warning",
    "sla_breach",
    "resolved",
  ]) {
    assert.ok(NOTIFICATION_TEMPLATES[event], `template missing for ${event}`);
    const built = buildNotification(event, inc, { newState: "In Progress", detail: "test" });
    assert.equal(built.notification.incidentId, inc.id);
    assert.equal(built.deliveryEntries.length, 2);
    assert.deepEqual(
      built.deliveryEntries.map((e) => e.channel),
      ["email", "teams"]
    );
  }

  const many = Array.from({ length: 150 }, (_, i) => ({ id: `x-${i}` }));
  assert.equal(appendCapped([], many, MAX_NOTIFICATIONS).length, MAX_NOTIFICATIONS);
  assert.equal(appendCapped([], many, MAX_DELIVERY_LOG).length, MAX_DELIVERY_LOG);

  const ownSet = new Set(["INC-000900"]);
  const filtered = filterNotificationsForRole(
    [
      { id: "1", incidentId: "INC-000900" },
      { id: "2", incidentId: "INC-000901" },
    ],
    "Requester",
    ownSet
  );
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, "1");
});

test("Requester role permissions and incident isolation strip work notes and audit", () => {
  assert.equal(isRequesterRole("Requester"), true);
  assert.equal(hasPermission("Requester", "incident:read"), true);
  assert.equal(hasPermission("Requester", "incident:create"), true);
  assert.equal(hasPermission("Requester", "incident:comment"), true);
  assert.equal(hasPermission("Requester", "incident:update"), false);
  assert.equal(hasPermission("Requester", "incident:resolve"), false);
  assert.equal(hasPermission("Requester", "incident:close"), false);
  assert.equal(hasPermission("Admin", "incident:close"), true);

  const ownInc = {
    id: "INC-000111",
    callerId: "usr-01",
    affectedUserId: "usr-01",
    journal: [
      { id: "j1", type: "comment", body: "Public reply" },
      { id: "j2", type: "work_note", body: "Internal debug note" },
    ],
    audit: [{ id: "a1", field: "state", oldValue: "New", newValue: "Assigned", source: "system" }],
  };
  const otherInc = {
    id: "INC-000222",
    callerId: "usr-02",
    affectedUserId: "usr-02",
    journal: [],
    audit: [],
  };

  assert.equal(filterIncidentForRole(otherInc, "Requester", "usr-01"), null);

  const sanitized = filterIncidentForRole(ownInc, "Requester", "usr-01");
  assert.equal(sanitized.journal.length, 1);
  assert.equal(sanitized.journal[0].type, "comment");
  assert.deepEqual(sanitized.audit, []);

  // Agent sees everything
  const agentView = filterIncidentForRole(ownInc, "Resolver", "usr-04");
  assert.equal(agentView.journal.length, 2);
  assert.equal(agentView.audit.length, 1);
});

test("migrateStoreV5ToV6 is idempotent, adds audit source, strips binary attachments, and caps logs", () => {
  const v5State = {
    incidents: [
      {
        id: "INC-000300",
        audit: [
          { id: "a1", field: "state", oldValue: "New", newValue: "Assigned" },
          { id: "a2", field: "priority", oldValue: "3", newValue: "2", source: "ui" },
        ],
        attachments: [
          {
            id: "att-1",
            name: "screenshot.png",
            mimeType: "image/png",
            sizeBytes: 12345,
            dataUrl: "data:image/png;base64,AAAA",
            content: "binary",
            buffer: "raw",
          },
        ],
      },
    ],
    notifications: Array.from({ length: 80 }, (_, i) => ({ id: `n-${i}` })),
    notificationLog: Array.from({ length: 140 }, (_, i) => ({ id: `l-${i}` })),
  };

  const once = migrateStoreV5ToV6(v5State);
  assert.equal(once.incidents[0].audit[0].source, "legacy");
  assert.equal(once.incidents[0].audit[1].source, "ui");
  assert.equal(once.incidents[0].attachments[0].dataUrl, undefined);
  assert.equal(once.incidents[0].attachments[0].content, undefined);
  assert.equal(once.incidents[0].attachments[0].buffer, undefined);
  assert.equal(once.incidents[0].attachments[0].scanStatus, "Clean");
  assert.equal(once.notifications.length, MAX_NOTIFICATIONS);
  assert.equal(once.notificationLog.length, MAX_DELIVERY_LOG);

  // Idempotent second run
  const twice = migrateStoreV5ToV6(once);
  assert.deepEqual(twice, once);
});
