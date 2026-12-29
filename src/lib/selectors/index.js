/**
 * Pure JS Shared Selectors (Single Source of Truth for Metrics)
 * Zero `@/` aliases or React imports so `node --test` imports directly.
 */
import { computeSlaStatus } from "../rules/slaEngine.js";
import { filterIncidentForRole } from "../rules/rbacRules.js";

export const CLOSED_STATE_SET = new Set(["Resolved", "Closed", "Cancelled"]);

export function isOpenIncident(inc) {
  return Boolean(inc && !CLOSED_STATE_SET.has(inc.state));
}

export function getRoleVisibleIncidents(incidents = [], role, currentUserId) {
  return (Array.isArray(incidents) ? incidents : [])
    .map((inc) => filterIncidentForRole(inc, role, currentUserId))
    .filter(Boolean);
}

export function getOpenIncidents(incidents = []) {
  return (Array.isArray(incidents) ? incidents : []).filter(isOpenIncident);
}

export function getMyOpenIncidents(incidents = [], currentUserId) {
  if (!currentUserId) return [];
  return getOpenIncidents(incidents).filter((i) => i.assignedToId === currentUserId);
}

export function getActiveMajors(incidents = []) {
  return getOpenIncidents(incidents).filter((i) => Boolean(i.isMajor));
}

export function getAllMajors(incidents = []) {
  return (Array.isArray(incidents) ? incidents : []).filter((i) => Boolean(i.isMajor));
}

/**
 * Resolution SLA summary using the configured business calendar.
 * Sidebar SLA badge MUST equal `breached` (breached count only).
 */
export function getSlaSummary(incidents = [], nowMs = Date.now(), businessCalendar) {
  const open = getOpenIncidents(incidents);
  const summary = {
    on_track: 0,
    at_risk: 0,
    breached: 0,
    paused: 0,
    breaching1h: 0,
    totalOpen: open.length,
  };

  for (const inc of open) {
    const info = computeSlaStatus(inc.slaResolution, nowMs, businessCalendar);
    if (summary[info.status] !== undefined) {
      summary[info.status] += 1;
    }
    if (!info.isBreached && info.status !== "paused" && info.remainingMs <= 3600_000) {
      summary.breaching1h += 1;
    }
  }

  return summary;
}

/**
 * Active monitoring alerts (excludes Ignored).
 * Used identically by Sidebar, MobileBottomNav, Dashboard AlertSourcesCard, and Alerts Active tab.
 */
export function getActiveAlerts(alerts = []) {
  return (Array.isArray(alerts) ? alerts : []).filter((a) => a && a.status !== "Ignored");
}

export function getCountForView(view, incidents = [], currentUserId, nowMs = Date.now(), businessCalendar) {
  const f = view?.filters || {};
  return (Array.isArray(incidents) ? incidents : []).filter((inc) => {
    if (f.states?.length && !f.states.includes(inc.state)) return false;
    if (f.priorities?.length && !f.priorities.includes(inc.priority)) return false;
    if (f.assignedToMe && inc.assignedToId !== currentUserId) return false;
    if (f.unassignedOnly && inc.assignedToId) return false;
    if (f.onHoldReason && inc.onHoldReason !== f.onHoldReason) return false;
    if (f.slaStatus?.length) {
      const s = computeSlaStatus(inc.slaResolution, nowMs, businessCalendar).status;
      if (!f.slaStatus.includes(s)) return false;
    }
    return true;
  }).length;
}
