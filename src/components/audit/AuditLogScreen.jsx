"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Download,
  History,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DataTable } from "@/components/itsm/DataTable";
import { EmptyState } from "@/components/ui/empty-state";
import { useIncidentPreview } from "@/components/itsm/IncidentPreviewCard";
import { useIncidentStore } from "@/store/useIncidentStore";
import { useTimezone } from "@/components/providers/TimezoneProvider";
import { hasPermission } from "@/lib/rules/rbacRules";
import {
  AUDIT_WARN_THRESHOLD,
  MAX_SYSTEM_AUDIT_ENTRIES,
} from "@/lib/rules/auditLog";
import { getUsers, listAuditEntries, recordAuditEvent } from "@/services/incident-service";

const ACTION_LABELS = {
  "incident.create": "Created",
  "incident.update": "Updated",
  "incident.state_change": "State changed",
  "incident.reopen": "Reopened",
  "incident.assign": "Assigned",
  "incident.priority_change": "Priority override",
  "incident.comment": "Comment added",
  "incident.attachment": "Attachment added",
  "incident.link": "Link changed",
  "incident.escalation": "Escalated",
  "sla.warning": "SLA warning",
  "sla.breach": "SLA breached",
  "major.action": "Major incident",
  "system.role_switch": "Role switched",
  "system.csv_export": "CSV exported",
  "system.demo_reset": "Demo reset",
};

const FIELD_LABELS = {
  escalationLevel: "Escalation level",
  "slaResolution.warned75At": "Resolution SLA",
  "slaResolution.breachedAt": "Resolution SLA",
  "slaResolution.targetMinutes": "Resolution SLA target",
  state: "State",
  assignedTo: "Assignee",
  assignedToId: "Assignee",
  assignmentGroupId: "Assignment group",
  priority: "Priority",
  priorityOverrideReason: "Override reason",
  attachments: "Attachments",
  moduleLinks: "Module links",
  journal: "Comment",
  stakeholderComms: "Major comms",
  currentRole: "Active role",
  export: "Export",
  priorityMatrix: "Priority matrix",
  routingRules: "Routing rules",
  slaDefinitions: "SLA definitions",
  businessCalendar: "Business calendar",
  onCallSchedule: "On-call schedule",
  notificationPolicy: "Notification policy",
};

function formatActionLabel(action = "") {
  if (ACTION_LABELS[action]) return ACTION_LABELS[action];
  if (String(action).startsWith("settings.")) return "Settings changed";
  return action || "Updated";
}

function formatFieldLabel(field = "") {
  return FIELD_LABELS[field] || field || "—";
}

export function AuditLogScreen() {
  const USERS = getUsers();
  const { formatDateTime, formatDateKey, timezone } = useTimezone();
  const { scheduleOpen, scheduleClose } = useIncidentPreview();
  const currentRole = useIncidentStore((s) => s.currentRole);
  const incidents = useIncidentStore((s) => s.incidents);
  const systemAudit = useIncidentStore((s) => s.systemAudit || []);
  const pushToast = useIncidentStore((s) => s.pushToast);

  const [rangeDays, setRangeDays] = useState("all");
  const [actorId, setActorId] = useState("all");
  const [action, setAction] = useState("all");
  const [source, setSource] = useState("all");
  const [incidentId, setIncidentId] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedEntry, setSelectedEntry] = useState(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const canView = mounted && hasPermission(currentRole, "audit:view");

  const auditResult = useMemo(() => {
    if (!mounted || !canView) {
      return { items: [], summary: { changesToday: 0, priorityOverrides: 0, reopens: 0, slaBreaches: 0, settingsChanges: 0 }, totalSystemEntries: 0 };
    }
    try {
      return listAuditEntries({
        rangeDays,
        actorId,
        action,
        source,
        incidentId,
        search,
      });
    } catch {
      return { items: [], summary: { changesToday: 0, priorityOverrides: 0, reopens: 0, slaBreaches: 0, settingsChanges: 0 }, totalSystemEntries: 0 };
    }
    // Recompute whenever store data changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, canView, incidents, systemAudit, rangeDays, actorId, action, source, incidentId, search]);

  const { items, summary, totalSystemEntries } = auditResult;

  const columns = useMemo(
    () => [
      {
        accessorKey: "at",
        header: "Time",
        size: 148,
        cell: ({ row }) => {
          const full = formatDateTime(row.original.at, { includeAbbreviation: true });
          const commaIdx = full.indexOf(",");
          const dateLine = commaIdx > -1 ? full.slice(0, commaIdx) : full;
          const timeLine = commaIdx > -1 ? full.slice(commaIdx + 1).trim() : "";
          return (
            <div
              className="font-mono text-[11px] leading-tight tabular-nums whitespace-nowrap"
              title={`UTC: ${row.original.at}`}
            >
              <div className="text-text-default font-medium">{dateLine}</div>
              {timeLine && <div className="text-text-muted text-[10px]">{timeLine}</div>}
            </div>
          );
        },
      },
      {
        accessorKey: "actorName",
        header: "Actor",
        size: 152,
        cell: ({ row }) => {
          const name = row.original.actorName || "System";
          const role = row.original.role || "System";
          const isSystem =
            name.toLowerCase() === "system" && role.toLowerCase() === "system";
          if (isSystem) {
            return (
              <span className="text-xs font-medium text-text-secondary whitespace-nowrap">
                System
              </span>
            );
          }
          return (
            <div className="min-w-0 leading-tight">
              <div className="text-xs font-medium text-text-default truncate">{name}</div>
              <div className="text-[10px] text-text-muted truncate">{role}</div>
            </div>
          );
        },
      },
      {
        accessorKey: "action",
        header: "Action",
        size: 144,
        cell: ({ row }) => (
          <span className="inline-flex items-center rounded border border-border bg-sunken px-2 py-0.5 text-[11px] font-medium text-text-default whitespace-nowrap">
            {formatActionLabel(row.original.action)}
          </span>
        ),
      },
      {
        accessorKey: "targetId",
        header: "Incident / Setting",
        size: 136,
        cell: ({ row }) => {
          const targetId = String(row.original.targetId || "");
          const isInc = row.original.targetType === "incident" && /^INC-\d{6}$/.test(targetId);
          if (isInc) {
            return (
              <Link
                href={`/incidents/${targetId}`}
                onClick={(e) => e.stopPropagation()}
                onMouseEnter={(e) => scheduleOpen(targetId, e.currentTarget)}
                onMouseLeave={scheduleClose}
                className="font-mono text-xs font-semibold text-primary hover:underline whitespace-nowrap"
              >
                {targetId}
              </Link>
            );
          }
          return (
            <span className="font-mono text-[11px] text-text-muted truncate block">
              {formatFieldLabel(targetId)}
            </span>
          );
        },
      },
      {
        accessorKey: "field",
        header: "Field",
        size: 144,
        cell: ({ row }) => (
          <span className="text-[11px] text-text-secondary truncate block">
            {formatFieldLabel(row.original.field)}
          </span>
        ),
      },
      {
        accessorKey: "newValue",
        header: "Old → New",
        size: 280,
        meta: { flex: true, wrap: true },
        cell: ({ row }) => (
          <div
            className="text-xs leading-snug line-clamp-2 break-words"
            title={`${row.original.oldValue} → ${row.original.newValue}`}
          >
            <span className="text-text-muted">{row.original.oldValue}</span>
            <span className="mx-1.5 text-text-muted">→</span>
            <span className="font-medium text-text-default">{row.original.newValue}</span>
          </div>
        ),
      },
      {
        accessorKey: "source",
        header: "Source",
        size: 92,
        cell: ({ row }) => (
          <span className="inline-flex rounded bg-surface-2 border border-border px-2 py-0.5 font-mono text-[10px] font-medium uppercase text-text-muted whitespace-nowrap">
            {row.original.source}
          </span>
        ),
      },
    ],
    [formatDateTime, scheduleOpen, scheduleClose]
  );

  if (!mounted) {
    return (
      <div className="space-y-4">
        <div className="h-12 w-72 rounded-md bg-surface border border-border animate-pulse" />
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {["Changes today", "Priority overrides", "Reopens", "SLA breaches", "Settings changes"].map((label) => (
            <div key={label} className="rounded-card border border-border bg-surface p-3.5 shadow-card">
              <div className="text-[11px] font-medium text-text-muted">{label}</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-text-muted">--</div>
            </div>
          ))}
        </div>
        <div className="h-64 rounded-card border border-border bg-surface animate-pulse" />
      </div>
    );
  }

  if (!canView) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title="Access denied"
        description="Only Admin and Incident Manager roles have permission to view the Audit Log."
        action={
          <Button asChild variant="primary" size="sm">
            <Link href="/incidents">Back to Incident Queue</Link>
          </Button>
        }
      />
    );
  }

  const handleExportCsv = () => {
    const headers = ["Time (UTC)", "Actor", "Role", "Action", "Target", "Field", "Old Value", "New Value", "Source"];
    const rows = items.map((e) => [
      e.at,
      `"${String(e.actorName || "").replace(/"/g, '""')}"`,
      `"${String(e.role || "").replace(/"/g, '""')}"`,
      e.action,
      e.targetId,
      e.field,
      `"${String(e.oldValue || "").replace(/"/g, '""')}"`,
      `"${String(e.newValue || "").replace(/"/g, '""')}"`,
      e.source,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `zenops-audit-log-${formatDateKey(new Date(), timezone)}.csv`;
    a.click();
    URL.revokeObjectURL(url);

    recordAuditEvent({
      action: "system.csv_export",
      targetType: "system",
      targetId: "audit-log",
      field: "export",
      oldValue: "—",
      newValue: `Exported ${items.length} audit entries to CSV`,
      source: "ui",
    });
    pushToast({ title: `Exported ${items.length} audit entries to CSV`, variant: "success" });
  };

  const resetFilters = () => {
    setRangeDays("all");
    setActorId("all");
    setAction("all");
    setSource("all");
    setIncidentId("");
    setSearch("");
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-text-default flex items-center gap-2">
            <History className="h-5 w-5 text-primary" />
            Audit Log (Read-only)
          </h1>
          <p className="text-xs text-text-muted">
            Append-only trail of incident, SLA, settings, role, and export events. Displayed in your selected timezone.
          </p>
        </div>

        <Button size="sm" variant="secondary" onClick={handleExportCsv}>
          <Download className="h-3.5 w-3.5" /> Export CSV
        </Button>
      </div>

      {/* Bounded storage warning */}
      {totalSystemEntries >= AUDIT_WARN_THRESHOLD && (
        <div className="rounded-md border border-warning-border bg-warning-bg/30 px-3 py-2 text-xs text-warning flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            System audit storage is at <strong>{totalSystemEntries} / {MAX_SYSTEM_AUDIT_ENTRIES}</strong> entries.
            Export CSV before older entries are rotated out.
          </span>
        </div>
      )}

      {/* Summary Tiles */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: "Changes today", value: summary.changesToday },
          { label: "Priority overrides", value: summary.priorityOverrides },
          { label: "Reopens", value: summary.reopens },
          { label: "SLA breaches", value: summary.slaBreaches },
          { label: "Settings changes", value: summary.settingsChanges },
        ].map((tile) => (
          <div
            key={tile.label}
            className="rounded-card border border-border bg-surface p-3.5 shadow-card"
          >
            <div className="text-[11px] font-medium text-text-muted">{tile.label}</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-text-default">
              {tile.value}
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="rounded-card border border-border bg-surface p-3 shadow-card flex flex-wrap items-center gap-2 text-xs">
        <Input
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder="Search actor, field, old/new value…"
          className="h-8 w-56 text-xs"
        />
        <Input
          value={incidentId}
          onChange={(e) => { setIncidentId(e.target.value); setPage(1); }}
          placeholder="Incident ID (e.g. INC-000100)"
          className="h-8 w-44 text-xs font-mono"
        />
        <select
          value={rangeDays}
          onChange={(e) => { setRangeDays(e.target.value); setPage(1); }}
          aria-label="Date range"
          className="h-8 rounded border border-border bg-surface px-2 text-xs"
        >
          <option value="all">All dates</option>
          <option value="1">Last 24h</option>
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
        </select>
        <select
          value={actorId}
          onChange={(e) => { setActorId(e.target.value); setPage(1); }}
          aria-label="Actor"
          className="h-8 rounded border border-border bg-surface px-2 text-xs"
        >
          <option value="all">All users</option>
          {USERS.map((u) => (
            <option key={u.id} value={u.id}>{u.name}</option>
          ))}
        </select>
        <select
          value={action}
          onChange={(e) => { setAction(e.target.value); setPage(1); }}
          aria-label="Action"
          className="h-8 rounded border border-border bg-surface px-2 text-xs"
        >
          <option value="all">All actions</option>
          <option value="incident.create">incident.create</option>
          <option value="incident.state_change">incident.state_change</option>
          <option value="incident.reopen">incident.reopen</option>
          <option value="incident.assign">incident.assign</option>
          <option value="incident.priority_change">incident.priority_change</option>
          <option value="incident.comment">incident.comment</option>
          <option value="incident.attachment">incident.attachment</option>
          <option value="incident.link">incident.link</option>
          <option value="incident.escalation">incident.escalation</option>
          <option value="sla.warning">sla.warning</option>
          <option value="sla.breach">sla.breach</option>
          <option value="major.action">major.action</option>
          <option value="system.role_switch">system.role_switch</option>
          <option value="system.csv_export">system.csv_export</option>
          <option value="system.demo_reset">system.demo_reset</option>
        </select>
        <select
          value={source}
          onChange={(e) => { setSource(e.target.value); setPage(1); }}
          aria-label="Source"
          className="h-8 rounded border border-border bg-surface px-2 text-xs"
        >
          <option value="all">All sources</option>
          <option value="ui">ui</option>
          <option value="system">system</option>
          <option value="alert">alert</option>
          <option value="email">email</option>
          <option value="legacy">legacy</option>
        </select>

        <Button size="xs" variant="ghost" onClick={resetFilters} className="ml-auto">
          <RotateCcw className="h-3 w-3" /> Reset
        </Button>
      </div>

      {/* Shared Paginated DataTable (click row to inspect full old/new diff; preview only on INC- link) */}
      <DataTable
        tableId="audit-log"
        data={items}
        columns={columns}
        pinnedColumnIds={[]}
        enableRowPreview={false}
        page={page}
        onPageChange={setPage}
        onRowClick={(entry) => setSelectedEntry(entry)}
        emptyTitle="No audit entries found"
        emptyDescription="Try widening the date range or clearing filters."
      />

      {/* Read-only Detail Diff Modal */}
      <Dialog open={Boolean(selectedEntry)} onOpenChange={(o) => !o && setSelectedEntry(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-mono text-sm">
              Audit Event · {selectedEntry?.action}
            </DialogTitle>
          </DialogHeader>
          {selectedEntry && (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 rounded-md border border-border bg-sunken/50 p-3">
                <div><span className="text-text-muted">Time (UTC):</span> <span className="font-mono">{selectedEntry.at}</span></div>
                <div><span className="text-text-muted">Source:</span> <span className="font-mono uppercase">{selectedEntry.source}</span></div>
                <div><span className="text-text-muted">Actor:</span> {selectedEntry.actorName} ({selectedEntry.role})</div>
                <div><span className="text-text-muted">Target:</span> <span className="font-mono">{selectedEntry.targetId}</span></div>
                <div className="col-span-2"><span className="text-text-muted">Field:</span> <span className="font-mono">{selectedEntry.field}</span></div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="rounded-md border border-border bg-surface p-2.5 space-y-1">
                  <div className="text-[10px] font-semibold uppercase text-text-muted">Old value</div>
                  <pre className="whitespace-pre-wrap break-words font-mono text-[11px] text-text-secondary">
                    {selectedEntry.oldValue}
                  </pre>
                </div>
                <div className="rounded-md border border-primary/30 bg-selected/40 p-2.5 space-y-1">
                  <div className="text-[10px] font-semibold uppercase text-primary">New value</div>
                  <pre className="whitespace-pre-wrap break-words font-mono text-[11px] text-text-default">
                    {selectedEntry.newValue}
                  </pre>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
