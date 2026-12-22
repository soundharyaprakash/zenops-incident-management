"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { Flame, ArrowRight, Users, Video, Clock } from "lucide-react";
import { PriorityBadge } from "@/components/itsm/PriorityBadge";
import { StateBadge } from "@/components/itsm/StateBadge";
import { RecordId } from "@/components/itsm/RecordId";
import { UserChip } from "@/components/itsm/UserChip";
import { EmptyState } from "@/components/itsm/EmptyState";
import { Button } from "@/components/ui/button";
import { useLocationFilter } from "@/components/providers/LocationProvider";
import { ScopeEmptyState } from "@/components/itsm/ScopeEmptyState";
import { useTicker } from "@/components/providers/TickerProvider";
import { formatDurationMs } from "@/lib/rules/slaEngine";
import { SERVICE_MAP } from "@/data/services";

export default function MajorIncidentsPage() {
  const { scopedIncidents: incidents, isScopeActive } = useLocationFilter();
  const nowMs = useTicker();

  const majors = useMemo(
    () => incidents.filter((i) => i.isMajor),
    [incidents]
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-text flex items-center gap-2">
            <Flame className="h-5 w-5 text-danger" />
            Major Incident Command
          </h1>
          <p className="text-xs text-text-muted">
            Active and historical Major Incidents across ZenDev Software Technologies.
          </p>
        </div>
      </div>

      {majors.length === 0 ? (
        isScopeActive ? (
          <ScopeEmptyState entity="major incidents" />
        ) : (
          <EmptyState
            icon={Flame}
            title="No major incidents"
            description="Promote any P1/P2 incident from its workspace to activate the Major Incident Command Center."
          />
        )
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {majors.map((mi) => {
            const elapsedMs = Math.max(0, nowMs - new Date(mi.openedAt).getTime());
            const svc = SERVICE_MAP[mi.businessServiceId];
            return (
              <div
                key={mi.id}
                className="rounded-lg border border-danger-border bg-surface p-4 flex flex-wrap items-center justify-between gap-4 border-l-4 border-l-danger"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <RecordId id={mi.id} />
                    <PriorityBadge priority={mi.priority} />
                    <StateBadge state={mi.state} />
                    {svc?.revenueCritical && (
                      <span className="rounded bg-danger-bg border border-danger-border px-1.5 py-0.5 text-[10px] font-semibold text-danger">
                        Revenue-Critical Service
                      </span>
                    )}
                  </div>
                  <Link
                    href={`/incidents/major/${mi.id}`}
                    className="block text-base font-semibold text-text hover:text-primary"
                  >
                    {mi.shortDescription}
                  </Link>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-text-muted">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {mi.usersAffected || mi.childCount || 0} users affected
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <Clock className="h-3.5 w-3.5" />
                      Elapsed: {formatDurationMs(elapsedMs)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      MIM: <UserChip userId={mi.majorIncidentManagerId || mi.assignedToId} compact />
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {mi.warRoomUrl && (
                    <Button asChild size="sm" variant="secondary">
                      <a href={mi.warRoomUrl} target="_blank" rel="noreferrer">
                        <Video className="h-3.5 w-3.5" /> War Room
                      </a>
                    </Button>
                  )}
                  <Button asChild size="sm" variant="primary">
                    <Link href={`/incidents/major/${mi.id}`}>
                      Command Center <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
