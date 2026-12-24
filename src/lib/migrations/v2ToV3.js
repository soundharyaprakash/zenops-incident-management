/**
 * Idempotent v2 -> v3 store migration (Phase 1).
 * Pure JS with zero path aliases so Node's built-in `node --test` can import it directly.
 *
 * Rules:
 * - Keep existing field names (shortDescription, businessServiceId, assignedToId, onHoldReason) and IDs.
 * - Add derived fields if missing: `number`, `categoryId`, `alertFingerprint`, `version`.
 * - Migrate P5 -> P4 across incidents, settings.priorityMatrix, settings.slaDefinitions, and savedViews.
 * - Recalculate SLA targets ONLY for open incidents; never rewrite Resolved / Closed / Cancelled history.
 * - Persist monotonic `nextIncidentNumber` counter (never decreases, never reuses).
 */

const CLOSED_STATES = new Set(["Resolved", "Closed", "Cancelled"]);

export function parseIncidentNumber(id) {
  if (!id || typeof id !== "string") return 0;
  const m = id.match(/^INC-(\d+)$/i);
  if (!m) return 0;
  const n = parseInt(m[1], 10);
  return Number.isNaN(n) ? 0 : n;
}

export function formatIncidentNumber(num) {
  return `INC-${String(Math.max(1, num)).padStart(6, "0")}`;
}

export function deriveCategoryId(category, subcategory) {
  const cat = String(category || "general").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");
  if (!subcategory) return cat;
  const sub = String(subcategory).trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return `${cat}:${sub}`;
}

export function migratePriorityMatrix(matrix = {}) {
  const next = {};
  Object.entries(matrix).forEach(([key, val]) => {
    const n = Number(val);
    next[key] = !Number.isFinite(n) || n >= 4 ? 4 : Math.max(1, Math.round(n));
  });
  return next;
}

export function migrateSlaDefinitions(defs = []) {
  const seenPriorities = new Set();
  const next = [];
  defs.forEach((def) => {
    if (!def || def.priority === 5 || def.id === "sla-p5") return;
    if (seenPriorities.has(def.priority)) return;
    seenPriorities.add(def.priority);
    next.push({ ...def });
  });
  return next.sort((a, b) => a.priority - b.priority);
}

export function migrateSavedViews(views = []) {
  return views.map((view) => {
    if (!view?.filters?.priorities || !Array.isArray(view.filters.priorities)) {
      return view;
    }
    const mapped = Array.from(
      new Set(view.filters.priorities.map((p) => (Number(p) >= 5 ? 4 : Number(p))))
    ).filter((p) => p >= 1 && p <= 4);
    return {
      ...view,
      filters: {
        ...view.filters,
        priorities: mapped,
      },
    };
  });
}

export function migrateIncidentV2ToV3(inc, { slaDefinitions = [], userMap = {} } = {}) {
  if (!inc || typeof inc !== "object") return inc;

  const isLegacyP5 = Number(inc.priority) === 5;
  const nextPriority = isLegacyP5 ? 4 : Number(inc.priority) || 4;
  const isOpen = !CLOSED_STATES.has(inc.state);

  let slaResponse = inc.slaResponse;
  let slaResolution = inc.slaResolution;

  // Recalculate SLA ONLY for open P5->P4 incidents; preserve history for Resolved/Closed/Cancelled
  if (isLegacyP5 && isOpen) {
    const p4Def = slaDefinitions.find((d) => d.priority === 4);
    const caller = userMap[inc.callerId];
    const vipMult = caller?.isVip ? (p4Def?.vipMultiplier ?? 0.8) : 1;
    if (p4Def) {
      if (slaResponse) {
        slaResponse = {
          ...slaResponse,
          name: `P4 First Response${caller?.isVip ? " (VIP)" : ""}`,
          targetMinutes: Math.round(p4Def.responseMin * vipMult),
          calendar: p4Def.calendar,
        };
      }
      if (slaResolution) {
        slaResolution = {
          ...slaResolution,
          name: `P4 Resolution${caller?.isVip ? " (VIP)" : ""}`,
          targetMinutes: Math.round(p4Def.resolutionMin * vipMult),
          calendar: p4Def.calendar,
        };
      }
    }
  }

  return {
    ...inc,
    number: inc.number || inc.id,
    categoryId: inc.categoryId || deriveCategoryId(inc.category, inc.subcategory),
    priority: nextPriority,
    alertFingerprint: inc.alertFingerprint !== undefined ? inc.alertFingerprint : null,
    version: typeof inc.version === "number" && inc.version >= 1 ? inc.version : 1,
    slaResponse,
    slaResolution,
  };
}

export function migrateStoreV2ToV3(persistedState, { defaultSlaDefinitions = [], userMap = {} } = {}) {
  if (!persistedState || typeof persistedState !== "object") return persistedState;

  const prevSettings = persistedState.settings || {};
  const nextSlaDefinitions = migrateSlaDefinitions(
    Array.isArray(prevSettings.slaDefinitions) && prevSettings.slaDefinitions.length
      ? prevSettings.slaDefinitions
      : defaultSlaDefinitions
  );
  const nextPriorityMatrix = migratePriorityMatrix(prevSettings.priorityMatrix || {});

  const prevIncidents = Array.isArray(persistedState.incidents) ? persistedState.incidents : [];
  const nextIncidents = prevIncidents.map((inc) =>
    migrateIncidentV2ToV3(inc, { slaDefinitions: nextSlaDefinitions, userMap })
  );

  const maxFromIncidents = nextIncidents.reduce(
    (max, inc) => Math.max(max, parseIncidentNumber(inc?.id), parseIncidentNumber(inc?.number)),
    0
  );
  const existingCounter = Number(persistedState.nextIncidentNumber) || 0;
  const nextIncidentNumber = Math.max(existingCounter, maxFromIncidents + 1, 1);

  const nextSavedViews = Array.isArray(persistedState.savedViews)
    ? migrateSavedViews(persistedState.savedViews)
    : persistedState.savedViews;

  return {
    ...persistedState,
    incidents: nextIncidents,
    nextIncidentNumber,
    savedViews: nextSavedViews,
    settings: {
      ...prevSettings,
      priorityMatrix: nextPriorityMatrix,
      slaDefinitions: nextSlaDefinitions,
    },
  };
}
