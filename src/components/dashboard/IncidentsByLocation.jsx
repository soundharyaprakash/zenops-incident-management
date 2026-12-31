"use client";

import React, { useMemo, useState } from "react";
import { Globe, MapPin } from "lucide-react";
import { IncidentCommandMapModal } from "@/components/itsm/IncidentCommandMapModal";
import { computeSlaStatus } from "@/lib/rules/slaEngine";
import {
  getLocationLabel,
  isActiveIncident,
  resolveRecordLocationIds,
  LOCATION_UNASSIGNED_ID,
} from "@/lib/location/locations";
import { formatEnInNumber } from "./dashboardUtils";
import { cn } from "@/utils";

/**
 * Incidents by Location cards grouped strictly by `locationId` (plus affected CIs)
 * using location tree names, so open counts always match the header Location Picker.
 */
export function IncidentsByLocation({ incidents = [], nowMs, loading = false }) {
  const [mapOpen, setMapOpen] = useState(false);
  const locationRows = useMemo(() => {
    const map = {};
    incidents.forEach((inc) => {
      const resolvedIds = resolveRecordLocationIds(inc);
      const keys = resolvedIds.length > 0 ? resolvedIds : [LOCATION_UNASSIGNED_ID];
      const isOpen = isActiveIncident(inc);
      const isBreached = isOpen && computeSlaStatus(inc.slaResolution, nowMs).isBreached;

      keys.forEach((key) => {
        const label = getLocationLabel(key);
        if (!map[key]) {
          map[key] = { locationId: key, location: label, total: 0, open: 0, p1p2: 0, breached: 0 };
        }
        map[key].total += 1;
        if (isOpen) {
          map[key].open += 1;
          if (inc.priority <= 2) map[key].p1p2 += 1;
          if (isBreached) map[key].breached += 1;
        }
      });
    });
    return Object.values(map).sort((a, b) => b.open - a.open || b.total - a.total);
  }, [incidents, nowMs]);

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 rounded-card border border-border bg-surface p-5 animate-pulse" />
        ))}
      </div>
    );
  }

  if (locationRows.length === 0) {
    return (
      <div className="rounded-card border border-dashed border-border bg-surface py-8 text-center text-[12px] text-text-muted">
        No incidents match the selected filters to group by location.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setMapOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-primary hover:bg-selected transition-colors cursor-pointer"
        >
          <Globe className="h-3.5 w-3.5" />
          Open Command Map
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
      {locationRows.map((row) => (
        <div
          key={row.locationId}
          className="zen-dash-card h-full rounded-card border border-border p-5 shadow-card flex flex-col justify-between gap-3 hover:border-primary/40"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[12px] font-bold text-text-default truncate" title={row.location}>
                {row.location}
              </div>
              <div className="text-[11px] text-text-muted tabular-nums">
                {formatEnInNumber(row.total)} total incident{row.total === 1 ? "" : "s"}
              </div>
            </div>
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary border border-primary/20">
              <MapPin className="h-4 w-4" strokeWidth={1.75} />
            </span>
          </div>

          <div className="flex items-end justify-between gap-2 pt-2 border-t border-border/50 text-[11px]">
            <div>
              <span className="font-mono text-xl font-bold text-text-default tabular-nums leading-none">
                {formatEnInNumber(row.open)}
              </span>
              <span className="text-text-muted ml-1">open</span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {row.p1p2 > 0 && (
                <span className="rounded bg-warning/10 text-warning border border-warning/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums">
                  {row.p1p2} P1/P2
                </span>
              )}
              {row.breached > 0 && (
                <span
                  className={cn(
                    "rounded bg-danger/10 text-danger border border-danger/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums"
                  )}
                >
                  {row.breached} overdue
                </span>
              )}
            </div>
          </div>
        </div>
      ))}
      </div>
      <IncidentCommandMapModal open={mapOpen} onOpenChange={setMapOpen} />
    </div>
  );
}
