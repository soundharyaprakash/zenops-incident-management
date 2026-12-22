"use client";

import React from "react";
import { cn } from "@/utils";

/**
 * Standard enterprise PageHeader (§2.1):
 * Title + record count -> one-line muted description -> right-aligned actions (max 1 primary).
 * Sticky with 1px bottom border.
 * @param {{
 *   title: React.ReactNode,
 *   count?: number|string,
 *   description?: string,
 *   actions?: React.ReactNode,
 *   toolbar?: React.ReactNode,
 *   className?: string
 * }} props
 */
export function PageHeader({
  title,
  count,
  description,
  actions,
  toolbar,
  className,
}) {
  return (
    <div
      className={cn(
        "sticky top-14 z-30 -mx-4 md:-mx-6 px-4 md:px-6 pt-3 pb-3 bg-app border-b border-border space-y-2.5",
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-page font-semibold text-text truncate">{title}</h1>
            {count !== undefined && (
              <span className="rounded-md border border-border bg-surface px-1.5 py-0.5 font-mono text-meta text-text-muted tabular-nums">
                {count}
              </span>
            )}
          </div>
          {description && (
            <p className="text-secondary text-text-muted truncate mt-0.5">
              {description}
            </p>
          )}
        </div>

        {actions && (
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {actions}
          </div>
        )}
      </div>

      {toolbar && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          {toolbar}
        </div>
      )}
    </div>
  );
}
