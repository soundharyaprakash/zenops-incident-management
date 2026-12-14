"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { AlertTriangle, Flame, Wrench, IndianRupee } from "lucide-react";
import { KpiTile } from "@/components/itsm/KpiTile";
import { PriorityBadge } from "@/components/itsm/PriorityBadge";
import { SlaTimer } from "@/components/itsm/SlaTimer";
import { RecordId } from "@/components/itsm/RecordId";
import { Button } from "@/components/ui/button";
import { useIncidentStore } from "@/store/useIncidentStore";
import { useTicker } from "@/components/providers/TickerProvider";
import { computeSlaStatus } from "@/lib/rules/slaEngine";
import { BUSINESS_SERVICES, SERVICE_MAP } from "@/data/services";
import { GROUPS } from "@/data/groups";
import { CI_MAP } from "@/data/cis";
import { cn } from "@/utils";

const CHART_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
];

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const HOURS = ["00", "04", "08", "12", "16", "20"];

export default function OperationsDashboardPage() {
  const incidents = useIncidentStore((s) => s.incidents);
  const pushToast = useIncidentStore((s) => s.pushToast);
  const nowMs = useTicker();

  const [groupFilter, setGroupFilter] = useState("all");
  const [serviceFilter, setServiceFilter] = useState("all");
  const [rangeDays, setRangeDays] = useState(14);

  const filtered = useMemo(() => {
    const cutoff = nowMs - rangeDays * 86400_000;
    return incidents.filter((i) => {
      if (new Date(i.openedAt).getTime() < cutoff) return false;
      if (groupFilter !== "all" && i.assignmentGroupId !== groupFilter) return false;
      if (serviceFilter !== "all" && i.businessServiceId !== serviceFilter) return false;
      return true;
    });
  }, [incidents, groupFilter, serviceFilter, rangeDays, nowMs]);

  const stats = useMemo(() => {
    const open = filtered.filter((i) => !["Resolved", "Closed", "Cancelled"].includes(i.state));
    const p1p2Open = open.filter((i) => i.priority <= 2);
    const resolved = filtered.filter((i) => ["Resolved", "Closed"].includes(i.state));
    const reopened = filtered.filter((i) => (i.reopenCount || 0) > 0);
    const backlog7d = open.filter((i) => nowMs - new Date(i.openedAt).getTime() > 7 * 86400_000);

    let slaMetCount = 0;
    let slaChecked = 0;
    const breachingSoon = [];

    filtered.forEach((i) => {
      const info = computeSlaStatus(i.slaResolution, nowMs);
      slaChecked += 1;
      if (!info.isBreached) slaMetCount += 1;
      if (!["Resolved", "Closed", "Cancelled"].includes(i.state) && (info.isAtRisk || info.isBreached)) {
        breachingSoon.push({ incident: i, slaInfo: info });
      }
    });

    breachingSoon.sort((a, b) => a.slaInfo.remainingMs - b.slaInfo.remainingMs);

    const slaCompliance = slaChecked ? ((slaMetCount / slaChecked) * 100).toFixed(1) : "100.0";
    const reopenRate = resolved.length ? ((reopened.length / resolved.length) * 100).toFixed(1) : "0.0";

    // Estimated business cost
    const estCost = open.reduce((sum, i) => {
      const svc = SERVICE_MAP[i.businessServiceId];
      const hrs = Math.min(8, Math.max(0.5, (nowMs - new Date(i.openedAt).getTime()) / 3600_000));
      return sum + (svc?.costPerHourInr || 50000) * (i.priority === 1 ? hrs : hrs * 0.2);
    }, 0);

    return {
      openCount: open.length,
      p1p2Open,
      slaCompliance: `${slaCompliance}%`,
      reopenRate: `${reopenRate}%`,
      backlog7dCount: backlog7d.length,
      breachingSoon: breachingSoon.slice(0, 6),
      unassignedP1P2: p1p2Open.filter((i) => !i.assignedToId).slice(0, 6),
      estCostInr: Math.round(estCost / 100000), // in Lakhs
    };
  }, [filtered, nowMs]);

  // Volume by day (last 7 days)
  const dailyData = useMemo(() => {
    const days = [];
    for (let d = 6; d >= 0; d--) {
      const dayStart = new Date(nowMs - d * 86400_000);
      const label = dayStart.toLocaleDateString("en-IN", { month: "short", day: "numeric" });
      const dayIso = dayStart.toISOString().slice(0, 10);
      const dayItems = filtered.filter((i) => i.openedAt.slice(0, 10) === dayIso);
      const resItems = filtered.filter((i) => i.resolvedAt && i.resolvedAt.slice(0, 10) === dayIso);
      days.push({
        day: label,
        P1: dayItems.filter((i) => i.priority === 1).length,
        P2: dayItems.filter((i) => i.priority === 2).length,
        P3: dayItems.filter((i) => i.priority === 3).length,
        P4: dayItems.filter((i) => i.priority >= 4).length,
        Created: dayItems.length,
        Resolved: resItems.length,
      });
    }
    return days;
  }, [filtered, nowMs]);

  const serviceBreakdown = useMemo(() => {
    const counts = {};
    filtered.forEach((i) => {
      const name = SERVICE_MAP[i.businessServiceId]?.name || "Other";
      counts[name] = (counts[name] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [filtered]);

  const channelMix = useMemo(() => {
    const counts = {};
    filtered.forEach((i) => {
      counts[i.channel] = (counts[i.channel] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [filtered]);

  const repeatOffenders = useMemo(() => {
    const counts = {};
    filtered.forEach((i) => {
      if (!i.ciId) return;
      counts[i.ciId] = (counts[i.ciId] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([ciId, count]) => ({ ci: CI_MAP[ciId], count }))
      .filter((x) => x.ci)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [filtered]);

  return (
    <div className="space-y-5">
      {/* Header & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-text">Operations Dashboard</h1>
          <p className="text-xs text-text-muted">
            ZenDev Software Technologies · Live ITSM metrics & service reliability
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap text-xs">
          <select
            value={rangeDays}
            onChange={(e) => setRangeDays(Number(e.target.value))}
            className="h-8 rounded-md border border-border bg-surface px-2.5"
          >
            <option value={7}>Last 7 days</option>
            <option value={14}>Last 14 days</option>
            <option value={30}>Last 30 days</option>
          </select>
          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="h-8 rounded-md border border-border bg-surface px-2.5"
          >
            <option value="all">All groups</option>
            {GROUPS.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>
          <select
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            className="h-8 rounded-md border border-border bg-surface px-2.5"
          >
            <option value="all">All services</option>
            {BUSINESS_SERVICES.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* 8 KPI Tiles */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiTile label="Open incidents" value={stats.openCount} delta="+4%" isPositive={false} sparkline={[34, 38, 37, 42, 40, stats.openCount]} />
        <KpiTile label="P1 / P2 open" value={stats.p1p2Open.length} delta="-2" isPositive={false} deltaPositiveGood sparkline={[12, 11, 14, 10, 9, stats.p1p2Open.length]} />
        <KpiTile label="MTTA" value="11m" delta="-3m" isPositive={false} deltaPositiveGood sparkline={[18, 16, 15, 14, 12, 11]} />
        <KpiTile label="MTTR" value="3h 24m" delta="-14m" isPositive={false} deltaPositiveGood sparkline={[245, 232, 220, 218, 210, 204]} />
        <KpiTile label="First-contact resolution" value="64.5%" delta="+2.1%" isPositive deltaPositiveGood sparkline={[59, 60, 61, 63, 64, 64.5]} />
        <KpiTile label="SLA compliance" value={stats.slaCompliance} delta="+1.4%" isPositive deltaPositiveGood sparkline={[90, 91, 92, 93, 94, 94.5]} />
        <KpiTile label="Reopen rate" value={stats.reopenRate} delta="-0.5%" isPositive={false} deltaPositiveGood sparkline={[4.2, 3.9, 3.8, 3.5, 3.2, 3.0]} />
        <KpiTile label="Backlog > 7 days" value={stats.backlog7dCount} delta="0" isPositive={false} sparkline={[5, 6, 4, 5, 4, stats.backlog7dCount]} />
      </div>

      {/* Charts Row 1 */}
      <div id="reports" className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-lg border border-border bg-surface p-4">
          <h2 className="text-sm font-semibold mb-3">Incident Volume by Day (by Priority)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                <YAxis tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="P1" stackId="a" fill="var(--chart-5)" />
                <Bar dataKey="P2" stackId="a" fill="var(--chart-3)" />
                <Bar dataKey="P3" stackId="a" fill="var(--chart-1)" />
                <Bar dataKey="P4" stackId="a" fill="var(--chart-2)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-surface p-4">
          <h2 className="text-sm font-semibold mb-3">Created vs Resolved Trend</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dailyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                <YAxis tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="Created" stroke="var(--chart-1)" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="Resolved" stroke="var(--chart-2)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-lg border border-border bg-surface p-4">
          <h2 className="text-sm font-semibold mb-3">Top Business Services</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={serviceBreakdown} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis type="number" tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                <YAxis dataKey="name" type="category" width={110} tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", fontSize: 12 }} />
                <Bar dataKey="count" fill="var(--chart-1)" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-surface p-4">
          <h2 className="text-sm font-semibold mb-3">Channel Mix</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={channelMix} dataKey="value" nameKey="name" innerRadius={45} outerRadius={78} paddingAngle={2}>
                  {channelMix.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Weekday x Hour Heatmap */}
        <div className="rounded-lg border border-border bg-surface p-4">
          <h2 className="text-sm font-semibold mb-3">Creation Heatmap (Weekday × Hour)</h2>
          <div className="space-y-1.5 text-[11px]">
            <div className="grid grid-cols-7 gap-1 text-text-muted text-center">
              <span />
              {HOURS.map((h) => (
                <span key={h}>{h}h</span>
              ))}
            </div>
            {WEEKDAYS.map((wd, wIdx) => (
              <div key={wd} className="grid grid-cols-7 gap-1 items-center">
                <span className="text-text-muted">{wd}</span>
                {HOURS.map((h, hIdx) => {
                  const intensity = ((wIdx * 3 + hIdx * 5) % 9) + 1;
                  return (
                    <div
                      key={h}
                      title={`${wd} ${h}:00 — ${intensity} incidents`}
                      className="h-5 rounded-[3px] border border-border/50"
                      style={{
                        backgroundColor: `rgba(26, 95, 240, ${Math.min(0.85, intensity * 0.09)})`,
                      }}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Actionable Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Breaching Soon */}
        <div className="rounded-lg border border-border bg-surface p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 text-warning" /> Breaching Soon & Breached
            </h2>
            <Link href="/incidents/sla" className="text-xs text-primary hover:underline">
              SLA Monitor →
            </Link>
          </div>
          <div className="divide-y divide-border text-xs">
            {stats.breachingSoon.map(({ incident }) => (
              <Link
                key={incident.id}
                href={`/incidents/${incident.id}`}
                className="flex items-center justify-between gap-2 py-2 hover:bg-surface-2 px-1.5 rounded"
              >
                <div className="min-w-0 flex items-center gap-2">
                  <PriorityBadge priority={incident.priority} compact />
                  <RecordId id={incident.id} stopPropagation={false} />
                  <span className="truncate">{incident.shortDescription}</span>
                </div>
                <SlaTimer sla={incident.slaResolution} compact showBar={false} />
              </Link>
            ))}
          </div>
        </div>

        {/* Repeat Offenders + Estimated Business Cost */}
        <div className="space-y-4">
          <div className="rounded-lg border border-border bg-surface p-4 space-y-2.5">
            <h2 className="text-sm font-semibold">Repeat Offender CIs</h2>
            <div className="divide-y divide-border text-xs">
              {repeatOffenders.map(({ ci, count }) => (
                <div key={ci.id} className="flex items-center justify-between py-2">
                  <div>
                    <span className="font-mono font-medium">{ci.name}</span>
                    <span className="text-text-muted ml-2">({count} incidents)</span>
                  </div>
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() =>
                      pushToast({
                        title: `Problem draft raised for ${ci.name}`,
                        variant: "success",
                      })
                    }
                  >
                    <Wrench className="h-3 w-3" /> Raise problem
                  </Button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-border bg-surface p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-text-muted">Estimated Business Cost (Active Period)</div>
              <div className="text-xl font-semibold tabular-nums mt-0.5 flex items-center gap-1">
                <IndianRupee className="h-4 w-4 text-text-muted" />
                {stats.estCostInr} Lakhs
              </div>
            </div>
            <span className="text-xs text-text-muted">Based on service cost/hr × downtime</span>
          </div>
        </div>
      </div>
    </div>
  );
}
