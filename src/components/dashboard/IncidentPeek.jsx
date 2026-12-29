"use client";

import React from "react";
import Link from "next/link";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X, ExternalLink, UserPlus, AlertTriangle, GitBranch, IndianRupee } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PriorityBadge } from "@/components/itsm/PriorityBadge";
import { StateBadge } from "@/components/itsm/StateBadge";
import { UserChip } from "@/components/itsm/UserChip";
import { SlaTimer } from "@/components/itsm/SlaTimer";
import { RecordId } from "@/components/itsm/RecordId";
import { useIncidentStore } from "@/store/useIncidentStore";
import { useTimezone } from "@/components/providers/TimezoneProvider";
import { getCiMap, getGroupMap, getServiceMap, updateIncident } from "@/services/incident-service";

const SERVICE_MAP = getServiceMap();
const GROUP_MAP = getGroupMap();
const CI_MAP = getCiMap();
import { formatRelativeTime } from "@/utils";
import { formatEnInCurrency, formatInrCompact } from "./dashboardUtils";
import { CiHoverCard } from "./CiHoverCard";

/**
 * Incident Peek drawer opened when clicking a row in SLA Watchlist.
 * Displays affected CI, business service, recent 7d changes, money at risk, and "View in Case Graph".
 */
export function IncidentPeek({ open, onOpenChange, incident }) {
  const { formatDateTime } = useTimezone();
  const currentUserId = useIncidentStore((s) => s.currentUserId);
  const pushToast = useIncidentStore((s) => s.pushToast);

  if (!incident) return null;

  const svc = SERVICE_MAP[incident.businessServiceId];
  const grp = GROUP_MAP[incident.assignmentGroupId];
  const ci = CI_MAP[incident.ciId];
  const lastActivities = (incident.journal || []).slice(0, 3);
  const recentChanges = (incident.recentChanges || []).slice(0, 3);
  const costInr = incident.estimatedCostInr || 0;

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px]" />
        <DialogPrimitive.Content
          aria-labelledby="incident-peek-title"
          className="fixed inset-y-0 right-0 z-50 w-full sm:w-[460px] border-l border-border bg-[var(--overlay)] text-text-default shadow-2xl flex flex-col outline-none"
        >
          <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
            <div className="flex items-center gap-2">
              <RecordId id={incident.id} />
              <PriorityBadge priority={incident.priority} compact />
              <StateBadge state={incident.state} variant="dot" />
            </div>
            <DialogPrimitive.Close
              aria-label="Close incident peek"
              className="rounded p-1 text-text-muted hover:bg-sunken hover:text-text-default cursor-pointer"
            >
              <X className="h-4 w-4" />
            </DialogPrimitive.Close>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4 text-[13px]">
            <div>
              <DialogPrimitive.Title id="incident-peek-title" className="text-[15px] font-semibold">
                {incident.shortDescription}
              </DialogPrimitive.Title>
              <p className="mt-1.5 text-[12px] text-text-secondary line-clamp-4">
                {incident.description}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-surface p-3 space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Resolution SLA Target
              </div>
              <SlaTimer sla={incident.slaResolution} />
            </div>

            <div className="grid grid-cols-2 gap-3 text-[12px]">
              <div>
                <div className="text-text-muted mb-0.5">Requester</div>
                <UserChip userId={incident.callerId} compact />
              </div>
              <div>
                <div className="text-text-muted mb-0.5">Assigned to</div>
                <UserChip userId={incident.assignedToId} compact />
              </div>
              <div>
                <div className="text-text-muted mb-0.5">Business service</div>
                <div className="font-medium">{svc?.name || "—"}</div>
              </div>
              <div>
                <div className="text-text-muted mb-0.5">Assignment group</div>
                <div className="font-medium">{grp?.name || "—"}</div>
              </div>
              <div>
                <div className="text-text-muted mb-0.5">Affected CI</div>
                {ci ? (
                  <div className="flex items-center gap-1.5">
                    <CiHoverCard ci={ci} openCount={1} lastIncidentAt={incident.openedAt} problemId={incident.problemId} />
                    <span className="text-[11px] text-text-muted">({ci.class})</span>
                  </div>
                ) : (
                  <span>—</span>
                )}
              </div>
              <div>
                <div className="text-text-muted mb-0.5">Money at risk</div>
                <div
                  title={formatEnInCurrency(costInr)}
                  className="inline-flex items-center gap-1 font-mono font-semibold text-danger tabular-nums"
                >
                  <IndianRupee className="h-3 w-3" />
                  {formatInrCompact(costInr)}
                </div>
              </div>
              <div className="col-span-2">
                <div className="text-text-muted mb-0.5">Created</div>
                <div className="font-mono text-[11px] tabular-nums" suppressHydrationWarning>
                  {formatDateTime(incident.openedAt, { includeAbbreviation: true })} ({formatRelativeTime(incident.openedAt)})
                </div>
              </div>
            </div>

            {/* Recent Changes on CI (last 7 days, max 3) */}
            <div className="space-y-2 pt-2 border-t border-border">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  Recent Changes on CI (7d)
                </span>
                <Link
                  href={`/incidents/${incident.id}?tab=related`}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                >
                  <GitBranch className="h-3 w-3" /> View in Case Graph
                </Link>
              </div>
              {recentChanges.length === 0 ? (
                <p className="text-[12px] text-text-muted">No recent changes in the last 7 days.</p>
              ) : (
                <div className="space-y-1.5">
                  {recentChanges.map((chg) => (
                    <Link
                      key={chg.id}
                      href={chg.href || `/incidents/${incident.id}?tab=related`}
                      className="flex items-center justify-between gap-2 rounded-md border border-border bg-surface px-2.5 py-2 text-[12px] hover:border-border-strong"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-semibold text-primary">{chg.id}</span>
                          <span className="rounded bg-sunken px-1.5 py-0.2 text-[10px] text-text-muted">
                            {chg.type}
                          </span>
                        </div>
                        <div className="truncate text-text-secondary mt-0.5">{chg.title}</div>
                      </div>
                      <span className="text-[11px] text-text-muted shrink-0 tabular-nums">
                        {formatRelativeTime(chg.deployedAt)}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2 pt-2 border-t border-border">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Last 3 Activities
              </div>
              {lastActivities.length === 0 ? (
                <p className="text-[12px] text-text-muted">No recent activity.</p>
              ) : (
                <div className="space-y-2">
                  {lastActivities.map((act) => (
                    <div key={act.id} className="rounded-md border border-border bg-surface p-2.5 text-[12px]">
                      <div className="flex items-center justify-between text-[11px] text-text-muted mb-1">
                        <span>{act.type === "work_note" ? "Work note" : "Comment"}</span>
                        <span className="tabular-nums">{formatRelativeTime(act.createdAt)}</span>
                      </div>
                      <p className="text-text-default line-clamp-2">{act.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="border-t border-border px-5 py-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Button
                size="xs"
                variant="secondary"
                onClick={() => {
                  const prev = incident.assignedToId;
                  updateIncident(incident.id, { assignedToId: currentUserId }).then(() =>
                    pushToast({
                      title: `Assigned ${incident.id} to you`,
                      variant: "success",
                      onUndo: () => updateIncident(incident.id, { assignedToId: prev }),
                    })
                  );
                }}
              >
                <UserPlus className="h-3 w-3" /> Assign to me
              </Button>
              <Button
                size="xs"
                variant="outline"
                onClick={() =>
                  pushToast({
                    title: `Escalated ${incident.id} to L3 / Duty Manager`,
                    variant: "warning",
                  })
                }
              >
                <AlertTriangle className="h-3 w-3" /> Escalate
              </Button>
            </div>
            <Button asChild size="xs" variant="primary">
              <Link href={`/incidents/${incident.id}`}>
                Open <ExternalLink className="h-3 w-3" />
              </Link>
            </Button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
