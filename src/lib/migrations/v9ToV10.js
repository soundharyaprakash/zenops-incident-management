/**
 * Store Migration v9 -> v10 (Phase 2B: CMDB master CI IDs)
 *
 * Idempotently maps legacy Incident `ci-*` IDs to CMDB ZenDev IDs
 * (`ci-okta` -> `CI-1007`, remaining 11 -> `CI-2001`..`CI-2011`) on both
 * incidents and alerts without losing any user edits, journal entries,
 * SLAs, views, settings, or custom CI references.
 */

import { mapLegacyCiId } from "../cmdb/cmdbBridge";

export function migrateRecordCiId(record) {
  if (!record || typeof record !== "object" || !record.ciId) return record;
  const mappedId = mapLegacyCiId(record.ciId);
  if (mappedId === record.ciId) return record;
  return { ...record, ciId: mappedId };
}

export function migrateStoreV9ToV10(state) {
  if (!state || typeof state !== "object") return state;
  return {
    ...state,
    incidents: Array.isArray(state.incidents)
      ? state.incidents.map(migrateRecordCiId)
      : state.incidents,
    alerts: Array.isArray(state.alerts)
      ? state.alerts.map(migrateRecordCiId)
      : state.alerts,
  };
}
