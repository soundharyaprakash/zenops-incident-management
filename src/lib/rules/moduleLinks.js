/**
 * Pure JS Typed Module Links, Problem Repeat Lookup, Email Auth & Auto-Close Rules (Phase 7)
 * Zero path aliases or React imports so `node --test` imports it directly.
 */

export const MODULE_LINK_TYPES = [
  { id: "caused_by_change", label: "Caused by change" },
  { id: "resolved_by_change", label: "Resolved by change" },
  { id: "related_problem", label: "Related problem" },
  { id: "converted_to_request", label: "Converted to service request" },
  { id: "converted_from_request", label: "Converted from service request" },
  { id: "knowledge_used", label: "Knowledge article used" },
];

const VALID_LINK_TYPE_IDS = new Set(MODULE_LINK_TYPES.map((t) => t.id));

export function validateAndAddModuleLink(incident, payload = {}) {
  if (!incident) return { ok: false, code: "NOT_FOUND", error: "Incident not found." };
  const type = String(payload.type || "").trim();
  const targetId = String(payload.targetId || "").trim();
  const label = String(payload.label || "").trim();

  if (!VALID_LINK_TYPE_IDS.has(type)) {
    return { ok: false, code: "INVALID_LINK_TYPE", error: `Unsupported link type: ${type}` };
  }
  if (!targetId) {
    return { ok: false, code: "TARGET_REQUIRED", error: "Target record ID is required." };
  }
  if (targetId.toLowerCase() === String(incident.id || "").toLowerCase()) {
    return { ok: false, code: "SELF_LINK", error: "An incident cannot link to itself." };
  }

  const existing = Array.isArray(incident.moduleLinks) ? incident.moduleLinks : [];
  const dup = existing.some(
    (l) => l.type === type && String(l.targetId || "").toLowerCase() === targetId.toLowerCase()
  );
  if (dup) {
    return { ok: false, code: "DUPLICATE_LINK", error: `Link ${type} → ${targetId} already exists.` };
  }

  const newLink = {
    id: `lnk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type,
    targetId,
    label: label || targetId,
    createdAt: payload.createdAt || new Date().toISOString(),
    createdById: payload.createdById || "usr-system",
  };

  return { ok: true, link: newLink, links: [newLink, ...existing] };
}

export function removeModuleLinkFromList(links = [], linkId) {
  const list = Array.isArray(links) ? links : [];
  const removed = list.find((l) => l.id === linkId) || null;
  if (!removed) return { ok: false, removed: null, links: list };
  return { ok: true, removed, links: list.filter((l) => l.id !== linkId) };
}

/**
 * Find repeat incidents sharing the same CI or category (for Problem correlation view).
 */
export function getRepeatIncidentsForProblem(incidents = [], targetIncident) {
  if (!targetIncident) return [];
  return incidents.filter((inc) => {
    if (inc.id === targetIncident.id) return false;
    const sameCi = targetIncident.ciId && inc.ciId === targetIncident.ciId;
    const sameCat = targetIncident.category && inc.category === targetIncident.category;
    return Boolean(sameCi || sameCat);
  });
}

/**
 * Phase 7 Fix A: An inbound email may add a comment, resume, or reopen an incident
 * ONLY if the sender is the incident's caller, affected user, or an agent.
 */
export function isEmailSenderAuthorized(incident, senderUser) {
  if (!incident || !senderUser) return false;
  if (senderUser.id === incident.callerId) return true;
  if (senderUser.id === incident.affectedUserId) return true;
  if (senderUser.isSystem) return false;
  const role = String(senderUser.role || "");
  if (role && role !== "Requester") return true;
  return false;
}

/**
 * Phase 7 Fix C: Check whether a Resolved incident has exceeded the configured auto-close window.
 */
export function shouldAutoCloseResolved(incident, nowMs = Date.now(), autoCloseDays = 3) {
  if (!incident || incident.state !== "Resolved") return false;
  if (incident.autoCloseAt) {
    const dueMs = new Date(incident.autoCloseAt).getTime();
    if (Number.isFinite(dueMs)) return nowMs >= dueMs;
  }
  if (!incident.resolvedAt) return false;
  const resolvedMs = new Date(incident.resolvedAt).getTime();
  if (!Number.isFinite(resolvedMs)) return false;
  return nowMs - resolvedMs >= autoCloseDays * 86400_000;
}

/**
 * Filter a CI's recentChanges to the last 7 days relative to `nowMs`.
 */
export function getChangesLast7Days(ci, nowMs = Date.now()) {
  if (!ci || !Array.isArray(ci.recentChanges)) return [];
  const sevenDaysMs = 7 * 86400_000;
  return ci.recentChanges.filter((chg) => {
    const ts = new Date(chg.deployedAt).getTime();
    if (!Number.isFinite(ts)) return false;
    return nowMs - ts <= sevenDaysMs;
  });
}
