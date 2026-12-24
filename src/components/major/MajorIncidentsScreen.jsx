"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Flame, ArrowRight, Users, Video, Clock } from "lucide-react";
import { PriorityBadge } from "@/components/itsm/PriorityBadge";
import { StateBadge } from "@/components/itsm/StateBadge";
import { RecordId } from "@/components/itsm/RecordId";
import { UserChip } from "@/components/itsm/UserChip";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { useLocationFilter } from "@/components/providers/LocationProvider";
import { getActiveMajors, getAllMajors } from "@/lib/selectors";
import { cn } from "@/utils";
import { ScopeEmptyState } from "@/components/itsm/ScopeEmptyState";
import {
  IncidentPreviewEyeButton,
  useIncidentPreview,
} from "@/components/itsm/IncidentPreviewCard";
import {
  DEFAULT_PAGE_SIZE,
  TablePagination,
  readSavedPageSize,
  writeSavedPageSize,
} from "@/components/itsm/TablePagination";
import { useTicker } from "@/components/providers/TickerProvider";
import { formatDurationMs } from "@/lib/rules/slaEngine";
import { getServiceMap } from "@/services/incident-service";

export function MajorIncidentsScreen() {
  const { scopedIncidents: incidents, isScopeActive } = useLocationFilter();
  const { scheduleOpen, scheduleClose } = useIncidentPreview();
  const nowMs = useTicker();
  const serviceMap = getServiceMap();

  const [majorTab, setMajorTab] = useState("active"); // "active" | "all"
  const activeMajors = useMemo(() => getActiveMajors(incidents), [incidents]);
  const allMajors = useMemo(() => getAllMajors(incidents), [incidents]);
  const majors = majorTab === "active" ? activeMajors : allMajors;
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(() => readSavedPageSize("major-incidents"));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-text flex items-center gap-2">
            <Flame className="h-5 w-5 text-danger" />
            Major Incident Command
          </h1>
          <p className="text-xs text-text-muted">
            Active and historical Major Incidents across ZenDev Software Technologies.
          </p>
        </div>

        <div className="inline-flex rounded-md border border-border bg-surface p-0.5 text-xs">
          <button
            type="button"
            onClick={() => { setMajorTab("active"); setPage(1); }}
            className={cn(
              "rounded px-2.5 py-1 font-medium cursor-pointer tabular-nums",
              majorTab === "active" ? "bg-selected text-primary" : "text-text-muted hover:text-text-default"
            )}
          >
            Active ({activeMajors.length})
          </button>
          <button
            type="button"
            onClick={() => { setMajorTab("all"); setPage(1); }}
            className={cn(
              "rounded px-2.5 py-1 font-medium cursor-pointer tabular-nums",
              majorTab === "all" ? "bg-selected text-primary" : "text-text-muted hover:text-text-default"
            )}
          >
            All ({allMajors.length})
          </button>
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
        <div className="space-y-3">
        <div className="grid grid-cols-1 gap-3">
          {majors.slice((page - 1) * pageSize, page * pageSize).map((mi) => {
            const elapsedMs = Math.max(0, nowMs - new Date(mi.openedAt).getTime());
            const svc = serviceMap[mi.businessServiceId];
            return (
              <div
                key={mi.id}
                onMouseEnter={(e) => scheduleOpen(mi.id, e.currentTarget)}
                onMouseLeave={scheduleClose}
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
                  <IncidentPreviewEyeButton incidentId={mi.id} />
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
        <TablePagination
          totalRows={majors.length}
          page={page}
          pageSize={pageSize || DEFAULT_PAGE_SIZE}
          onPageChange={setPage}
          onPageSizeChange={(nextSize) => {
            writeSavedPageSize("major-incidents", nextSize);
            setPageSize(nextSize);
            setPage(1);
          }}
          className="rounded-card border border-border"
        />
        </div>
      )}
    </div>
  );
}
