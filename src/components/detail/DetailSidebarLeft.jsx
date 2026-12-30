"use client";

import React from "react";
import { UserChip } from "@/components/itsm/UserChip";
import { formatRelativeTime } from "@/utils";

export function DetailSidebarLeft({
  incident,
  BUSINESS_SERVICES,
  CIS,
  cmdbStatus,
  GROUPS,
  groupMembers,
  safeUpdate,
  formatDateTime,
}) {
  const hasLinkedCi = Boolean(incident.ciId);
  const linkedCiExists = hasLinkedCi && CIS.some((c) => c.id === incident.ciId);
  return (
    <aside className="rounded-lg border border-border bg-surface p-3.5 space-y-4 text-xs">
      <div>
        <div className="font-semibold uppercase tracking-wider text-[10px] text-text-muted mb-2">
          People
        </div>
        <div className="space-y-2">
          <div>
            <div className="text-text-muted mb-0.5">Caller</div>
            <UserChip userId={incident.callerId} />
          </div>
          <div>
            <div className="text-text-muted mb-0.5">Affected user</div>
            <UserChip userId={incident.affectedUserId} />
          </div>
        </div>
      </div>

      <div className="border-t border-border pt-3 space-y-2.5">
        <div className="font-semibold uppercase tracking-wider text-[10px] text-text-muted">
          Classification
        </div>
        <div>
          <label className="block text-text-muted mb-1">Business service</label>
          <select
            value={incident.businessServiceId || ""}
            onChange={(e) => safeUpdate({ businessServiceId: e.target.value })}
            className="h-7 w-full rounded border border-border bg-surface px-2 text-xs"
          >
            {BUSINESS_SERVICES.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-text-muted mb-1">Configuration item</label>
          <select
            value={incident.ciId || ""}
            onChange={(e) => safeUpdate({ ciId: e.target.value })}
            disabled={cmdbStatus === "missing" && !hasLinkedCi}
            className="h-7 w-full rounded border border-border bg-surface px-2 text-xs disabled:opacity-60"
          >
            <option value="">
              {cmdbStatus === "missing" ? "Open CMDB first to load CIs" : "None"}
            </option>
            {hasLinkedCi && !linkedCiExists && (
              <option value={incident.ciId}>
                {cmdbStatus === "missing"
                  ? `${incident.ciId} (Open CMDB first to load CIs)`
                  : `CI not found (${incident.ciId})`}
              </option>
            )}
            {CIS.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        <div className="flex justify-between">
          <span className="text-text-muted">Category</span>
          <span className="font-medium">{incident.category} › {incident.subcategory}</span>
        </div>
      </div>

      <div className="border-t border-border pt-3 space-y-2.5">
        <div className="font-semibold uppercase tracking-wider text-[10px] text-text-muted">
          Assignment
        </div>
        <div>
          <label className="block text-text-muted mb-1">Assignment group</label>
          <select
            value={incident.assignmentGroupId || ""}
            onChange={(e) =>
              safeUpdate({
                assignmentGroupId: e.target.value,
                assignedToId: null,
              })
            }
            className="h-7 w-full rounded border border-border bg-surface px-2 text-xs"
          >
            {GROUPS.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-text-muted mb-1">Assigned to</label>
          <select
            value={incident.assignedToId || ""}
            onChange={(e) => safeUpdate({ assignedToId: e.target.value || null })}
            className="h-7 w-full rounded border border-border bg-surface px-2 text-xs"
          >
            <option value="">Unassigned</option>
            {groupMembers.map((u) => (
              <option key={u.id} value={u.id}>{u.name}</option>
            ))}
          </select>
        </div>
        <div className="flex justify-between">
          <span className="text-text-muted">Escalation</span>
          <span className="font-mono font-medium">{incident.escalationLevel || "L1"}</span>
        </div>
      </div>

      <div className="border-t border-border pt-3 space-y-1.5">
        <div className="font-semibold uppercase tracking-wider text-[10px] text-text-muted">
          Metadata
        </div>
        <div className="flex justify-between">
          <span className="text-text-muted">Channel</span>
          <span>{incident.channel}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-muted">Opened</span>
          <span className="tabular-nums" title={formatDateTime(incident.openedAt, { includeAbbreviation: true })}>
            {formatRelativeTime(incident.openedAt)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-muted">Users affected</span>
          <span className="font-mono tabular-nums">{incident.usersAffected || 1}</span>
        </div>
      </div>
    </aside>
  );
}
