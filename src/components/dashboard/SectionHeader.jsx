"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Info } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/primitives";

/**
 * CMDB-matched uppercase section heading with optional InfoHint,
 * right-aligned italic "Reading order:" hint, and optional action link.
 */
export function SectionHeader({
  title,
  infoHint,
  readingOrder,
  actionLabel,
  actionHref,
  rightSlot,
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
      <div className="flex items-center gap-2 min-w-0">
        <h2 className="text-sm sm:text-base font-bold text-text-default uppercase tracking-wider">
          {title}
        </h2>
        {infoHint && (
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label={`${title} info`}
                className="text-text-muted hover:text-text-default cursor-pointer shrink-0"
              >
                <Info className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-80 p-3 text-xs space-y-1.5">
              <div className="font-semibold text-text-default">{title}</div>
              {infoHint.concept && <p className="text-text-secondary">{infoHint.concept}</p>}
              {infoHint.whyItMatters && (
                <p className="text-text-muted">
                  <span className="font-medium text-text-default">Why it matters: </span>
                  {infoHint.whyItMatters}
                </p>
              )}
              {infoHint.target && (
                <div className="rounded bg-sunken px-2 py-1 font-mono text-[11px] text-text-default">
                  {infoHint.target}
                </div>
              )}
            </PopoverContent>
          </Popover>
        )}
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {readingOrder && (
          <p className="text-xs text-text-muted hidden md:block italic">
            Reading order: {readingOrder}
          </p>
        )}
        {rightSlot}
        {actionLabel && actionHref && (
          <Link
            href={actionHref}
            className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1 whitespace-nowrap"
          >
            {actionLabel} <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
    </div>
  );
}
