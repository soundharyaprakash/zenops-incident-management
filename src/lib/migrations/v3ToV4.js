/**
 * Idempotent v3 -> v4 store migration (Phase 2).
 * Pure JS with zero path aliases so Node's built-in `node --test` can import it directly.
 *
 * Rules:
 * - Migrate any incident with state "Reopened" to "In Progress".
 * - Preserve reopenCount (at least 1 when migrating from "Reopened") and audit history.
 * - Remove "Reopened" from savedViews filters.states; if it was the only state, use reopenedOnly: true.
 */

export function migrateIncidentV3ToV4(inc) {
  if (!inc || typeof inc !== "object") return inc;
  if (inc.state !== "Reopened") return inc;

  const reopenCount = Math.max(1, Number(inc.reopenCount) || 0);
  return {
    ...inc,
    state: "In Progress",
    reopenCount,
    audit: Array.isArray(inc.audit) ? [...inc.audit] : [],
  };
}

export function migrateSavedViewsV3ToV4(views = []) {
  return views.map((view) => {
    const states = view?.filters?.states;
    if (!Array.isArray(states) || !states.includes("Reopened")) return view;

    const remaining = states.filter((st) => st !== "Reopened");
    const nextFilters = { ...view.filters };

    if (remaining.length === 0) {
      delete nextFilters.states;
      nextFilters.reopenedOnly = true;
    } else {
      nextFilters.states = remaining;
    }

    return {
      ...view,
      filters: nextFilters,
    };
  });
}

export function migrateStoreV3ToV4(persistedState) {
  if (!persistedState || typeof persistedState !== "object") return persistedState;

  return {
    ...persistedState,
    incidents: Array.isArray(persistedState.incidents)
      ? persistedState.incidents.map(migrateIncidentV3ToV4)
      : [],
    savedViews: Array.isArray(persistedState.savedViews)
      ? migrateSavedViewsV3ToV4(persistedState.savedViews)
      : persistedState.savedViews,
  };
}
