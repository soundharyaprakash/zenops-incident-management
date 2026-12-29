"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
} from "@dnd-kit/core";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Kanban,
  PauseCircle,
  Table2,
} from "lucide-react";
import { PriorityBadge } from "@/components/itsm/PriorityBadge";
import { UserChip } from "@/components/itsm/UserChip";
import { CiChip } from "@/components/itsm/CiChip";
import { TransitionDialog } from "@/components/itsm/TransitionDialog";
import { useIncidentStore } from "@/store/useIncidentStore";
import { useLocationFilter } from "@/components/providers/LocationProvider";
import { useTicker } from "@/components/providers/TickerProvider";
import { ScopeEmptyState } from "@/components/itsm/ScopeEmptyState";
import { getCiMap, getGroupMap, transitionIncident } from "@/services/incident-service";
import { canTransition } from "@/lib/rules/stateMachine";
import { computeSlaStatus } from "@/lib/rules/slaEngine";
import { cn } from "@/utils";

const BOARD_COLUMNS = ["New", "Assigned", "In Progress", "On Hold", "Resolved"];

const STATE_ACCENT = {
  New: "bg-slate-400 dark:bg-slate-500",
  Assigned: "bg-[#6E5DC6] dark:bg-[#9F8FEF]",
  "In Progress": "bg-[#0166FC] dark:bg-[#2F86FF]",
  "On Hold": "bg-[#D97706] dark:bg-[#C27C0E]",
  Resolved: "bg-[#0FA98F] dark:bg-[#0E9F88]",
};

const PRIORITY_STRIPE = {
  1: "border-l-[3px] border-l-[var(--zen-p1)]",
  2: "border-l-[3px] border-l-[var(--zen-p2)]",
  3: "border-l-[3px] border-l-[var(--zen-p3)]",
  4: "border-l-[3px] border-l-[var(--zen-p4)]",
};

function formatCompactBoardSla(slaInfo, state) {
  if (state === "Resolved" || state === "Closed") {
    return {
      short: "Met",
      full: "SLA completed / resolved",
      Icon: CheckCircle2,
      cls: "bg-success-bg text-success border-success-border/60",
    };
  }
  const absMs = Math.abs(slaInfo.remainingMs || 0);
  const totalMins = Math.floor(absMs / 60_000);
  const days = Math.floor(totalMins / 1440);
  const hours = Math.floor((totalMins % 1440) / 60);
  const mins = totalMins % 60;
  const dur = days > 0 ? `${days}d ${hours}h` : hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;

  if (slaInfo.status === "paused") {
    return {
      short: `Paused ${days > 0 ? `${days}d` : hours > 0 ? `${hours}h` : `${mins}m`}`,
      full: `Paused · ${slaInfo.formattedRemaining}`,
      Icon: PauseCircle,
      cls: "bg-info-bg text-info border-info-border/60",
    };
  }
  if (slaInfo.isBreached) {
    return {
      short: "Breached",
      full: `Breached by ${dur} (${slaInfo.percent}% elapsed)`,
      Icon: AlertTriangle,
      cls: "bg-danger-bg text-danger border-danger-border/60",
    };
  }
  return {
    short: dur,
    full: `${dur} remaining (${slaInfo.percent}% elapsed)`,
    Icon: Clock,
    cls: slaInfo.isAtRisk
      ? "bg-warning-bg text-warning border-warning-border/60"
      : "bg-sunken text-text-secondary border-border",
  };
}

function KanbanCard({ incident, compact = false, nowMs, businessCalendar }) {
  const CI_MAP = getCiMap();
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: incident.id,
    data: { incident },
  });

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;

  const slaInfo = computeSlaStatus(incident.slaResolution, nowMs, businessCalendar);
  const slaBadge = formatCompactBoardSla(slaInfo, incident.state);
  const SlaIcon = slaBadge.Icon;
  const ciName = incident.ciId ? CI_MAP[incident.ciId]?.name || incident.ciId : "";

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={cn(
        "rounded-lg border border-border bg-surface p-3 flex flex-col gap-2 text-xs shadow-sm cursor-grab active:cursor-grabbing",
        "transition-[transform,box-shadow,border-color] duration-150 ease-out motion-reduce:transition-none",
        "hover:-translate-y-[1px] hover:shadow-md hover:border-primary/40",
        PRIORITY_STRIPE[incident.priority] || PRIORITY_STRIPE[3],
        isDragging && "opacity-90 shadow-2xl ring-2 ring-primary/40 z-30 scale-[1.02]"
      )}
    >
      {/* Row 1: ID left, Priority right */}
      <div className="flex items-center justify-between gap-2">
        <Link
          href={`/incidents/${incident.id}`}
          onClick={(e) => e.stopPropagation()}
          className="font-mono font-semibold text-primary hover:underline truncate"
        >
          {incident.id}
        </Link>
        <PriorityBadge priority={incident.priority} compact />
      </div>

      {/* Row 2: Title (fixed 2 lines) */}
      <div
        className="font-medium text-text-default leading-snug line-clamp-2 min-h-[2.6em]"
        title={incident.shortDescription}
      >
        {incident.shortDescription}
      </div>

      {/* Row 3: CI chip truncated with tooltip */}
      {!compact && (
        <div className="min-w-0 truncate h-5 flex items-center" title={ciName || "No CI linked"}>
          {incident.ciId ? (
            <CiChip ciId={incident.ciId} showTrust={false} />
          ) : (
            <span className="text-[11px] text-text-muted italic">No CI linked</span>
          )}
        </div>
      )}

      {/* Row 4: Avatar + assignee left, short SLA right */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/70">
        <div className="min-w-0 flex-1 overflow-hidden">
          <UserChip userId={incident.assignedToId} compact />
        </div>
        <span
          title={slaBadge.full}
          className={cn(
            "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums whitespace-nowrap shrink-0",
            slaBadge.cls
          )}
        >
          <SlaIcon className="h-3 w-3 shrink-0" />
          <span>{slaBadge.short}</span>
        </span>
      </div>
    </div>
  );
}

function KanbanColumn({
  state,
  items,
  compact = false,
  collapsed = false,
  onToggleCollapse,
  nowMs,
  businessCalendar,
}) {
  const { setNodeRef, isOver } = useDroppable({ id: state });

  const breachedCount = useMemo(
    () =>
      items.filter((i) => {
        if (i.state === "Resolved" || i.state === "Closed") return false;
        return computeSlaStatus(i.slaResolution, nowMs, businessCalendar).isBreached;
      }).length,
    [items, nowMs, businessCalendar]
  );

  if (collapsed) {
    return (
      <div
        ref={setNodeRef}
        className={cn(
          "hidden md:flex flex-col items-center w-12 shrink-0 rounded-card border border-border bg-surface-2 py-3 gap-3 transition-colors",
          isOver && "ring-2 ring-primary/60 bg-selected/50"
        )}
      >
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={`Expand ${state} column`}
          title={`Expand ${state} (${items.length})`}
          className="rounded p-1 text-text-muted hover:bg-surface hover:text-text-default cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
        <span className={cn("h-1.5 w-6 rounded-full", STATE_ACCENT[state] || "bg-border")} />
        <span className="font-mono text-[11px] font-semibold text-text-default tabular-nums">
          {items.length}
        </span>
        <span className="text-[13px] font-bold text-text-muted [writing-mode:vertical-rl] rotate-180 tracking-wide">
          {state}
        </span>
      </div>
    );
  }

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "relative flex flex-col rounded-card border border-border bg-surface-2 w-[88vw] max-w-[340px] md:w-[300px] md:max-w-none shrink-0 snap-center overflow-hidden transition-colors",
        "h-[calc(100dvh-230px)] md:h-[calc(100dvh-160px-var(--major-banner-h,0px))] min-h-[420px]",
        isOver && "ring-2 ring-primary/60 bg-selected/40"
      )}
    >
      {/* Pinned Column Header with State Accent Bar */}
      <div className="shrink-0 bg-surface-2 border-b border-border z-10">
        <div className={cn("h-1 w-full", STATE_ACCENT[state] || "bg-border")} />
        <div className="flex items-center justify-between gap-2 px-3 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[15px] font-bold text-text-default truncate">
              {state}
            </span>
            <span
              className="rounded-full bg-surface border border-border px-2 py-0.5 font-mono text-[11px] font-semibold text-text-muted tabular-nums"
              title={`${items.length} incident(s)`}
            >
              {items.length}
            </span>
            {breachedCount > 0 && (
              <span
                className="inline-flex items-center gap-1 rounded-full bg-danger-bg border border-danger-border px-1.5 py-0.5 font-mono text-[10px] font-semibold text-danger tabular-nums"
                title={`${breachedCount} SLA breached`}
              >
                <AlertTriangle className="h-2.5 w-2.5" />
                {breachedCount}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={`Collapse ${state} column`}
            title={`Collapse ${state}`}
            className="hidden md:inline-flex rounded p-1 text-text-muted hover:bg-surface hover:text-text-default cursor-pointer shrink-0"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Card Area with Soft Top & Bottom Fades (scroll chains naturally to page) */}
      <div className="relative flex-1 min-h-0">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-0 h-4 bg-gradient-to-b from-surface-2 to-transparent z-[2]"
        />
        <div className="h-full overflow-y-auto px-2.5 py-3 flex flex-col gap-[10px]">
          {items.length === 0 ? (
            <div className="flex-1 min-h-[180px] rounded-lg border border-dashed border-border-strong/60 bg-surface/40 flex flex-col items-center justify-center p-4 text-center text-xs text-text-muted">
              <span className="font-medium text-text-secondary">No {state} incidents</span>
              <span className="mt-1 text-[11px]">Drag a card here to update status</span>
            </div>
          ) : (
            items.map((inc) => (
              <KanbanCard
                key={inc.id}
                incident={inc}
                compact={compact}
                nowMs={nowMs}
                businessCalendar={businessCalendar}
              />
            ))
          )}
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 inset-x-0 h-4 bg-gradient-to-t from-surface-2 to-transparent z-[2]"
        />
      </div>
    </div>
  );
}

export function BoardScreen() {
  const GROUP_MAP = getGroupMap();
  const { scopedIncidents: incidents, isScopeActive } = useLocationFilter();
  const pushToast = useIncidentStore((s) => s.pushToast);
  const businessCalendar = useIncidentStore((s) => s.settings.businessCalendar);
  const nowMs = useTicker();

  const [swimlane, setSwimlane] = useState("none"); // 'none' | 'priority' | 'group'
  const [compactCards, setCompactCards] = useState(false);
  const [collapsedCols, setCollapsedCols] = useState({});
  const [mobileState, setMobileState] = useState("New");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pendingMove, setPendingMove] = useState(null);
  const mobileScrollRef = useRef(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } })
  );

  const boardIncidents = useMemo(
    () => incidents.filter((i) => BOARD_COLUMNS.includes(i.state)),
    [incidents]
  );

  const toggleCol = (state) =>
    setCollapsedCols((prev) => ({ ...prev, [state]: !prev[state] }));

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
  }, [swimlane, boardIncidents, GROUP_MAP]);

  const jumpToMobileState = (st, idx) => {
    setMobileState(st);
    const container = mobileScrollRef.current;
    if (container && container.children[idx]) {
      container.children[idx].scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Toolbar (scrolls away cleanly with page) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-text-default">Incident Kanban Board</h1>
          <p className="text-xs text-text-muted">
            Drag cards across states; lifecycle &amp; SLA rules are enforced on drop.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCompactCards(!compactCards)}
            className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs text-text-default hover:bg-sunken cursor-pointer"
          >
            Cards: {compactCards ? "Compact" : "Standard"}
          </button>
          <select
            value={swimlane}
            onChange={(e) => setSwimlane(e.target.value)}
            aria-label="Swimlane grouping"
            className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs text-text-default"
          >
            <option value="none">No swimlanes</option>
            <option value="priority">Swimlane: Priority</option>
            <option value="group">Swimlane: Assignment group</option>
          </select>

          <div className="inline-flex rounded-md border border-border bg-surface p-0.5">
            <Link
              href="/incidents"
              className="inline-flex items-center gap-1 rounded-[4px] px-2 py-1 text-xs text-text-muted hover:text-text-default"
            >
              <Table2 className="h-3.5 w-3.5" /> Table
            </Link>
            <span className="inline-flex items-center gap-1 rounded-[4px] bg-selected px-2 py-1 text-xs font-medium text-primary">
              <Kanban className="h-3.5 w-3.5" /> Board
            </span>
          </div>
        </div>
      </div>

      {/* Mobile State Tabs (< 768px) */}
      <div className="md:hidden flex items-center gap-1.5 overflow-x-auto pb-1 snap-x">
        {BOARD_COLUMNS.map((st, idx) => {
          const count = boardIncidents.filter((i) => i.state === st).length;
          const active = mobileState === st;
          return (
            <button
              key={st}
              type="button"
              onClick={() => jumpToMobileState(st, idx)}
              className={cn(
                "shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors",
                active
                  ? "border-primary bg-primary text-white"
                  : "border-border bg-surface text-text-secondary"
              )}
            >
              <span>{st}</span>
              <span className={cn("font-mono text-[10px]", active ? "text-white/90" : "text-text-muted")}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {boardIncidents.length === 0 && isScopeActive ? (
        <ScopeEmptyState entity="incidents" />
      ) : (
        <DndContext sensors={sensors} onDragEnd={handleDragEnd} autoScroll>
          <div className="space-y-6">
            {lanes.map((lane, laneIdx) => (
              <div key={lane.id} className="space-y-2">
                {lane.label && (
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                    {lane.label} ({lane.items.length})
                  </h2>
                )}
                {/* Horizontal scroll container with visible scrollbar & subtle edge shadows */}
                <div className="relative">
                  <div
                    ref={laneIdx === 0 ? mobileScrollRef : undefined}
                    className="flex gap-4 overflow-x-auto pb-3 snap-x snap-mandatory md:snap-none"
                  >
                    {BOARD_COLUMNS.map((st) => (
                      <KanbanColumn
                        key={`${lane.id}-${st}`}
                        state={st}
                        items={lane.items.filter((i) => i.state === st)}
                        compact={compactCards}
                        collapsed={Boolean(collapsedCols[st])}
                        onToggleCollapse={() => toggleCol(st)}
                        nowMs={nowMs}
                        businessCalendar={businessCalendar}
                      />
                    ))}
                  </div>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none hidden md:block absolute top-0 bottom-3 right-0 w-6 bg-gradient-to-l from-app/80 to-transparent"
                  />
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
