"use client";

import React, { useEffect, useState } from "react";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from "recharts";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PRIORITY_COLORS, formatEnInNumber } from "./dashboardUtils";
import { cn } from "@/utils";

/**
 * Clickable Priority Donut ("Open incidents by priority", P1–P5 separated)
 * with count, %, and avg age in legend.
 */
export function PriorityBreakdown({
  openIncidents = [],
  selectedPriority = null,
  onSelectPriority,
  nowMs = Date.now(),
  loading = false,
  onResetFilters,
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const total = openIncidents.length;

  const buildRow = (prio, name, key, color) => {
    const items = openIncidents.filter((i) => i.priority === prio);
    const avgDays = items.length
      ? (
          items.reduce((s, i) => s + Math.max(0, (nowMs - new Date(i.openedAt).getTime()) / 86400_000), 0) /
          items.length
        ).toFixed(1)
      : "0.0";
    const pct = total ? Math.round((items.length / total) * 100) : 0;
    return { prio, name, key, value: items.length, pct, avgDays, color };
  };

  const data = [
    buildRow(1, "P1 Critical", "P1", PRIORITY_COLORS.P1),
    buildRow(2, "P2 High", "P2", PRIORITY_COLORS.P2),
    buildRow(3, "P3 Moderate", "P3", PRIORITY_COLORS.P3),
    buildRow(4, "P4 Low", "P4", PRIORITY_COLORS.P4),
    buildRow(5, "P5 Planning", "P5", PRIORITY_COLORS.P5),
  ];

  const handleToggle = (prio) => {
    if (!onSelectPriority) return;
    onSelectPriority(selectedPriority === prio ? null : prio);
  };

  return (
    <section
      aria-label="Open incidents by priority"
      className="h-full min-h-[320px] rounded-card border border-border bg-surface p-5 shadow-card flex flex-col"
    >
      <div className="flex items-center justify-between mb-2">
        <div>
          <h3 className="text-[14px] font-semibold text-text-default">Open Incidents by Priority</h3>
          <p className="text-[12px] text-text-muted">P1–P5 · Click a slice to filter</p>
        </div>
        {selectedPriority && (
          <button
            type="button"
            onClick={() => onSelectPriority?.(null)}
            className="text-[11px] text-primary hover:underline cursor-pointer"
          >
            Clear P{selectedPriority}
          </button>
        )}
      </div>

      <p className="sr-only">
        Open incidents breakdown: {data.map((d) => `${d.name} ${d.value} (${d.pct}%)`).join(", ")}.
      </p>

      <div className="flex-1 min-h-0 flex flex-col">
        {loading || !mounted ? (
          <div className="h-full w-full rounded bg-sunken animate-pulse" />
        ) : total === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center border border-dashed border-border rounded-md">
            <p className="text-[12px] text-text-muted">No incidents match the selected filters</p>
            {onResetFilters && (
              <Button size="xs" variant="secondary" className="mt-2" onClick={onResetFilters}>
                <RotateCcw className="h-3 w-3" /> Reset filters
              </Button>
            )}
          </div>
        ) : (
          <>
            <div className="relative flex-1 min-h-[160px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={48}
                    outerRadius={74}
                    paddingAngle={2}
                    stroke="none"
                    className="cursor-pointer"
                    onClick={(entry) => entry?.prio && handleToggle(entry.prio)}
                  >
                    {data.map((d) => (
                      <Cell
                        key={d.key}
                        fill={d.color}
                        opacity={selectedPriority && selectedPriority !== d.prio ? 0.3 : 1}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: "var(--overlay)",
                      border: "1px solid var(--border)",
                      borderRadius: "6px",
                      fontSize: 12,
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[22px] font-bold font-mono tabular-nums text-text-default leading-none">
                  {formatEnInNumber(total)}
                </span>
                <span className="text-[11px] text-text-muted mt-0.5">Open</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-1 pt-2.5 border-t border-border text-[11px]">
              {data.map((d) => {
                const active = selectedPriority === d.prio;
                return (
                  <button
                    key={d.key}
                    type="button"
                    onClick={() => handleToggle(d.prio)}
                    className={cn(
                      "flex items-center justify-between gap-1 rounded px-1.5 py-0.5 text-left hover:bg-sunken cursor-pointer",
                      active && "bg-selected ring-1 ring-primary/40"
                    )}
                  >
                    <span className="inline-flex items-center gap-1.5 text-text-muted truncate">
                      <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                      <span className="truncate font-semibold">{d.key}</span>
                    </span>
                    <span className="font-mono tabular-nums text-text-default shrink-0">
                      {d.value} ({d.pct}%) · {d.avgDays}d
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
