"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
} from "@dnd-kit/core";
import { Table2, Kanban } from "lucide-react";
import { PriorityBadge } from "@/components/itsm/PriorityBadge";
import { UserChip } from "@/components/itsm/UserChip";
import { CiChip } from "@/components/itsm/CiChip";
import { SlaTimer } from "@/components/itsm/SlaTimer";
import { TransitionDialog } from "@/components/itsm/TransitionDialog";
import { useIncidentStore } from "@/store/useIncidentStore";
import { useLocationFilter } from "@/components/providers/LocationProvider";
import { ScopeEmptyState } from "@/components/itsm/ScopeEmptyState";
import { transitionIncident } from "@/services/incident-service";
import { canTransition } from "@/lib/rules/stateMachine";
import { GROUP_MAP } from "@/data/groups";
import { cn } from "@/utils";

const BOARD_COLUMNS = ["New", "Assigned", "In Progress", "On Hold", "Resolved"];

function KanbanCard({ incident, compact = false }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: incident.id,
    data: { incident },
  });

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={cn(
        "rounded-lg border border-border bg-surface p-2.5 space-y-2 text-xs shadow-sm cursor-grab active:cursor-grabbing hover:border-primary/50",
        incident.isMajor && "border-l-[3px] border-l-danger",
        isDragging && "opacity-60 shadow-lg z-30"
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <Link
          href={`/incidents/${incident.id}`}
          onClick={(e) => e.stopPropagation()}
          className="font-mono font-semibold text-primary hover:underline"
        >
          {incident.id}
        </Link>
        <PriorityBadge priority={incident.priority} compact />
      </div>

      <div className="font-medium text-text line-clamp-2">{incident.shortDescription}</div>

      {!compact && incident.ciId && <CiChip ciId={incident.ciId} showTrust={false} />}

      <div className="flex items-center justify-between gap-2 pt-1 border-t border-border">
        <UserChip userId={incident.assignedToId} compact />
        <SlaTimer sla={incident.slaResolution} compact showBar={false} className="min-w-0" />
      </div>
    </div>
  );
}

function KanbanColumn({ state, items, compact = false }) {
  const { setNodeRef, isOver } = useDroppable({ id: state });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex flex-col rounded-lg border border-border bg-surface-2 p-2.5 min-h-[420px] min-w-[260px] flex-1",
        isOver && "ring-2 ring-primary/50 bg-surface-3/40"
      )}
    >
      <div className="flex items-center justify-between px-1 pb-2.5 mb-2 border-b border-border">
        <span className="text-secondary font-semibold text-text">{state}</span>
        <span className="rounded bg-surface border border-border px-1.5 py-0.5 font-mono text-meta text-text-muted tabular-nums" title="WIP count">
          {items.length}
        </span>
      </div>
      <div className="space-y-2 overflow-y-auto max-h-[calc(100vh-260px)] pr-0.5">
        {items.slice(0, 25).map((inc) => (
          <KanbanCard key={inc.id} incident={inc} compact={compact} />
        ))}
      </div>
    </div>
  );
}

export default function IncidentBoardPage() {
  const { scopedIncidents: incidents, isScopeActive } = useLocationFilter();
  const pushToast = useIncidentStore((s) => s.pushToast);

  const [swimlane, setSwimlane] = useState("none"); // 'none' | 'priority' | 'group'
  const [compactCards, setCompactCards] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pendingMove, setPendingMove] = useState(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  );

  const boardIncidents = useMemo(
    () => incidents.filter((i) => BOARD_COLUMNS.includes(i.state)),
    [incidents]
  );

  const handleDragEnd = async (event) => {
    const { active, over } = event;
    if (!over) return;
    const inc = active.data.current?.incident;
    const targetState = over.id;
    if (!inc || inc.state === targetState) return;

    const check = canTransition(inc, targetState);
    if (!check.allowed) {
      pushToast({ title: "Transition blocked", description: check.reason, variant: "danger" });
      return;
    }

    if (["On Hold", "Resolved"].includes(targetState)) {
      setPendingMove({ incident: inc, targetState });
      setDialogOpen(true);
      return;
    }

    try {
      await transitionIncident(inc.id, targetState, { expectedVersion: inc.version });
      pushToast({ title: `${inc.id} moved to ${targetState}`, variant: "success" });
    } catch (err) {
      pushToast({
        title: err.code === "VERSION_CONFLICT" ? "Version conflict" : err.message,
        description: err.code === "VERSION_CONFLICT" ? err.message : undefined,
        variant: "danger",
      });
    }
  };

  const lanes = useMemo(() => {
    if (swimlane === "none") return [{ id: "all", label: null, items: boardIncidents }];
    if (swimlane === "priority") {
      return [1, 2, 3, 4].map((p) => ({
        id: `p-${p}`,
        label: `Priority P${p}`,
        items: boardIncidents.filter((i) => i.priority === p),
      }));
    }
    const groupIds = Array.from(new Set(boardIncidents.map((i) => i.assignmentGroupId)));
    return groupIds.map((gid) => ({
      id: gid,
      label: GROUP_MAP[gid]?.name || gid,
      items: boardIncidents.filter((i) => i.assignmentGroupId === gid),
    }));
  }, [swimlane, boardIncidents]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-text">Incident Kanban Board</h1>
          <p className="text-xs text-text-muted">
            Drag cards across states; lifecycle & SLA rules are enforced on drop.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCompactCards(!compactCards)}
            className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs hover:bg-surface-2 cursor-pointer"
          >
            Cards: {compactCards ? "Compact" : "Standard"}
          </button>
          <select
            value={swimlane}
            onChange={(e) => setSwimlane(e.target.value)}
            aria-label="Swimlane grouping"
            className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs"
          >
            <option value="none">No swimlanes</option>
            <option value="priority">Swimlane: Priority</option>
            <option value="group">Swimlane: Assignment group</option>
          </select>

          <div className="inline-flex rounded-md border border-border bg-surface p-0.5">
            <Link
              href="/incidents"
              className="inline-flex items-center gap-1 rounded-[4px] px-2 py-1 text-xs text-text-muted hover:text-text"
            >
              <Table2 className="h-3.5 w-3.5" /> Table
            </Link>
            <span className="inline-flex items-center gap-1 rounded-[4px] bg-surface-3 px-2 py-1 text-xs font-medium text-primary">
              <Kanban className="h-3.5 w-3.5" /> Board
            </span>
          </div>
        </div>
      </div>

      {boardIncidents.length === 0 && isScopeActive ? (
        <ScopeEmptyState entity="incidents" />
      ) : (
      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
        <div className="space-y-6">
          {lanes.map((lane) => (
            <div key={lane.id} className="space-y-2">
              {lane.label && (
                <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                  {lane.label} ({lane.items.length})
                </h2>
              )}
              <div className="flex gap-3 overflow-x-auto pb-2">
                {BOARD_COLUMNS.map((st) => (
                  <KanbanColumn
                    key={`${lane.id}-${st}`}
                    state={st}
                    items={lane.items.filter((i) => i.state === st)}
                    compact={compactCards}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </DndContext>
      )}

      <TransitionDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        incident={pendingMove?.incident}
        targetState={pendingMove?.targetState}
        onConfirm={async (meta) => {
          try {
            await transitionIncident(pendingMove.incident.id, meta.targetState, {
              ...meta,
              expectedVersion: pendingMove.incident.version,
            });
            setDialogOpen(false);
            pushToast({
              title: `${pendingMove.incident.id} moved to ${meta.targetState}`,
              variant: "success",
            });
          } catch (err) {
            pushToast({
              title: err.code === "VERSION_CONFLICT" ? "Version conflict" : err.message,
              description: err.code === "VERSION_CONFLICT" ? err.message : undefined,
              variant: "danger",
            });
          }
        }}
      />
    </div>
  );
}
