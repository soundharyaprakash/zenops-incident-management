/**
 * Pure JS Incident State Machine (Phase 2 — Strict Lifecycle Enforcement)
 *
 * Allowed transitions:
 * - New -> Assigned (requires assignmentGroupId)
 * - Assigned -> In Progress (requires assignedToId)
 * - Assigned -> Closed (SYSTEM ONLY when monitoring alert resolves & no assignee)
 * - In Progress -> On Hold (requires onHoldReason)
 * - On Hold -> In Progress
 * - In Progress -> Resolved (requires businessServiceId, ciId for failure types, resolutionCode, resolutionNotes)
 * - Resolved -> Closed (Major incident requires pirId)
 * - Resolved -> In Progress (reopen within reopen window; increments reopenCount)
 * - Any open state -> Cancelled (requires reason)
 *
 * Every other transition is rejected with code: "INVALID_TRANSITION".
 */

export const INCIDENT_STATES = [
  "New",
  "Assigned",
  "In Progress",
  "On Hold",
  "Resolved",
  "Closed",
];

export const SIDE_STATES = ["Cancelled"];

export const ALL_STATES = [...INCIDENT_STATES, ...SIDE_STATES];

export const CLOSED_STATES = new Set(["Resolved", "Closed", "Cancelled"]);

export const STATE_META = {
  New: { label: "New", stepIndex: 0, description: "Logged and awaiting triage/assignment." },
  Assigned: { label: "Assigned", stepIndex: 1, description: "Assigned to a support group." },
  "In Progress": { label: "In Progress", stepIndex: 2, description: "Actively being investigated." },
  "On Hold": { label: "On Hold", stepIndex: 3, description: "Paused awaiting external input; SLA paused." },
  Resolved: { label: "Resolved", stepIndex: 4, description: "Fix applied; awaiting caller confirmation or auto-close." },
  Closed: { label: "Closed", stepIndex: 5, description: "Permanently closed." },
  Cancelled: { label: "Cancelled", stepIndex: -1, description: "Cancelled before resolution." },
};

/** Strict user-facing allowed transitions map (Assigned -> Closed is system-only) */
export const ALLOWED_TRANSITIONS = {
  New: ["Assigned", "Cancelled"],
  Assigned: ["In Progress", "Cancelled"],
  "In Progress": ["On Hold", "Resolved", "Cancelled"],
  "On Hold": ["In Progress", "Cancelled"],
  Resolved: ["Closed", "In Progress"],
  Closed: [],
  Cancelled: [],
};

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
  if (!merged.resolutionCode || !String(merged.resolutionCode).trim()) {
    missing.push({ field: "resolutionCode", label: "Resolution code" });
  }
  if (!merged.resolutionNotes || !String(merged.resolutionNotes).trim()) {
    missing.push({ field: "resolutionNotes", label: "Resolution notes" });
  }
  return missing;
}

/**
 * Check if transitioning `incident` to `toState` is allowed.
 * @param {object} incident
 * @param {string} toState
 * @param {object} [options]
 * @returns {{ allowed: boolean, code?: string, reason?: string }}
 */
export function canTransition(incident, toState, options = {}) {
  if (!incident) {
    return { allowed: false, code: "INVALID_TRANSITION", reason: "Incident not found." };
  }

  const fromState = incident.state;
  if (fromState === toState) {
    return {
      allowed: false,
      code: "INVALID_TRANSITION",
      reason: `Incident is already ${toState}.`,
    };
  }

  // SYSTEM-ONLY: Assigned -> Closed when a monitoring alert auto-resolves and no person picked it up
  if (fromState === "Assigned" && toState === "Closed") {
    if (options.system === true && options.alertResolved === true) {
      if (incident.assignedToId) {
        return {
          allowed: false,
          code: "INVALID_TRANSITION",
          reason: "Cannot auto-close: an agent has already picked up this incident.",
        };
      }
      return { allowed: true };
    }
    return {
      allowed: false,
      code: "INVALID_TRANSITION",
      reason: "Assigned -> Closed is system-only when a monitoring alert auto-resolves.",
    };
  }

  const allowedTargets = ALLOWED_TRANSITIONS[fromState] || [];
  if (!allowedTargets.includes(toState)) {
    if (fromState === "Closed") {
      return {
        allowed: false,
        code: "INVALID_TRANSITION",
        reason: "Closed incidents cannot be reopened per policy.",
      };
    }
    if (fromState === "Cancelled") {
      return {
        allowed: false,
        code: "INVALID_TRANSITION",
        reason: "Cancelled incidents cannot transition.",
      };
    }
    return {
      allowed: false,
      code: "INVALID_TRANSITION",
      reason: `Cannot move directly from ${fromState} to ${toState}.`,
    };
  }

  // Guard: New -> Assigned requires assignmentGroupId
  if (fromState === "New" && toState === "Assigned") {
    const groupId = options.assignmentGroupId ?? incident.assignmentGroupId;
    if (!groupId) {
      return {
        allowed: false,
        code: "INVALID_TRANSITION",
        reason: "Assignment group is required to move from New to Assigned.",
      };
    }
  }

  // Guard: Assigned -> In Progress requires assignedToId
  if (fromState === "Assigned" && toState === "In Progress") {
    const assigneeId = options.assignedToId ?? incident.assignedToId;
    if (!assigneeId) {
      return {
        allowed: false,
        code: "INVALID_TRANSITION",
        reason: "An assignee must be set before moving from Assigned to In Progress.",
      };
    }
  }

  // Guard: Resolved -> In Progress (Reopen) must be within reopen window
  if (fromState === "Resolved" && toState === "In Progress") {
    if (options.reopenWindowExpired) {
      return {
        allowed: false,
        code: "INVALID_TRANSITION",
        reason: "Reopen window has expired.",
      };
    }
  }

  // Guard: Major Incident cannot close without a linked PIR
  if (toState === "Closed" && incident.isMajor && !incident.pirId) {
    return {
      allowed: false,
      code: "INVALID_TRANSITION",
      reason: "Major incident requires a linked Post-Incident Review (PIR) before closing.",
    };
  }

  // Strict field guards (enforced in service layer when validateGuards is true)
  if (options.validateGuards) {
    if (toState === "On Hold") {
      const holdReason = options.onHoldReason ?? incident.onHoldReason;
      if (!holdReason || !String(holdReason).trim()) {
        return {
          allowed: false,
          code: "INVALID_TRANSITION",
          reason: "On-hold reason is required to place an incident On Hold.",
        };
      }
    }

    if (toState === "Resolved") {
      const missing = getMissingResolveFields(incident, options);
      if (missing.length > 0) {
        return {
          allowed: false,
          code: "INVALID_TRANSITION",
          reason: `Missing required resolve fields: ${missing.map((m) => m.label).join(", ")}.`,
        };
      }
    }

    if (toState === "Cancelled") {
      if (!options.reason || !String(options.reason).trim()) {
        return {
          allowed: false,
          code: "INVALID_TRANSITION",
          reason: "A cancellation reason is required.",
        };
      }
    }
  }

  return { allowed: true };
}

/**
 * Primary context-sensitive action for the Incident Workspace header.
 * @param {string} state
 * @returns {{ targetState: string, label: string } | null}
 */
export function getPrimaryActionForState(state) {
  switch (state) {
    case "New":
      return { targetState: "Assigned", label: "Assign" };
    case "Assigned":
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
