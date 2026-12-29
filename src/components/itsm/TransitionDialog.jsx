"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, PauseCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/primitives";
import { getMissingResolveFields } from "@/lib/rules/stateMachine";
import { getOnHoldReasons, getResolutionCodes } from "@/services/incident-service";

const ON_HOLD_REASONS = getOnHoldReasons();
const RESOLUTION_CODES = getResolutionCodes();

/**
 * State-transition modal enforcing business rules:
 * - On Hold: reason required (+ optional On-hold until)
 * - Resolve: mandatory fields checklist + parent->child sync option
 * - Reopen / Cancel: reason required
 */
export function TransitionDialog({
  open,
  onOpenChange,
  incident,
  targetState,
  onConfirm,
  onJumpToField,
  loading = false,
}) {
  const [onHoldReason, setOnHoldReason] = useState(ON_HOLD_REASONS[0]);
  const [onHoldUntil, setOnHoldUntil] = useState("");
  const [reason, setReason] = useState("");
  const [resolutionCode, setResolutionCode] = useState(incident?.resolutionCode || "Fixed");
  const [resolutionNotes, setResolutionNotes] = useState(incident?.resolutionNotes || "");
  const [resolveChildren, setResolveChildren] = useState(true);
  const [typedId, setTypedId] = useState("");

  useEffect(() => {
    if (open && incident) {
      setOnHoldReason(incident.onHoldReason || ON_HOLD_REASONS[0]);
      setResolutionCode(incident.resolutionCode || "Fixed");
      setResolutionNotes(incident.resolutionNotes || "");
      setReason("");
      setResolveChildren(true);
      setTypedId("");
    }
  }, [open, incident, targetState]);

  if (!incident || !targetState) return null;

  const missingForResolve =
    targetState === "Resolved"
      ? getMissingResolveFields(incident, { resolutionCode, resolutionNotes })
      : [];

  const isReopen = incident?.state === "Resolved" && targetState === "In Progress";
  const needsReason = isReopen || targetState === "Cancelled";
  const requiresTypedId =
    targetState === "Cancelled" ||
    (targetState === "Resolved" && Boolean(resolveChildren && incident.childIds?.length));
  const typedMatched = !requiresTypedId || typedId.trim() === incident.id;

  const canSubmit =
    !loading &&
    typedMatched &&
    (targetState !== "Resolved" || missingForResolve.length === 0) &&
    (!needsReason || reason.trim().length > 0) &&
    (targetState !== "On Hold" || Boolean(onHoldReason));

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    onConfirm?.({
      targetState,
      onHoldReason,
      onHoldUntil: onHoldUntil || null,
      reason: reason.trim() || onHoldReason,
      resolutionCode,
      resolutionNotes,
      resolveChildren: Boolean(resolveChildren && incident.childIds?.length),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            Move {incident.id} to {targetState}
          </DialogTitle>
          <DialogDescription>
            {targetState === "On Hold" && "SLA clock will pause while the incident is On Hold."}
            {targetState === "Resolved" && "SLA clock stops on resolution. Auto-close timer starts."}
            {isReopen && "Original SLA history is preserved. Reopen count will increment."}
            {targetState === "Cancelled" && "Cancelled incidents cannot be reopened."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-[13px]">
          {targetState === "On Hold" && (
            <>
              <div className="flex items-center gap-2 rounded-md border border-warning-border bg-warning-bg px-3 py-2 text-xs text-warning">
                <PauseCircle className="h-4 w-4 shrink-0" />
                <span>SLA clock pauses until resumed or caller replies.</span>
              </div>
              <div>
                <label className="block text-xs font-medium text-text-muted mb-1">
                  On-hold reason <span className="text-danger">*</span>
                </label>
                <select
                  value={onHoldReason}
                  onChange={(e) => setOnHoldReason(e.target.value)}
                  className="h-8 w-full rounded-input border border-border dark:ring-1 dark:ring-white/15 bg-sunken px-2.5 text-[13px] text-text"
                >
                  {ON_HOLD_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-text-muted mb-1">
                  Auto-resume at (optional)
                </label>
                <Input
                  type="datetime-local"
                  value={onHoldUntil}
                  onChange={(e) => setOnHoldUntil(e.target.value)}
                />
              </div>
            </>
          )}

          {targetState === "Resolved" && (
            <>
              <div className="flex items-center gap-2 rounded-md border border-success-border bg-success-bg px-3 py-2 text-xs text-success">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>SLA clock stops when resolved.</span>
              </div>

              {missingForResolve.some(
                (m) => m.field === "businessServiceId" || m.field === "ciId"
              ) && (
                <div className="rounded-md border border-danger-border bg-danger-bg p-2.5 text-xs text-danger space-y-1">
                  <div className="font-semibold flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Missing required classification fields:
                  </div>
                  <ul className="list-disc pl-5 space-y-0.5">
                    {missingForResolve
                      .filter((m) => m.field === "businessServiceId" || m.field === "ciId")
                      .map((m) => (
                        <li key={m.field}>
                          {m.label}{" "}
                          {onJumpToField && (
                            <button
                              type="button"
                              onClick={() => {
                                onOpenChange(false);
                                onJumpToField(m.field);
                              }}
                              className="underline font-medium ml-1 cursor-pointer"
                            >
                              Jump to field
                            </button>
                          )}
                        </li>
                      ))}
                  </ul>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-text-muted mb-1">
                  Resolution code <span className="text-danger">*</span>
                </label>
                <select
                  value={resolutionCode}
                  onChange={(e) => setResolutionCode(e.target.value)}
                  className="h-8 w-full rounded-input border border-border dark:ring-1 dark:ring-white/15 bg-sunken px-2.5 text-[13px] text-text"
                >
                  {RESOLUTION_CODES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-text-muted mb-1">
                  Resolution notes <span className="text-danger">*</span>
                </label>
                <Textarea
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  placeholder="Describe the root fix or workaround applied…"
                  rows={3}
                />
              </div>

              {incident.childIds?.length > 0 && (
                <label className="flex items-start gap-2 rounded-md border border-border bg-surface-2 p-2.5 cursor-pointer">
                  <Checkbox
                    checked={resolveChildren}
                    onCheckedChange={(v) => setResolveChildren(Boolean(v))}
                    className="mt-0.5"
                  />
                  <span className="text-xs text-text">
                    Also resolve{" "}
                    <strong className="font-semibold tabular-nums">
                      {incident.childCount || incident.childIds.length} child incidents
                    </strong>{" "}
                    and copy these resolution notes.
                  </span>
                </label>
              )}
            </>
          )}

          {needsReason && (
            <div>
              <label className="block text-xs font-medium text-text-muted mb-1">
                Reason for {targetState.toLowerCase()} <span className="text-danger">*</span>
              </label>
              <Textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={`Explain why ${incident.id} is being ${targetState.toLowerCase()}…`}
                rows={3}
              />
            </div>
          )}

          {requiresTypedId && (
            <div className="rounded-md border border-danger-border bg-danger-bg/40 p-2.5 space-y-1.5 text-secondary">
              <label className="block text-text">
                Type <span className="font-mono font-semibold">{incident.id}</span> to confirm{" "}
                {targetState === "Cancelled" ? "cancellation" : "resolving parent & children"}:
              </label>
              <Input
                value={typedId}
                onChange={(e) => setTypedId(e.target.value)}
                placeholder={incident.id}
                className="font-mono bg-surface"
              />
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={!canSubmit}>
              {loading ? "Updating…" : `Confirm ${targetState}`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
