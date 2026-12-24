"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { PlusCircle, Ticket, CheckCircle2, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PriorityBadge } from "@/components/itsm/PriorityBadge";
import { StateBadge } from "@/components/itsm/StateBadge";
import { EmptyState } from "@/components/ui/empty-state";
import { useIncidentStore } from "@/store/useIncidentStore";
import { useTimezone } from "@/components/providers/TimezoneProvider";
import { isOwnIncident, filterIncidentForRole } from "@/lib/rules/rbacRules";
import { getUserMap } from "@/services/incident-service";

const USER_MAP = getUserMap();

/**
 * Self-Service Portal Home (/portal).
 * Shows only the current user's own incidents (public comments only, never work notes/audit).
 */
export function PortalHomeScreen() {
  const { formatDateTime } = useTimezone();
  const incidents = useIncidentStore((s) => s.incidents);
  const currentUserId = useIncidentStore((s) => s.currentUserId);
  const currentRole = useIncidentStore((s) => s.currentRole);
  const currentUser = USER_MAP[currentUserId];

  const myIncidents = useMemo(() => {
    return incidents
      .filter((i) => isOwnIncident(i, currentUserId))
      .map((i) => filterIncidentForRole(i, currentRole, currentUserId))
      .filter(Boolean)
      .sort((a, b) => new Date(b.openedAt) - new Date(a.openedAt));
  }, [incidents, currentUserId, currentRole]);

  const openCount = myIncidents.filter(
    (i) => !["Resolved", "Closed", "Cancelled"].includes(i.state)
  ).length;
  const resolvedCount = myIncidents.filter((i) =>
    ["Resolved", "Closed"].includes(i.state)
  ).length;

  return (
    <div className="max-w-4xl mx-auto py-4 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-text-default">
            Welcome{currentUser?.name ? `, ${currentUser.name.split(" ")[0]}` : ""}
          </h1>
          <p className="text-xs text-text-muted mt-0.5">
            Self-Service Portal · View your tickets or report a new IT issue.
          </p>
        </div>

        <Button asChild size="sm" variant="primary">
          <Link href="/portal/incidents/new">
            <PlusCircle className="h-3.5 w-3.5" />
            Report an issue
          </Link>
        </Button>
      </div>

      {/* Summary Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-lg border border-border bg-surface p-4 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-selected text-primary shrink-0">
            <Ticket className="h-4 w-4" />
          </div>
          <div>
            <div className="text-[11px] font-medium text-text-muted">My total tickets</div>
            <div className="font-mono text-xl font-bold tabular-nums text-text-default">
              {myIncidents.length}
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-surface p-4 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-warning-bg text-warning shrink-0">
            <Clock className="h-4 w-4" />
          </div>
          <div>
            <div className="text-[11px] font-medium text-text-muted">Open</div>
            <div className="font-mono text-xl font-bold tabular-nums text-text-default">
              {openCount}
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-surface p-4 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-success-bg text-success shrink-0">
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <div>
            <div className="text-[11px] font-medium text-text-muted">Resolved / Closed</div>
            <div className="font-mono text-xl font-bold tabular-nums text-text-default">
              {resolvedCount}
            </div>
          </div>
        </div>
      </div>

      {/* My Incidents List */}
      <div className="rounded-lg border border-border bg-surface overflow-hidden">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 className="text-sm font-semibold text-text-default">My incidents</h2>
          <span className="text-xs text-text-muted tabular-nums">
            {myIncidents.length} ticket{myIncidents.length === 1 ? "" : "s"}
          </span>
        </div>

        {myIncidents.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No tickets yet"
              description="Need help from IT? Submit your first request and track it here."
              action={
                <Button asChild size="sm" variant="primary">
                  <Link href="/portal/incidents/new">
                    <PlusCircle className="h-3.5 w-3.5" />
                    Report an issue
                  </Link>
                </Button>
              }
            />
          </div>
        ) : (
          <div className="divide-y divide-border">
            {myIncidents.map((inc) => (
              <Link
                key={inc.id}
                href={`/incidents/${inc.id}`}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 hover:bg-surface-2 transition-colors"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-semibold text-primary">
                      {inc.id}
                    </span>
                    <PriorityBadge priority={inc.priority} compact />
                    <StateBadge state={inc.state} variant="dot" />
                  </div>
                  <div className="text-sm font-medium text-text-default truncate">
                    {inc.shortDescription}
                  </div>
                </div>
                <div
                  className="text-xs text-text-muted tabular-nums shrink-0"
                  suppressHydrationWarning
                >
                  {formatDateTime(inc.updatedAt || inc.openedAt, { includeAbbreviation: true })}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
