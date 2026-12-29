"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, AlertTriangle, CheckCircle2, PauseCircle } from "lucide-react";
import { PriorityBadge } from "@/components/itsm/PriorityBadge";
import { StateBadge } from "@/components/itsm/StateBadge";
import { SlaTimer } from "@/components/itsm/SlaTimer";
import { RecordId } from "@/components/itsm/RecordId";
import { UserChip } from "@/components/itsm/UserChip";
import { DataTable } from "@/components/itsm/DataTable";
import {
  DEFAULT_PAGE_SIZE,
  TablePagination,
  readSavedPageSize,
  writeSavedPageSize,
} from "@/components/itsm/TablePagination";
import { useIncidentStore } from "@/store/useIncidentStore";
import { useLocationFilter } from "@/components/providers/LocationProvider";
import { ScopeEmptyState } from "@/components/itsm/ScopeEmptyState";
import { IncidentMobileCard } from "@/components/itsm/IncidentMobileCard";
import { useTicker } from "@/components/providers/TickerProvider";
import { computeSlaStatus } from "@/lib/rules/slaEngine";
import { getSlaSummary } from "@/lib/selectors";
import { getGroupMap } from "@/services/incident-service";
import { cn } from "@/utils";

export function SlaMonitorScreen() {
  const router = useRouter();
  const { scopedIncidents: incidents, isScopeActive } = useLocationFilter();
  const slaDefinitions = useIncidentStore((s) => s.settings.slaDefinitions);
  const businessCalendar = useIncidentStore((s) => s.settings.businessCalendar);
  const nowMs = useTicker();
  const groupMap = getGroupMap();

  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(() => readSavedPageSize("sla-monitor"));

  const activeRows = useMemo(() => {
    return incidents
      .filter((i) => !["Resolved", "Closed", "Cancelled"].includes(i.state))
      .map((i) => ({
        ...i,
        slaInfo: computeSlaStatus(i.slaResolution, nowMs, businessCalendar),
      }))
      .sort((a, b) => a.slaInfo.remainingMs - b.slaInfo.remainingMs);
  }, [incidents, nowMs, businessCalendar]);

  const counts = useMemo(
    () => getSlaSummary(incidents, nowMs, businessCalendar),
    [incidents, nowMs, businessCalendar]
  );

  const visible = useMemo(
    () =>
      statusFilter === "all"
        ? activeRows
        : activeRows.filter((r) => r.slaInfo.status === statusFilter),
    [activeRows, statusFilter]
  );

  const columns = useMemo(
    () => [
      {
        accessorKey: "priority",
        header: "Priority",
        size: 100,
        cell: ({ row }) => <PriorityBadge priority={row.original.priority} compact />,
      },
      {
        accessorKey: "id",
        header: "ID",
        size: 132,
        cell: ({ row }) => <RecordId id={row.original.id} />,
      },
      {
        accessorKey: "shortDescription",
        header: "Short description",
        size: 280,
        meta: { flex: true },
        cell: ({ row }) => (
          <div className="w-full truncate font-medium text-text-default" title={row.original.shortDescription}>
            {row.original.shortDescription}
          </div>
        ),
      },
      {
        accessorKey: "state",
        header: "State",
        size: 120,
        cell: ({ row }) => <StateBadge state={row.original.state} />,
      },
      {
        id: "group",
        header: "Group",
        size: 140,
        accessorFn: (row) => groupMap[row.assignmentGroupId]?.name || "—",
        cell: ({ getValue }) => <span className="text-xs text-text-muted">{getValue()}</span>,
      },
      {
        id: "assignee",
        header: "Assigned to",
        size: 150,
        cell: ({ row }) => <UserChip userId={row.original.assignedToId} compact />,
      },
      {
        id: "sla",
        header: "Resolution SLA",
        size: 184,
        accessorFn: (row) => row.slaInfo.remainingMs,
        cell: ({ row }) => <SlaTimer sla={row.original.slaResolution} compact />,
      },
    ],
    [groupMap]
  );

  const handleStatusChange = (nextStatus) => {
    setStatusFilter(nextStatus);
    setPage(1);
  };

  const handlePageSizeChange = (nextSize) => {
    writeSavedPageSize("sla-monitor", nextSize);
    setPageSize(nextSize);
    setPage(1);
  };

  const mobileSlice = visible.slice((page - 1) * pageSize, page * pageSize);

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
              onClick={() => handleStatusChange(active ? "all" : card.id)}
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

      {/* Shared Paginated DataTable (tablet/desktop) + Mobile Cards (< 768px) */}
      {activeRows.length === 0 && isScopeActive ? (
        <ScopeEmptyState entity="SLA records" />
      ) : (
        <>
          <div className="md:hidden space-y-3">
            {mobileSlice.map((inc) => (
              <IncidentMobileCard key={inc.id} incident={inc} nowMs={nowMs} />
            ))}
            <TablePagination
              totalRows={visible.length}
              page={page}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={handlePageSizeChange}
              compact
              className="rounded-card border border-border"
            />
          </div>

          <div className="hidden md:block">
            <DataTable
              tableId="sla-monitor"
              data={visible}
              columns={columns}
              page={page}
              onPageChange={setPage}
              pageSize={pageSize || DEFAULT_PAGE_SIZE}
              onPageSizeChange={handlePageSizeChange}
              onRowClick={(inc) => router.push(`/incidents/${inc.id}`)}
            />
          </div>
        </>
      )}

      {/* SLA Definitions & Escalation Rules */}
      <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
        <h2 className="text-sm font-semibold">Active SLA Definitions &amp; Escalation Rules</h2>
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
