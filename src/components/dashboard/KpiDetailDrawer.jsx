"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X, ArrowRight } from "lucide-react";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { Button } from "@/components/ui/button";
import { PriorityBadge } from "@/components/itsm/PriorityBadge";
import {
  DEFAULT_PAGE_SIZE,
  TablePagination,
  readSavedPageSize,
  writeSavedPageSize,
} from "@/components/itsm/TablePagination";
import {
  IncidentPreviewEyeButton,
  useIncidentPreview,
} from "@/components/itsm/IncidentPreviewCard";
import { getGroups } from "@/services/incident-service";

const GROUPS = getGroups();
import { BLUE_ACCENT, formatEnInNumber } from "./dashboardUtils";

/**
 * 480px right-side KPI Detail Drawer (Radix Dialog styled as a sheet).
 * Uses the exact `incidents` slice corresponding to the clicked KPI card
 * so the drawer count, breakdown, and list ALWAYS match the card value.
 */
export function KpiDetailDrawer({ open, onOpenChange, kpi, incidents = [], dailyData = [] }) {
  const byPriority = useMemo(() => {
    return [1, 2, 3, 4].map((p) => ({
      priority: p,
      count: incidents.filter((i) => i.priority === p).length,
    }));
  }, [incidents]);

  const byGroup = useMemo(() => {
    return GROUPS.map((g) => ({
      id: g.id,
      name: g.name,
      count: incidents.filter((i) => i.assignmentGroupId === g.id).length,
    }))
      .filter((g) => g.count > 0)
      .sort((a, b) => b.count - a.count);
  }, [incidents]);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(() => readSavedPageSize("kpi-drawer"));
  const { scheduleOpen, scheduleClose } = useIncidentPreview();

  useEffect(() => {
    setPage(1);
  }, [kpi?.id]);

  const contributingList = useMemo(
    () => [...incidents].sort((a, b) => a.priority - b.priority),
    [incidents]
  );

  if (!kpi) return null;

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px]" />
        <DialogPrimitive.Content
          aria-labelledby="kpi-drawer-title"
          className="fixed inset-y-0 right-0 z-50 w-full sm:w-[480px] border-l border-border bg-[var(--overlay)] text-text-default shadow-2xl flex flex-col outline-none"
        >
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div>
              <DialogPrimitive.Title id="kpi-drawer-title" className="text-[16px] font-semibold">
                {kpi.label}
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="text-[12px] text-text-muted">
                {formatEnInNumber(incidents.length)} matching incident{incidents.length === 1 ? "" : "s"} in current filter
              </DialogPrimitive.Description>
            </div>
            <DialogPrimitive.Close
              aria-label="Close details drawer"
              className="rounded-md p-1.5 text-text-muted hover:bg-sunken hover:text-text-default cursor-pointer"
            >
              <X className="h-4 w-4" />
            </DialogPrimitive.Close>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-5 text-[13px]">
            <div className="flex items-baseline justify-between rounded-lg border border-border bg-surface p-4">
              <div>
                <div className="text-[12px] text-text-muted">Current value</div>
                <div className="text-[28px] font-semibold font-mono tabular-nums mt-0.5">
                  {kpi.value}
                </div>
                {kpi.targetConfig?.definition && (
                  <div className="text-[11px] text-text-muted mt-1 max-w-[290px]">
                    {kpi.targetConfig.definition}
                  </div>
                )}
              </div>
              {kpi.targetConfig && (
                <div className="text-right text-[12px] shrink-0">
                  <div className="text-text-muted">Target</div>
                  <div className="font-mono font-semibold">{kpi.targetConfig.label}</div>
                </div>
              )}
            </div>

            {dailyData.length > 0 && (
              <div className="rounded-lg border border-border bg-surface p-4 space-y-2">
                <div className="text-[12px] font-semibold text-text-default">Trend (Created)</div>
                <div className="h-40 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={dailyData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                      <XAxis dataKey="day" tick={{ fontSize: 10, fill: "var(--text-muted)" }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "var(--text-muted)" }} />
                      <Tooltip contentStyle={{ background: "var(--overlay)", border: "1px solid var(--border)", fontSize: 12 }} />
                      <Line type="monotone" dataKey="Created" stroke={BLUE_ACCENT} strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-border bg-surface p-3 space-y-2">
                <div className="text-[12px] font-semibold">By Priority</div>
                <div className="divide-y divide-border text-[12px]">
                  {byPriority.map((r) => (
                    <div key={r.priority} className="flex items-center justify-between py-1.5">
                      <PriorityBadge priority={r.priority} compact />
                      <span className="font-mono tabular-nums">{formatEnInNumber(r.count)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-border bg-surface p-3 space-y-2">
                <div className="text-[12px] font-semibold">By Group</div>
                <div className="divide-y divide-border text-[12px]">
                  {byGroup.length === 0 ? (
                    <div className="py-2 text-text-muted">None</div>
                  ) : (
                    byGroup.slice(0, 5).map((g) => (
                      <div key={g.id} className="flex items-center justify-between py-1.5 gap-2">
                        <span className="truncate text-text-muted">{g.name}</span>
                        <span className="font-mono tabular-nums">{formatEnInNumber(g.count)}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-border bg-surface p-3 space-y-2">
              <div className="text-[12px] font-semibold">
                Matching Incidents ({formatEnInNumber(contributingList.length)})
              </div>
              {contributingList.length === 0 ? (
                <div className="py-4 text-center text-[12px] text-text-muted">
                  No matching incidents.
                </div>
              ) : (
                <div className="divide-y divide-border text-[12px]">
                  {contributingList.slice((page - 1) * pageSize, page * pageSize).map((inc) => (
                    <div
                      key={inc.id}
                      onMouseEnter={(e) => scheduleOpen(inc.id, e.currentTarget)}
                      onMouseLeave={scheduleClose}
                      className="flex items-center justify-between gap-2 py-2"
                    >
                      <Link
                        href={`/incidents/${inc.id}`}
                        className="flex items-center gap-2 min-w-0 flex-1 hover:text-primary"
                      >
                        <span className="font-mono text-primary shrink-0">{inc.id}</span>
                        <span className="truncate flex-1">{inc.shortDescription}</span>
                      </Link>
                      <PriorityBadge priority={inc.priority} compact />
                      <IncidentPreviewEyeButton incidentId={inc.id} />
                    </div>
                  ))}
                  <TablePagination
                    totalRows={contributingList.length}
                    page={page}
                    pageSize={pageSize || DEFAULT_PAGE_SIZE}
                    onPageChange={setPage}
                    onPageSizeChange={(nextSize) => {
                      writeSavedPageSize("kpi-drawer", nextSize);
                      setPageSize(nextSize);
                      setPage(1);
                    }}
                    compact
                    className="-mx-3 -mb-3 mt-2"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="border-t border-border px-5 py-3 flex justify-end">
            <Button asChild size="sm" variant="primary">
              <Link href="/incidents">
                Open in Incident Queue <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
