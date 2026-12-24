/**
 * Pure JS Central Audit Management Rules (append-only, bounded storage)
 * Zero path aliases or React imports so `node --test` imports it directly.
 */

export const MAX_SYSTEM_AUDIT_ENTRIES = 1000;
export const AUDIT_WARN_THRESHOLD = 900; // warn before oldest entries would be dropped

export const AUDIT_SOURCES = ["ui", "system", "alert", "email", "legacy"];

export function createAuditEntry({
  at,
  actorId = "usr-system",
  actorName = "",
  role = "System",
  action = "incident.update",
  targetType = "incident", // "incident" | "setting" | "system"
  targetId = "",
  field = "",
  oldValue = "—",
  newValue = "—",
  source = "ui",
} = {}) {
  const ts = at || new Date().toISOString();
  return {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    at: ts,
    actorId: String(actorId || "usr-system"),
    actorName: String(actorName || actorId || "System"),
    role: String(role || "System"),
    action: String(action || "update"),
    targetType: String(targetType || "incident"),
    targetId: String(targetId || "—"),
    field: String(field || "—"),
    oldValue: String(oldValue ?? "—"),
    newValue: String(newValue ?? "—"),
    source: AUDIT_SOURCES.includes(source) ? source : "ui",
  };
}

/**
 * Append an entry immutably to a bounded audit list.
 * Returns `{ entries, dropped, nearLimit }` so the UI can warn before entries drop.
 */
export function appendAuditEntry(existing = [], entry, maxEntries = MAX_SYSTEM_AUDIT_ENTRIES) {
  const list = Array.isArray(existing) ? existing : [];
  const next = [entry, ...list];
  const dropped = next.length > maxEntries ? next.length - maxEntries : 0;
  const entries = dropped > 0 ? next.slice(0, maxEntries) : next;
  const nearLimit = entries.length >= Math.floor(maxEntries * 0.9);
  return { entries, dropped, nearLimit };
}

/**
 * Normalize per-incident audit entries + central system/settings audit entries
 * into one unified, newest-first read-only feed.
 */
export function collectUnifiedAuditEntries({
  incidents = [],
  systemAudit = [],
  userMap = {},
} = {}) {
  const normalizedIncidentEntries = [];

  for (const inc of Array.isArray(incidents) ? incidents : []) {
    const incAudit = Array.isArray(inc?.audit) ? inc.audit : [];
    for (const a of incAudit) {
      const actor = userMap[a.actorId];
      const field = String(a.field || "—");
      const newVal = String(a.newValue ?? "—");
      let action = "incident.update";
      if (field === "state" && newVal === "New") action = "incident.create";
      else if (field === "state" && newVal.includes("Reopened")) action = "incident.reopen";
      else if (field === "state") action = "incident.state_change";
      else if (field === "assignedTo" || field === "assignedToId" || field === "assignmentGroupId") action = "incident.assign";
      else if (field === "priority" || field === "priorityOverrideReason") action = "incident.priority_change";
      else if (field === "escalationLevel") action = "incident.escalation";
      else if (field === "slaResolution.warned75At") action = "sla.warning";
      else if (field === "slaResolution.breachedAt") action = "sla.breach";
      else if (field === "attachments") action = "incident.attachment";
      else if (field === "moduleLinks") action = "incident.link";
      else if (field === "isMajor" || field === "stakeholderComms") action = "major.action";
      else if (field === "journal") action = "incident.comment";

      normalizedIncidentEntries.push({
        id: `${inc.id}-${a.id || `${a.at}-${field}`}`,
        at: a.at || inc.updatedAt || inc.openedAt,
        actorId: a.actorId || "usr-system",
        actorName: actor?.name || a.actorId || "System",
        role: a.role || (a.actorId === "usr-system" ? "System" : actor?.role || "Agent"),
        action,
        targetType: "incident",
        targetId: inc.id,
        field,
        oldValue: String(a.oldValue ?? "—"),
        newValue: newVal,
        source: a.source || "legacy",
      });
    }
  }

  const normalizedSystemEntries = (Array.isArray(systemAudit) ? systemAudit : []).map((e) => {
    const actor = userMap[e.actorId];
    return {
      ...e,
      actorName: e.actorName || actor?.name || e.actorId || "System",
      role: e.role || (e.actorId === "usr-system" ? "System" : actor?.role || "Admin"),
      targetType: e.targetType || "setting",
      targetId: e.targetId || "settings",
      source: e.source || "ui",
    };
  });

  return [...normalizedSystemEntries, ...normalizedIncidentEntries].sort((a, b) => {
    const ta = new Date(a.at).getTime() || 0;
    const tb = new Date(b.at).getTime() || 0;
    return tb - ta;
  });
}

export function filterAuditEntries(entries = [], filters = {}, nowMs = Date.now()) {
  let out = Array.isArray(entries) ? entries : [];

  if (filters.rangeDays && filters.rangeDays !== "all") {
    const cutoff = nowMs - Number(filters.rangeDays) * 86400_000;
    out = out.filter((e) => new Date(e.at).getTime() >= cutoff);
  }
  if (filters.actorId && filters.actorId !== "all") {
    out = out.filter((e) => e.actorId === filters.actorId);
  }
  if (filters.action && filters.action !== "all") {
    out = out.filter((e) => e.action === filters.action);
  }
  if (filters.source && filters.source !== "all") {
    out = out.filter((e) => e.source === filters.source);
  }
  if (filters.incidentId && filters.incidentId.trim()) {
    const needle = filters.incidentId.trim().toLowerCase();
    out = out.filter((e) => String(e.targetId || "").toLowerCase().includes(needle));
  }
  if (filters.search && filters.search.trim()) {
    const q = filters.search.trim().toLowerCase();
    out = out.filter((e) =>
      [e.targetId, e.actorName, e.action, e.field, e.oldValue, e.newValue, e.role]
        .some((v) => String(v || "").toLowerCase().includes(q))
    );
  }
  return out;
}

export function computeAuditSummary(entries = [], nowMs = Date.now()) {
  const startOfDay = new Date(nowMs);
  startOfDay.setUTCHours(0, 0, 0, 0);
  const todayMs = startOfDay.getTime();

  let changesToday = 0;
  let priorityOverrides = 0;
  let reopens = 0;
  let slaBreaches = 0;
  let settingsChanges = 0;

  for (const e of entries) {
    const ts = new Date(e.at).getTime();
    if (Number.isFinite(ts) && ts >= todayMs) changesToday += 1;
    if (e.action === "incident.priority_change" || e.field === "priorityOverrideReason") {
      priorityOverrides += 1;
    }
    if (e.action === "incident.reopen" || String(e.newValue || "").includes("Reopened")) {
      reopens += 1;
    }
    if (e.action === "sla.breach" || e.field === "slaResolution.breachedAt") {
      slaBreaches += 1;
    }
    if (e.targetType === "setting" || String(e.action || "").startsWith("settings.")) {
      settingsChanges += 1;
    }
  }

  return { changesToday, priorityOverrides, reopens, slaBreaches, settingsChanges };
}
