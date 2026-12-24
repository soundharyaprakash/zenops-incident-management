"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Clock, AlertTriangle, CheckCircle2, PauseCircle } from "lucide-react";
import { PriorityBadge } from "@/components/itsm/PriorityBadge";
import { StateBadge } from "@/components/itsm/StateBadge";
import { SlaTimer } from "@/components/itsm/SlaTimer";
import { RecordId } from "@/components/itsm/RecordId";
import { UserChip } from "@/components/itsm/UserChip";
import { useIncidentStore } from "@/store/useIncidentStore";
import { useLocationFilter } from "@/components/providers/LocationProvider";
import { ScopeEmptyState } from "@/components/itsm/ScopeEmptyState";
import { IncidentMobileCard } from "@/components/itsm/IncidentMobileCard";
import { useTicker } from "@/components/providers/TickerProvider";
import { computeSlaStatus } from "@/lib/rules/slaEngine";
import { GROUP_MAP } from "@/data/groups";
import { cn } from "@/utils";

export default function SlaMonitorPage() {
  const { scopedIncidents: incidents, isScopeActive } = useLocationFilter();
  const slaDefinitions = useIncidentStore((s) => s.settings.slaDefinitions);
  const businessCalendar = useIncidentStore((s) => s.settings.businessCalendar);
  const nowMs = useTicker();

  const [statusFilter, setStatusFilter] = useState("all");

  const activeRows = useMemo(() => {
    return incidents
      .filter((i) => !["Resolved", "Closed", "Cancelled"].includes(i.state))
      .map((i) => ({
        incident: i,
        slaInfo: computeSlaStatus(i.slaResolution, nowMs, businessCalendar),
      }))
      .sort((a, b) => a.slaInfo.remainingMs - b.slaInfo.remainingMs);
  }, [incidents, nowMs, businessCalendar]);

  const counts = useMemo(() => {
    const c = { on_track: 0, at_risk: 0, breached: 0, paused: 0 };
    activeRows.forEach((r) => {
      if (c[r.slaInfo.status] !== undefined) c[r.slaInfo.status] += 1;
    });
    return c;
  }, [activeRows]);

  const visible = statusFilter === "all"
    ? activeRows
    : activeRows.filter((r) => r.slaInfo.status === statusFilter);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-text">SLA Monitor</h1>
        <p className="text-xs text-text-muted">
          Active resolution SLA clocks sorted by time-to-breach.
        </p>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { id: "on_track", label: "On track", count: counts.on_track, icon: CheckCircle2, cls: "text-success" },
          { id: "at_risk", label: "At risk (≥75%)", count: counts.at_risk, icon: Clock, cls: "text-warning" },
          { id: "breached", label: "Breached", count: counts.breached, icon: AlertTriangle, cls: "text-danger" },
          { id: "paused", label: "Paused (On Hold)", count: counts.paused, icon: PauseCircle, cls: "text-warning" },
        ].map((card) => {
          const Icon = card.icon;
          const active = statusFilter === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setStatusFilter(active ? "all" : card.id)}
              className={cn(
                "rounded-lg border bg-surface p-3.5 text-left transition-colors cursor-pointer",
                active ? "border-primary bg-surface-3" : "border-border hover:bg-surface-2"
              )}
            >
              <div className="flex items-center justify-between text-xs text-text-muted">
                <span>{card.label}</span>
                <Icon className={cn("h-4 w-4", card.cls)} />
              </div>
              <div className="mt-1 text-2xl font-semibold tabular-nums">{card.count}</div>
            </button>
          );
        })}
      </div>

      {/* Live SLA Table (tablet/desktop) + Mobile Cards (< 768px) */}
      {activeRows.length === 0 && isScopeActive ? (
        <ScopeEmptyState entity="SLA records" />
      ) : (
        <>
          <div className="md:hidden space-y-3">
            {visible.slice(0, 40).map(({ incident }) => (
              <IncidentMobileCard key={incident.id} incident={incident} nowMs={nowMs} />
            ))}
          </div>

          <div className="hidden md:block rounded-lg border border-border bg-surface overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="bg-surface-2 border-b border-border text-[11px] font-semibold uppercase tracking-wider text-text-muted">
            <tr>
              <th className="h-9 px-3">ID</th>
              <th className="h-9 px-3">Priority</th>
              <th className="h-9 px-3">Short description</th>
              <th className="h-9 px-3">State</th>
              <th className="h-9 px-3">Group</th>
              <th className="h-9 px-3">Assigned to</th>
              <th className="h-9 px-3">Resolution SLA</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {visible.slice(0, 40).map(({ incident }) => (
              <tr key={incident.id} className="hover:bg-surface-2/70">
                <td className="px-3 py-2">
                  <Link href={`/incidents/${incident.id}`} className="text-primary hover:underline">
                    <RecordId id={incident.id} stopPropagation={false} />
                  </Link>
                </td>
                <td className="px-3 py-2">
                  <PriorityBadge priority={incident.priority} compact />
                </td>
                <td className="px-3 py-2 max-w-xs truncate">
                  <Link href={`/incidents/${incident.id}`} className="hover:underline">
                    {incident.shortDescription}
                  </Link>
                </td>
                <td className="px-3 py-2">
                  <StateBadge state={incident.state} />
                </td>
                <td className="px-3 py-2 text-xs text-text-muted">
                  {GROUP_MAP[incident.assignmentGroupId]?.name || "—"}
                </td>
                <td className="px-3 py-2">
                  <UserChip userId={incident.assignedToId} compact />
                </td>
                <td className="px-3 py-2">
                  <SlaTimer sla={incident.slaResolution} compact />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
        </>
      )}

      {/* SLA Definitions & Escalation Rules */}
      <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
        <h2 className="text-sm font-semibold">Active SLA Definitions & Escalation Rules</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {slaDefinitions.map((def) => (
            <div key={def.id} className="rounded-md border border-border bg-surface-2 p-3 space-y-1">
              <div className="font-semibold text-text">{def.name}</div>
              <div className="text-text-muted">
                Start: Priority = P{def.priority} AND State = New · Pause: State = On Hold · Stop: Resolved/Closed
              </div>
              <div className="font-mono text-[11px] text-text pt-1">
                Response: {def.responseMin}m · Resolution: {def.resolutionMin}m · {def.calendar}
              </div>
              <div className="text-[11px] text-warning">
                Escalations: 75% warning to assignee · 100% breach to IT Manager
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
