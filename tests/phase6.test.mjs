import test from "node:test";
import assert from "node:assert/strict";

import {
  EMAIL_RATE_LIMIT_MAX,
  SERVICE_CORRELATION_WINDOW_MS,
  canAlertAutoClose,
  checkSenderRateLimit,
  extractIncidentNumberFromText,
  findOpenByFingerprint,
  findRecentParentByService,
  htmlToPlainText,
  isAutoReplyEmail,
  lookupCiByHostname,
  mapAlertSeverityToImpactUrgency,
  normalizeAlertEvent,
} from "../src/lib/rules/intake.js";
import { calcPriority } from "../src/lib/rules/calcPriority.js";
import { migrateStoreV6ToV7 } from "../src/lib/migrations/v6ToV7.js";

test("critical alert maps to impact 1, urgency 1 (P1) and normalizes common format", () => {
  const iu = mapAlertSeverityToImpactUrgency("Critical");
  assert.deepEqual(iu, { impact: 1, urgency: 1 });
  assert.equal(calcPriority(iu.impact, iu.urgency), 1);

  const norm = normalizeAlertEvent({
    source: "Prometheus",
    severity: "Critical",
    hostname: "web-prd-03",
    metric: "CPU > 99%",
  });
  assert.equal(norm.status, "firing");
  assert.ok(norm.fingerprint.includes("prometheus:web-prd-03"));
});

test("fingerprint dedup matches open incident only and 5-min service grouping finds recent parent", () => {
  const nowMs = Date.parse("2026-01-05T10:00:00.000Z");
  const incidents = [
    {
      id: "INC-000101",
      state: "Closed",
      alertFingerprint: "fp-1",
      businessServiceId: "svc-api",
      openedAt: new Date(nowMs - 60_000).toISOString(),
    },
    {
      id: "INC-000102",
      state: "Assigned",
      alertFingerprint: "fp-1",
      businessServiceId: "svc-api",
      openedAt: new Date(nowMs - 2 * 60_000).toISOString(),
    },
    {
      id: "INC-000103",
      state: "In Progress",
      alertFingerprint: "fp-old",
      businessServiceId: "svc-old",
      openedAt: new Date(nowMs - SERVICE_CORRELATION_WINDOW_MS - 10_000).toISOString(),
    },
  ];

  assert.equal(findOpenByFingerprint(incidents, "fp-1")?.id, "INC-000102");
  assert.equal(findRecentParentByService(incidents, "svc-api", nowMs)?.id, "INC-000102");
  assert.equal(findRecentParentByService(incidents, "svc-old", nowMs), null);
});

test("resolved alert auto-closes only when no person accepted (auto-routing group does not block)", () => {
  assert.equal(canAlertAutoClose({ state: "New", assignmentGroupId: "grp-net", assignedToId: null }), true);
  assert.equal(canAlertAutoClose({ state: "Assigned", assignmentGroupId: "grp-net", assignedToId: null }), true);
  assert.equal(canAlertAutoClose({ state: "Assigned", assignmentGroupId: "grp-net", assignedToId: "usr-04" }), false);
  assert.equal(canAlertAutoClose({ state: "In Progress", assignmentGroupId: "grp-net", assignedToId: "usr-04" }), false);
});

test("CI lookup by hostname is case-insensitive", () => {
  const cis = [{ id: "ci-web-03", name: "Web-Server-PRD-03", hostname: "web-prd-03.zendev.in" }];
  assert.equal(lookupCiByHostname(cis, "WEB-PRD-03.ZENDEV.IN")?.id, "ci-web-03");
  assert.equal(lookupCiByHostname(cis, "Web-Server-PRD-03")?.id, "ci-web-03");
  assert.equal(lookupCiByHostname(cis, "unknown-host"), null);
});

test("htmlToPlainText strips script/style/tags and decodes entities", () => {
  const html = `<style>body{color:red}</style><p>Hello &amp; welcome<br/><b>VPN down</b></p><script>alert(1)</script>`;
  const plain = htmlToPlainText(html);
  assert.equal(plain.includes("<"), false);
  assert.equal(plain.includes("alert(1)"), false);
  assert.equal(plain.includes("color:red"), false);
  assert.ok(plain.includes("Hello & welcome"));
  assert.ok(plain.includes("VPN down"));
});

test("inbound email auto-reply detection, ticket number extraction, and sender rate limit", () => {
  assert.equal(isAutoReplyEmail({ headers: { "Auto-Submitted": "auto-replied" } }), true);
  assert.equal(isAutoReplyEmail({ headers: { "Auto-Submitted": "no" }, subject: "Help needed" }), false);
  assert.equal(isAutoReplyEmail({ headers: { "X-Auto-Response-Suppress": "All" } }), true);
  assert.equal(isAutoReplyEmail({ subject: "Automatic reply: On leave" }), true);

  assert.equal(extractIncidentNumberFromText("Re: [inc-000104] still failing"), "INC-000104");
  assert.equal(extractIncidentNumberFromText("No ticket here"), null);

  const nowMs = 1_000_000;
  let log = {};
  for (let i = 0; i < EMAIL_RATE_LIMIT_MAX; i++) {
    const res = checkSenderRateLimit(log, "spam@example.com", nowMs + i * 1000);
    assert.equal(res.allowed, true);
    log = { "spam@example.com": res.timestamps };
  }
  const blocked = checkSenderRateLimit(log, "spam@example.com", nowMs + 10_000);
  assert.equal(blocked.allowed, false);
});

test("migrateStoreV6ToV7 adds Data Steward tasks, rate log, and intake fields idempotently", () => {
  const v6 = {
    incidents: [{ id: "INC-000500", alertIds: ["ALT-1"] }, { id: "INC-000501" }],
  };
  const once = migrateStoreV6ToV7(v6);
  assert.deepEqual(once.dataStewardTasks, []);
  assert.deepEqual(once.emailRateLog, {});
  assert.equal(once.incidents[0].occurrenceCount, 1);
  assert.equal(once.incidents[1].occurrenceCount, 0);
  assert.deepEqual(once.incidents[0].emailMessageIds, []);

  const twice = migrateStoreV6ToV7(once);
  assert.deepEqual(twice, once);
});
