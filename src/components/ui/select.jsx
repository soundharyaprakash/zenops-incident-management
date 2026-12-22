"use client";

import React from "react";
import { cn } from "@/utils";

/**
 * Native select styled with ZenOps input tokens and dark-mode ring.
 */
export const Select = React.forwardRef(function Select(
  { className, children, ...props },
  ref
) {
  return (
    <select
      ref={ref}
      className={cn(
        "flex h-8 w-full rounded-input border border-border dark:ring-1 dark:ring-white/15 bg-sunken px-2.5 text-[13px] text-text-default hover:border-border-strong focus:bg-surface disabled:cursor-not-allowed disabled:opacity-50 transition-colors duration-fast",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
});
