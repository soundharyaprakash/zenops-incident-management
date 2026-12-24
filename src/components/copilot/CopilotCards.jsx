"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PriorityBadge } from "@/components/itsm/PriorityBadge";
import { StateBadge } from "@/components/itsm/StateBadge";
import { SlaTimer } from "@/components/itsm/SlaTimer";
import { useIncidentStore } from "@/store/useIncidentStore";
import { filterIncidentForRole } from "@/lib/rules/rbacRules";
import { getServiceMap } from "@/services/incident-service";

const SERVICE_MAP = getServiceMap();
import { ActionProposalCard } from "./ActionProposalCard";

const PRIO_COLORS = {
  1: "var(--zen-p1, #DC2626)",
  2: "var(--zen-p2, #F59E0B)",
  3: "var(--zen-p3, #1F6BFF)",
  4: "var(--zen-p4, #1F845A)",
};

function IncidentCard({ incidentId }) {
  const raw = useIncidentStore((s) => s.incidents.find((i) => i.id === incidentId) || null);
  const currentRole = useIncidentStore((s) => s.currentRole);
  const currentUserId = useIncidentStore((s) => s.currentUserId);
  const incident = useMemo(
    () => filterIncidentForRole(raw, currentRole, currentUserId),
    [raw, currentRole, currentUserId]
  );

  if (!incident) return null;
  const svc = SERVICE_MAP[incident.businessServiceId]?.name || "—";

  return (
    <Link
      href={incident.isMajor ? `/incidents/major/${incident.id}` : `/incidents/${incident.id}`}
      className="block rounded-xl bg-surface dark:bg-raised border border-border hover:border-primary/40 p-3 shadow-xs space-y-2 text-xs transition-colors"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-mono font-semibold text-primary">{incident.id}</span>
          <PriorityBadge priority={incident.priority} compact />
        </div>
        <StateBadge state={incident.state} variant="dot" />
      </div>
      <div className="font-medium text-text-default line-clamp-2 leading-snug">
        {incident.shortDescription}
      </div>
      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border/60">
        <span className="text-[11px] text-text-muted truncate">{svc}</span>
        <SlaTimer sla={incident.slaResolution} compact showBar={false} />
      </div>
    </Link>
  );
}

/** Reuses CMDB DQBarChart SVG layout for Open Incidents by Priority */
function PriorityBarChart({ card }) {
  const [activeBar, setActiveBar] = useState(null);
  const maxCount = Math.max(1, ...card.bars.map((b) => b.count));

  return (
    <div className="rounded-xl bg-surface dark:bg-raised border border-border p-3 shadow-xs space-y-2 text-xs">
      <div className="flex items-center justify-between gap-2">
        <p className="font-bold text-text-default text-xs truncate">{card.title}</p>
        <span className="font-mono text-[10.5px] font-semibold text-text-secondary shrink-0">
          {card.totalOpen} open
        </span>
      </div>

      <svg
        viewBox="0 0 280 98"
        className="w-full h-[94px] select-none"
        role="img"
        aria-label={`Priority bar chart showing ${card.totalOpen} open incidents`}
      >
        {card.bars.map((bar, idx) => {
          const y = 8 + idx * 22;
          const barMaxWidth = 165;
          const barWidth = Math.max(bar.count > 0 ? 12 : 3, (bar.count / maxCount) * barMaxWidth);
          const pct = card.totalOpen > 0 ? Math.round((bar.count / card.totalOpen) * 100) : 0;

          return (
            <g
              key={bar.label}
              tabIndex={0}
              role="button"
              aria-label={`${bar.label}: ${bar.count} incidents (${pct} percent)`}
              className="cursor-pointer focus:outline-none"
              onMouseEnter={() => setActiveBar({ label: bar.label, count: bar.count, pct })}
              onMouseLeave={() => setActiveBar(null)}
            >
              <text x="4" y={y + 12} className="fill-text-secondary text-[10px] font-medium">
                {bar.label}
              </text>
              <rect x="42" y={y + 2} width={barMaxWidth} height={13} rx={4} className="fill-sunken dark:fill-overlay" />
              <rect
                x="42"
                y={y + 2}
                width={barWidth}
                height={13}
                rx={4}
                fill={PRIO_COLORS[bar.priority] || "#1F6BFF"}
                fillOpacity={activeBar?.label === bar.label ? 1 : 0.85}
              />
              <text x="220" y={y + 12} className="fill-text-default font-mono text-[10px] font-semibold">
                {bar.count}
              </text>
            </g>
          );
        })}
      </svg>

      {activeBar && (
        <p className="text-[10.5px] text-text-muted px-2 py-1 rounded bg-sunken/70 dark:bg-overlay/70">
          <span className="font-semibold text-text-default">{activeBar.label}</span>:{" "}
          <span className="font-mono font-semibold text-primary">{activeBar.count}</span> ({activeBar.pct}%)
        </p>
      )}

      <div className="flex justify-end">
        <Link href={card.href} className="inline-flex items-center gap-0.5 text-[11px] font-medium text-primary hover:underline">
          View Queue <ArrowUpRight className="h-3 w-3" />
        </Link>
      </div>
    </div>
  );
}

/** Reuses CMDB CoverageRing SVG layout for Resolution SLA Compliance */
function SlaComplianceRing({ card }) {
  const [hoveredSeg, setHoveredSeg] = useState(null);
  const total = Math.max(card.totalItems, 1);
  const radius = 36;
  const circumference = 2 * Math.PI * radius;

  const segments = [
    { label: "On track", count: card.onTrackCount, color: "var(--zen-sla-ongoing, #0FA98F)" },
    { label: "At risk", count: card.atRiskCount, color: "var(--zen-sla-approaching, #D97706)" },
    { label: "Paused", count: card.pausedCount, color: "var(--zen-sla-paused, #64748B)" },
    { label: "Breached", count: card.breachedCount, color: "var(--zen-sla-breached, #E11D48)" },
  ];

  let cumulativeOffset = 0;

  return (
    <div className="rounded-xl bg-surface dark:bg-raised border border-border p-3 shadow-xs space-y-2.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <p className="font-bold text-text-default text-xs truncate">{card.title}</p>
        {card.breachedCount > 0 && (
          <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 font-mono text-[10.5px] font-bold shrink-0">
            {card.breachedCount} Breached
          </span>
        )}
      </div>

      <div className="flex items-center gap-3">
        <svg viewBox="0 0 100 100" className="w-[92px] h-[92px] shrink-0 select-none" role="img" aria-label={`SLA compliance ${card.compliancePct}%`}>
          <circle cx="50" cy="50" r={radius} fill="none" stroke="currentColor" className="text-sunken dark:text-overlay" strokeWidth={11} />
          <g transform="rotate(-90 50 50)">
            {segments.map((seg) => {
              if (seg.count <= 0) return null;
              const segLen = (seg.count / total) * circumference;
              const dashOffset = -cumulativeOffset;
              cumulativeOffset += segLen;
              return (
                <circle
                  key={seg.label}
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={hoveredSeg?.label === seg.label ? 13 : 11}
                  strokeDasharray={`${segLen} ${circumference}`}
                  strokeDashoffset={dashOffset}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredSeg(seg)}
                  onMouseLeave={() => setHoveredSeg(null)}
                />
              );
            })}
          </g>
          <text x="50" y="49" textAnchor="middle" className="fill-text-default font-mono font-bold text-[15px]">
            {card.compliancePct}%
          </text>
          <text x="50" y="62" textAnchor="middle" className="fill-text-muted text-[8px]">
            {card.totalItems} total
          </text>
        </svg>

        <div className="flex-1 min-w-0 space-y-1 text-[11px]">
          {segments.map((seg) => (
            <div key={seg.label} className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-text-secondary truncate">
                <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
                {seg.label}
              </span>
              <span className="font-mono font-semibold text-text-default tabular-nums">{seg.count}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end">
        <Link href={card.href} className="inline-flex items-center gap-0.5 text-[11px] font-medium text-primary hover:underline">
          Open SLA Monitor <ArrowUpRight className="h-3 w-3" />
        </Link>
      </div>
    </div>
  );
}

export function CopilotCardRenderer({ messageId, card }) {
  if (!card) return null;
  if (card.kind === "incident") return <IncidentCard incidentId={card.incidentId} />;
  if (card.kind === "priority_bar") return <PriorityBarChart card={card} />;
  if (card.kind === "sla_ring") return <SlaComplianceRing card={card} />;
  if (card.kind === "action") return <ActionProposalCard messageId={messageId} card={card} />;
  return null;
}
