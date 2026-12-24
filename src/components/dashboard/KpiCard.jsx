"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronRight, Info, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/primitives";
import { cn } from "@/utils";
import { getDeltaPresentation, getTargetStatus, formatEnInNumber } from "./dashboardUtils";

/**
 * CMDB-matched KPI Card:
 * rounded-card, shadow-card, uppercase bold title + InfoHint popover,
 * 2xl/3xl bold mono value + inline Target pill, top-right tinted icon box,
 * optional animated progressPercent bar, and footer with subtitle, real delta (only when provided),
 * optional sparkline (only when real series provided), and Details drawer trigger.
 */
export function KpiCard({
  id,
  label,
  value,
  numericValue,
  previousValue,
  subtitle,
  delta,
  polarity = "lower-better",
  targetConfig,
  progressPercent,
  sparkline = [],
  sparklineDates = [],
  icon: Icon,
  href,
  loading = false,
  refreshing = false,
  onOpenDetail,
}) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const animatedRef = useRef(false);
  const [countedVal, setCountedVal] = useState(typeof value === "number" ? 0 : value);

  // One-time count-up animation for numeric KPIs on first load (never replays on 10s ticker)
  useEffect(() => {
    if (typeof value !== "number") {
      setCountedVal(value);
      return;
    }
    if (animatedRef.current) {
      setCountedVal(value);
      return;
    }
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      animatedRef.current = true;
      setCountedVal(value);
      return;
    }
    animatedRef.current = true;
    const duration = 650;
    const start = performance.now();
    let rafId = 0;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setCountedVal(Math.round(value * eased));
      if (p < 1) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  if (loading) {
    return (
      <div className="rounded-card border border-border bg-surface p-4 sm:p-5 shadow-card space-y-3 animate-pulse">
        <div className="flex items-start justify-between">
          <div className="space-y-2 flex-1">
            <div className="h-3.5 w-24 rounded bg-sunken" />
            <div className="h-8 w-20 rounded bg-sunken" />
          </div>
          <div className="h-9 w-9 rounded-md bg-sunken" />
        </div>
        <div className="pt-2.5 border-t border-border/50">
          <div className="h-3 w-28 rounded bg-sunken" />
        </div>
      </div>
    );
  }

  const hasDelta = delta !== null && delta !== undefined && delta !== "";
  const { direction, tone } = hasDelta
    ? getDeltaPresentation(delta, polarity)
    : { direction: "flat", tone: "neutral" };
  const cleanDelta = hasDelta ? String(delta).replace(/^[+-]/, "") : "";
  const targetInfo = targetConfig ? getTargetStatus(numericValue, targetConfig) : null;

  const hasSparkline = Array.isArray(sparkline) && sparkline.length > 1;
  const max = hasSparkline ? Math.max(...sparkline, 1) : 1;
  const min = hasSparkline ? Math.min(...sparkline, 0) : 0;
  const range = Math.max(1, max - min);
  const width = 56;
  const height = 20;

  const coords = hasSparkline
    ? sparkline.map((v, i) => ({
        x: (i / Math.max(1, sparkline.length - 1)) * width,
        y: height - 2 - ((v - min) / range) * (height - 4),
        val: v,
        date: sparklineDates[i] || `Day ${i + 1}`,
      }))
    : [];
  const pts = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const displayVal = typeof value === "number" ? formatEnInNumber(countedVal) : value;

  const iconToneClass =
    targetInfo?.tone === "bad"
      ? "bg-danger/10 text-danger border-danger/20 dark:border-danger/30"
      : targetInfo?.tone === "warn"
      ? "bg-warning/10 text-warning border-warning/20 dark:border-warning/30"
      : targetInfo?.tone === "good"
      ? "bg-success/10 text-success border-success/20 dark:border-success/30"
      : "bg-primary/10 text-primary border-primary/20 dark:border-primary/30";

  const progressColorClass =
    targetInfo?.tone === "bad"
      ? "bg-danger"
      : targetInfo?.tone === "warn"
      ? "bg-warning"
      : targetInfo?.tone === "good"
      ? "bg-success"
      : "bg-primary";

  const richTooltip = [
    `${label}: ${displayVal}`,
    previousValue !== undefined ? `Previous period: ${previousValue}` : null,
    hasDelta ? `Change: ${delta}` : null,
    targetConfig ? `Target: ${targetConfig.label}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  return (
    <div
      title={richTooltip}
      className="zen-dash-card rounded-card border border-border p-4 sm:p-5 shadow-card flex flex-col justify-between group hover:border-primary/40 min-w-0 w-full"
    >
      <div>
        <div className="flex items-start justify-between gap-2.5">
          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <p className="text-[11px] font-bold uppercase tracking-wider text-text-secondary truncate">
                {label}
              </p>
              {targetConfig && (
                <Popover>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      aria-label={`${label} definition and formula`}
                      className="text-text-muted hover:text-text-default cursor-pointer shrink-0"
                    >
                      <Info className="h-3 w-3" strokeWidth={1.75} />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent align="start" className="w-72 p-3 text-xs space-y-1.5">
                    <div className="font-semibold text-text-default">{label}</div>
                    <p className="text-text-secondary">{targetConfig.definition}</p>
                    <div className="rounded bg-sunken px-2 py-1 font-mono text-[11px] text-text-default">
                      {targetConfig.formula}
                    </div>
                    <div className="text-[11px] text-text-muted pt-0.5">
                      Target: <strong>{targetConfig.label}</strong> · Source: Incident Store
                    </div>
                  </PopoverContent>
                </Popover>
              )}
            </div>

            <div className="flex items-baseline gap-2 pt-0.5 flex-wrap">
              {href ? (
                <Link
                  href={href}
                  className={cn(
                    "text-2xl sm:text-3xl font-bold text-text-default tracking-tight tabular-nums font-mono group-hover:text-primary transition-colors",
                    refreshing && "opacity-40"
                  )}
                >
                  {displayVal}
                </Link>
              ) : (
                <span
                  className={cn(
                    "text-2xl sm:text-3xl font-bold text-text-default tracking-tight tabular-nums font-mono group-hover:text-primary transition-colors",
                    refreshing && "opacity-40"
                  )}
                >
                  {displayVal}
                </span>
              )}

              {targetConfig && (
                <span className="text-[11px] text-text-secondary font-semibold bg-sunken px-2 py-0.5 rounded border border-border/80 truncate max-w-full">
                  Target: {targetConfig.label}
                </span>
              )}
            </div>
          </div>

          {Icon && (
            <div
              className={cn(
                "w-9 h-9 rounded-md flex items-center justify-center border flex-shrink-0 transition-transform duration-200 group-hover:scale-105 shadow-2xs",
                iconToneClass
              )}
            >
              <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </div>
          )}
        </div>

        {progressPercent !== undefined && (
          <div className="mt-3">
            <div className="w-full bg-sunken rounded-full h-2 overflow-hidden border border-border/30">
              <div
                className={cn(
                  "zen-bar-animated h-full rounded-full transition-all duration-700 ease-out",
                  targetInfo?.tone === "bad" ? "bg-[var(--zen-sla-breached)]" :
                  targetInfo?.tone === "warn" ? "bg-[var(--zen-sla-approaching)]" : ""
                )}
                style={{
                  width: `${Math.min(100, Math.max(0, progressPercent))}%`,
                  ...(targetInfo?.tone !== "bad" && targetInfo?.tone !== "warn"
                    ? { background: "var(--zen-brand-gradient)" }
                    : {}),
                }}
              />
            </div>
          </div>
        )}
      </div>

      <div className="mt-3 pt-2.5 border-t border-border/50 flex items-center justify-between gap-2 text-[11px] text-text-secondary flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          {subtitle && (
            <span className="font-medium truncate">{subtitle}</span>
          )}
          {!subtitle && targetInfo && (
            <span className="inline-flex items-center gap-1.5">
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full shrink-0",
                  targetInfo.tone === "good" && "bg-success",
                  targetInfo.tone === "warn" && "bg-warning",
                  targetInfo.tone === "bad" && "bg-danger"
                )}
              />
              <span
                className={cn(
                  "font-medium",
                  targetInfo.tone === "good" && "text-success",
                  targetInfo.tone === "warn" && "text-warning",
                  targetInfo.tone === "bad" && "text-danger"
                )}
              >
                {targetInfo.status}
              </span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 ml-auto shrink-0">
          {hasDelta && (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 font-medium tabular-nums",
                tone === "good" && "text-success",
                tone === "bad" && "text-danger",
                tone === "neutral" && "text-text-muted"
              )}
            >
              {direction === "down" ? (
                <TrendingDown className="h-3 w-3" />
              ) : direction === "up" ? (
                <TrendingUp className="h-3 w-3" />
              ) : (
                <Minus className="h-3 w-3" />
              )}
              <span>{cleanDelta}</span>
            </span>
          )}

          {hasSparkline && (
            <div className="relative shrink-0">
              {hoverIdx !== null && coords[hoverIdx] && (
                <div className="absolute -top-6 right-0 rounded bg-[var(--overlay)] border border-border px-1.5 py-0.5 font-mono text-[10px] text-text-default shadow-sm whitespace-nowrap tabular-nums z-10">
                  {coords[hoverIdx].date}: {coords[hoverIdx].val}
                </div>
              )}
              <svg
                width={width}
                height={height}
                className="overflow-visible"
                aria-hidden="true"
                onMouseLeave={() => setHoverIdx(null)}
              >
                <polyline
                  fill="none"
                  stroke="var(--brand-500)"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={pts}
                />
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

          {onOpenDetail && (
            <button
              type="button"
              onClick={() => onOpenDetail({ id, label, value: displayVal, targetConfig })}
              aria-label={`Open ${label} details drawer`}
              className="inline-flex items-center gap-0.5 text-text-muted hover:text-primary cursor-pointer"
            >
              <span>Details</span>
              <ChevronRight className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
