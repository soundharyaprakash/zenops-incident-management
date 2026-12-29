/**
 * Pure JS RBAC & Requester Privacy Rules (Phase 5)
 * Zero path aliases / React imports so Node's `node --test` imports it directly.
 */

export const ROLE_PERMISSIONS = {
  Requester: [
    "incident:read",
    "incident:create",
    "incident:comment",
  ],
  "Service Desk Agent": [
    "incident:read",
    "incident:create",
    "incident:update",
    "incident:assign",
    "incident:comment",
    "incident:resolve",
  ],
  Resolver: [
    "incident:read",
    "incident:create",
    "incident:update",
    "incident:assign",
    "incident:comment",
    "incident:resolve",
    "incident:reopen",
  ],
  "Incident Manager": [
    "incident:read",
    "incident:create",
    "incident:update",
    "incident:assign",
    "incident:comment",
    "incident:resolve",
    "incident:close",
    "incident:reopen",
    "incident:cancel",
    "incident:promote_major",
    "settings:read",
    "audit:view",
  ],
  "Major Incident Manager": [
    "incident:read",
    "incident:create",
    "incident:update",
    "incident:assign",
    "incident:comment",
    "incident:resolve",
    "incident:close",
    "incident:reopen",
    "incident:cancel",
    "incident:promote_major",
    "major:command",
  ],
  Admin: [
    "incident:read",
    "incident:create",
    "incident:update",
    "incident:assign",
    "incident:comment",
    "incident:resolve",
    "incident:close",
    "incident:reopen",
    "incident:cancel",
    "incident:promote_major",
    "major:command",
    "settings:read",
    "settings:write",
    "audit:view",
  ],
};

export function hasPermission(role, permission) {
  return (ROLE_PERMISSIONS[role] || []).includes(permission);
}

export function isRequesterRole(role) {
  return role === "Requester";
}

export function isOwnIncident(incident, userId) {
  if (!incident || !userId) return false;
  return incident.callerId === userId || incident.affectedUserId === userId;
}

/**
 * Strip internal work notes and audit trail for Requester role.
 * Returns null if a Requester attempts to read another user's incident.
 */
export function filterIncidentForRole(incident, role, currentUserId) {
  if (!incident) return null;
  if (!isRequesterRole(role)) return incident;
  if (!isOwnIncident(incident, currentUserId)) return null;

  return {
    ...incident,
    journal: Array.isArray(incident.journal)
      ? incident.journal.filter((entry) => entry.type !== "work_note")
      : [],
    audit: [],
  };
}
