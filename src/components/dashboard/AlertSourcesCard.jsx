"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { Activity, ArrowRight } from "lucide-react";
import { formatRelativeTime, cn } from "@/utils";
import { formatEnInNumber } from "./dashboardUtils";

/**
 * Alert Sources summary card (What to Fix First col b).
 * Reads real `alerts` from useIncidentStore — no hardcoded values.
 */
export function AlertSourcesCard({ alerts = [], loading = false }) {
  const sources = useMemo(() => {
    const map = {};
    alerts.forEach((al) => {
      const key = al.source || "Unknown";
      if (!map[key]) {
        map[key] = {
          source: key,
          total: 0,
          critical: 0,
          highOrWarn: 0,
          created: 0,
          lastReceivedAt: al.receivedAt,
        };
      }
      map[key].total += 1;
      if (al.severity === "Critical") map[key].critical += 1;
      if (al.severity === "High" || al.severity === "Warning") map[key].highOrWarn += 1;
      if (al.status === "Incident created") map[key].created += 1;
      if (al.receivedAt && new Date(al.receivedAt) > new Date(map[key].lastReceivedAt || 0)) {
        map[key].lastReceivedAt = al.receivedAt;
      }
    });
    return Object.values(map).sort((a, b) => b.total - a.total);
  }, [alerts]);

  return (
    <section
      aria-label="Alert sources"
      className="zen-dash-card rounded-card border border-border p-5 shadow-card flex flex-col h-full lg:h-[420px]"
    >
      <div className="shrink-0 flex items-center justify-between gap-2 pb-3 border-b border-border/60">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-primary/10 text-primary border border-primary/20 shrink-0">
            <Activity className="h-3.5 w-3.5" strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <h3 className="text-[14px] font-semibold text-text-default truncate">
              Alert Sources
            </h3>
            <p className="text-[11px] text-text-muted">
              {formatEnInNumber(alerts.length)} inbound alerts
            </p>
          </div>
        </div>
        <Link
          href="/incidents/alerts"
          className="text-[12px] font-medium text-primary hover:underline inline-flex items-center gap-1 shrink-0"
        >
          View all <ArrowRight className="h-3 w-3" />
        </Link>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto py-2 pr-1">
      {loading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-12 rounded bg-sunken animate-pulse" />
          ))}
        </div>
      ) : sources.length === 0 ? (
        <div className="h-full min-h-[140px] flex items-center justify-center py-8 text-center text-[12px] text-text-muted border border-dashed border-border rounded-md">
          No monitoring alerts recorded.
        </div>
      ) : (
        <div className="divide-y divide-border/70">
          {sources.map((s) => (
            <div key={s.source} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="text-[13px] font-semibold text-text-default truncate">
                    {s.source}
                  </span>
                  {s.critical > 0 && (
                    <span className="rounded bg-danger/10 text-danger border border-danger/20 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums">
                      {s.critical} crit
                    </span>
                  )}
                  {s.highOrWarn > 0 && (
                    <span className="rounded bg-warning/10 text-warning border border-warning/20 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums">
                      {s.highOrWarn} warn
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-text-muted">
                  {s.created} incident{s.created === 1 ? "" : "s"} created · Last{" "}
                  <span className="font-mono" suppressHydrationWarning>
                    {s.lastReceivedAt ? formatRelativeTime(s.lastReceivedAt) : "—"}
                  </span>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div
                  className={cn(
                    "font-mono text-[15px] font-bold tabular-nums",
                    s.critical > 0 ? "text-danger" : "text-text-default"
                  )}
                >
                  {formatEnInNumber(s.total)}
                </div>
                <div className="text-[10px] text-text-muted uppercase">alerts</div>
              </div>
            </div>
          ))}
        </div>
      )}
      </div>

      <div className="shrink-0 pt-2.5 mt-auto border-t border-border/60 flex items-center justify-between text-[11px] text-text-muted">
        <span className="tabular-nums">{formatEnInNumber(sources.length)} source{sources.length === 1 ? "" : "s"}</span>
        <span className="tabular-nums font-mono">{formatEnInNumber(alerts.length)} total</span>
      </div>
    </section>
  );
}
