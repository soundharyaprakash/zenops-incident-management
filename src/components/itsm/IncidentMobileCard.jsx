"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Check, ExternalLink, MoreHorizontal, UserPlus, X } from "lucide-react";
import { PriorityBadge } from "./PriorityBadge";
import { StateBadge } from "./StateBadge";
import { SlaTimer } from "./SlaTimer";
import { RecordId } from "./RecordId";
import { IncidentPreviewEyeButton } from "./IncidentPreviewCard";
import { getServiceMap, getUserMap } from "@/services/incident-service";

const SERVICE_MAP = getServiceMap();
const USER_MAP = getUserMap();
import { computeSlaStatus } from "@/lib/rules/slaEngine";
import { formatRelativeTime, getInitials, cn } from "@/utils";

/**
 * Reusable mobile incident card (< 768px).
 * - Min 14px body text, 12px meta text, 16px padding, 12px vertical gap.
 * - Breached SLA: red left border + "Breached" text. At risk: amber.
 * - Tap opens /incidents/[id]; checkbox & "..." menu never trigger navigation.
 * - Long-press (500ms) starts selection mode.
 */
export function IncidentMobileCard({
  incident,
  nowMs,
  selectionMode = false,
  selected = false,
  onToggleSelect,
  onEnterSelectionMode,
  onAssignToMe,
  onOpenQuickAction,
  scrollRestoreKey,
}) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const longPressTimerRef = useRef(null);
  const longPressedRef = useRef(false);

  const slaInfo = computeSlaStatus(incident.slaResolution, nowMs);
  const svc = SERVICE_MAP[incident.businessServiceId];
  const assignee = USER_MAP[incident.assignedToId];

  const isBreached = slaInfo.isBreached;
  const isAtRisk = !isBreached && slaInfo.isAtRisk;

  const startLongPress = () => {
    longPressedRef.current = false;
    clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = setTimeout(() => {
      longPressedRef.current = true;
      onEnterSelectionMode?.(incident.id);
    }, 500);
  };

  const cancelLongPress = () => {
    clearTimeout(longPressTimerRef.current);
  };

  const handleCardClick = () => {
    if (longPressedRef.current) {
      longPressedRef.current = false;
      return;
    }
    if (selectionMode) {
      onToggleSelect?.(incident.id);
      return;
    }
    if (scrollRestoreKey && typeof window !== "undefined") {
      try {
        window.sessionStorage.setItem(scrollRestoreKey, String(window.scrollY));
      } catch {
        // ignore
      }
    }
    router.push(`/incidents/${incident.id}`);
  };

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        onClick={handleCardClick}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleCardClick();
          }
        }}
        onTouchStart={startLongPress}
        onTouchEnd={cancelLongPress}
        onTouchMove={cancelLongPress}
        className={cn(
          "rounded-card border border-border bg-surface p-4 shadow-card space-y-3 text-left transition-colors active:bg-sunken/70 cursor-pointer",
          isBreached && "border-l-4 border-l-danger",
          isAtRisk && "border-l-4 border-l-warning",
          selected && "ring-2 ring-primary/50 bg-selected/40"
        )}
      >
        {/* Row 1: Checkbox (selection mode only), Priority badge, ID | SLA timer */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {selectionMode && (
              <button
                type="button"
                aria-label={`Select ${incident.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleSelect?.(incident.id);
                }}
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded border transition-colors cursor-pointer",
                  selected
                    ? "border-primary bg-primary text-white"
                    : "border-border-strong bg-surface"
                )}
              >
                {selected && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
              </button>
            )}
            <PriorityBadge priority={incident.priority} compact />
            <div onClick={(e) => e.stopPropagation()} className="min-w-0">
              <RecordId id={incident.id} stopPropagation={false} />
            </div>
          </div>

          <div className="flex flex-col items-end shrink-0">
            <SlaTimer sla={incident.slaResolution} compact showBar={false} />
            {isBreached && (
              <span className="text-[11px] font-semibold text-danger leading-none mt-0.5">
                Breached
              </span>
            )}
            {isAtRisk && (
              <span className="text-[11px] font-semibold text-warning leading-none mt-0.5">
                At risk
              </span>
            )}
          </div>
        </div>

        {/* Row 2: Title (max 2 lines, min 14px) */}
        <p className="text-sm font-semibold text-text-default line-clamp-2 leading-snug break-words">
          {incident.shortDescription}
        </p>

        {/* Row 3: Status & Business Service (min 12px) */}
        <div className="flex items-center justify-between gap-2 text-xs text-text-secondary">
          <StateBadge state={incident.state} />
          <span className="truncate text-right text-text-muted">
            {svc?.name || "Unassigned service"}
          </span>
        </div>

        {/* Row 4: Assignee avatar + name, updated time, "..." menu */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60 text-xs text-text-muted">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border bg-sunken text-[10px] font-semibold text-text-default">
              {assignee ? getInitials(assignee.name) : "—"}
            </span>
            <span className="truncate text-text-default font-medium">
              {assignee ? assignee.name : "Unassigned"}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="tabular-nums" suppressHydrationWarning>
              {formatRelativeTime(incident.updatedAt)}
            </span>
            <IncidentPreviewEyeButton incidentId={incident.id} className="h-9 w-9" />
            <button
              type="button"
              aria-label={`Actions for ${incident.id}`}
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen(true);
              }}
              className="flex h-9 w-9 -mr-2 items-center justify-center rounded-full hover:bg-sunken text-text-muted hover:text-text-default cursor-pointer"
            >
              <MoreHorizontal className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Actions Bottom Sheet */}
      <DialogPrimitive.Root open={menuOpen} onOpenChange={setMenuOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="md:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px]" />
          <DialogPrimitive.Content
            aria-labelledby={`card-sheet-${incident.id}`}
            className="md:hidden fixed inset-x-0 bottom-0 z-50 rounded-t-2xl border-t border-border bg-surface text-text-default shadow-2xl pb-[env(safe-area-inset-bottom)] outline-none"
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div className="min-w-0">
                <DialogPrimitive.Title id={`card-sheet-${incident.id}`} className="text-sm font-semibold font-mono text-primary">
                  {incident.id}
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="text-xs text-text-muted truncate">
                  {incident.shortDescription}
                </DialogPrimitive.Description>
              </div>
              <DialogPrimitive.Close
                aria-label="Close actions"
                className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-sunken text-text-muted cursor-pointer"
              >
                <X className="h-5 w-5" />
              </DialogPrimitive.Close>
            </div>

            <div className="p-2 space-y-1">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  router.push(`/incidents/${incident.id}`);
                }}
                className="w-full flex items-center gap-3 min-h-[44px] px-3 rounded-lg text-sm font-medium text-text-default hover:bg-sunken text-left cursor-pointer"
              >
                <ExternalLink className="h-4 w-4 text-text-muted" />
                Open Incident
              </button>
              {onAssignToMe && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onAssignToMe(incident);
                  }}
                  className="w-full flex items-center gap-3 min-h-[44px] px-3 rounded-lg text-sm font-medium text-text-default hover:bg-sunken text-left cursor-pointer"
                >
                  <UserPlus className="h-4 w-4 text-text-muted" />
                  Assign to me
                </button>
              )}
              {onEnterSelectionMode && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onEnterSelectionMode(incident.id);
                  }}
                  className="w-full flex items-center gap-3 min-h-[44px] px-3 rounded-lg text-sm font-medium text-text-default hover:bg-sunken text-left cursor-pointer"
                >
                  <Check className="h-4 w-4 text-text-muted" />
                  Select multiple
                </button>
              )}
              {onOpenQuickAction && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenQuickAction(incident);
                  }}
                  className="w-full flex items-center gap-3 min-h-[44px] px-3 rounded-lg text-sm font-medium text-text-default hover:bg-sunken text-left cursor-pointer"
                >
                  <MoreHorizontal className="h-4 w-4 text-text-muted" />
                  View details
                </button>
              )}
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  );
}

/**
 * Skeleton loading state for mobile card lists.
 */
export function MobileCardListSkeleton({ count = 4 }) {
  return (
    <div className="space-y-3" aria-label="Loading incidents">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="rounded-card border border-border bg-surface p-4 shadow-card space-y-3 animate-pulse"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="h-5 w-12 rounded bg-sunken" />
              <div className="h-4 w-20 rounded bg-sunken" />
            </div>
            <div className="h-5 w-16 rounded bg-sunken" />
          </div>
          <div className="space-y-1.5">
            <div className="h-4 w-full rounded bg-sunken" />
            <div className="h-4 w-3/4 rounded bg-sunken" />
          </div>
          <div className="flex items-center justify-between">
            <div className="h-5 w-20 rounded bg-sunken" />
            <div className="h-4 w-24 rounded bg-sunken" />
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-border/60">
            <div className="flex items-center gap-2">
              <div className="h-6 w-6 rounded-full bg-sunken" />
              <div className="h-4 w-24 rounded bg-sunken" />
            </div>
            <div className="h-4 w-12 rounded bg-sunken" />
          </div>
        </div>
      ))}
    </div>
  );
}
