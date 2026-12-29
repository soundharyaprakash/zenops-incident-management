/**
 * Pure JS Routing, On-Call Schedule & Escalation Engine (Phase 3)
 * Zero path aliases so Node's built-in `node --test` can import it directly.
 *
 * Routing order (first match wins):
 *   1. CI rule (uses ci.supportGroupId when targetGroupId === "CI.supportGroupId")
 *   2. Business Service rule (uses service.defaultGroupId when targetGroupId === "Service.defaultGroupId")
 *   3. Category rule (matches category name, case-insensitive)
 *   4. Default group (fallback, cannot be deleted or disabled)
 *
 * A manually chosen group always wins and is never overwritten.
 */

export const ESCALATION_LEVELS = ["L1", "L2", "L3", "Vendor", "Management"];

export const DEFAULT_ROUTING_RULES = [
  {
    id: "rr-ci",
    name: "CI Support Group",
    type: "ci",
    condition: "CI is selected",
    targetGroupId: "CI.supportGroupId",
    priority: 1,
    enabled: true,
    isDefault: false,
  },
  {
    id: "rr-service",
    name: "Business Service Default",
    type: "service",
    condition: "Business Service selected",
    targetGroupId: "Service.defaultGroupId",
    priority: 2,
    enabled: true,
    isDefault: false,
  },
  {
    id: "rr-cat-sec",
    name: "Security Category Escalation",
    type: "category",
    matchCategory: "Security",
    condition: "Category == Security",
    targetGroupId: "grp-sec",
    priority: 3,
    enabled: true,
    isDefault: false,
  },
  {
    id: "rr-default",
    name: "Default Triage",
    type: "default",
    condition: "Fallback",
    targetGroupId: "grp-sd",
    priority: 99,
    enabled: true,
    isDefault: true,
  },
];

export const DEFAULT_ON_CALL_SCHEDULE = {
  "grp-sd": {
    L1: { onCallUserId: "usr-05", backupUserId: "usr-04", shift: "IST 24x7 Follow-the-Sun" },
    L2: { onCallUserId: "usr-04", backupUserId: "usr-07", shift: "IST Business + On-call" },
    L3: { onCallUserId: "usr-07", backupUserId: "usr-17", shift: "Duty Manager On-call" },
    Vendor: { onCallUserId: "usr-20", backupUserId: "usr-07", shift: "Vendor Desk" },
    Management: { onCallUserId: "usr-02", backupUserId: "usr-01", shift: "Executive Escalation" },
  },
  "grp-net": {
    L1: { onCallUserId: "usr-08", backupUserId: "usr-09", shift: "NOC Primary" },
    L2: { onCallUserId: "usr-09", backupUserId: "usr-08", shift: "Senior Network Eng" },
    L3: { onCallUserId: "usr-07", backupUserId: "usr-04", shift: "Major Incident Lead" },
    Vendor: { onCallUserId: "usr-20", backupUserId: "usr-08", shift: "Airtel MPLS TAM" },
    Management: { onCallUserId: "usr-02", backupUserId: "usr-01", shift: "CTO / Executive" },
  },
  "grp-win": {
    L1: { onCallUserId: "usr-10", backupUserId: "usr-11", shift: "Windows Ops Primary" },
    L2: { onCallUserId: "usr-11", backupUserId: "usr-10", shift: "Messaging & AD Lead" },
    L3: { onCallUserId: "usr-04", backupUserId: "usr-07", shift: "Incident Manager" },
    Vendor: { onCallUserId: "usr-20", backupUserId: "usr-10", shift: "Microsoft Premier" },
    Management: { onCallUserId: "usr-02", backupUserId: "usr-01", shift: "CTO / Executive" },
  },
  "grp-dba": {
    L1: { onCallUserId: "usr-12", backupUserId: "usr-14", shift: "DBA Primary" },
    L2: { onCallUserId: "usr-12", backupUserId: "usr-07", shift: "Oracle RAC Lead" },
    L3: { onCallUserId: "usr-04", backupUserId: "usr-07", shift: "Incident Manager" },
    Vendor: { onCallUserId: "usr-20", backupUserId: "usr-12", shift: "Oracle Support" },
    Management: { onCallUserId: "usr-02", backupUserId: "usr-01", shift: "CTO / Executive" },
  },
  "grp-app": {
    L1: { onCallUserId: "usr-14", backupUserId: "usr-15", shift: "App Ops Primary" },
    L2: { onCallUserId: "usr-16", backupUserId: "usr-14", shift: "Platform Lead" },
    L3: { onCallUserId: "usr-07", backupUserId: "usr-04", shift: "Incident Manager" },
    Vendor: { onCallUserId: "usr-20", backupUserId: "usr-14", shift: "SAP / Vendor Support" },
    Management: { onCallUserId: "usr-02", backupUserId: "usr-01", shift: "CTO / Executive" },
  },
  "grp-sec": {
    L1: { onCallUserId: "usr-18", backupUserId: "usr-04", shift: "SOC Analyst" },
    L2: { onCallUserId: "usr-18", backupUserId: "usr-07", shift: "IAM / Security Lead" },
    L3: { onCallUserId: "usr-07", backupUserId: "usr-17", shift: "SecOps Manager" },
    Vendor: { onCallUserId: "usr-20", backupUserId: "usr-18", shift: "Okta TAM" },
    Management: { onCallUserId: "usr-02", backupUserId: "usr-01", shift: "Executive Security" },
  },
};

/**
 * Safely migrate/normalize routing rules from saved settings.
 * Ensures a default rule always exists, stays enabled, and sits last.
 */
export function normalizeRoutingRules(rules) {
  const input = Array.isArray(rules) && rules.length ? rules : DEFAULT_ROUTING_RULES;
  const normalized = input.map((r, idx) => {
    let type = r.type;
    if (!type) {
      if (r.targetGroupId === "CI.supportGroupId" || String(r.condition || "").toLowerCase().includes("ci is selected")) {
        type = "ci";
      } else if (
        r.targetGroupId === "Service.defaultGroupId" ||
        String(r.condition || "").toLowerCase().includes("business service")
      ) {
        type = "service";
      } else if (String(r.condition || "").toLowerCase().includes("category")) {
        type = "category";
      } else if (String(r.condition || "").toLowerCase().includes("fallback") || r.id === "rr-4" || r.id === "rr-default") {
        type = "default";
      } else {
        type = "category";
      }
    }

    const matchCategory =
      type === "category"
        ? r.matchCategory ||
          (String(r.condition || "").includes("==")
            ? String(r.condition).split("==")[1].trim()
            : "Security")
        : r.matchCategory;

    const isDefault = type === "default" || Boolean(r.isDefault);
    return {
      ...r,
      type,
      matchCategory,
      isDefault,
      enabled: isDefault ? true : r.enabled !== false,
      priority: isDefault ? 99 : Number(r.priority) || idx + 1,
    };
  });

  const hasDefault = normalized.some((r) => r.isDefault || r.type === "default");
  if (!hasDefault) {
    normalized.push({ ...DEFAULT_ROUTING_RULES[DEFAULT_ROUTING_RULES.length - 1] });
  }

  // Sort non-default rules first by priority, default rule always last
  const nonDefault = normalized
    .filter((r) => !r.isDefault)
    .sort((a, b) => a.priority - b.priority)
    .map((r, idx) => ({ ...r, priority: idx + 1 }));
  const defaults = normalized.filter((r) => r.isDefault);
  const finalDefault = { ...defaults[0], isDefault: true, type: "default", enabled: true, priority: 99 };

  return [...nonDefault, finalDefault];
}

/**
 * Evaluate routing rules (first match wins).
 * Order: Manual override -> CI rule -> Business service rule -> Category rule -> Default group.
 */
export function resolveAssignmentGroup({
  ci = null,
  service = null,
  category = "",
  manualGroupId = null,
  routingRules = DEFAULT_ROUTING_RULES,
} = {}) {
  if (manualGroupId && String(manualGroupId).trim()) {
    return {
      groupId: String(manualGroupId).trim(),
      ruleId: null,
      ruleName: "Manual selection",
      reason: "Manually selected group (routing skipped)",
      source: "manual",
    };
  }

  const rules = normalizeRoutingRules(routingRules).filter((r) => r.enabled || r.isDefault);
  const catLower = String(category || "").trim().toLowerCase();

  for (const rule of rules) {
    if (rule.type === "ci") {
      if (ci?.supportGroupId) {
        return {
          groupId: ci.supportGroupId,
          ruleId: rule.id,
          ruleName: rule.name,
          reason: `Matched CI rule (${ci.name || ci.id})`,
          source: "system",
        };
      }
      continue;
    }

    if (rule.type === "service") {
      if (service?.defaultGroupId) {
        return {
          groupId: service.defaultGroupId,
          ruleId: rule.id,
          ruleName: rule.name,
          reason: `Matched Business Service rule (${service.name || service.id})`,
          source: "system",
        };
      }
      continue;
    }

    if (rule.type === "category") {
      const targetCat = String(rule.matchCategory || "").trim().toLowerCase();
      if (targetCat && catLower === targetCat && rule.targetGroupId) {
        return {
          groupId: rule.targetGroupId,
          ruleId: rule.id,
          ruleName: rule.name,
          reason: `Matched Category rule (${rule.matchCategory})`,
          source: "system",
        };
      }
      continue;
    }

    if (rule.type === "default" && rule.targetGroupId) {
      return {
        groupId: rule.targetGroupId,
        ruleId: rule.id,
        ruleName: rule.name,
        reason: "Fallback default triage group",
        source: "system",
      };
    }
  }

  return {
    groupId: "grp-sd",
    ruleId: "rr-default",
    ruleName: "Default Triage",
    reason: "Fallback default triage group",
    source: "system",
  };
}

import {
  DEFAULT_BUSINESS_CALENDAR,
  diffBusinessMinutes,
  resolveCalendarForSla,
} from "./slaEngine.js";

/**
 * Look up the current on-call user for a given group and escalation level.
 */
export function getOnCallAssignee(schedule = DEFAULT_ON_CALL_SCHEDULE, groupId, level = "L1") {
  const grpSchedule = schedule?.[groupId] || schedule?.["grp-sd"] || {};
  return grpSchedule[level] || grpSchedule.L1 || null;
}

/**
 * Determine if an unaccepted incident should escalate to the next level.
 * - Only escalates when state is "New" or "Assigned" AND no assignee has picked it up.
 * - Each next level must wait a FULL response-target period in business time after
 *   the previous escalation (`lastEscalatedAt` if present, otherwise `slaResp.startedAt`).
 * - Applies at most ONE level per period (never bursts L1 -> L2 -> L3 -> Vendor).
 * - Checks `incident.escalationHistory` so each level fires AT MOST ONCE (persisted across reloads).
 */
export function evaluateEscalation(
  incident,
  nowMs = Date.now(),
  schedule = DEFAULT_ON_CALL_SCHEDULE,
  businessCalendar = DEFAULT_BUSINESS_CALENDAR
) {
  if (!incident) return { shouldEscalate: false };
  if (!["New", "Assigned"].includes(incident.state) || incident.assignedToId) {
    return { shouldEscalate: false };
  }

  const slaResp = incident.slaResponse;
  if (!slaResp || slaResp.stoppedAt || !slaResp.startedAt) {
    return { shouldEscalate: false };
  }

  const anchorIso = incident.lastEscalatedAt || slaResp.startedAt;
  const anchorMs = new Date(anchorIso).getTime();
  if (!Number.isFinite(anchorMs)) return { shouldEscalate: false };

  const targetMin = Math.max(1, Number(slaResp.targetMinutes || 15));
  const activeCal = resolveCalendarForSla(slaResp, businessCalendar);
  const pausedMin = incident.lastEscalatedAt ? 0 : (slaResp.pausedTotalMs || 0) / 60_000;
  const elapsedBizMin = diffBusinessMinutes(anchorMs, nowMs, activeCal) - pausedMin;

  if (elapsedBizMin < targetMin) {
    return { shouldEscalate: false };
  }

  const firedLevels = new Set(incident.escalationHistory || []);
  const currentIdx = Math.max(0, ESCALATION_LEVELS.indexOf(incident.escalationLevel || "L1"));
  const nextLevel = ESCALATION_LEVELS[currentIdx + 1];

  if (!nextLevel || firedLevels.has(nextLevel)) {
    return { shouldEscalate: false };
  }

  const onCall = getOnCallAssignee(schedule, incident.assignmentGroupId, nextLevel);
  return {
    shouldEscalate: true,
    fromLevel: incident.escalationLevel || "L1",
    nextLevel,
    onCallUserId: onCall?.onCallUserId || null,
    shift: onCall?.shift || null,
    reason: `Not accepted within ${targetMin}m business response target`,
  };
}
