"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BLUE_ACCENT, SLATE_LINE, formatEnInNumber } from "./dashboardUtils";
import { useTimezone } from "@/components/providers/TimezoneProvider";
import { cn } from "@/utils";

const CHART_WINDOWS = [7, 14, 30];

function TrendTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  return (
    <div className="rounded-md border border-border bg-[var(--overlay)] px-3 py-2 text-xs shadow-dropdown space-y-1">
      <div className="font-semibold text-text-default">{label}</div>
      {row?.majorNote && (
        <div className="text-[11px] font-medium text-danger">{row.majorNote}</div>
      )}
      {payload.map((entry) => (
        <div key={entry.dataKey} className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-text-muted">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} />
            {entry.name}
          </span>
          <span className="font-mono font-medium tabular-nums text-text-default">
            {formatEnInNumber(entry.value)}
          </span>
        </div>
      ))}
    </div>
  );
}

/**
 * Full-width TrendChart with Daily / Weekly toggle and 7D / 14D / 30D pills.
 * Chart window is always clamped to global `maxDays` so it never conflicts with Date Range.
 * All buckets are calculated directly from `incidents` timestamps — no hardcoded multipliers.
 */
export function TrendChart({
  incidents = [],
  prevWindowIncidents = [],
  majorIncidents = [],
  maxDays = 90,
  nowMs,
  loading = false,
  onResetFilters,
}) {
  const { formatDateKey, formatShortDayLabel, timezone } = useTimezone();
  const [mounted, setMounted] = useState(false);
  const [granularity, setGranularity] = useState("daily");
  const [chartDays, setChartDays] = useState(() => Math.min(14, maxDays));
  const [comparePrev, setComparePrev] = useState(false);

  useEffect(() => setMounted(true), []);

  // Clamp chartDays whenever global Date Range shrinks below the selected pill
  const effectiveDays = Math.min(chartDays, maxDays);

  const data = useMemo(() => {
    const safeNow = nowMs || Date.now();
    if (granularity === "daily") {
      const buckets = [];
      for (let d = effectiveDays - 1; d >= 0; d--) {
        const dayStart = new Date(safeNow - d * 86400_000);
        const dayIso = formatDateKey(dayStart, timezone);
        const label = formatShortDayLabel(dayStart, timezone);
        const created = incidents.filter((i) => i.openedAt && formatDateKey(i.openedAt, timezone) === dayIso).length;
        const resolved = incidents.filter((i) => i.resolvedAt && formatDateKey(i.resolvedAt, timezone) === dayIso).length;

        const prevDayIso = formatDateKey(new Date(safeNow - (d + effectiveDays) * 86400_000), timezone);
        const prevCreated = prevWindowIncidents.filter((i) => i.openedAt && formatDateKey(i.openedAt, timezone) === prevDayIso).length;

        const majorOnDay = majorIncidents.find((m) => m.openedAt && formatDateKey(m.openedAt, timezone) === dayIso);

        buckets.push({
          day: label,
          Created: created,
          Resolved: resolved,
          PrevCreated: prevCreated,
          majorNote: majorOnDay ? `Major: ${majorOnDay.id} — ${majorOnDay.shortDescription}` : null,
        });
      }
      return buckets;
    }

    // Weekly buckets covering `effectiveDays`
    const weekCount = Math.max(1, Math.ceil(effectiveDays / 7));
    const buckets = [];
    for (let w = weekCount - 1; w >= 0; w--) {
      const endMs = safeNow - w * 7 * 86400_000;
      const startMs = endMs - 7 * 86400_000;
      const label = w === 0 ? "This Wk" : `Wk -${w}`;
      const created = incidents.filter((i) => {
        const t = new Date(i.openedAt).getTime();
        return t >= startMs && t < endMs;
      }).length;
      const resolved = incidents.filter((i) => {
        if (!i.resolvedAt) return false;
        const t = new Date(i.resolvedAt).getTime();
        return t >= startMs && t < endMs;
      }).length;

      const prevEnd = endMs - weekCount * 7 * 86400_000;
      const prevStart = prevEnd - 7 * 86400_000;
      const prevCreated = prevWindowIncidents.filter((i) => {
        const t = new Date(i.openedAt).getTime();
        return t >= prevStart && t < prevEnd;
      }).length;

      buckets.push({ day: label, Created: created, Resolved: resolved, PrevCreated: prevCreated, majorNote: null });
    }
    return buckets;
  }, [incidents, prevWindowIncidents, majorIncidents, granularity, effectiveDays, nowMs, formatDateKey, formatShortDayLabel, timezone]);

  const totalCreated = data.reduce((s, d) => s + d.Created, 0);
  const totalResolved = data.reduce((s, d) => s + d.Resolved, 0);
  const net = totalCreated - totalResolved;
  const hasData = totalCreated > 0 || totalResolved > 0;
  const majorDay = data.find((d) => Boolean(d.majorNote))?.day || null;

  return (
    <section
      aria-label="Incidents created vs resolved"
      className="h-[340px] rounded-card border border-border bg-surface p-5 shadow-card flex flex-col"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div>
          <h3 className="text-[14px] font-semibold text-text-default">
            Incidents Created vs Resolved ({effectiveDays}D window)
          </h3>
          <p className="text-[11px] text-text-muted tabular-nums">
            Created: <strong className="text-text-default">{formatEnInNumber(totalCreated)}</strong> ·
            Resolved: <strong className="text-text-default">{formatEnInNumber(totalResolved)}</strong> ·
            Net:{" "}
            <strong className={net > 0 ? "text-danger" : "text-success"}>
              {net > 0 ? `+${net}` : net}
            </strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <label className="inline-flex items-center gap-1 text-text-muted cursor-pointer">
            <input
              type="checkbox"
              checked={comparePrev}
              onChange={(e) => setComparePrev(e.target.checked)}
              className="rounded border-border"
            />
            <span>Compare prev</span>
          </label>

          {/* Chart window pills limited to global Date Range */}
          <div className="inline-flex rounded-md border border-border bg-sunken p-0.5">
            {CHART_WINDOWS.map((d) => {
              const disabled = d > maxDays;
              const active = effectiveDays === d;
              return (
                <button
                  key={d}
                  type="button"
                  disabled={disabled}
                  title={disabled ? `Limited to selected global range (${maxDays}D)` : `Show last ${d} days`}
                  onClick={() => setChartDays(d)}
                  className={cn(
                    "rounded px-2 py-0.5 font-mono font-medium transition-colors",
                    disabled
                      ? "opacity-40 cursor-not-allowed text-text-muted"
                      : active
                      ? "bg-surface text-text-default cursor-pointer"
                      : "text-text-muted hover:text-text-default cursor-pointer"
                  )}
                >
                  {d}D
                </button>
              );
            })}
          </div>

          <div className="inline-flex rounded-md border border-border bg-sunken p-0.5">
            {["daily", "weekly"].map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGranularity(g)}
                className={cn(
                  "rounded px-2 py-0.5 capitalize font-medium cursor-pointer",
                  granularity === g ? "bg-surface text-text-default" : "text-text-muted hover:text-text-default"
                )}
              >
                {g}
              </button>
            ))}
          </div>
        </div>
      </div>

      <p className="sr-only">
        {granularity} trend chart over {effectiveDays} days: {totalCreated} created, {totalResolved} resolved, net change {net}.
      </p>

      <div className="flex-1 min-h-0">
        {loading || !mounted ? (
          <div className="h-full w-full rounded bg-sunken animate-pulse" />
        ) : !hasData ? (
          <div className="h-full flex flex-col items-center justify-center text-center border border-dashed border-border rounded-md">
            <p className="text-[12px] text-text-muted">No incidents match the selected filters in this window</p>
            {onResetFilters && (
              <Button size="xs" variant="secondary" className="mt-2" onClick={onResetFilters}>
                <RotateCcw className="h-3 w-3" /> Reset filters
              </Button>
            )}
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="day"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: "var(--text-muted)" }}
              />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: "var(--text-muted)" }}
              />
              <Tooltip content={<TrendTooltip />} />
              {majorDay && (
                <ReferenceLine
                  x={majorDay}
                  stroke="#DC2626"
                  strokeDasharray="2 2"
                  label={{ value: "MI", position: "top", fill: "#DC2626", fontSize: 10 }}
                />
              )}
              {comparePrev && (
                <Line
                  type="monotone"
                  dataKey="PrevCreated"
                  name="Prev period"
                  stroke="var(--text-muted)"
                  strokeOpacity={0.5}
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  dot={false}
                />
              )}
              <Line
                type="monotone"
                dataKey="Created"
                stroke={BLUE_ACCENT}
                strokeWidth={2.25}
                dot={{ r: 3, fill: "var(--surface)", stroke: BLUE_ACCENT, strokeWidth: 2 }}
                activeDot={{ r: 4.5 }}
              />
              <Line
                type="monotone"
                dataKey="Resolved"
                stroke={SLATE_LINE}
                strokeWidth={2}
                dot={{ r: 2.5, fill: "var(--surface)", stroke: SLATE_LINE, strokeWidth: 1.5 }}
                activeDot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
