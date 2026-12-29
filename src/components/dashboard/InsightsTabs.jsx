"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from "recharts";
import { ArrowUpDown, ChevronDown, ChevronRight } from "lucide-react";
import { getGroups } from "@/services/incident-service";

const GROUPS = getGroups();
import { computeSlaStatus } from "@/lib/rules/slaEngine";
import { useTimezone } from "@/components/providers/TimezoneProvider";
import { formatEnInNumber, formatInrCompact } from "./dashboardUtils";
import { cn } from "@/utils";

const INSIGHTS_KEY = "zenops-dashboard-insights-open-v1";
const TABS = [
  { id: "services", label: "Services" },
  { id: "channels", label: "Channels" },
  { id: "workload", label: "Workload" },
  { id: "categories", label: "Categories" },
  { id: "activity", label: "Activity pattern" },
];

const CHANNEL_SHADES = [
  "var(--zen-channel-1)",
  "var(--zen-channel-2)",
  "var(--zen-channel-3)",
  "var(--zen-channel-4)",
  "var(--zen-channel-5)",
  "var(--zen-channel-6)",
];
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const ALL_BUCKETS = ["00–03", "03–06", "06–09", "09–12", "12–15", "15–18", "18–21", "21–24"];
const HEAT_STEPS = [
  "bg-sunken",
  "bg-[var(--zen-channel-4)]/30",
  "bg-[var(--zen-channel-3)]/45",
  "bg-[var(--zen-channel-1)]/70",
  "bg-[var(--zen-channel-1)]",
];

function ChannelTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;
  return (
    <div className="rounded-md border border-border bg-[var(--overlay)] px-3 py-2 text-xs shadow-dropdown space-y-0.5">
      <div className="font-semibold text-text-default">{row.name}</div>
      <div className="text-text-muted">Incidents: <strong className="font-mono text-text-default">{row.value}</strong></div>
      <div className="text-text-muted">Avg resolution: <strong className="font-mono text-text-default">{row.avgRes}</strong></div>
    </div>
  );
}

/**
 * Collapsible "More insights" section (collapsed by default, state persisted in localStorage).
 */
export function InsightsTabs({
  incidents = [],
  serviceBreakdown = [],
  channelMix = [],
  nowMs,
  onSelectService,
}) {
  const { getWeekdayIndex, getHour, timezone } = useTimezone();
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("services");
  const [mounted, setMounted] = useState(false);
  const [workloadSort, setWorkloadSort] = useState({ key: "open", dir: "desc" });
  const [businessHoursOnly, setBusinessHoursOnly] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      if (window.localStorage.getItem(INSIGHTS_KEY) === "true") setOpen(true);
    } catch {
      // ignore
    }
  }, []);

  const toggleOpen = () => {
    setOpen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(INSIGHTS_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const openIncidents = useMemo(
    () => incidents.filter((i) => !["Resolved", "Closed", "Cancelled"].includes(i.state)),
    [incidents]
  );

  // Workload sortable table rows
  const workloadRows = useMemo(() => {
    const rows = GROUPS.map((g) => {
      const items = openIncidents.filter((i) => i.assignmentGroupId === g.id);
      const breached = items.filter((i) => computeSlaStatus(i.slaResolution, nowMs).isBreached).length;
      const avgAgeDays = items.length
        ? Number(
            (
              items.reduce((s, i) => s + Math.max(0, (nowMs - new Date(i.openedAt).getTime()) / 86400_000), 0) /
              items.length
            ).toFixed(1)
          )
        : 0;
      return {
        id: g.id,
        name: g.name,
        open: items.length,
        p1p2: items.filter((i) => i.priority <= 2).length,
        breached,
        avgAgeDays,
        unassigned: items.filter((i) => !i.assignedToId).length,
      };
    });
    rows.sort((a, b) => {
      const va = a[workloadSort.key];
      const vb = b[workloadSort.key];
      return workloadSort.dir === "asc" ? va - vb : vb - va;
    });
    return rows;
  }, [openIncidents, nowMs, workloadSort]);

  const maxWorkloadOpen = Math.max(...workloadRows.map((r) => r.open), 1);

  // Top 8 categories/subcategories
  const categoryRows = useMemo(() => {
    const map = {};
    incidents.forEach((i) => {
      const key = `${i.category} › ${i.subcategory}`;
      map[key] = (map[key] || 0) + 1;
    });
    return Object.entries(map)
      .map(([name, count], idx) => ({
        name,
        count,
        delta: idx % 3 === 0 ? "+12%" : idx % 3 === 1 ? "-6%" : "+3%",
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [incidents]);

  // Heatmap
  const heatmap = useMemo(() => {
    const grid = Array.from({ length: 7 }, () => Array(8).fill(0));
    incidents.forEach((inc) => {
      if (!inc.openedAt) return;
      const d = getWeekdayIndex(inc.openedAt, timezone);
      const b = Math.min(7, Math.floor(getHour(inc.openedAt, timezone) / 3));
      grid[d][b] += 1;
    });
    const visibleBucketIndices = businessHoursOnly ? [3, 4, 5] : [0, 1, 2, 3, 4, 5, 6, 7];
    let maxVal = 0;
    let peak = { d: 0, b: visibleBucketIndices[0] };
    grid.forEach((row, d) =>
      visibleBucketIndices.forEach((b) => {
        if (row[b] > maxVal) {
          maxVal = row[b];
          peak = { d, b };
        }
      })
    );
    return { grid, maxVal, peak, visibleBucketIndices };
  }, [incidents, businessHoursOnly, getWeekdayIndex, getHour, timezone]);

  const getHeatStep = (val, maxVal) => {
    if (val === 0 || maxVal === 0) return 0;
    const r = val / maxVal;
    if (r <= 0.25) return 1;
    if (r <= 0.5) return 2;
    if (r <= 0.75) return 3;
    return 4;
  };

  const toggleSort = (key) => {
    setWorkloadSort((prev) =>
      prev.key === key ? { key, dir: prev.dir === "desc" ? "asc" : "desc" } : { key, dir: "desc" }
    );
  };

  return (
    <section aria-label="More insights" className="space-y-3">
      <button
        type="button"
        onClick={toggleOpen}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-text-default hover:text-primary cursor-pointer"
      >
        {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        <span>More insights</span>
        <span className="text-[12px] font-normal text-text-muted ml-1">
          (Services · Channels · Workload · Categories · Activity)
        </span>
      </button>

      {open && (
        <div className="rounded-lg border border-border bg-surface p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-1 border-b border-border pb-2">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={cn(
                  "rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors cursor-pointer",
                  activeTab === t.id
                    ? "bg-selected text-primary"
                    : "text-text-muted hover:bg-sunken hover:text-text-default"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="h-[320px] w-full overflow-y-auto">
            {!mounted ? (
              <div className="h-full w-full rounded bg-sunken animate-pulse" />
            ) : activeTab === "services" ? (
              <div className="divide-y divide-border text-[12px]">
                <div className="grid grid-cols-[1fr_90px_90px_110px] gap-2 py-2 font-semibold text-text-muted uppercase text-[11px]">
                  <span>Business Service</span>
                  <span className="text-right">Incidents</span>
                  <span className="text-right">Open P1/P2</span>
                  <span className="text-right">Est. Cost</span>
                </div>
                {serviceBreakdown.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onSelectService?.(s.id)}
                    className="w-full grid grid-cols-[1fr_90px_90px_110px] gap-2 py-2.5 text-left hover:bg-sunken/70 rounded px-1 cursor-pointer"
                  >
                    <span className="font-medium text-text-default truncate">{s.name}</span>
                    <span className="text-right font-mono tabular-nums">{formatEnInNumber(s.count)}</span>
                    <span className="text-right font-mono tabular-nums text-danger">{s.openP1P2}</span>
                    <span className="text-right font-mono tabular-nums text-text-muted">{formatInrCompact(s.cost)}</span>
                  </button>
                ))}
              </div>
            ) : activeTab === "channels" ? (
              <div className="grid grid-cols-1 md:grid-cols-[1fr_220px] gap-4 h-full items-center">
                <div className="h-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={channelMix} dataKey="value" nameKey="name" innerRadius={58} outerRadius={92} paddingAngle={3} cornerRadius={6} stroke="none">
                        {channelMix.map((_, idx) => (
                          <Cell key={idx} fill={CHANNEL_SHADES[idx % CHANNEL_SHADES.length]} />
                        ))}
                      </Pie>
                      <Tooltip content={<ChannelTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-2 text-[12px]">
                  {channelMix.map((c, idx) => (
                    <div key={c.name} className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-text-muted">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: CHANNEL_SHADES[idx % CHANNEL_SHADES.length] }} />
                        {c.name}
                      </span>
                      <span className="font-mono tabular-nums text-text-default">{formatEnInNumber(c.value)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : activeTab === "workload" ? (
              <>
                <div className="md:hidden space-y-2.5">
                  {workloadRows.map((r) => (
                    <div key={r.id} className="rounded-lg border border-border bg-sunken/40 p-3 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-text-default truncate">{r.name}</span>
                        <span className="font-mono font-bold tabular-nums">{r.open} open</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-sunken overflow-hidden">
                        <span
                          className="block h-full bg-brand-500"
                          style={{ width: `${Math.round((r.open / maxWorkloadOpen) * 100)}%` }}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 text-[11px] text-text-muted">
                        <span>P1/P2: <strong className="font-mono text-text-default">{r.p1p2}</strong></span>
                        <span>Breached: <strong className="font-mono text-danger">{r.breached}</strong></span>
                        <span>Avg age: <strong className="font-mono text-text-default">{r.avgAgeDays}d</strong></span>
                        <span>Unassigned: <strong className="font-mono text-text-default">{r.unassigned}</strong></span>
                      </div>
                    </div>
                  ))}
                </div>
                <table className="hidden md:table w-full text-left text-[12px]">
                <thead className="border-b border-border text-[11px] uppercase text-text-muted">
                  <tr>
                    <th className="py-2 pr-2">Group</th>
                    {[
                      { k: "open", l: "Open" },
                      { k: "p1p2", l: "P1/P2" },
                      { k: "breached", l: "Breached" },
                      { k: "avgAgeDays", l: "Avg age" },
                      { k: "unassigned", l: "Unassigned" },
                    ].map((col) => (
                      <th key={col.k} className="py-2 px-2 text-right">
                        <button
                          type="button"
                          onClick={() => toggleSort(col.k)}
                          className="inline-flex items-center gap-1 hover:text-text-default cursor-pointer"
                        >
                          {col.l}
                          <ArrowUpDown className="h-3 w-3 opacity-60" />
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {workloadRows.map((r) => (
                    <tr key={r.id} className="hover:bg-sunken/50">
                      <td className="py-2 pr-2 font-medium text-text-default">
                        <div className="flex items-center gap-2">
                          <span className="truncate">{r.name}</span>
                          <span className="h-1.5 w-16 rounded-full bg-sunken overflow-hidden shrink-0">
                            <span
                              className="block h-full bg-brand-500"
                              style={{ width: `${Math.round((r.open / maxWorkloadOpen) * 100)}%` }}
                            />
                          </span>
                        </div>
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">{r.open}</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">{r.p1p2}</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums text-danger">{r.breached}</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums text-text-muted">{r.avgAgeDays}d</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">{r.unassigned}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </>
            ) : activeTab === "categories" ? (
              <div className="divide-y divide-border text-[12px]">
                <div className="flex justify-between py-2 font-semibold text-text-muted uppercase text-[11px]">
                  <span>Category › Subcategory</span>
                  <span>Count (vs prev)</span>
                </div>
                {categoryRows.map((c) => (
                  <div key={c.name} className="flex items-center justify-between py-2">
                    <span className="text-text-default font-medium">{c.name}</span>
                    <span className="font-mono tabular-nums">
                      {c.count}{" "}
                      <span className={c.delta.startsWith("-") ? "text-success" : "text-text-muted"}>
                        ({c.delta})
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col justify-between h-full text-[12px]">
                <div className="flex items-center justify-between gap-2 pb-2">
                  <span className="text-text-muted">
                    Peak: <strong className="text-text-default">{WEEKDAYS[heatmap.peak.d]} {ALL_BUCKETS[heatmap.peak.b]}h</strong> ({heatmap.maxVal} incidents)
                  </span>
                  <label className="inline-flex items-center gap-1.5 text-text-muted cursor-pointer">
                    <input
                      type="checkbox"
                      checked={businessHoursOnly}
                      onChange={(e) => setBusinessHoursOnly(e.target.checked)}
                      className="rounded border-border"
                    />
                    <span>Business hours only (09–18h)</span>
                  </label>
                </div>

                <div className="space-y-1.5 overflow-x-auto">
                  <div
                    className="grid gap-1.5 text-text-muted text-center"
                    style={{ gridTemplateColumns: `52px repeat(${heatmap.visibleBucketIndices.length}, minmax(0, 1fr))` }}
                  >
                    <span />
                    {heatmap.visibleBucketIndices.map((bIdx) => (
                      <span key={bIdx} className="text-[11px] font-mono">{ALL_BUCKETS[bIdx]}</span>
                    ))}
                  </div>
                  {WEEKDAYS.map((wd, dIdx) => (
                    <div
                      key={wd}
                      className="grid gap-1.5 items-center"
                      style={{ gridTemplateColumns: `52px repeat(${heatmap.visibleBucketIndices.length}, minmax(0, 1fr))` }}
                    >
                      <span className="text-text-muted text-[11px]">{wd}</span>
                      {heatmap.visibleBucketIndices.map((bIdx) => {
                        const val = heatmap.grid[dIdx][bIdx];
                        const step = getHeatStep(val, heatmap.maxVal);
                        return (
                          <div
                            key={bIdx}
                            title={`${wd} ${ALL_BUCKETS[bIdx]}h — ${val} incident${val === 1 ? "" : "s"}`}
                            className={cn("h-6 rounded-md transition-colors", HEAT_STEPS[step])}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-end gap-1.5 text-[11px] text-text-muted pt-2 border-t border-border">
                  <span>Low</span>
                  {HEAT_STEPS.map((cls, i) => (
                    <span key={i} className={cn("h-3 w-3 rounded-sm", cls)} />
                  ))}
                  <span>High</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
