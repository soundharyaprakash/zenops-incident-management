/**
 * Store Migration v8 -> v9 (Central Audit Management)
 * Idempotent: adds bounded append-only `systemAudit` array without losing existing records.
 */

export function migrateStoreV8ToV9(state) {
  if (!state || typeof state !== "object") return state;
  return {
    ...state,
    systemAudit: Array.isArray(state.systemAudit) ? state.systemAudit : [],
  };
}
