/**
 * Pure JS Incident State Machine (Spec v1.21)
 */

export const INCIDENT_STATES = [
  "New",
  "Assigned",
  "In Progress",
  "On Hold",
  "Resolved",
  "Closed",
];

export const SIDE_STATES = ["Cancelled", "Reopened"];

export const ALL_STATES = [...INCIDENT_STATES, ...SIDE_STATES];

export const STATE_META = {
  New: { label: "New", stepIndex: 0, description: "Logged and awaiting triage/assignment." },
  Assigned: { label: "Assigned", stepIndex: 1, description: "Assigned to a resolver or group." },
  "In Progress": { label: "In Progress", stepIndex: 2, description: "Actively being investigated." },
  "On Hold": { label: "On Hold", stepIndex: 3, description: "Paused awaiting external input; SLA paused." },
  Resolved: { label: "Resolved", stepIndex: 4, description: "Fix applied; awaiting caller confirmation or auto-close." },
  Closed: { label: "Closed", stepIndex: 5, description: "Permanently closed." },
  Cancelled: { label: "Cancelled", stepIndex: -1, description: "Cancelled before resolution." },
  Reopened: { label: "Reopened", stepIndex: 2, description: "Reopened by caller or agent within reopen window." },
};

/** Allowed transitions map */
export const ALLOWED_TRANSITIONS = {
  New: ["Assigned", "In Progress", "On Hold", "Resolved", "Cancelled"],
  Assigned: ["In Progress", "On Hold", "Resolved", "Cancelled"],
  "In Progress": ["On Hold", "Resolved", "Cancelled"],
  "On Hold": ["In Progress", "Resolved", "Cancelled"],
  Resolved: ["Closed", "Reopened"],
  Reopened: ["In Progress", "On Hold", "Resolved", "Cancelled"],
  Closed: [], // Closed incidents are not reopenable per spec v1.21
  Cancelled: [],
};

/**
 * Check if transitioning from `fromState` to `toState` is valid, and why if not.
 * @param {object} incident
 * @param {string} toState
 * @param {object} [options]
 * @returns {{ allowed: boolean, reason?: string }}
 */
export function canTransition(incident, toState, options = {}) {
  if (!incident) return { allowed: false, reason: "Incident not found." };
  if (incident.state === toState) {
    return { allowed: false, reason: `Incident is already ${toState}.` };
  }
  const allowedTargets = ALLOWED_TRANSITIONS[incident.state] || [];
  if (!allowedTargets.includes(toState)) {
    if (incident.state === "Closed") {
      return { allowed: false, reason: "Closed incidents cannot be reopened per policy." };
    }
    if (incident.state === "Cancelled") {
      return { allowed: false, reason: "Cancelled incidents cannot transition." };
    }
    return {
      allowed: false,
      reason: `Cannot move directly from ${incident.state} to ${toState}.`,
    };
  }

  if (toState === "Closed" && incident.isMajor && !incident.pirId) {
    return {
      allowed: false,
      reason: "Major incident requires a linked Post-Incident Review (PIR) before closing.",
    };
  }

  if (toState === "Reopened" && options.reopenWindowExpired) {
    return {
      allowed: false,
      reason: "Reopen window has expired.",
    };
  }

  return { allowed: true };
}

/**
 * Return missing mandatory fields for Resolve transition.
 * @param {object} incident
 * @param {object} [draftFields]
 * @returns {Array<{ field: string, label: string }>}
 */
export function getMissingResolveFields(incident, draftFields = {}) {
  const merged = { ...incident, ...draftFields };
  const missing = [];
  if (!merged.businessServiceId) {
    missing.push({ field: "businessServiceId", label: "Business service" });
  }
  if (
    (merged.incidentType === "Service failure" || merged.incidentType === "Degradation") &&
    !merged.ciId
  ) {
    missing.push({ field: "ciId", label: "Configuration item (CI)" });
  }
  if (!merged.resolutionCode) {
    missing.push({ field: "resolutionCode", label: "Resolution code" });
  }
  if (!merged.resolutionNotes || !merged.resolutionNotes.trim()) {
    missing.push({ field: "resolutionNotes", label: "Resolution notes" });
  }
  return missing;
}

/**
 * Primary context-sensitive action for the Incident Workspace header.
 * @param {string} state
 * @returns {{ targetState: string, label: string } | null}
 */
export function getPrimaryActionForState(state) {
  switch (state) {
    case "New":
    case "Assigned":
    case "Reopened":
      return { targetState: "In Progress", label: "Start work" };
    case "In Progress":
      return { targetState: "Resolved", label: "Resolve" };
    case "On Hold":
      return { targetState: "In Progress", label: "Resume work" };
    case "Resolved":
      return { targetState: "Closed", label: "Close" };
    default:
      return null;
  }
}
