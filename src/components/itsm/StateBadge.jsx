"use client";

import React from "react";
import {
  CircleDot,
  UserCheck,
  Loader2,
  PauseCircle,
  CheckCircle2,
  Lock,
  Ban,
  RotateCcw,
} from "lucide-react";
import { cn } from "@/utils";

const STATE_CONFIG = {
  New: {
    icon: CircleDot,
    style: {
      color: "var(--state-new-fg)",
      backgroundColor: "var(--state-new-bg)",
      borderColor: "var(--state-new-border)",
    },
  },
  Assigned: {
    icon: UserCheck,
    style: {
      color: "var(--state-assigned-fg)",
      backgroundColor: "var(--state-assigned-bg)",
      borderColor: "var(--state-assigned-border)",
    },
  },
  "In Progress": {
    icon: Loader2,
    style: {
      color: "var(--state-inprogress-fg)",
      backgroundColor: "var(--state-inprogress-bg)",
      borderColor: "var(--state-inprogress-border)",
    },
  },
  "On Hold": {
    icon: PauseCircle,
    style: {
      color: "var(--state-onhold-fg)",
      backgroundColor: "var(--state-onhold-bg)",
      borderColor: "var(--state-onhold-border)",
    },
  },
  Resolved: {
    icon: CheckCircle2,
    style: {
      color: "var(--state-resolved-fg)",
      backgroundColor: "var(--state-resolved-bg)",
      borderColor: "var(--state-resolved-border)",
    },
  },
  Closed: {
    icon: Lock,
    style: {
      color: "var(--state-closed-fg)",
      backgroundColor: "var(--state-closed-bg)",
      borderColor: "var(--state-closed-border)",
    },
  },
  Cancelled: {
    icon: Ban,
    strike: true,
    style: {
      color: "var(--state-cancelled-fg)",
      backgroundColor: "var(--state-cancelled-bg)",
      borderColor: "var(--state-cancelled-border)",
    },
  },
  Reopened: {
    icon: RotateCcw,
    style: {
      color: "var(--state-reopened-fg)",
      backgroundColor: "var(--state-reopened-bg)",
      borderColor: "var(--state-reopened-border)",
    },
  },
};

/**
 * @param {{ state: string, variant?: "pill"|"dot", className?: string }} props
 */
export function StateBadge({ state = "New", variant = "pill", className }) {
  const cfg = STATE_CONFIG[state] || STATE_CONFIG.New;
  const Icon = cfg.icon;

  if (variant === "dot") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 text-secondary font-medium text-text whitespace-nowrap",
          cfg.strike && "line-through text-text-muted",
          className
        )}
      >
        <span
          className="h-2 w-2 rounded-full shrink-0"
          style={{ backgroundColor: cfg.style.color }}
          aria-hidden="true"
        />
        <span>{state}</span>
      </span>
    );
  }

  return (
    <span
      style={cfg.style}
      className={cn(
        "inline-flex items-center gap-1 rounded-lozenge border px-1.5 py-0.5 text-[11px] font-medium leading-none whitespace-nowrap",
        cfg.strike && "line-through",
        className
      )}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{state}</span>
    </span>
  );
}
