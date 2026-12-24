import test from "node:test";
import assert from "node:assert/strict";
import {
  calcPriority,
  normalizePriority,
  validatePriorityOverride,
  PRIORITY_META,
} from "../src/lib/rules/calcPriority.js";
import {
  migrateStoreV2ToV3,
  formatIncidentNumber,
  parseIncidentNumber,
} from "../src/lib/migrations/v2ToV3.js";

const DEFAULT_SLA_DEFS = [
  { id: "sla-p1", name: "P1 Critical Resolution", priority: 1, responseMin: 15, resolutionMin: 240, calendar: "IST 24x7", vipMultiplier: 0.7 },
  { id: "sla-p2", name: "P2 High Resolution", priority: 2, responseMin: 30, resolutionMin: 480, calendar: "IST 24x7", vipMultiplier: 0.7 },
  { id: "sla-p3", name: "P3 Moderate Resolution", priority: 3, responseMin: 120, resolutionMin: 1440, calendar: "IST Business Hours", vipMultiplier: 0.75 },
  { id: "sla-p4", name: "P4 Low Resolution", priority: 4, responseMin: 240, resolutionMin: 2880, calendar: "IST Business Hours", vipMultiplier: 0.8 },
];

const USER_MAP = {
  "usr-vip": { id: "usr-vip", isVip: true },
  "usr-std": { id: "usr-std", isVip: false },
};

test("calcPriority follows P1-P4 Impact x Urgency matrix", () => {
  assert.equal(calcPriority(1, 1), 1);
  assert.equal(calcPriority(1, 2), 2);
  assert.equal(calcPriority(1, 3), 3);
  assert.equal(calcPriority(2, 1), 2);
  assert.equal(calcPriority(2, 2), 3);
  assert.equal(calcPriority(2, 3), 4);
  assert.equal(calcPriority(3, 1), 3);
  assert.equal(calcPriority(3, 2), 4);
  assert.equal(calcPriority(3, 3), 4);
  assert.equal(normalizePriority(5), 4);
  assert.equal(PRIORITY_META[5], undefined);
});

test("manual priority override requires a non-empty reason", () => {
  assert.equal(validatePriorityOverride({ priorityOverridden: false }).valid, true);
  assert.equal(validatePriorityOverride({ priorityOverridden: true, priorityOverrideReason: "" }).valid, false);
  assert.equal(validatePriorityOverride({ priorityOverridden: true, priorityOverrideReason: "   " }).valid, false);
  assert.equal(
    validatePriorityOverride({ priorityOverridden: true, priorityOverrideReason: "CEO escalation" }).valid,
    true
  );
});

test("v2 -> v3 migration converts P5 to P4, updates open SLA only, migrates settings/views, and is idempotent", () => {
  const v2Sample = {
    incidents: [
      {
        id: "INC-000019",
        shortDescription: "Open legacy P5 ticket",
        category: "Software",
        subcategory: "Email",
        businessServiceId: "svc-mail",
        assignedToId: null,
        onHoldReason: "",
        callerId: "usr-std",
        priority: 5,
        state: "In Progress",
        slaResponse: { id: "SLA-RESP-19", name: "P5 First Response", targetMinutes: 480, calendar: "IST Business Hours" },
        slaResolution: { id: "SLA-RES-19", name: "P5 Resolution", targetMinutes: 4320, calendar: "IST Business Hours" },
      },
      {
        id: "INC-000038",
        shortDescription: "Resolved legacy P5 ticket",
        category: "Hardware",
        subcategory: "Laptop",
        businessServiceId: "svc-endpoint",
        assignedToId: "usr-std",
        onHoldReason: "",
        callerId: "usr-vip",
        priority: 5,
        state: "Resolved",
        slaResponse: { id: "SLA-RESP-38", name: "P5 First Response", targetMinutes: 480, calendar: "IST Business Hours" },
        slaResolution: { id: "SLA-RES-38", name: "P5 Resolution", targetMinutes: 4320, calendar: "IST Business Hours" },
      },
    ],
    savedViews: [
      { id: "v-low", name: "Low & Planning", filters: { priorities: [4, 5] } },
    ],
    settings: {
      priorityMatrix: { "1-1": 1, "3-3": 5 },
      slaDefinitions: [
        ...DEFAULT_SLA_DEFS,
        { id: "sla-p5", name: "P5 Planning Resolution", priority: 5, responseMin: 480, resolutionMin: 4320, calendar: "IST Business Hours", vipMultiplier: 1.0 },
      ],
    },
  };

  const v3Once = migrateStoreV2ToV3(v2Sample, {
    defaultSlaDefinitions: DEFAULT_SLA_DEFS,
    userMap: USER_MAP,
  });

  // 1. Existing field names preserved + new derived fields added
  assert.equal(v3Once.incidents[0].id, "INC-000019");
  assert.equal(v3Once.incidents[0].number, "INC-000019");
  assert.equal(v3Once.incidents[0].shortDescription, "Open legacy P5 ticket");
  assert.equal(v3Once.incidents[0].categoryId, "software:email");
  assert.equal(v3Once.incidents[0].version, 1);
  assert.equal(v3Once.incidents[0].alertFingerprint, null);

  // 2. Open P5 -> P4 and SLA recalculated
  assert.equal(v3Once.incidents[0].priority, 4);
  assert.equal(v3Once.incidents[0].slaResponse.targetMinutes, 240);
  assert.equal(v3Once.incidents[0].slaResolution.targetMinutes, 2880);
  assert.equal(v3Once.incidents[0].slaResolution.name, "P4 Resolution");

  // 3. Resolved P5 -> P4 but SLA history NOT rewritten
  assert.equal(v3Once.incidents[1].priority, 4);
  assert.equal(v3Once.incidents[1].slaResponse.targetMinutes, 480);
  assert.equal(v3Once.incidents[1].slaResolution.targetMinutes, 4320);
  assert.equal(v3Once.incidents[1].slaResolution.name, "P5 Resolution");

  // 4. Settings & saved views migrated
  assert.equal(v3Once.settings.priorityMatrix["3-3"], 4);
  assert.equal(v3Once.settings.slaDefinitions.some((d) => d.priority === 5), false);
  assert.deepEqual(v3Once.savedViews[0].filters.priorities, [4]);

  // 5. Monotonic counter set past highest existing ID
  assert.equal(v3Once.nextIncidentNumber, 39);
  assert.equal(formatIncidentNumber(v3Once.nextIncidentNumber), "INC-000039");
  assert.equal(parseIncidentNumber("INC-000039"), 39);

  // 6. Idempotency: running migration a second time produces identical output
  const v3Twice = migrateStoreV2ToV3(v3Once, {
    defaultSlaDefinitions: DEFAULT_SLA_DEFS,
    userMap: USER_MAP,
  });
  assert.deepEqual(v3Twice, v3Once);
});
