"use client";

import { useMemo } from "react";
import { useIncidentStore } from "@/store/useIncidentStore";
import { useLocationFilter } from "@/components/providers/LocationProvider";
import { useTicker } from "@/components/providers/TickerProvider";
import {
  getActiveAlerts,
  getActiveMajors,
  getAllMajors,
  getMyOpenIncidents,
  getOpenIncidents,
  getSlaSummary,
} from "./index";

/**
 * Shared React hook returning memoized, consistently scoped metric counts.
 * LocationProvider already applies Tenant -> Role (Requester isolation) -> Location -> Environment.
 */
export function useScopedCounts() {
  const { scopedIncidents, scopedAlerts } = useLocationFilter();
  const currentUserId = useIncidentStore((s) => s.currentUserId);
  const businessCalendar = useIncidentStore((s) => s.settings.businessCalendar);
  const nowMs = useTicker();

  return useMemo(() => {
    const openIncidents = getOpenIncidents(scopedIncidents);
    const myOpenIncidents = getMyOpenIncidents(scopedIncidents, currentUserId);
    const activeMajors = getActiveMajors(scopedIncidents);
    const allMajors = getAllMajors(scopedIncidents);
    const slaSummary = getSlaSummary(scopedIncidents, nowMs, businessCalendar);
    const activeAlerts = getActiveAlerts(scopedAlerts);

    return {
      scopedIncidents,
      scopedAlerts,
      openIncidents,
      myOpenIncidents,
      activeMajors,
      allMajors,
      slaSummary,
      activeAlerts,
      counts: {
        queue: openIncidents.length,
        myWork: myOpenIncidents.length,
        major: activeMajors.length,
        slaBreached: slaSummary.breached,
        alerts: activeAlerts.length,
      },
    };
  }, [scopedIncidents, scopedAlerts, currentUserId, businessCalendar, nowMs]);
}
