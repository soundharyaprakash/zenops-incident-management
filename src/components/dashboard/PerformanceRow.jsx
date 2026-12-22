"use client";

import React, { useMemo } from "react";
import { Activity, CheckCircle2, RotateCcw, Timer } from "lucide-react";
import { KpiCard } from "./KpiCard";
import {
  KPI_TARGETS,
  computeMean,
  formatMinutesShort,
} from "./dashboardUtils";

/**
 * SLA & RESPONSE PERFORMANCE (4 CMDB-style cards with progress bars).
 * Strictly calculated from real incident fields:
 * - SLA Compliance (Resolution SLA): !isBreached / total * 100
 * - MTTA: AVG(slaResponse.stoppedAt - openedAt) in minutes
 * - First-Contact Resolution (FCR): L1 resolved with reopenCount===0 / resolved * 100
 * - Reopen Rate: resolved with reopenCount>0 / resolved * 100
 */
export function PerformanceRow({
  incidents = [],
  slaCompliance,
  slaComplianceNum,
  reopenRate,
  reopenRateNum,
  refreshing = false,
  onOpenDetail,
}) {
  const { mttaMins, mttaCount, fcrPct, fcrNum, fcrCount, resolvedCount } = useMemo(() => {
    const respMins = incidents
      .map((i) => {
        if (!i.slaResponse?.stoppedAt || !i.openedAt) return null;
        return Math.max(0, (new Date(i.slaResponse.stoppedAt).getTime() - new Date(i.openedAt).getTime()) / 60_000);
      })
      .filter((v) => v !== null);

    const resolved = incidents.filter((i) => ["Resolved", "Closed"].includes(i.state));
    const fcrItems = resolved.filter((i) => i.escalationLevel === "L1" && (i.reopenCount || 0) === 0);
    const fcrNumeric = resolved.length ? Number(((fcrItems.length / resolved.length) * 100).toFixed(1)) : 0;

    return {
      mttaMins: respMins.length ? Math.round(computeMean(respMins)) : null,
      mttaCount: respMins.length,
      fcrPct: resolved.length ? `${fcrNumeric}%` : "—",
      fcrNum: fcrNumeric,
      fcrCount: fcrItems.length,
      resolvedCount: resolved.length,
    };
  }, [incidents]);

  const mttaProgress = mttaMins !== null ? Math.min(100, Math.round((mttaMins / KPI_TARGETS.mtta.threshold) * 100)) : 0;
  const reopenProgress = Math.min(100, Math.round(((reopenRateNum || 0) / Math.max(1, KPI_TARGETS.reopen.threshold * 2)) * 100));

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
      <KpiCard
        id="sla"
        icon={Activity}
        label="SLA Compliance (Resolution)"
        value={slaCompliance}
        numericValue={slaComplianceNum}
        subtitle={`${incidents.length} incident${incidents.length === 1 ? "" : "s"} checked`}
        polarity="higher-better"
        targetConfig={KPI_TARGETS.sla}
        progressPercent={slaComplianceNum}
        href="/incidents/sla"
        refreshing={refreshing}
        onOpenDetail={onOpenDetail}
      />

      <KpiCard
        id="mtta"
        icon={Timer}
        label="MTTA"
        value={mttaMins !== null ? formatMinutesShort(mttaMins) : "—"}
        numericValue={mttaMins ?? undefined}
        subtitle={mttaCount ? `Mean of ${mttaCount} responded` : "No response timestamps"}
        polarity="lower-better"
        targetConfig={KPI_TARGETS.mtta}
        progressPercent={mttaMins !== null ? mttaProgress : undefined}
        refreshing={refreshing}
        onOpenDetail={onOpenDetail}
      />

      <KpiCard
        id="fcr"
        icon={CheckCircle2}
        label="First-Contact Resolution"
        value={fcrPct}
        numericValue={resolvedCount ? fcrNum : undefined}
        subtitle={resolvedCount ? `${fcrCount} of ${resolvedCount} L1 resolved` : "No resolved incidents"}
        polarity="higher-better"
        targetConfig={KPI_TARGETS.fcr}
        progressPercent={resolvedCount ? fcrNum : undefined}
        refreshing={refreshing}
        onOpenDetail={onOpenDetail}
      />

      <KpiCard
        id="reopen"
        icon={RotateCcw}
        label="Reopen Rate"
        value={resolvedCount ? reopenRate : "—"}
        numericValue={resolvedCount ? reopenRateNum : undefined}
        subtitle={resolvedCount ? `Of ${resolvedCount} resolved/closed` : "No resolved incidents"}
        polarity="lower-better"
        targetConfig={KPI_TARGETS.reopen}
        progressPercent={resolvedCount ? reopenProgress : undefined}
        refreshing={refreshing}
        onOpenDetail={onOpenDetail}
      />
    </div>
  );
}
