"use client";

import React, { useMemo, useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { USER_MAP } from "@/data/users";
import { formatExactTime } from "@/utils";
import { EmptyState } from "./EmptyState";

/**
 * Immutable audit field-change log with search.
 * @param {{ audit: Array<object> }} props
 */
export function AuditTimeline({ audit = [] }) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return audit;
    return audit.filter((a) => {
      const actor = USER_MAP[a.actorId]?.name?.toLowerCase() || "";
      return (
        a.field.toLowerCase().includes(q) ||
        String(a.oldValue).toLowerCase().includes(q) ||
        String(a.newValue).toLowerCase().includes(q) ||
        actor.includes(q)
      );
    });
  }, [audit, query]);

  return (
    <div className="space-y-3">
      <div className="relative max-w-xs">
        <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-text-muted" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter audit log by field or user…"
          className="pl-8 h-8 text-xs"
        />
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
                  <span className="text-text-muted truncate max-w-[140px]">
                    {entry.oldValue}
                  </span>
                  <ArrowRight className="h-3 w-3 text-text-muted shrink-0" />
                  <span className="font-medium text-text truncate max-w-[180px]">
                    {entry.newValue}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-text-muted tabular-nums">
                  <span>{actor?.name || entry.actorId}</span>
                  <span>·</span>
                  <span>{formatExactTime(entry.at)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
