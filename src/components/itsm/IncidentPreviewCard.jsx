"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowRight, Crown, Eye, Flame, MessageSquare, X } from "lucide-react";
import { PriorityBadge } from "@/components/itsm/PriorityBadge";
import { StateBadge } from "@/components/itsm/StateBadge";
import { SlaTimer } from "@/components/itsm/SlaTimer";
import { RecordId } from "@/components/itsm/RecordId";
import { Button } from "@/components/ui/button";
import { useIncidentStore } from "@/store/useIncidentStore";
import { useCmdbData } from "@/components/providers/CmdbDataProvider";
import { useTimezone } from "@/components/providers/TimezoneProvider";
import { filterIncidentForRole, isRequesterRole } from "@/lib/rules/rbacRules";
import { getGroupMap, getServiceMap, getUserMap } from "@/services/incident-service";

const USER_MAP = getUserMap();
const SERVICE_MAP = getServiceMap();
const GROUP_MAP = getGroupMap();
import { cn, formatRelativeTime } from "@/utils";

const PreviewContext = createContext(null);

/**
 * Shared live content body for both desktop hover popover and mobile bottom sheet.
 * Always reads fresh record by `incidentId` from store and enforces Requester privacy.
 */
function IncidentPreviewBody({ incidentId, onClose, compactClose = false }) {
  const { formatDateTime } = useTimezone();
  const { ciMap: CI_MAP } = useCmdbData();
  const rawIncident = useIncidentStore((s) =>
    s.incidents.find((i) => i.id === incidentId) || null
  );
  const currentRole = useIncidentStore((s) => s.currentRole);
  const currentUserId = useIncidentStore((s) => s.currentUserId);
  const isRequester = isRequesterRole(currentRole);

  const incident = useMemo(
    () => filterIncidentForRole(rawIncident, currentRole, currentUserId),
    [rawIncident, currentRole, currentUserId]
  );

  if (!incident) {
    return (
      <div className="p-4 text-xs text-text-muted">
        Incident preview unavailable.
      </div>
    );
  }

  const caller = USER_MAP[incident.callerId];
  const assignee = USER_MAP[incident.assignedToId];
  const service = SERVICE_MAP[incident.businessServiceId];
  const group = GROUP_MAP[incident.assignmentGroupId];
  const ci = CI_MAP[incident.ciId];

  // Requesters only ever see public comments, never internal work notes
  const latestComment = (incident.journal || []).find((entry) =>
    isRequester ? entry.type === "comment" : entry.type === "comment" || entry.type === "work_note"
  );

  return (
    <div className="space-y-3 text-xs">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <RecordId id={incident.id} stopPropagation={false} />
          <PriorityBadge priority={incident.priority} compact />
          <StateBadge state={incident.state} variant="dot" />
          {incident.isMajor && (
            <span className="inline-flex items-center gap-1 rounded bg-danger px-1.5 py-0.5 text-[10px] font-semibold text-white">
              <Flame className="h-2.5 w-2.5" /> MAJOR
            </span>
          )}
        </div>
        {compactClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="rounded p-1 text-text-muted hover:bg-sunken hover:text-text-default cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Title & 3-line description */}
      <div className="space-y-1">
        <div className="text-[13px] font-semibold text-text-default leading-snug">
          {incident.shortDescription}
        </div>
        {incident.description && (
          <p className="text-[12px] text-text-secondary line-clamp-3 whitespace-pre-line">
            {incident.description}
          </p>
        )}
      </div>

      {/* Metadata Grid */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 rounded-md border border-border/70 bg-sunken/50 p-2.5 text-[11px]">
        <div className="min-w-0">
          <div className="text-text-muted">Caller</div>
          <div className="font-medium text-text-default truncate inline-flex items-center gap-1 max-w-full">
            <span className="truncate">{caller?.name || "Unknown"}</span>
            {caller?.isVip && (
              <span className="inline-flex items-center gap-0.5 text-warning font-semibold shrink-0">
                <Crown className="h-2.5 w-2.5" /> VIP
              </span>
            )}
          </div>
        </div>

        <div className="min-w-0">
          <div className="text-text-muted">Business service</div>
          <div className="font-medium text-text-default truncate">{service?.name || "—"}</div>
        </div>

        {!isRequester && (
          <div className="min-w-0">
            <div className="text-text-muted">Configuration item</div>
            <div className="font-mono text-text-default truncate">{ci?.name || "—"}</div>
          </div>
        )}

        {!isRequester && (
          <div className="min-w-0">
            <div className="text-text-muted">Assignment group</div>
            <div className="font-medium text-text-default truncate">{group?.name || "—"}</div>
          </div>
        )}

        <div className="min-w-0">
          <div className="text-text-muted">Assignee</div>
          <div className="font-medium text-text-default truncate">{assignee?.name || "Unassigned"}</div>
        </div>

        <div className="min-w-0">
          <div className="text-text-muted">Opened / Updated</div>
          <div
            className="text-text-default truncate tabular-nums"
            title={`Opened: ${formatDateTime(incident.openedAt, { includeAbbreviation: true })}`}
            suppressHydrationWarning
          >
            {formatRelativeTime(incident.openedAt)} · {formatRelativeTime(incident.updatedAt)}
          </div>
        </div>
      </div>

      {/* SLA clocks */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-md border border-border/70 bg-surface px-2.5 py-1.5 space-y-1">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
            Response SLA
          </div>
          <SlaTimer sla={incident.slaResponse} compact showBar={false} />
        </div>
        <div className="rounded-md border border-border/70 bg-surface px-2.5 py-1.5 space-y-1">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
            Resolution SLA
          </div>
          <SlaTimer sla={incident.slaResolution} compact showBar={false} />
        </div>
      </div>

      {/* Latest comment */}
      {latestComment && (
        <div className="rounded-md border border-border/70 bg-sunken/40 px-2.5 py-2 space-y-0.5">
          <div className="flex items-center justify-between text-[10px] text-text-muted">
            <span className="inline-flex items-center gap-1 font-medium">
              <MessageSquare className="h-3 w-3" />
              {latestComment.type === "work_note" ? "Latest work note" : "Latest comment"}
            </span>
            <span className="tabular-nums" suppressHydrationWarning>
              {formatRelativeTime(latestComment.createdAt)}
            </span>
          </div>
          <p className="text-[11px] text-text-secondary line-clamp-2">
            {latestComment.body}
          </p>
        </div>
      )}

      {/* Footer action */}
      <div className="flex justify-end pt-1">
        <Button asChild size="xs" variant="primary" onClick={onClose}>
          <Link href={`/incidents/${incident.id}`}>
            Open incident <ArrowRight className="h-3 w-3" />
          </Link>
        </Button>
      </div>
    </div>
  );
}

/**
 * Global singleton hover preview & mobile bottom-sheet controller.
 * Ensures strictly one preview card is open at a time with zero lag across fast mouse sweeps.
 */
export function IncidentPreviewProvider({ children }) {
  const [hoverState, setHoverState] = useState(null); // { id, top, left }
  const [sheetId, setSheetId] = useState(null);
  const openTimerRef = useRef(null);
  const closeTimerRef = useRef(null);

  const clearTimers = useCallback(() => {
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const computeCoords = (rect) => {
    const cardWidth = 376;
    const cardHeight = 360;
    const gap = 10;
    const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
    const vh = typeof window !== "undefined" ? window.innerHeight : 800;

    let left = Math.min(rect.left + 32, vw - cardWidth - 16);
    if (left < 16) left = 16;

    // Flip above row if insufficient space below
    const spaceBelow = vh - rect.bottom;
    let top =
      spaceBelow >= cardHeight + gap
        ? rect.bottom + gap
        : Math.max(16, rect.top - cardHeight - gap);

    if (top + cardHeight > vh - 16) top = Math.max(16, vh - cardHeight - 16);
    return { top, left };
  };

  const scheduleOpen = useCallback(
    (id, targetEl, delayMs = 400) => {
      if (!id || !targetEl) return;
      if (typeof window !== "undefined" && window.matchMedia?.("(hover: none)").matches) {
        return; // touch devices use the eye button bottom sheet
      }
      clearTimers();
      openTimerRef.current = setTimeout(() => {
        const rect = targetEl.getBoundingClientRect();
        const coords = computeCoords(rect);
        setHoverState({ id, ...coords });
      }, delayMs);
    },
    [clearTimers]
  );

  const openImmediately = useCallback(
    (id, rect) => {
      if (!id) return;
      clearTimers();
      if (rect) {
        setHoverState({ id, ...computeCoords(rect) });
      } else {
        setSheetId(id);
      }
    },
    [clearTimers]
  );

  const scheduleClose = useCallback(() => {
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setHoverState(null);
    }, 120);
  }, []);

  const cancelClose = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const closeAll = useCallback(() => {
    clearTimers();
    setHoverState(null);
    setSheetId(null);
  }, [clearTimers]);

  const openSheet = useCallback(
    (id) => {
      clearTimers();
      setHoverState(null);
      setSheetId(id);
    },
    [clearTimers]
  );

  // Close on Escape or page scroll
  useEffect(() => {
    if (!hoverState) return;
    const onKey = (e) => {
      if (e.key === "Escape") closeAll();
    };
    const onScroll = () => setHoverState(null);
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, { capture: true });
    };
  }, [hoverState, closeAll]);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const ctxValue = useMemo(
    () => ({
      scheduleOpen,
      scheduleClose,
      openImmediately,
      openSheet,
      closeAll,
    }),
    [scheduleOpen, scheduleClose, openImmediately, openSheet, closeAll]
  );

  return (
    <PreviewContext.Provider value={ctxValue}>
      {children}

      {/* Desktop Hover Popover */}
      {hoverState && (
        <div
          role="tooltip"
          style={{ top: hoverState.top, left: hoverState.left, width: 376 }}
          onMouseEnter={cancelClose}
          onMouseLeave={scheduleClose}
          className={cn(
            "fixed z-[60] max-w-[calc(100vw-32px)] rounded-card border border-border bg-[var(--overlay)] p-4 shadow-2xl",
            "transition-opacity duration-150 ease-out motion-reduce:transition-none"
          )}
        >
          <IncidentPreviewBody
            incidentId={hoverState.id}
            onClose={() => setHoverState(null)}
          />
        </div>
      )}

      {/* Touch / Mobile Bottom Sheet (Radix Dialog) */}
      <DialogPrimitive.Root open={Boolean(sheetId)} onOpenChange={(v) => !v && setSheetId(null)}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-[1px] transition-opacity duration-150 motion-reduce:transition-none" />
          <DialogPrimitive.Content
            aria-label="Incident preview"
            className="fixed inset-x-0 bottom-0 sm:inset-auto sm:left-1/2 sm:top-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 z-[70] w-full sm:w-[420px] max-h-[85dvh] overflow-y-auto rounded-t-2xl sm:rounded-card border border-border bg-[var(--overlay)] p-4 shadow-2xl outline-none"
          >
            <DialogPrimitive.Title className="sr-only">
              Incident Preview
            </DialogPrimitive.Title>
            {sheetId && (
              <IncidentPreviewBody
                incidentId={sheetId}
                onClose={() => setSheetId(null)}
                compactClose
              />
            )}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </PreviewContext.Provider>
  );
}

export function useIncidentPreview() {
  return (
    useContext(PreviewContext) || {
      scheduleOpen: () => {},
      scheduleClose: () => {},
      openImmediately: () => {},
      openSheet: () => {},
      closeAll: () => {},
    }
  );
}

/**
 * Small eye button for touch devices (or explicit preview trigger) that opens the
 * preview as a bottom sheet without triggering row navigation or multi-select.
 */
export function IncidentPreviewEyeButton({ incidentId, className }) {
  const { openSheet } = useIncidentPreview();
  if (!incidentId) return null;
  return (
    <button
      type="button"
      aria-label={`Preview ${incidentId}`}
      title={`Preview ${incidentId}`}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        openSheet(incidentId);
      }}
      className={cn(
        "inline-flex h-7 w-7 items-center justify-center rounded-md text-text-muted hover:bg-sunken hover:text-primary cursor-pointer shrink-0",
        className
      )}
    >
      <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
    </button>
  );
}
