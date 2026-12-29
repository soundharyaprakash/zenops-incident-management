/**
 * Store Migration v7 -> v8 (Phase 7: Module Links, Survey, Pending Email Reviews)
 * Idempotent: safe to run multiple times without overwriting existing user data.
 */

export function migrateStoreV7ToV8(state) {
  if (!state || typeof state !== "object") return state;

  const incidents = Array.isArray(state.incidents)
    ? state.incidents.map((inc) => ({
        ...inc,
        moduleLinks: Array.isArray(inc.moduleLinks) ? inc.moduleLinks : [],
        survey: inc.survey && typeof inc.survey === "object" ? inc.survey : null,
      }))
    : [];

  return {
    ...state,
    incidents,
    pendingEmailReviews: Array.isArray(state.pendingEmailReviews) ? state.pendingEmailReviews : [],
  };
}
