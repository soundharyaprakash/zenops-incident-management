"use client";

import React, { useMemo } from "react";
import { Server, Users } from "lucide-react";
import { getServiceMap } from "@/services/incident-service";

const SERVICE_MAP = getServiceMap();
import { formatEnInCurrency, formatEnInNumber, formatInrCompact } from "./dashboardUtils";
import { cn } from "@/utils";

/**
 * Services by incident impact card (What to Fix First col c).
 * Shows open count, estimated cost (INR), and impacted users per service.
 */
export function ServicesImpactCard({
  openIncidents = [],
  selectedServiceId = "all",
  onSelectService,
  loading = false,
}) {
  const rows = useMemo(() => {
    const map = {};
    openIncidents.forEach((inc) => {
      const svc = SERVICE_MAP[inc.businessServiceId];
      const id = svc ? svc.id : "unmapped";
      const name = svc ? svc.name : "Unassigned Service";
      if (!map[id]) {
        map[id] = { id, name, openCount: 0, p1p2Count: 0, costInr: 0, usersAffected: 0 };
      }
      map[id].openCount += 1;
      if (inc.priority <= 2) map[id].p1p2Count += 1;
      map[id].costInr += inc.estimatedCostInr || 0;
      map[id].usersAffected += inc.usersAffected || 0;
    });
    return Object.values(map).sort((a, b) => b.costInr - a.costInr || b.openCount - a.openCount).slice(0, 6);
  }, [openIncidents]);

  return (
    <section
      aria-label="Services by incident impact"
      className="zen-dash-card rounded-card border border-border p-5 shadow-card flex flex-col h-full lg:h-[420px]"
    >
      <div className="shrink-0 flex items-center justify-between gap-2 pb-3 border-b border-border/60">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-warning/10 text-warning border border-warning/20 shrink-0">
            <Server className="h-3.5 w-3.5" strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <h3 className="text-[14px] font-semibold text-text-default truncate">
              Services by Impact
            </h3>
            <p className="text-[11px] text-text-muted">Click a service to filter</p>
          </div>
        </div>
        {selectedServiceId !== "all" && (
          <button
            type="button"
            onClick={() => onSelectService?.("all")}
            className="text-[11px] text-primary hover:underline cursor-pointer shrink-0"
          >
            Clear
          </button>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto py-2 pr-1">
      {loading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-12 rounded bg-sunken animate-pulse" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="h-full min-h-[140px] flex items-center justify-center py-8 text-center text-[12px] text-text-muted border border-dashed border-border rounded-md">
          No open service-impacting incidents.
        </div>
      ) : (
        <div className="divide-y divide-border/70">
          {rows.map((s) => {
            const active = selectedServiceId === s.id;
            const clickable = s.id !== "unmapped" && Boolean(onSelectService);
            return (
              <button
                key={s.id}
                type="button"
                disabled={!clickable}
                onClick={() => clickable && onSelectService(active ? "all" : s.id)}
                className={cn(
                  "w-full py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2 text-left rounded px-1.5 transition-colors",
                  clickable && "hover:bg-sunken/70 cursor-pointer",
                  active && "bg-selected ring-1 ring-primary/30"
                )}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[13px] font-semibold text-text-default truncate">
                      {s.name}
                    </span>
                    {s.p1p2Count > 0 && (
                      <span className="rounded bg-danger/10 text-danger px-1.5 py-0.5 text-[10px] font-semibold tabular-nums shrink-0">
                        {s.p1p2Count} P1/P2
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-text-muted">
                    <span className="font-mono tabular-nums">{s.openCount} open</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-0.5 font-mono tabular-nums">
                      <Users className="h-3 w-3" />
                      {formatEnInNumber(s.usersAffected)} users
                    </span>
                  </div>
                </div>

                <div className="text-right shrink-0" title={formatEnInCurrency(s.costInr)}>
                  <div className={cn("font-mono text-[13px] font-bold tabular-nums", s.costInr > 0 ? "text-danger" : "text-text-muted")}>
                    {formatInrCompact(s.costInr)}
                  </div>
                  <div className="text-[10px] text-text-muted">est. cost</div>
                </div>
              </button>
            );
          })}
        </div>
      )}
      </div>

      <div className="shrink-0 pt-2.5 mt-auto border-t border-border/60 flex items-center justify-between text-[11px] text-text-muted">
        <span className="tabular-nums">{formatEnInNumber(rows.length)} impacted service{rows.length === 1 ? "" : "s"}</span>
        <span className="font-mono tabular-nums">
          {formatInrCompact(rows.reduce((s, r) => s + r.costInr, 0))}
        </span>
      </div>
    </section>
  );
}
