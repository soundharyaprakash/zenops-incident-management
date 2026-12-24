"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getUserMap } from "@/services/incident-service";

const USER_MAP = getUserMap();
import { useTimezone } from "@/components/providers/TimezoneProvider";
import { formatRelativeTime } from "@/utils";

/**
 * CMDB-matched "Recent Audit Trail Stream" adapted for Incident Activity.
 * Reads real `incident.audit` entries — ID, title, field, old → new, user, time, linking to /incidents/[id].
 */
export function RecentIncidentActivity({ incidents = [], limit = 10, loading = false }) {
  const { formatDateTime } = useTimezone();
  const entries = useMemo(() => {
    const flat = [];
    incidents.forEach((inc) => {
      if (!Array.isArray(inc.audit)) return;
      inc.audit.forEach((a) => {
        flat.push({
          id: `${inc.id}-${a.id}`,
          incidentId: inc.id,
          title: inc.shortDescription,
          field: a.field,
          oldValue: a.oldValue ?? "—",
          newValue: a.newValue ?? "—",
          actor: USER_MAP[a.actorId]?.name || a.actorId || "System",
          at: a.at,
        });
      });
    });
    flat.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
    return flat.slice(0, limit);
  }, [incidents, limit]);

  return (
    <section
      aria-label="Recent incident activity"
      className="rounded-card border border-border bg-surface p-5 shadow-card space-y-3"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-border/60">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-text-default">Recent Incident Activity</h3>
            <span className="rounded bg-sunken border border-border/80 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-text-muted">
              Audit Log
            </span>
          </div>
          <p className="text-xs text-text-secondary">
            Latest field-level updates across filtered incidents
          </p>
        </div>
        <Link
          href="/incidents"
          className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1 shrink-0"
        >
          Open Incident Queue <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {loading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-9 rounded bg-sunken animate-pulse" />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <div className="py-8 text-center text-[12px] text-text-muted border border-dashed border-border rounded-md">
          No audit activity recorded for the selected filters.
        </div>
      ) : (
        <div className="divide-y divide-border/60">
          {entries.map((item) => (
            <div
              key={item.id}
              className="py-2.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-[13px]"
            >
              <div className="flex items-center gap-2 min-w-0 flex-wrap">
                <Link
                  href={`/incidents/${item.incidentId}`}
                  className="font-mono text-xs text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20 hover:underline shrink-0"
                >
                  {item.incidentId}
                </Link>
                <Link
                  href={`/incidents/${item.incidentId}`}
                  className="font-semibold text-text-default hover:text-primary truncate max-w-[240px]"
                  title={item.title}
                >
                  {item.title}
                </Link>
                <span className="text-text-muted text-xs">field</span>
                <span className="font-mono text-primary font-medium text-[11px] bg-primary/10 px-1.5 py-0.5 rounded">
                  {item.field}
                </span>
              </div>

              <div className="flex items-center gap-2 text-text-muted shrink-0 text-xs flex-wrap sm:flex-nowrap">
                <div
                  className="flex items-center gap-1.5 font-mono bg-sunken px-2 py-0.5 rounded border border-border/60 max-w-[260px] truncate"
                  title={`${item.oldValue} → ${item.newValue}`}
                >
                  <span className="text-danger line-through truncate max-w-[100px]">
                    {String(item.oldValue)}
                  </span>
                  <span className="text-text-muted">&rarr;</span>
                  <span className="text-success font-medium truncate max-w-[100px]">
                    {String(item.newValue)}
                  </span>
                </div>

                <span className="rounded bg-info/10 text-info border border-info/20 px-1.5 py-0.5 text-[11px] font-medium truncate max-w-[120px]">
                  {item.actor}
                </span>

                <span
                  className="font-mono text-[11px] text-text-muted whitespace-nowrap"
                  title={formatDateTime(item.at, { includeAbbreviation: true })}
                  suppressHydrationWarning
                >
                  {formatRelativeTime(item.at)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
