"use client";

import React from "react";
import {
  Flame,
  ArrowUp,
  Minus,
  ArrowDown,
  CalendarClock,
} from "lucide-react";
import { cn } from "@/utils";
import { PRIORITY_META } from "@/lib/rules/calcPriority";

const PRIORITY_STYLES = {
  1: {
    icon: Flame,
    style: {
      color: "var(--p1-fg)",
      backgroundColor: "var(--p1-bg)",
      borderColor: "var(--p1-border)",
    },
  },
  2: {
    icon: ArrowUp,
    style: {
      color: "var(--p2-fg)",
      backgroundColor: "var(--p2-bg)",
      borderColor: "var(--p2-border)",
    },
  },
  3: {
    icon: Minus,
    style: {
      color: "var(--p3-fg)",
      backgroundColor: "var(--p3-bg)",
      borderColor: "var(--p3-border)",
    },
  },
  4: {
    icon: ArrowDown,
    style: {
      color: "var(--p4-fg)",
      backgroundColor: "var(--p4-bg)",
      borderColor: "var(--p4-border)",
    },
  },
  5: {
    icon: CalendarClock,
    style: {
      color: "var(--p5-fg)",
      backgroundColor: "var(--p5-bg)",
      borderColor: "var(--p5-border)",
    },
  },
};

/**
 * @param {{ priority: number, compact?: boolean, className?: string }} props
 */
export function PriorityBadge({ priority = 4, compact = false, className }) {
  const meta = PRIORITY_META[priority] || PRIORITY_META[4];
  const cfg = PRIORITY_STYLES[priority] || PRIORITY_STYLES[4];
  const Icon = cfg.icon;

  return (
    <span
      style={cfg.style}
      className={cn(
        "inline-flex items-center gap-1 rounded-lozenge border px-1.5 py-0.5 text-[11px] font-semibold leading-none whitespace-nowrap tabular-nums",
        className
      )}
      title={`${meta.code} – ${meta.label}`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{compact ? meta.code : `${meta.code} ${meta.label}`}</span>
    </span>
  );
}
