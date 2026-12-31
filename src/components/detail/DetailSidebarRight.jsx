"use client";

import React from "react";
import Link from "next/link";
import { UserChip } from "@/components/itsm/UserChip";
import { CiChip } from "@/components/itsm/CiChip";
import { MiniDependencyGraph } from "@/components/itsm/MiniDependencyGraph";
import { getChangesLast7Days } from "@/lib/rules/moduleLinks";

export function DetailSidebarRight({
  incident,
  caller,
  ci,
  cmdbStatus,
  isRequester,
  USER_MAP,
  GROUP_MAP,
  SERVICE_MAP,
  nowMs,
  linkedKnowledge,
  similarResolved,
}) {
  return (
    <aside className="space-y-3 text-xs">
      {/* Caller Card */}
      {caller && (
        <div className="rounded-lg border border-border bg-surface p-3.5 space-y-2">
          <div className="font-semibold uppercase tracking-wider text-[10px] text-text-muted">
            Caller Context
          </div>
          <UserChip user={caller} showTitle />
          <div className="grid grid-cols-2 gap-1.5 text-[11px] text-text-muted pt-1">
            <div>Location: <span className="text-text">{caller.location}</span></div>
            <div>Dept: <span className="text-text">{caller.department}</span></div>
            <div>Phone: <span className="text-text">{caller.phone}</span></div>
            <div>TZ: <span className="text-text">{caller.timezone}</span></div>
          </div>
        </div>
      )}

      {/* CI Card + Dependency Graph (hidden from Requesters) */}
      {!isRequester && (
        <div className="rounded-lg border border-border bg-surface p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold uppercase tracking-wider text-[10px] text-text-muted">
              Configuration Item
            </span>
            {ci && (
              <span className="font-mono text-[11px] font-semibold text-accent">
                Trust {ci.trustScore}%
              </span>
            )}
          </div>
          {cmdbStatus === "missing" ? (
            <div className="rounded border border-dashed border-border bg-surface-2 p-2.5 text-[11px] text-text-muted">
              Open CMDB first to load CIs
            </div>
          ) : incident.ciId && !ci ? (
            <div className="rounded border border-warning-border bg-warning-bg/30 p-2.5 text-[11px] text-warning">
              CI not found — linked CI <span className="font-mono font-semibold">{incident.ciId}</span> was not found in the CMDB (missing or deleted).
            </div>
          ) : (
            <>
              <CiChip ciId={incident.ciId} />
              {ci && (
                <div className="grid grid-cols-2 gap-1.5 text-[11px] text-text-muted">
                  <div>Owner: <span className="text-text">{USER_MAP[ci.ownerId]?.name || ci.ownerName || "—"}</span></div>
                  <div>Group: <span className="text-text">{GROUP_MAP[ci.supportGroupId]?.name || ci.supportGroupName || "—"}</span></div>
                  <div>Criticality: <span className="text-text">{ci.businessCriticality || (ci.environment === "Production" ? "Tier 1 (High)" : "Tier 2")}</span></div>
                  <div>Status: <span className="text-text">{ci.operationalStatus || "—"}</span></div>
                  <div>Environment: <span className="text-text">{ci.environment || "—"}</span></div>
                  <div>Impacted: <span className="text-text">{SERVICE_MAP[ci.businessServiceId]?.name || "—"}</span></div>
                </div>
              )}
              <MiniDependencyGraph ciId={incident.ciId} height={190} />
              {ci && (() => {
                const recent7d = getChangesLast7Days(ci, nowMs);
                if (!recent7d.length) {
                  return <div className="text-[11px] text-text-muted">No changes in the last 7 days.</div>;
                }
                return (
                  <div className="pt-1 space-y-1">
                    <div className="text-[11px] font-semibold text-text-muted">
                      Changes (last 7 days)
                    </div>
                    {recent7d.map((chg) => (
                      <div key={chg.id} className="rounded border border-border bg-surface-2 px-2 py-1 text-[11px]">
                        <span className="font-mono text-primary">{chg.id}</span> · {chg.title}
                      </div>
                    ))}
                  </div>
                );
              })()}
            </>
          )}
        </div>
      )}

      {/* Suggested Knowledge */}
      <div className="rounded-lg border border-border bg-surface p-3.5 space-y-2">
        <div className="font-semibold uppercase tracking-wider text-[10px] text-text-muted">
          Knowledge & Workarounds
        </div>
        {linkedKnowledge.slice(0, 2).map((kb) => (
          <div key={kb.id} className="rounded-md border border-border bg-surface-2 p-2 space-y-1">
            <div className="font-mono text-[11px] text-accent font-semibold">{kb.id}</div>
            <div className="font-medium text-text">{kb.title}</div>
            <div className="text-[11px] text-text-muted line-clamp-2">{kb.workaround}</div>
          </div>
        ))}
      </div>

      {/* Similar Resolved Incidents */}
      {similarResolved.length > 0 && (
        <div className="rounded-lg border border-border bg-surface p-3.5 space-y-2">
          <div className="font-semibold uppercase tracking-wider text-[10px] text-text-muted">
            Similar Resolved Incidents
          </div>
          {similarResolved.map((sim) => (
            <Link
              key={sim.id}
              href={`/incidents/${sim.id}`}
              className="block rounded-md border border-border bg-surface-2 p-2 hover:border-primary/60"
            >
              <div className="font-mono text-[11px] text-primary">{sim.id}</div>
              <div className="truncate font-medium text-text">{sim.shortDescription}</div>
              <div className="text-[11px] text-text-muted truncate mt-0.5">
                Fix: {sim.resolutionNotes}
              </div>
            </Link>
          ))}
        </div>
      )}
    </aside>
  );
}
