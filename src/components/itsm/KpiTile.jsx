"use client";

import React from "react";
import { TrendingUp, TrendingDown } from "lucide-react";
import { cn } from "@/utils";

/**
 * KPI tile with value, delta badge, and inline SVG sparkline.
 * @param {{
 *   label: string,
 *   value: string|number,
 *   delta?: string,
 *   deltaPositiveGood?: boolean,
 *   isPositive?: boolean,
 *   sparkline?: number[],
 *   accentColor?: string,
 *   className?: string
 * }} props
 */
export function KpiTile({
  label,
  value,
  delta,
  isPositive = true,
  deltaPositiveGood = false,
  sparkline = [],
  className,
}) {
  const isGood = deltaPositiveGood ? isPositive : !isPositive;
  const max = Math.max(...sparkline, 1);
  const min = Math.min(...sparkline, 0);
  const range = Math.max(1, max - min);
  const pts = sparkline
    .map((v, i) => {
      const x = (i / Math.max(1, sparkline.length - 1)) * 68;
      const y = 20 - ((v - min) / range) * 16;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div
      className={cn(
        "rounded-lg border border-border bg-surface p-3.5 flex flex-col justify-between gap-2",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-text-muted truncate">{label}</span>
        {delta && (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-medium tabular-nums",
              isGood ? "bg-success-bg text-success" : "bg-danger-bg text-danger"
            )}
          >
            {isPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
            {delta}
          </span>
        )}
      </div>

      <div className="flex items-end justify-between gap-2">
        <span className="text-2xl font-semibold tracking-tight text-text tabular-nums">
          {value}
        </span>
        {sparkline.length > 1 && (
          <svg width="68" height="22" className="shrink-0 overflow-visible" aria-hidden="true">
            <polyline
              fill="none"
              stroke="var(--primary)"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={pts}
            />
          </svg>
        )}
      </div>
    </div>
  );
}
