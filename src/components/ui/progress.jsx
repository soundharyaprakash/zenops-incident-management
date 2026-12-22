"use client";

import React from "react";
import { cn } from "@/utils";

export { SlaProgressBar } from "@/components/itsm/SlaTimer";

const BAR_VARIANTS = {
  default: "bg-primary",
  brand: "bg-[image:var(--brand-gradient)]",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  accent: "bg-accent",
};

/**
 * Standard progress bar with ZenOps semantic and brand variants.
 * @param {{ value?: number, max?: number, variant?: "default"|"brand"|"success"|"warning"|"danger"|"accent", size?: "sm"|"md", className?: string }} props
 */
export function ProgressBar({
  value = 0,
  max = 100,
  variant = "default",
  size = "sm",
  className,
}) {
  const pct = Math.min(100, Math.max(0, max > 0 ? (value / max) * 100 : 0));

  return (
    <div
      className={cn(
        "w-full overflow-hidden rounded-full bg-sunken",
        size === "md" ? "h-2" : "h-1",
        className
      )}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cn(
          "h-full rounded-full transition-all duration-fast",
          BAR_VARIANTS[variant] || BAR_VARIANTS.default
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
