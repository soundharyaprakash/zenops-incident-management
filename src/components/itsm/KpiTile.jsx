"use client";

import React, { useEffect, useId, useState } from "react";
import Link from "next/link";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { cn } from "@/utils";
import { getDeltaPresentation } from "@/components/dashboard/dashboardUtils";

/**
 * KPI tile with icon chip, polarity-aware delta, gradient sparkline + last-point dot,
 * subtle count-up animation, skeleton loading state, and optional drill-down link.
 */
export function KpiTile({
  label,
  value,
  delta,
  polarity = "lower-better",
  sparkline = [],
  tooltip,
  icon: Icon,
  href,
  loading = false,
  className,
}) {
  const gradId = useId();
  const [hoverIdx, setHoverIdx] = useState(null);
  const [displayValue, setDisplayValue] = useState(value);

  // Subtle count-up animation for numeric values (respecting prefers-reduced-motion)
  useEffect(() => {
    if (typeof value !== "number" || typeof window === "undefined") {
      setDisplayValue(value);
      return;
    }
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduced) {
      setDisplayValue(value);
      return;
    }
    let frame = 0;
    const totalFrames = 14;
    const timer = setInterval(() => {
      frame += 1;
      const progress = Math.min(1, frame / totalFrames);
      setDisplayValue(Math.round(value * progress));
      if (frame >= totalFrames) clearInterval(timer);
    }, 18);
    return () => clearInterval(timer);
  }, [value]);

  if (loading) {
    return (
      <div className={cn("rounded-lg border border-border bg-surface p-4 space-y-3 animate-pulse", className)}>
        <div className="flex items-center justify-between">
          <div className="h-3.5 w-24 rounded bg-sunken" />
          <div className="h-5 w-12 rounded bg-sunken" />
        </div>
        <div className="flex items-end justify-between">
          <div className="h-6 w-16 rounded bg-sunken" />
          <div className="h-6 w-20 rounded bg-sunken" />
        </div>
      </div>
    );
  }

  const { direction, tone } = getDeltaPresentation(delta, polarity);
  const max = Math.max(...sparkline, 1);
  const min = Math.min(...sparkline, 0);
  const range = Math.max(1, max - min);
  const width = 76;
  const height = 24;

  const coords = sparkline.map((v, i) => ({
    x: (i / Math.max(1, sparkline.length - 1)) * width,
    y: height - 3 - ((v - min) / range) * (height - 6),
    val: v,
  }));

  const linePts = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const areaPts = coords.length
    ? `0,${height} ${linePts} ${width},${height}`
    : "";
  const lastPt = coords[coords.length - 1];

  const formattedDisplay =
    typeof displayValue === "number"
      ? new Intl.NumberFormat("en-IN").format(displayValue)
      : displayValue;

  const cardInner = (
    <div
      title={tooltip}
      className={cn(
        "rounded-lg border border-border bg-surface p-4 shadow-subtle flex flex-col justify-between gap-2.5 transition-colors duration-fast",
        href && "hover:border-border-strong hover:bg-raised cursor-pointer",
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {Icon && (
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sunken text-text-muted border border-border">
              <Icon className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            </span>
          )}
          <span className="text-secondary font-medium text-text-muted truncate">
            {label}
          </span>
        </div>

        {delta && (
          <div className="flex flex-col items-end shrink-0">
            <span
              className={cn(
                "inline-flex items-center gap-0.5 rounded-lozenge px-1.5 py-0.5 text-meta font-semibold tabular-nums",
                tone === "good" && "bg-success-bg text-success",
                tone === "bad" && "bg-danger-bg text-danger",
                tone === "neutral" && "bg-neutral-bg text-neutral"
              )}
            >
              {direction === "up" ? (
                <TrendingUp className="h-3 w-3" aria-hidden="true" />
              ) : direction === "down" ? (
                <TrendingDown className="h-3 w-3" aria-hidden="true" />
              ) : (
                <Minus className="h-3 w-3" aria-hidden="true" />
              )}
              {delta}
            </span>
            <span className="text-[10px] text-text-muted mt-0.5">vs previous period</span>
          </div>
        )}
      </div>

      <div className="flex items-end justify-between gap-2">
        <span className="text-kpi font-semibold tracking-tight text-text-default tabular-nums">
          {formattedDisplay}
        </span>

        {coords.length > 1 && (
          <div className="relative shrink-0">
            {hoverIdx !== null && coords[hoverIdx] && (
              <div className="absolute -top-6 right-0 rounded bg-[var(--overlay)] border border-border px-1.5 py-0.5 font-mono text-[10px] text-text-default shadow-sm whitespace-nowrap tabular-nums">
                {coords[hoverIdx].val}
              </div>
            )}
            <svg
              width={width}
              height={height}
              className="overflow-visible"
              aria-hidden="true"
              onMouseLeave={() => setHoverIdx(null)}
            >
              <defs>
                <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--brand-500)" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="var(--brand-500)" stopOpacity="0" />
                </linearGradient>
              </defs>
              <polygon fill={`url(#${gradId})`} points={areaPts} />
              <polyline
                fill="none"
                stroke="var(--brand-500)"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={linePts}
              />
              {lastPt && (
                <circle
                  cx={lastPt.x}
                  cy={lastPt.y}
                  r="2.5"
                  fill="var(--brand-500)"
                />
              )}
              {coords.map((c, idx) => (
                <rect
                  key={idx}
                  x={Math.max(0, c.x - 4)}
                  y={0}
                  width={8}
                  height={height}
                  fill="transparent"
                  onMouseEnter={() => setHoverIdx(idx)}
                />
              ))}
            </svg>
          </div>
        )}
      </div>
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="block rounded-lg focus-visible:outline-none">
        {cardInner}
      </Link>
    );
  }

  return cardInner;
}
