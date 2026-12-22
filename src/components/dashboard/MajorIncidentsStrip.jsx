"use client";

import React from "react";
import Link from "next/link";
import { Flame, ArrowRight } from "lucide-react";
import { computeSlaStatus, formatDurationMs } from "@/lib/rules/slaEngine";
import { computeMean, formatEnInNumber } from "./dashboardUtils";

/**
 * Compact Major Incidents strip on the dashboard.
 * Computes real MTTA from `majorIncidents` slaResponse.stoppedAt timestamps.
 * Hidden when there are no active major incidents.
 */
export function MajorIncidentsStrip({ majorIncidents = [], nowMs }) {
  if (!majorIncidents.length) return null;

  const activeCount = majorIncidents.length;
  const nearingBreach = majorIncidents.filter((mi) => {
    const info = computeSlaStatus(mi.slaResolution, nowMs);
    return !info.isBreached && info.percent >= 75;
  }).length;
  const unassignedCount = majorIncidents.filter((mi) => !mi.assignedToId).length;

  const respDurationsMs = majorIncidents
    .map((mi) => {
      if (!mi.slaResponse?.stoppedAt || !mi.openedAt) return null;
      return Math.max(0, new Date(mi.slaResponse.stoppedAt).getTime() - new Date(mi.openedAt).getTime());
    })
    .filter((v) => v !== null);

  const mttaLabel = respDurationsMs.length ? formatDurationMs(computeMean(respDurationsMs)) : null;

  const primaryHref = majorIncidents[0] ? `/incidents/major/${majorIncidents[0].id}` : "/incidents/major";

  return (
    <section
      aria-label="Major incidents summary"
      className="rounded-card border border-danger-border bg-danger-bg/40 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3"
    >
      <div className="flex items-center gap-2 text-[12px] font-semibold text-danger">
        <Flame className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>Major incidents</span>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-[12px]">
        <Link href="/incidents/major" className="hover:underline text-text-default tabular-nums">
          Active: <strong className="font-mono text-danger">{formatEnInNumber(activeCount)}</strong>
        </Link>
        <Link href={primaryHref} className="hover:underline text-text-default tabular-nums">
          Nearing breach (75%): <strong className="font-mono">{formatEnInNumber(nearingBreach)}</strong>
        </Link>
        <Link href="/incidents/major" className="hover:underline text-text-default tabular-nums">
          Unassigned: <strong className="font-mono">{formatEnInNumber(unassignedCount)}</strong>
        </Link>
        {mttaLabel && (
          <Link href={primaryHref} className="hover:underline text-text-default tabular-nums">
            MTTA: <strong className="font-mono">{mttaLabel}</strong>
          </Link>
        )}
        <Link
          href="/incidents/major"
          className="inline-flex items-center gap-1 text-danger font-medium hover:underline"
        >
          Command Center <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </section>
  );
}
