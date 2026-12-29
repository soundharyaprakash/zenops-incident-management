"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Clock, PauseCircle } from "lucide-react";
import { PriorityBadge } from "@/components/itsm/PriorityBadge";
import { RecordId } from "@/components/itsm/RecordId";
import { getCiMap, getServiceMap, getUserMap } from "@/services/incident-service";

const USER_MAP = getUserMap();
const SERVICE_MAP = getServiceMap();
const CI_MAP = getCiMap();
import { getInitials, cn, formatRelativeTime } from "@/utils";
import { formatEnInCurrency, formatEnInNumber, formatInrCompact } from "./dashboardUtils";
import { IncidentPeek } from "./IncidentPeek";
import { CiHoverCard } from "./CiHoverCard";
import {
  IncidentPreviewEyeButton,
  useIncidentPreview,
} from "@/components/itsm/IncidentPreviewCard";

/**
 * SLA Watchlist with At risk / Breached / Paused tabs, sort (Time left / Priority / % elapsed),
 * Group by service toggle, % SLA progress bar, CI + Recent Changes + Money at Risk, and IncidentPeek.
 */
export function SlaWatchlist({ atRisk = [], breached = [], paused = [], loading = false }) {
  const autoPickedRef = useRef(false);
  const [tab, setTab] = useState(() =>
    breached.length > 0 ? "breached" : atRisk.length > 0 ? "at_risk" : paused.length > 0 ? "paused" : "breached"
  );
  const [sortBy, setSortBy] = useState("time"); // 'time' | 'priority' | 'elapsed'
  const [groupBySvc, setGroupBySvc] = useState(false);
  const [peekIncident, setPeekIncident] = useState(null);
  const { scheduleOpen, scheduleClose } = useIncidentPreview();

  // If data loads after mount and current tab is empty, pick the first tab with items once
  useEffect(() => {
    if (autoPickedRef.current) return;
    const currentCount = tab === "breached" ? breached.length : tab === "at_risk" ? atRisk.length : paused.length;
    if (currentCount > 0) {
      autoPickedRef.current = true;
      return;
    }
    if (breached.length > 0) {
      setTab("breached");
      autoPickedRef.current = true;
    } else if (atRisk.length > 0) {
      setTab("at_risk");
      autoPickedRef.current = true;
    } else if (paused.length > 0) {
      setTab("paused");
      autoPickedRef.current = true;
    }
  }, [breached.length, atRisk.length, paused.length, tab]);

  const rawRows = tab === "at_risk" ? atRisk : tab === "breached" ? breached : paused;

  const sortedRows = useMemo(() => {
    const copy = [...rawRows];
    if (sortBy === "priority") {
      copy.sort((a, b) => a.incident.priority - b.incident.priority);
    } else if (sortBy === "elapsed") {
      copy.sort((a, b) => b.slaInfo.percent - a.slaInfo.percent);
    } else {
      copy.sort((a, b) => a.slaInfo.remainingMs - b.slaInfo.remainingMs);
    }
    return copy;
  }, [rawRows, sortBy]);

  const grouped = useMemo(() => {
    if (!groupBySvc) return [{ service: null, items: sortedRows }];
    const map = {};
    sortedRows.forEach((r) => {
      const svcName = SERVICE_MAP[r.incident.businessServiceId]?.name || "Other";
      if (!map[svcName]) map[svcName] = [];
      map[svcName].push(r);
    });
    return Object.entries(map).map(([service, items]) => ({ service, items }));
  }, [sortedRows, groupBySvc]);

  return (
    <>
      <section
        aria-label="SLA watchlist"
        className="zen-dash-card h-full lg:h-[420px] rounded-card border border-border p-5 shadow-card flex flex-col"
      >
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border/60">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-[14px] font-semibold text-text-default">SLA watchlist</h2>
            <div className="inline-flex rounded-md border border-border bg-sunken p-0.5 text-[12px]">
              <button
                type="button"
                onClick={() => setTab("at_risk")}
                className={cn(
                  "rounded px-2 py-0.5 font-medium cursor-pointer transition-colors tabular-nums",
                  tab === "at_risk" ? "bg-surface text-text-default" : "text-text-muted hover:text-text-default"
                )}
              >
                At risk ({formatEnInNumber(atRisk.length)})
              </button>
              <button
                type="button"
                onClick={() => setTab("breached")}
                className={cn(
                  "rounded px-2 py-0.5 font-medium cursor-pointer transition-colors tabular-nums",
                  tab === "breached" ? "bg-surface text-danger" : "text-text-muted hover:text-text-default"
                )}
              >
                Breached ({formatEnInNumber(breached.length)})
              </button>
              <button
                type="button"
                onClick={() => setTab("paused")}
                className={cn(
                  "rounded px-2 py-0.5 font-medium cursor-pointer transition-colors tabular-nums",
                  tab === "paused" ? "bg-surface text-info" : "text-text-muted hover:text-text-default"
                )}
              >
                Paused ({formatEnInNumber(paused.length)})
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px]">
            <label className="inline-flex items-center gap-1 text-text-muted cursor-pointer">
              <input
                type="checkbox"
                checked={groupBySvc}
                onChange={(e) => setGroupBySvc(e.target.checked)}
                className="rounded border-border"
              />
              <span>Group by service</span>
            </label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort SLA watchlist"
              className="h-7 rounded border border-border bg-surface px-1.5 text-[11px] text-text-default"
            >
              <option value="time">Sort: Time left</option>
              <option value="priority">Sort: Priority</option>
              <option value="elapsed">Sort: % elapsed</option>
            </select>
            <Link href="/incidents/sla" className="text-[12px] text-primary hover:underline">
              View all →
            </Link>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto py-2 pr-1">
        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-12 rounded bg-sunken animate-pulse" />
            ))}
          </div>
        ) : sortedRows.length === 0 ? (
          <div className="h-full min-h-[140px] flex items-center justify-center py-6 text-center text-[12px] text-text-muted border border-dashed border-border rounded-md">
            No incidents in this SLA bucket.
          </div>
        ) : (
          <div className="space-y-3">
            {grouped.map((grp) => (
              <div key={grp.service || "all"} className="space-y-1">
                {grp.service && (
                  <div className="text-[11px] font-semibold text-text-muted px-1.5">
                    {grp.service}
                  </div>
                )}
                <div className="divide-y divide-border text-[13px]">
                  {grp.items.map(({ incident, slaInfo }) => {
                    const assignee = USER_MAP[incident.assignedToId];
                    const initials = assignee ? getInitials(assignee.name) : "—";
                    const svc = SERVICE_MAP[incident.businessServiceId]?.name || "—";
                    const ci = CI_MAP[incident.ciId];
                    const latestChange = incident.recentChanges?.[0];
                    const costInr = incident.estimatedCostInr || 0;
                    const isUnder1h = !slaInfo.isBreached && slaInfo.remainingMs <= 3600_000;
                    const isPaused = slaInfo.status === "paused";
                    const timeLabel = isPaused
                      ? "Paused"
                      : slaInfo.isBreached
                      ? slaInfo.formattedRemaining.replace("Breached by ", "Breached ")
                      : slaInfo.formattedRemaining;

                    return (
                      <div
                        key={incident.id}
                        role="button"
                        tabIndex={0}
                        onMouseEnter={(e) => scheduleOpen(incident.id, e.currentTarget)}
                        onMouseLeave={scheduleClose}
                        onClick={() => setPeekIncident(incident)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setPeekIncident(incident);
                          }
                        }}
                        className="group flex items-center justify-between gap-3 py-2.5 px-1.5 rounded hover:bg-sunken/70 dark:hover:bg-raised cursor-pointer"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <PriorityBadge priority={incident.priority} compact />
                            <RecordId id={incident.id} />
                            <span className="truncate font-medium text-text-default">
                              {incident.shortDescription}
                            </span>
                          </div>

                          {/* Differentiator: CI + Service + Recent Change + Money at Risk */}
                          <div
                            className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-text-muted pl-0.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {ci && (
                              <span className="inline-flex items-center gap-1">
                                <CiHoverCard
                                  ci={ci}
                                  openCount={1}
                                  lastIncidentAt={incident.openedAt}
                                  problemId={incident.problemId}
                                />
                                <span>({ci.class})</span>
                              </span>
                            )}
                            <span>· {svc}</span>
                            {latestChange && (
                              <Link
                                href={latestChange.href || `/incidents/${incident.id}?tab=related`}
                                className="font-mono text-primary hover:underline"
                                title={`${latestChange.type}: ${latestChange.title}`}
                              >
                                · {latestChange.id} ({formatRelativeTime(latestChange.deployedAt)})
                              </Link>
                            )}
                            <span
                              title={formatEnInCurrency(costInr)}
                              className="font-mono font-medium text-danger tabular-nums"
                            >
                              · {formatInrCompact(costInr)} at risk
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <IncidentPreviewEyeButton incidentId={incident.id} />
                          <Link
                            href={`/incidents/${incident.id}`}
                            className="hidden group-hover:inline-flex text-[12px] font-medium text-primary hover:underline"
                          >
                            Open
                          </Link>
                          <span
                            title={assignee ? assignee.name : "Unassigned"}
                            className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-border bg-sunken text-[10px] font-semibold text-text-muted"
                          >
                            {initials}
                          </span>
                          <div className="w-[110px] space-y-1">
                            <span
                              className={cn(
                                "inline-flex w-full justify-center items-center gap-1 rounded-lozenge px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums",
                                isPaused
                                  ? "bg-info-bg text-info"
                                  : slaInfo.isBreached
                                  ? "bg-danger-bg text-danger"
                                  : isUnder1h
                                  ? "bg-warning-bg text-warning"
                                  : "bg-sunken text-text-muted"
                              )}
                            >
                              {isPaused ? (
                                <PauseCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                              ) : slaInfo.isBreached ? (
                                <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                              ) : (
                                <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                              )}
                              <span className="truncate">{timeLabel}</span>
                            </span>
                            <div className="h-1 w-full rounded-full bg-sunken overflow-hidden" title={`${slaInfo.percent}% SLA elapsed`}>
                              <div
                                className={cn(
                                  "h-full",
                                  isPaused
                                    ? "bg-info"
                                    : slaInfo.isBreached
                                    ? "bg-danger"
                                    : slaInfo.percent >= 75
                                    ? "bg-warning"
                                    : "bg-success"
                                )}
                                style={{ width: `${Math.min(100, Math.max(4, slaInfo.percent))}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
        </div>

        <div className="shrink-0 pt-2.5 mt-auto border-t border-border/60 flex items-center justify-between text-[11px] text-text-muted">
          <span className="tabular-nums">
            Showing {formatEnInNumber(sortedRows.length)} item{sortedRows.length === 1 ? "" : "s"}
          </span>
          <Link href="/incidents/sla" className="text-primary font-medium hover:underline">
            Open SLA Monitor →
          </Link>
        </div>
      </section>

      <IncidentPeek
        open={Boolean(peekIncident)}
        onOpenChange={(v) => !v && setPeekIncident(null)}
        incident={peekIncident}
      />
    </>
  );
}
