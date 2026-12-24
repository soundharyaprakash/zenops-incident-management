"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatEnInNumber } from "./dashboardUtils";
import { useTimezone } from "@/components/providers/TimezoneProvider";
import { cn } from "@/utils";

const CHART_WINDOWS = [7, 14, 30];

const FALLING_BEHIND_FILL = "rgba(225, 29, 72, 0.16)";
const CATCHING_UP_FILL = "rgba(15, 169, 143, 0.16)";

function formatDeltaBadge(curr, prev, { invert = false, suffix = "" } = {}) {
  if (prev === null || prev === undefined) return null;
  const diff = curr - prev;
  if (diff === 0) return { text: `0${suffix} vs prev`, tone: "neutral" };
  const sign = diff > 0 ? "+" : "";
  const isGood = invert ? diff < 0 : diff > 0;
  return {
    text: `${sign}${Number.isInteger(diff) ? diff : diff.toFixed(1)}${suffix} vs prev`,
    tone: isGood ? "good" : "bad",
  };
}

function TrendTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;
  const net = row.Created - row.Resolved;
  return (
    <div className="rounded-md border border-border bg-[var(--overlay)] px-3 py-2.5 text-xs shadow-dropdown space-y-1.5 min-w-[190px]">
      <div className="flex items-center justify-between gap-3">
        <span className="font-semibold text-text-default">
          {row.day}
          {row.isToday && (
            <span className="ml-1.5 font-normal text-[10px] text-text-muted">(partial)</span>
          )}
        </span>
        {row.dayIso && (
          <span className="text-[10px] font-mono text-text-muted">{row.dayIso}</span>
        )}
      </div>

      {row.majorIncidents?.length > 0 && (
        <div className="rounded border border-danger-border/60 bg-danger-bg/50 px-2 py-1 text-[11px] space-y-0.5">
          {row.majorIncidents.map((m) => (
            <div key={m.id} className="text-danger font-medium leading-snug">
              <span className="font-mono font-semibold">{m.id}</span> · {m.shortDescription}
            </div>
          ))}
        </div>
      )}

      <div className="space-y-1 pt-0.5">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-text-muted">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--zen-created)" }} />
            Created
          </span>
          <span className="font-mono font-semibold tabular-nums text-text-default">
            {formatEnInNumber(row.Created)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-text-muted">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--zen-resolved)" }} />
            Resolved
          </span>
          <span className="font-mono font-semibold tabular-nums text-text-default">
            {formatEnInNumber(row.Resolved)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 pt-1 border-t border-border/60">
          <span className="text-text-muted">Net change</span>
          <span
            className={cn(
              "font-mono font-semibold tabular-nums",
              net > 0 ? "text-danger" : net < 0 ? "text-success" : "text-text-default"
            )}
          >
            {net > 0 ? `+${net}` : net}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-text-muted">Open backlog</span>
          <span className="font-mono tabular-nums text-text-default">
            {formatEnInNumber(row.openBacklog)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-text-muted">P1/P2 created</span>
          <span className="font-mono tabular-nums text-text-default">
            {formatEnInNumber(row.p1p2Created)}
          </span>
        </div>
      </div>

      {row.dayIso && (
        <div className="pt-1 border-t border-border/50 text-[10px] text-primary">
          Click point to view queue for {row.dayIso} →
        </div>
      )}
    </div>
  );
}

/**
 * Compute horizontal linearGradient stops splitting the gap cleanly wherever
 * Created and Resolved cross (soft red: Created > Resolved, soft teal: Resolved > Created).
 */
function buildGapGradientStops(data) {
  if (!data || data.length < 2) {
    const diff = (data?.[0]?.Created || 0) - (data?.[0]?.Resolved || 0);
    const color = diff >= 0 ? FALLING_BEHIND_FILL : CATCHING_UP_FILL;
    return [
      { offset: "0%", color },
      { offset: "100%", color },
    ];
  }

  const stops = [];
  const lastIdx = data.length - 1;
  const colorForDiff = (d) => (d >= 0 ? FALLING_BEHIND_FILL : CATCHING_UP_FILL);

  for (let i = 0; i < lastIdx; i++) {
    const d1 = data[i].Created - data[i].Resolved;
    const d2 = data[i + 1].Created - data[i + 1].Resolved;
    const x1 = (i / lastIdx) * 100;
    const x2 = ((i + 1) / lastIdx) * 100;
    const c1 = colorForDiff(d1);
    const c2 = colorForDiff(d2);

    if (i === 0) {
      stops.push({ offset: `${x1.toFixed(2)}%`, color: c1 });
    }

    // Crossing detected: interpolate exact split offset
    if ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) {
      const t = Math.abs(d1) / (Math.abs(d1) + Math.abs(d2));
      const xc = x1 + (x2 - x1) * t;
      stops.push({ offset: `${xc.toFixed(2)}%`, color: c1 });
      stops.push({ offset: `${xc.toFixed(2)}%`, color: c2 });
    } else if (c1 !== c2) {
      stops.push({ offset: `${x2.toFixed(2)}%`, color: c1 });
      stops.push({ offset: `${x2.toFixed(2)}%`, color: c2 });
    }

    if (i === lastIdx - 1) {
      stops.push({ offset: `${x2.toFixed(2)}%`, color: c2 });
    }
  }
  return stops;
}

/**
 * Upgraded Enterprise Incident Trend Card.
 * Keeps monotone line/area chart, 7D/14D/30D, Daily/Weekly, Compare prev, brand colors,
 * and adds 4 stat tiles, computed insight line, split gap shading, today partial marker,
 * MI marker, rich tooltip, and click-to-open-queue-by-date.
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
  const router = useRouter();
  const { formatDateKey, formatShortDayLabel, timezone } = useTimezone();
  const [mounted, setMounted] = useState(false);
  const [granularity, setGranularity] = useState("daily");
  const [chartDays, setChartDays] = useState(() => Math.min(14, maxDays));
  const [comparePrev, setComparePrev] = useState(false);
  const [animateKey, setAnimateKey] = useState(0);
  const [isAnimating, setIsAnimating] = useState(true);

  const effectiveDays = Math.min(chartDays, maxDays);

  // Trigger draw animation on first mount & range/granularity change ONLY (never on 10s ticker)
  useEffect(() => {
    setMounted(true);
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setIsAnimating(false);
      return;
    }
    setIsAnimating(true);
    const t = setTimeout(() => setIsAnimating(false), 900);
    return () => clearTimeout(t);
  }, [effectiveDays, granularity]);

  const handleRangeChange = (d) => {
    setChartDays(d);
    setAnimateKey((k) => k + 1);
  };

  const handleGranularityChange = (g) => {
    setGranularity(g);
    setAnimateKey((k) => k + 1);
  };

  const { data, prevTotals, bestResolvedIdx } = useMemo(() => {
    const safeNow = nowMs || Date.now();
    const CLOSED = new Set(["Resolved", "Closed", "Cancelled"]);

    const countOpenAt = (endMs) =>
      incidents.filter((i) => {
        const openedMs = new Date(i.openedAt).getTime();
        if (!Number.isFinite(openedMs) || openedMs > endMs) return false;
        if (!CLOSED.has(i.state)) return true;
        const doneMs = i.resolvedAt
          ? new Date(i.resolvedAt).getTime()
          : i.closedAt
          ? new Date(i.closedAt).getTime()
          : NaN;
        return Number.isFinite(doneMs) && doneMs > endMs;
      }).length;

    let buckets = [];
    if (granularity === "daily") {
      for (let d = effectiveDays - 1; d >= 0; d--) {
        const dayStart = new Date(safeNow - d * 86400_000);
        const dayIso = formatDateKey(dayStart, timezone);
        const label = d === 0 ? "Today" : formatShortDayLabel(dayStart, timezone);
        const endOfDayMs = d === 0 ? safeNow : dayStart.getTime() + 86400_000;

        const createdItems = incidents.filter((i) => i.openedAt && formatDateKey(i.openedAt, timezone) === dayIso);
        const created = createdItems.length;
        const p1p2Created = createdItems.filter((i) => i.priority <= 2).length;
        const resolved = incidents.filter((i) => i.resolvedAt && formatDateKey(i.resolvedAt, timezone) === dayIso).length;

        const prevDayIso = formatDateKey(new Date(safeNow - (d + effectiveDays) * 86400_000), timezone);
        const prevCreated = prevWindowIncidents.filter((i) => i.openedAt && formatDateKey(i.openedAt, timezone) === prevDayIso).length;
        const majorsOnDay = majorIncidents.filter((m) => m.openedAt && formatDateKey(m.openedAt, timezone) === dayIso);

        buckets.push({
          day: label,
          dayIso,
          Created: created,
          Resolved: resolved,
          PrevCreated: prevCreated,
          gapRange: [Math.min(created, resolved), Math.max(created, resolved)],
          p1p2Created,
          openBacklog: countOpenAt(endOfDayMs),
          isToday: d === 0,
          majorIncidents: majorsOnDay,
        });
      }
    } else {
      const weekCount = Math.max(1, Math.ceil(effectiveDays / 7));
      for (let w = weekCount - 1; w >= 0; w--) {
        const endMs = safeNow - w * 7 * 86400_000;
        const startMs = endMs - 7 * 86400_000;
        const label = w === 0 ? "This Wk" : `Wk -${w}`;
        const createdItems = incidents.filter((i) => {
          const t = new Date(i.openedAt).getTime();
          return t >= startMs && t < endMs;
        });
        const created = createdItems.length;
        const p1p2Created = createdItems.filter((i) => i.priority <= 2).length;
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
        const majorsInWk = majorIncidents.filter((m) => {
          const t = new Date(m.openedAt).getTime();
          return t >= startMs && t < endMs;
        });

        buckets.push({
          day: label,
          dayIso: formatDateKey(new Date(endMs), timezone),
          Created: created,
          Resolved: resolved,
          PrevCreated: prevCreated,
          gapRange: [Math.min(created, resolved), Math.max(created, resolved)],
          p1p2Created,
          openBacklog: countOpenAt(endMs),
          isToday: w === 0,
          majorIncidents: majorsInWk,
        });
      }
    }

    // Best resolved day index (only if > 0)
    let bestIdx = -1;
    let bestVal = 0;
    buckets.forEach((b, idx) => {
      if (b.Resolved > bestVal) {
        bestVal = b.Resolved;
        bestIdx = idx;
      }
    });

    // Previous window totals for stat-tile deltas
    const winStart = safeNow - effectiveDays * 86400_000;
    const prevStart = winStart - effectiveDays * 86400_000;
    const prevCreatedTot = prevWindowIncidents.filter((i) => {
      const t = new Date(i.openedAt).getTime();
      return t >= prevStart && t < winStart;
    }).length;
    const prevResolvedTot = prevWindowIncidents.filter((i) => {
      if (!i.resolvedAt) return false;
      const t = new Date(i.resolvedAt).getTime();
      return t >= prevStart && t < winStart;
    }).length;

    return {
      data: buckets,
      prevTotals: { created: prevCreatedTot, resolved: prevResolvedTot },
      bestResolvedIdx: bestIdx,
    };
  }, [incidents, prevWindowIncidents, majorIncidents, granularity, effectiveDays, nowMs, formatDateKey, formatShortDayLabel, timezone]);

  const totalCreated = data.reduce((s, d) => s + d.Created, 0);
  const totalResolved = data.reduce((s, d) => s + d.Resolved, 0);
  const net = totalCreated - totalResolved;
  const resRate = totalCreated > 0 ? Math.round((totalResolved / totalCreated) * 100) : 0;
  const prevResRate =
    prevTotals.created > 0 ? Math.round((prevTotals.resolved / prevTotals.created) * 100) : null;
  const prevNet = prevTotals.created - prevTotals.resolved;

  const hasData = totalCreated > 0 || totalResolved > 0;
  const gapStops = useMemo(() => buildGapGradientStops(data), [data]);
  const majorBucket = data.find((d) => d.majorIncidents?.length > 0) || null;

  const insightText = useMemo(() => {
    if (!hasData) return "No incidents created or resolved in this period.";
    if (net > 0) {
      const inTen = totalCreated > 0 ? Math.round((totalResolved / totalCreated) * 10) : 0;
      return `Backlog is growing: only ${inTen} in 10 new incidents were resolved in this period.`;
    }
    if (net < 0) {
      return `Backlog is shrinking: resolved exceeded new incidents by ${Math.abs(net)} in this period.`;
    }
    return "Backlog is flat: resolved kept pace with new incidents in this period.";
  }, [hasData, net, totalCreated, totalResolved]);

  const statTiles = [
    {
      label: "Created",
      value: formatEnInNumber(totalCreated),
      delta: formatDeltaBadge(totalCreated, prevTotals.created, { invert: true }),
      valueClass: "text-text-default",
    },
    {
      label: "Resolved",
      value: formatEnInNumber(totalResolved),
      delta: formatDeltaBadge(totalResolved, prevTotals.resolved, { invert: false }),
      valueClass: "text-text-default",
    },
    {
      label: "Resolution rate",
      value: totalCreated > 0 ? `${resRate}%` : "—",
      delta: prevResRate !== null && totalCreated > 0
        ? formatDeltaBadge(resRate, prevResRate, { invert: false, suffix: " pts" })
        : null,
      valueClass: "text-text-default",
    },
    {
      label: "Backlog change",
      value: net > 0 ? `+${net}` : String(net),
      delta: formatDeltaBadge(net, prevNet, { invert: true }),
      valueClass: net > 0 ? "text-danger" : net < 0 ? "text-success" : "text-text-default",
    },
  ];

  const handleChartClick = (state) => {
    const dayIso = state?.activePayload?.[0]?.payload?.dayIso;
    if (dayIso) {
      router.push(`/incidents?date=${encodeURIComponent(dayIso)}`);
    }
  };

  const renderCreatedDot = (props) => {
    const { cx, cy, index, payload } = props;
    if (cx == null || cy == null) return null;
    if (payload?.isToday) {
      return (
        <g key={`c-today-${index}`}>
          <circle cx={cx} cy={cy} r={4.5} fill="var(--zen-created)" stroke="var(--zen-card-surface)" strokeWidth={2} />
          <text
            x={cx - 4}
            y={cy - 10}
            textAnchor="end"
            fill="var(--text-muted)"
            fontSize={10}
            fontWeight={600}
          >
            {payload.Created} (partial)
          </text>
        </g>
      );
    }
    if (payload?.majorIncidents?.length > 0) {
      return (
        <circle
          key={`c-mi-${index}`}
          cx={cx}
          cy={cy}
          r={5}
          fill="var(--zen-p1)"
          stroke="var(--zen-card-surface)"
          strokeWidth={2}
        />
      );
    }
    return <circle key={`c-${index}`} cx={cx} cy={cy} r={2.2} fill="var(--zen-card-surface)" stroke="var(--zen-created)" strokeWidth={1.75} />;
  };

  const renderResolvedDot = (props) => {
    const { cx, cy, index, payload } = props;
    if (cx == null || cy == null) return null;
    if (index === bestResolvedIdx && !payload?.isToday) {
      return (
        <g key={`r-best-${index}`}>
          <circle cx={cx} cy={cy} r={4.5} fill="var(--zen-resolved)" stroke="var(--zen-card-surface)" strokeWidth={2} />
          <text
            x={cx}
            y={cy - 10}
            textAnchor="middle"
            fill="var(--text-default)"
            fontSize={10}
            fontWeight={600}
          >
            Best: {payload.Resolved}
          </text>
        </g>
      );
    }
    return <circle key={`r-${index}`} cx={cx} cy={cy} r={2} fill="var(--zen-card-surface)" stroke="var(--zen-resolved)" strokeWidth={1.5} />;
  };

  return (
    <section
      aria-label="Incidents created vs resolved"
      className="zen-dash-card rounded-card border border-border p-5 shadow-card flex flex-col gap-4"
    >
      {/* Header row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-[14px] font-semibold text-text-default">
            Incidents Created vs Resolved ({effectiveDays}D window)
          </h3>
          <p className="text-[12px] text-text-muted mt-0.5">{insightText}</p>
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
                  onClick={() => handleRangeChange(d)}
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
                onClick={() => handleGranularityChange(g)}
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

      {/* 4 Stat Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {statTiles.map((tile) => (
          <div
            key={tile.label}
            className="rounded-md border border-border/70 bg-sunken/40 px-3 py-2.5 flex flex-col gap-0.5"
          >
            <span className="text-[11px] font-medium text-text-muted">{tile.label}</span>
            <div className="flex items-baseline justify-between gap-2 flex-wrap">
              <span className={cn("font-mono text-lg font-bold tabular-nums", tile.valueClass)}>
                {tile.value}
              </span>
              {tile.delta && (
                <span
                  className={cn(
                    "text-[10px] font-medium tabular-nums",
                    tile.delta.tone === "good"
                      ? "text-success"
                      : tile.delta.tone === "bad"
                      ? "text-danger"
                      : "text-text-muted"
                  )}
                >
                  {tile.delta.text}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Legend (Created, Resolved, Falling behind, Catching up) */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-[2.5px] w-4 rounded-full" style={{ backgroundColor: "var(--zen-created)" }} />
          Created
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0 w-4 border-t-2 border-dashed" style={{ borderColor: "var(--zen-resolved)" }} />
          Resolved
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-3 rounded-[2px]" style={{ backgroundColor: CATCHING_UP_FILL, border: "1px solid var(--zen-resolved)" }} />
          Catching up
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-3 rounded-[2px]" style={{ backgroundColor: FALLING_BEHIND_FILL, border: "1px solid var(--zen-p1)" }} />
          Falling behind
        </span>
        {majorBucket && (
          <span className="inline-flex items-center gap-1.5 ml-auto">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: "var(--zen-p1)" }} />
            Major incident ({majorBucket.majorIncidents[0].id})
          </span>
        )}
      </div>

      {/* Main Chart (~320px tall) */}
      <div className="h-[320px] w-full min-w-0">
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
            <ComposedChart
              key={animateKey}
              data={data}
              onClick={handleChartClick}
              margin={{ top: 20, right: 28, left: 6, bottom: 4 }}
              className="cursor-pointer"
            >
              <defs>
                <linearGradient id="zenGapSplitGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  {gapStops.map((s, idx) => (
                    <stop key={idx} offset={s.offset} stopColor={s.color} />
                  ))}
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="day"
                axisLine={false}
                tickLine={false}
                padding={{ left: 10, right: 18 }}
                minTickGap={16}
                tick={{ fontSize: 11, fill: "var(--text-muted)" }}
              />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                label={{
                  value: "Incidents",
                  angle: -90,
                  position: "insideLeft",
                  offset: 4,
                  style: { fontSize: 11, fill: "var(--text-muted)", textAnchor: "middle" },
                }}
                tick={{ fontSize: 11, fill: "var(--text-muted)" }}
              />
              <Tooltip content={<TrendTooltip />} />

              {majorBucket && (
                <ReferenceLine
                  x={majorBucket.day}
                  stroke="var(--zen-p1)"
                  strokeDasharray="2 3"
                  strokeOpacity={0.55}
                />
              )}

              {/* Split-shaded gap between Created and Resolved */}
              <Area
                type="monotoneX"
                dataKey="gapRange"
                stroke="none"
                fill="url(#zenGapSplitGrad)"
                isAnimationActive={isAnimating}
                animationDuration={700}
                animationEasing="ease-out"
                tooltipType="none"
              />

              {comparePrev && (
                <Line
                  type="monotoneX"
                  dataKey="PrevCreated"
                  name="Prev period"
                  stroke="var(--text-muted)"
                  strokeOpacity={0.5}
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  dot={false}
                  isAnimationActive={isAnimating}
                  animationDuration={650}
                  animationEasing="ease-out"
                />
              )}

              {/* Created: Solid line */}
              <Line
                type="monotoneX"
                dataKey="Created"
                stroke="var(--zen-created)"
                strokeWidth={2.25}
                dot={renderCreatedDot}
                activeDot={{
                  r: 5,
                  fill: "var(--zen-created)",
                  stroke: "var(--zen-card-surface)",
                  strokeWidth: 2,
                  style: { filter: "drop-shadow(0 0 6px var(--zen-created))" },
                }}
                isAnimationActive={isAnimating}
                animationDuration={750}
                animationEasing="ease-out"
              />

              {/* Resolved: Dashed line */}
              <Line
                type="monotoneX"
                dataKey="Resolved"
                stroke="var(--zen-resolved)"
                strokeWidth={2}
                strokeDasharray="6 4"
                dot={renderResolvedDot}
                activeDot={{
                  r: 4.5,
                  fill: "var(--zen-resolved)",
                  stroke: "var(--zen-card-surface)",
                  strokeWidth: 2,
                  style: { filter: "drop-shadow(0 0 6px var(--zen-resolved))" },
                }}
                isAnimationActive={isAnimating}
                animationDuration={750}
                animationEasing="ease-out"
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
