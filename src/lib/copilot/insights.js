import { computeSlaStatus } from "@/lib/rules/slaEngine";

const OPEN_FILTER = (i) => !["Resolved", "Closed", "Cancelled"].includes(i.state);

/**
 * Compute live proactive insights strictly from the role-filtered incident list.
 */
export function computeIncidentInsights({
  incidents = [],
  businessCalendar,
  nowMs = Date.now(),
} = {}) {
  const open = incidents.filter(OPEN_FILTER);
  const insights = [];

  const openP1 = open.filter((i) => i.priority === 1);
  if (openP1.length > 0) {
    insights.push({
      id: "ins-open-p1",
      severity: "critical",
      label: `${openP1.length} open P1 critical incident${openP1.length === 1 ? "" : "s"}`,
      detail: openP1[0].shortDescription,
      prompt: "Show open P1 critical incidents",
    });
  }

  const breachingSoon = open.filter((i) => {
    const info = computeSlaStatus(i.slaResolution, nowMs, businessCalendar);
    return info.isBreached || (info.status !== "paused" && info.remainingMs <= 30 * 60_000);
  });
  if (breachingSoon.length > 0) {
    insights.push({
      id: "ins-sla-30m",
      severity: "warning",
      label: `${breachingSoon.length} SLA breaching in <30m or overdue`,
      detail: `${breachingSoon[0].id} requires immediate attention`,
      prompt: "Which SLAs are breaching soon?",
    });
  }

  const unassigned = open.filter((i) => !i.assignedToId);
  if (unassigned.length > 0) {
    insights.push({
      id: "ins-unassigned",
      severity: "info",
      label: `${unassigned.length} unassigned open incident${unassigned.length === 1 ? "" : "s"}`,
      detail: "Ready to allocate to a responder",
      prompt: "Show unassigned incidents",
    });
  }

  return insights.slice(0, 3);
}
