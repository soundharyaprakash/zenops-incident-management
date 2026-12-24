"use client";

import React from "react";
import { Pause, AlertTriangle, Clock, CheckCircle2 } from "lucide-react";
import { useTicker } from "@/components/providers/TickerProvider";
import { useIncidentStore } from "@/store/useIncidentStore";
import { computeSlaStatus } from "@/lib/rules/slaEngine";
import { cn } from "@/utils";

/**
 * Progress bar for SLA consumption.
 * @param {{ percent: number, status: string, className?: string }} props
 */
export function SlaProgressBar({ percent = 0, status = "on_track", className }) {
  const barColor =
    status === "breached"
      ? "bg-danger"
      : status === "at_risk"
      ? "bg-warning"
      : status === "paused"
      ? "bg-warning/60"
      : status === "met"
      ? "bg-success"
      : "bg-accent";

  return (
    <div
      className={cn(
        "h-1 w-full overflow-hidden rounded-full bg-surface-2",
        status === "paused" && "sla-paused-stripes",
        className
      )}
      role="progressbar"
      aria-valuenow={Math.min(100, Math.max(0, percent))}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cn("h-full transition-all duration-fast", barColor)}
        style={{ width: `${Math.min(100, Math.max(4, percent))}%` }}
      />
    </div>
  );
}

/**
 * Live SLA countdown timer driven by the shared TickerProvider.
 * @param {{ sla: object, compact?: boolean, showBar?: boolean, className?: string }} props
 */
export function SlaTimer({ sla, compact = false, showBar = true, className }) {
  const nowMs = useTicker();
  const businessCalendar = useIncidentStore((s) => s.settings.businessCalendar);
  const info = computeSlaStatus(sla, nowMs, businessCalendar);

  const textColor =
    info.status === "breached"
      ? "text-danger"
      : info.status === "at_risk"
      ? "text-warning"
      : info.status === "paused"
      ? "text-warning"
      : info.status === "met"
      ? "text-success"
      : "text-text";

  const Icon =
    info.status === "paused"
      ? Pause
      : info.status === "breached" || info.status === "at_risk"
      ? AlertTriangle
      : info.status === "met"
      ? CheckCircle2
      : Clock;

  return (
    <div className={cn("flex flex-col gap-1 min-w-[110px]", className)}>
      <div className={cn("inline-flex items-center gap-1 font-mono text-secondary font-medium tabular-nums", textColor)}>
        <Icon className="h-3 w-3 shrink-0" strokeWidth={1.5} aria-hidden="true" />
        <span className="truncate" suppressHydrationWarning>
          {info.status === "met"
            ? "SLA Met"
            : info.status === "paused"
            ? `Paused (${info.formattedRemaining})`
            : info.isBreached
            ? info.formattedRemaining.replace("Breached by ", "Breached ")
            : info.formattedRemaining}
        </span>
      </div>
      {showBar && <SlaProgressBar percent={info.percent} status={info.status} />}
      {!compact && (
        <span className="text-[11px] text-text-muted tabular-nums" suppressHydrationWarning>
          {info.percent}% elapsed · {sla?.calendar || "IST 24x7"}
        </span>
      )}
    </div>
  );
}
