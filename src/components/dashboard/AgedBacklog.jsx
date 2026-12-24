"use client";

import React, { useMemo, useState } from "react";
import { computeSlaStatus } from "@/lib/rules/slaEngine";
import { SLA_BUCKET_COLORS, formatEnInNumber } from "./dashboardUtils";
import { cn } from "@/utils";

const AGE_BUCKETS = [
  { id: "0-5", label: "0–5 days", min: 0, max: 5 },
  { id: "6-15", label: "6–15 days", min: 5, max: 15 },
  { id: "16-30", label: "16–30 days", min: 15, max: 30 },
  { id: ">30", label: "> 30 days", min: 30, max: Infinity },
];

const SLA_SEGMENTS = [
  { key: "breached", label: "Breached", color: SLA_BUCKET_COLORS.breached },
  { key: "approaching", label: "Approaching", color: SLA_BUCKET_COLORS.approaching },
  { key: "ongoing", label: "Ongoing", color: SLA_BUCKET_COLORS.ongoing },
  { key: "paused", label: "Paused", color: SLA_BUCKET_COLORS.paused },
];

function classifySlaBucket(sla, nowMs) {
  const info = computeSlaStatus(sla, nowMs);
  if (info.status === "paused") return "paused";
  if (info.isBreached) return "breached";
  if (info.isAtRisk) return "approaching";
  return "ongoing";
}

/**
 * Promoted Aged Backlog horizontal stacked bars (0-5, 6-15, 16-30, >30 days)
 * split by SLA status (breached, approaching, ongoing, paused).
 */
export function AgedBacklog({
  openIncidents = [],
  nowMs,
  selectedAgeFilter = null,
  onSelectSegment,
  loading = false,
}) {
  const [hovered, setHovered] = useState(null);

  const rows = useMemo(() => {
    return AGE_BUCKETS.map((bucket) => {
      const counts = { breached: 0, approaching: 0, ongoing: 0, paused: 0 };
      let total = 0;

      openIncidents.forEach((inc) => {
        const ageDays = Math.max(0, (nowMs - new Date(inc.openedAt).getTime()) / 86400_000);
        if (ageDays >= bucket.min && ageDays < bucket.max) {
          const slaKey = classifySlaBucket(inc.slaResolution, nowMs);
          counts[slaKey] += 1;
          total += 1;
        }
      });

      return { ...bucket, counts, total };
    });
  }, [openIncidents, nowMs]);

  const maxRowTotal = Math.max(...rows.map((r) => r.total), 1);

  return (
    <section
      aria-label="Aged backlog by SLA status"
      className="zen-dash-card h-full min-h-[320px] rounded-card border border-border p-5 shadow-card flex flex-col gap-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[14px] font-semibold text-text-default">Aged backlog</h2>
          <p className="text-[12px] text-text-muted">
            Open incidents by age bucket and SLA status · Click a segment to filter
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-text-muted">
          {SLA_SEGMENTS.map((seg) => (
            <span key={seg.key} className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ backgroundColor: seg.color }} />
              <span>{seg.label}</span>
            </span>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex-1 flex flex-col justify-between gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-7 rounded bg-sunken animate-pulse" />
          ))}
        </div>
      ) : openIncidents.length === 0 ? (
        <div className="py-8 text-center text-[12px] text-text-muted border border-dashed border-border rounded-md">
          No open backlog incidents match the selected filters.
        </div>
      ) : (
        <div className="flex-1 flex flex-col justify-between gap-3">
          {rows.map((row) => {
            const barWidthPct = row.total > 0 ? Math.max(8, Math.round((row.total / maxRowTotal) * 100)) : 0;
            return (
              <div key={row.id} className="grid grid-cols-[90px_1fr_48px] items-center gap-3 text-[12px]">
                <span className="font-medium text-text-default">{row.label}</span>

                <div className="relative h-6 rounded-md bg-sunken overflow-visible flex items-center">
                  {row.total > 0 && (
                    <div
                      className="zen-bar-animated h-full flex gap-[2px]"
                      style={{ width: `${barWidthPct}%` }}
                    >
                      {SLA_SEGMENTS.map((seg) => {
                        const count = row.counts[seg.key];
                        if (!count) return null;
                        const segPct = Math.round((count / row.total) * 100);
                        const isSelected =
                          selectedAgeFilter?.bucket === row.id &&
                          selectedAgeFilter?.slaStatus === seg.key;
                        const isHoveredSeg =
                          hovered?.bucket === row.label && hovered?.seg === seg.label;
                        const dimByHover = hovered && !isHoveredSeg;

                        return (
                          <button
                            key={seg.key}
                            type="button"
                            aria-label={`${row.label}, ${seg.label}: ${count} incidents (${segPct}%)`}
                            onMouseEnter={() => setHovered({ bucket: row.label, seg: seg.label, count, pct: segPct })}
                            onMouseLeave={() => setHovered(null)}
                            onClick={() =>
                              onSelectSegment?.(
                                isSelected ? null : { bucket: row.id, slaStatus: seg.key }
                              )
                            }
                            style={{
                              width: `${(count / row.total) * 100}%`,
                              backgroundColor: seg.color,
                            }}
                            className={cn(
                              "h-full rounded-[4px] cursor-pointer transition-all duration-150",
                              (selectedAgeFilter && !isSelected) || dimByHover
                                ? "opacity-30"
                                : "opacity-100",
                              isHoveredSeg && "brightness-110 scale-y-[1.08]",
                              isSelected && "ring-2 ring-inset ring-white"
                            )}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>

                <span className="text-right font-mono tabular-nums text-text-muted">
                  {formatEnInNumber(row.total)}
                </span>
              </div>
            );
          })}

          {hovered && (
            <div className="text-[11px] text-text-muted font-mono tabular-nums">
              {hovered.bucket} · {hovered.seg}: <strong className="text-text-default">{hovered.count}</strong> ({hovered.pct}%)
            </div>
          )}
        </div>
      )}
    </section>
  );
}
