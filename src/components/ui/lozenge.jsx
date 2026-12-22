"use client";

import React from "react";
import { cn } from "@/utils";

const LOZENGE_VARIANTS = {
  danger: "bg-danger-bg text-danger border-danger-border",
  warning: "bg-warning-bg text-warning-text border-warning-border",
  info: "bg-info-bg text-info border-info-border",
  success: "bg-success-bg text-success border-success-border",
  discovery: "bg-discovery-bg text-discovery border-transparent",
  neutral: "bg-neutral-bg text-neutral border-transparent",
};

/**
 * Semantic status/priority lozenge using ZenOps tokens.
 * Note: warning uses --warning-text (#7A5D00 light / #F5CD47 dark) for WCAG AA contrast.
 * @param {{ appearance?: "danger"|"warning"|"info"|"success"|"discovery"|"neutral", bold?: boolean, className?: string, children: React.ReactNode }} props
 */
export function Lozenge({
  appearance = "neutral",
  className,
  children,
  ...props
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-lozenge border px-1.5 py-0.5 text-[10.5px] sm:text-[11px] font-semibold leading-none whitespace-nowrap",
        LOZENGE_VARIANTS[appearance] || LOZENGE_VARIANTS.neutral,
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
