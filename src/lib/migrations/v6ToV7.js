/**
 * Store Migration v6 -> v7 (Phase 6: Simulated Alert & Email Intake)
 * Idempotent: adds Data Steward tasks, email rate-limit log, and intake fields.
 */

export function migrateStoreV6ToV7(state) {
  if (!state || typeof state !== "object") return state;

  const incidents = Array.isArray(state.incidents)
    ? state.incidents.map((inc) => ({
        ...inc,
        alertFingerprint: inc.alertFingerprint ?? null,
        occurrenceCount:
          typeof inc.occurrenceCount === "number" ? inc.occurrenceCount : (inc.alertIds?.length ? 1 : 0),
        emailMessageIds: Array.isArray(inc.emailMessageIds) ? inc.emailMessageIds : [],
      }))
    : [];

  return {
    ...state,
    incidents,
    dataStewardTasks: Array.isArray(state.dataStewardTasks) ? state.dataStewardTasks : [],
    emailRateLog:
      state.emailRateLog && typeof state.emailRateLog === "object" ? state.emailRateLog : {},
  };
}
