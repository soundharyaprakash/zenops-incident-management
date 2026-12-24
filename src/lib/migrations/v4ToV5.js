/**
 * Idempotent v4 -> v5 store migration (Phase 4).
 * Pure JS with zero path aliases so Node's `node --test` imports it directly.
 *
 * Rules:
 * - Adds `settings.businessCalendar` (Mon-Fri 09:00-17:00 Asia/Kolkata + holidays) and `settings.serviceSlaOverrides`.
 * - For OPEN incidents: ensures SLA `is24x7` flag and `dueAt` are populated without losing paused/resumed history.
 * - Leaves Resolved, Closed, and Cancelled incident history completely unchanged.
 * - Preserves `warned75At` / `breachedAt` one-time event flags.
 */

import {
  DEFAULT_BUSINESS_CALENDAR,
  addBusinessMinutes,
  resolveCalendarForSla,
} from "../rules/slaEngine.js";

const CLOSED_STATES = new Set(["Resolved", "Closed", "Cancelled"]);

export function migrateSlaV4ToV5(sla, businessCalendar = DEFAULT_BUSINESS_CALENDAR) {
  if (!sla || typeof sla !== "object") return sla;
  const is24x7 =
    sla.is24x7 === true || String(sla.calendar || "").toLowerCase().includes("24x7");
  const calendar = resolveCalendarForSla({ ...sla, is24x7 }, businessCalendar);
  const startMs = sla.startedAt ? new Date(sla.startedAt).getTime() : null;
  const dueAt =
    sla.dueAt ||
    (startMs && !Number.isNaN(startMs)
      ? new Date(addBusinessMinutes(startMs, sla.targetMinutes || 60, calendar)).toISOString()
      : null);

  return {
    ...sla,
    is24x7,
    dueAt,
    warned75At: sla.warned75At ?? null,
    breachedAt: sla.breachedAt ?? null,
  };
}

export function migrateStoreV4ToV5(persistedState) {
  if (!persistedState || typeof persistedState !== "object") return persistedState;

  const prevSettings = persistedState.settings || {};
  const businessCalendar = prevSettings.businessCalendar
    ? { ...DEFAULT_BUSINESS_CALENDAR, ...prevSettings.businessCalendar }
    : { ...DEFAULT_BUSINESS_CALENDAR };
  const serviceSlaOverrides = prevSettings.serviceSlaOverrides || {};

  const prevIncidents = Array.isArray(persistedState.incidents) ? persistedState.incidents : [];
  const nextIncidents = prevIncidents.map((inc) => {
    if (!inc || typeof inc !== "object") return inc;
    // Leave Resolved, Closed, and Cancelled history completely unchanged
    if (CLOSED_STATES.has(inc.state)) return inc;

    return {
      ...inc,
      slaResponse: migrateSlaV4ToV5(inc.slaResponse, businessCalendar),
      slaResolution: migrateSlaV4ToV5(inc.slaResolution, businessCalendar),
    };
  });

  return {
    ...persistedState,
    incidents: nextIncidents,
    settings: {
      ...prevSettings,
      businessCalendar,
      serviceSlaOverrides,
    },
  };
}
