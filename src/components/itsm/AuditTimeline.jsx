"use client";

import React, { useMemo, useState } from "react";
import { ArrowRight, Download, Lock, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { getUserMap } from "@/services/incident-service";

const USER_MAP = getUserMap();
import { useTimezone } from "@/components/providers/TimezoneProvider";
import { EmptyState } from "@/components/ui/empty-state";

/**
 * Immutable audit field-change log with dense diff view, filters, and CSV export.
 * @param {{ audit: Array<object>, recordId?: string }} props
 */
export function AuditTimeline({ audit = [], recordId = "incident" }) {
  const { formatDateTime } = useTimezone();
  const [query, setQuery] = useState("");
  const [fieldFilter, setFieldFilter] = useState("all");

  const uniqueFields = useMemo(
    () => Array.from(new Set(audit.map((a) => a.field))),
    [audit]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return audit.filter((a) => {
      if (fieldFilter !== "all" && a.field !== fieldFilter) return false;
      if (!q) return true;
      const actor = USER_MAP[a.actorId]?.name?.toLowerCase() || "";
      return (
        a.field.toLowerCase().includes(q) ||
        String(a.oldValue).toLowerCase().includes(q) ||
        String(a.newValue).toLowerCase().includes(q) ||
        actor.includes(q)
      );
    });
  }, [audit, query, fieldFilter]);

  const handleExportCsv = () => {
    const headers = ["Timestamp", "Actor", "Field", "Old Value", "New Value"];
    const rows = filtered.map((a) => [
      a.at,
      `"${USER_MAP[a.actorId]?.name || a.actorId}"`,
      a.field,
      `"${String(a.oldValue).replace(/"/g, '""')}"`,
      `"${String(a.newValue).replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${recordId}-audit.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface-2 px-3 py-2 text-meta text-text-muted">
        <span className="inline-flex items-center gap-1.5 font-medium text-text">
          <Lock className="h-3.5 w-3.5 text-text-muted" strokeWidth={1.5} />
          Immutable record · Append-only field history
        </span>
        <Button size="xs" variant="secondary" onClick={handleExportCsv}>
          <Download className="h-3 w-3" /> Export CSV
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-text-muted" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by user, field, or value…"
            className="pl-8 h-8 text-xs"
          />
        </div>
        <select
          value={fieldFilter}
          onChange={(e) => setFieldFilter(e.target.value)}
          aria-label="Filter audit by field"
          className="h-8 rounded-input border border-border dark:ring-1 dark:ring-white/15 bg-sunken px-2.5 text-xs"
        >
          <option value="all">All fields</option>
          {uniqueFields.map((f) => (
            <option key={f} value={f}>{f}</option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No audit records match"
          description="Try clearing the audit filter."
        />
      ) : (
        <div className="rounded-lg border border-border bg-surface divide-y divide-border overflow-hidden">
          {filtered.map((entry) => {
            const actor = USER_MAP[entry.actorId];
            return (
              <div
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono font-semibold text-text bg-surface-2 border border-border rounded px-1.5 py-0.5">
                    {entry.field}
                  </span>
                  <span className="line-through text-danger/80 bg-danger-bg/50 px-1 rounded truncate max-w-[140px]">
                    {entry.oldValue}
                  </span>
                  <ArrowRight className="h-3 w-3 text-text-muted shrink-0" />
                  <span className="font-medium text-success bg-success-bg/60 px-1.5 rounded truncate max-w-[180px]">
                    {entry.newValue}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-meta text-text-muted tabular-nums">
                  <span>{actor?.name || entry.actorId}</span>
                  <span>·</span>
                  <span suppressHydrationWarning>{formatDateTime(entry.at, { includeAbbreviation: true })}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
