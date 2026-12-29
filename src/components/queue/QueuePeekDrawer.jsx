"use client";

import React from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RecordId } from "@/components/itsm/RecordId";
import { PriorityBadge } from "@/components/itsm/PriorityBadge";
import { StateBadge } from "@/components/itsm/StateBadge";
import { SlaTimer } from "@/components/itsm/SlaTimer";
import { UserChip } from "@/components/itsm/UserChip";
import { CiChip } from "@/components/itsm/CiChip";

export function QueuePeekDrawer({
  peekIncident,
  peekIndex,
  totalItems,
  setPeekIndex,
  SERVICE_MAP,
  currentUserId,
  updateIncident,
  pushToast,
}) {
  if (!peekIncident) return null;

  return (
    <div className="fixed inset-y-0 right-0 z-40 w-full sm:w-[420px] border-l border-border bg-surface shadow-2xl flex flex-col">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <RecordId id={peekIncident.id} />
          <PriorityBadge priority={peekIncident.priority} compact />
          <StateBadge state={peekIncident.state} variant="dot" />
        </div>
        <div className="flex items-center gap-1">
          <Button
            size="icon-sm"
            variant="ghost"
            disabled={peekIndex <= 0}
            onClick={() => setPeekIndex((i) => Math.max(0, i - 1))}
            aria-label="Previous incident"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            disabled={peekIndex >= totalItems - 1}
            onClick={() => setPeekIndex((i) => Math.min(totalItems - 1, i + 1))}
            aria-label="Next incident"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            onClick={() => setPeekIndex(-1)}
            aria-label="Close quick peek"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-[13px]">
        <div>
          <h2 className="text-section font-semibold text-text">{peekIncident.shortDescription}</h2>
          <p className="mt-1.5 text-secondary text-text-muted whitespace-pre-wrap">
            {peekIncident.description}
          </p>
        </div>

        <div className="rounded-lg border border-border bg-surface-2 p-3 space-y-2">
          <div className="text-meta font-semibold uppercase tracking-wider text-text-muted">
            Resolution SLA
          </div>
          <SlaTimer sla={peekIncident.slaResolution} />
        </div>

        <div className="grid grid-cols-2 gap-3 text-secondary">
          <div>
            <div className="text-text-muted mb-1">Caller</div>
            <UserChip userId={peekIncident.callerId} compact />
          </div>
          <div>
            <div className="text-text-muted mb-1">Assigned to</div>
            <UserChip userId={peekIncident.assignedToId} compact />
          </div>
          <div>
            <div className="text-text-muted mb-1">Service</div>
            <div className="font-medium">
              {SERVICE_MAP[peekIncident.businessServiceId]?.name || "—"}
            </div>
          </div>
          <div>
            <div className="text-text-muted mb-1">CI</div>
            <CiChip ciId={peekIncident.ciId} />
          </div>
        </div>

        {peekIncident.journal?.[0] && (
          <div className="rounded-lg border border-border p-3 text-secondary">
            <div className="text-text-muted mb-1">Latest activity</div>
            <p className="text-text">{peekIncident.journal[0].body}</p>
          </div>
        )}
      </div>

      <div className="border-t border-border p-3 flex items-center justify-between gap-2">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            const prev = peekIncident.assignedToId;
            updateIncident(peekIncident.id, { assignedToId: currentUserId }).then(() => {
              pushToast({
                title: `Assigned ${peekIncident.id} to you`,
                variant: "success",
                onUndo: () => updateIncident(peekIncident.id, { assignedToId: prev }),
              });
            });
          }}
        >
          Assign to me
        </Button>
        <Button asChild size="sm" variant="primary">
          <Link href={`/incidents/${peekIncident.id}`}>Open workspace →</Link>
        </Button>
      </div>
    </div>
  );
}
