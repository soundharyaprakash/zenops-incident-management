"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Activity, ChevronDown, ChevronRight, Copy, Sliders, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CiChip } from "@/components/itsm/CiChip";
import { EVENT_RULES, MONITORING_ALERTS } from "@/data/alerts";
import { GROUP_MAP } from "@/data/groups";
import { useTimezone } from "@/components/providers/TimezoneProvider";
import { useLocationFilter } from "@/components/providers/LocationProvider";
import { ScopeEmptyState } from "@/components/itsm/ScopeEmptyState";
import { copyToClipboard, cn } from "@/utils";
import { useIncidentStore } from "@/store/useIncidentStore";

export default function MonitoringAlertsPage() {
  const { formatDateTime } = useTimezone();
  const { scopedAlerts, isScopeActive } = useLocationFilter();
  const [expandedId, setExpandedId] = useState(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const pushToast = useIncidentStore((s) => s.pushToast);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-text flex items-center gap-2">
            <Activity className="h-5 w-5 text-primary" />
            Monitoring Alerts (Event Intake)
          </h1>
          <p className="text-xs text-text-muted">
            Inbound alerts from Datadog, Prometheus, Zabbix, and Webhooks with automatic CMDB correlation.
          </p>
        </div>

        <Button size="sm" variant="secondary" onClick={() => setRulesOpen(true)}>
          <Sliders className="h-3.5 w-3.5" /> Event Rules
        </Button>
      </div>

      {scopedAlerts.length === 0 && isScopeActive ? (
        <ScopeEmptyState entity="alerts" />
      ) : (
      <div className="rounded-lg border border-border bg-surface divide-y divide-border">
        {scopedAlerts.map((al) => {
          const expanded = expandedId === al.id;
          return (
            <div key={al.id} className="p-3.5 space-y-2 text-[13px]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : al.id)}
                    className="rounded p-0.5 hover:bg-surface-2 cursor-pointer"
                    aria-label="Toggle raw JSON"
                  >
                    {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  </button>
                  <span className="font-mono text-xs font-semibold text-primary">{al.id}</span>
                  <span className="rounded border border-border bg-surface-2 px-1.5 py-0.5 text-[11px] font-medium">
                    {al.source}
                  </span>
                  <span
                    className={cn(
                      "rounded px-1.5 py-0.5 text-[11px] font-semibold",
                      al.severity === "Critical"
                        ? "bg-danger-bg text-danger border border-danger-border"
                        : al.severity === "High" || al.severity === "Warning"
                        ? "bg-warning-bg text-warning border border-warning-border"
                        : "bg-surface-2 text-text-muted border border-border"
                    )}
                  >
                    {al.severity}
                  </span>
                  <span className="font-medium text-text truncate">{al.metric}</span>
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <CiChip ciId={al.ciId} />
                  <span className="text-text-muted">
                    {GROUP_MAP[al.supportGroupId]?.name || "—"}
                  </span>
                  <span className="rounded bg-surface-2 border border-border px-2 py-0.5 text-[11px]">
                    {al.status}
                  </span>
                  {al.incidentId && (
                    <Link
                      href={`/incidents/${al.incidentId}`}
                      className="font-mono font-semibold text-primary hover:underline"
                    >
                      {al.incidentId} →
                    </Link>
                  )}
                </div>
              </div>

              <div className="pl-7 flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted">
                <span>
                  <strong className="text-text">Auto-routing:</strong> {al.routingReason}
                </span>
                <span className="tabular-nums" suppressHydrationWarning>{formatDateTime(al.receivedAt, { includeAbbreviation: true })}</span>
              </div>

              {expanded && (
                <div className="ml-7 mt-2 relative rounded-md border border-border bg-surface-2 p-3">
                  <Button
                    type="button"
                    size="xs"
                    variant="secondary"
                    className="absolute right-2 top-2"
                    onClick={() => {
                      copyToClipboard(JSON.stringify(al.rawPayload, null, 2));
                      pushToast({ title: `Copied ${al.id} JSON payload`, variant: "success" });
                    }}
                  >
                    <Copy className="h-3 w-3" /> Copy JSON
                  </Button>
                  <pre className="font-mono text-meta text-text overflow-x-auto pr-20">
                    {JSON.stringify(al.rawPayload, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          );
        })}
      </div>
      )}

      {/* Event Rules Side Sheet */}
      {rulesOpen && (
        <div className="fixed inset-y-0 right-0 z-40 w-full max-w-md border-l border-border bg-surface shadow-2xl flex flex-col">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h2 className="text-sm font-semibold">Event Intake Rules (Read-only)</h2>
            <button
              type="button"
              onClick={() => setRulesOpen(false)}
              className="rounded p-1 text-text-muted hover:bg-surface-2 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="p-4 space-y-3 overflow-y-auto text-xs">
            {EVENT_RULES.map((r) => (
              <div key={r.id} className="rounded-lg border border-border bg-surface-2 p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-text">{r.name}</span>
                  <span className="rounded bg-success-bg text-success px-1.5 py-0.5 text-[10px] font-semibold">
                    Active
                  </span>
                </div>
                <div className="text-text-muted">Source: {r.source}</div>
                <div className="font-mono text-[11px] bg-surface border border-border rounded p-1.5">
                  IF {r.condition}
                </div>
                <div className="text-text">THEN {r.action}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
