"use client";

import React from "react";
import { Check, Ban, RotateCcw } from "lucide-react";
import { INCIDENT_STATES, STATE_META, canTransition } from "@/lib/rules/stateMachine";
import { cn } from "@/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/primitives";

/**
 * Interactive StateStepper for Incident Workspace header.
 * @param {{ incident: object, onSelectState?: (state: string) => void }} props
 */
export function StateStepper({ incident, onSelectState }) {
  const currentState = incident?.state || "New";
  const currentMeta = STATE_META[currentState] || STATE_META.New;
  const activeStepIdx = currentMeta.stepIndex;

  return (
    <TooltipProvider delayDuration={150}>
      <div className="flex items-center gap-1.5 flex-wrap" role="navigation" aria-label="Incident lifecycle">
        {INCIDENT_STATES.map((st, idx) => {
          const isCurrent = currentState === st;
          const isCompleted = activeStepIdx > idx && currentState !== "Cancelled";
          const check = canTransition(incident, st);

          const pill = (
            <button
              key={st}
              type="button"
              disabled={!check.allowed && !isCurrent}
              onClick={() => check.allowed && onSelectState?.(st)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors duration-fast",
                isCurrent &&
                  "border-primary bg-surface-3 text-primary font-semibold",
                isCompleted &&
                  !isCurrent &&
                  "border-success-border bg-success-bg text-success",
                !isCurrent &&
                  !isCompleted &&
                  "border-border bg-surface text-text-muted",
                check.allowed && !isCurrent && "hover:border-primary/60 hover:text-text cursor-pointer",
                !check.allowed && !isCurrent && "opacity-60 cursor-not-allowed"
              )}
            >
              {isCompleted ? (
                <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
              ) : (
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full shrink-0",
                    isCurrent ? "bg-primary" : "bg-text-muted/50"
                  )}
                />
              )}
              <span>{st}</span>
            </button>
          );

          if (!check.allowed && !isCurrent) {
            return (
              <Tooltip key={st}>
                <TooltipTrigger asChild>{pill}</TooltipTrigger>
                <TooltipContent>{check.reason}</TooltipContent>
              </Tooltip>
            );
          }

          return pill;
        })}

        {/* Side states */}
        <div className="h-4 w-px bg-border mx-1 hidden sm:block" />

        {currentState === "Cancelled" && (
          <span className="inline-flex items-center gap-1 rounded-md border border-border bg-surface-2 px-2 py-1 text-xs font-medium text-text-muted line-through">
            <Ban className="h-3 w-3" /> Cancelled
          </span>
        )}
        {(incident?.reopenCount || 0) > 0 && (
          <span
            style={{
              color: "var(--state-reopened-fg)",
              backgroundColor: "var(--state-reopened-bg)",
              borderColor: "var(--state-reopened-border)",
            }}
            className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-semibold"
          >
            <RotateCcw className="h-3 w-3" /> Reopened ×{incident.reopenCount}
          </span>
        )}
      </div>
    </TooltipProvider>
  );
}
