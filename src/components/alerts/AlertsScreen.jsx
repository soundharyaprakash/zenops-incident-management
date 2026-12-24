"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Activity, ChevronDown, ChevronRight, Copy, Mail, Sliders, X, Zap, Database } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CiChip } from "@/components/itsm/CiChip";
import { EmptyState } from "@/components/ui/empty-state";
import {
  DEFAULT_PAGE_SIZE,
  TablePagination,
  readSavedPageSize,
  writeSavedPageSize,
} from "@/components/itsm/TablePagination";
import { isRequesterRole } from "@/lib/rules/rbacRules";
import {
  getEventRules,
  getGroupMap,
  simulateAlertIntake,
  simulateInboundEmail,
} from "@/services/incident-service";
import { useTimezone } from "@/components/providers/TimezoneProvider";
import { useLocationFilter } from "@/components/providers/LocationProvider";
import { getActiveAlerts } from "@/lib/selectors";
import { ScopeEmptyState } from "@/components/itsm/ScopeEmptyState";
import {
  IncidentPreviewEyeButton,
  useIncidentPreview,
} from "@/components/itsm/IncidentPreviewCard";
import { copyToClipboard, cn } from "@/utils";
import { useIncidentStore } from "@/store/useIncidentStore";

export function AlertsScreen() {
  const { formatDateTime } = useTimezone();
  const { scopedAlerts, isScopeActive } = useLocationFilter();
  const { scheduleOpen, scheduleClose } = useIncidentPreview();
  const currentRole = useIncidentStore((s) => s.currentRole);
  const dataStewardTasks = useIncidentStore((s) => s.dataStewardTasks || []);
  const pendingEmailReviews = useIncidentStore((s) => s.pendingEmailReviews || []);
  const eventRules = getEventRules();
  const groupMap = getGroupMap();

  const [alertTab, setAlertTab] = useState("active"); // "active" | "all"
  const [expandedId, setExpandedId] = useState(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [alertOpen, setAlertOpen] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(() => readSavedPageSize("monitoring-alerts"));
  const pushToast = useIncidentStore((s) => s.pushToast);

  // Simulate Alert form state
  const [alertForm, setAlertForm] = useState({
    source: "Prometheus",
    severity: "Critical",
    status: "firing",
    hostname: "Web-Server-PRD-03",
    metric: "CPU saturation > 98%",
    fingerprint: "prom:web-prd-03:cpu-high",
  });

  // Simulate Email form state
  const [emailForm, setEmailForm] = useState({
    from: "external.guest@partner.example",
    subject: "Cannot access VPN portal",
    bodyHtml: "<p>Hi team,<br/>Please help with <b>VPN login</b>.<script>alert('xss')</script></p>",
    inReplyTo: "",
    isAutoReply: false,
  });

  if (isRequesterRole(currentRole)) {
    return (
      <EmptyState
        title="Access denied"
        description="Requesters do not have permission to access monitoring alerts or event intake."
        action={
          <Button asChild variant="primary" size="sm">
            <Link href="/incidents">Back to My Incidents</Link>
          </Button>
        }
      />
    );
  }

  const handleSimulateAlert = async () => {
    try {
      const res = await simulateAlertIntake(alertForm);
      const msgMap = {
        created: `Created ${res.incident?.id} (P${res.incident?.priority})`,
        grouped_under_parent: `Grouped ${res.incident?.id} under parent ${res.parent?.id}`,
        deduplicated: `Occurrence added to ${res.incident?.id} (#${res.incident?.occurrenceCount})`,
        auto_closed: `Auto-closed ${res.incident?.id} (no human acceptance yet)`,
        skipped_accepted: `Kept ${res.incident?.id} open (already accepted by an agent)`,
        no_open_match: "No open incident matched that fingerprint",
      };
      pushToast({
        title: msgMap[res.action] || "Alert processed",
        description: res.stewardTask
          ? `Unknown hostname "${res.stewardTask.hostname}" — Data Steward task ${res.stewardTask.id} created.`
          : undefined,
        variant: res.stewardTask ? "warning" : "success",
      });
      setAlertOpen(false);
    } catch (err) {
      pushToast({ title: err.message, variant: "danger" });
    }
  };

  const handleSimulateEmail = async () => {
    try {
      const res = await simulateInboundEmail({
        from: emailForm.from,
        subject: emailForm.subject,
        bodyHtml: emailForm.bodyHtml,
        inReplyTo: emailForm.inReplyTo,
        headers: emailForm.isAutoReply ? { "Auto-Submitted": "auto-replied" } : {},
      });
      const msgMap = {
        ignored_auto_reply: "Ignored auto-reply email",
        rate_limited: `Rate limit reached for ${res.senderEmail}`,
        threaded_by_message_id: `Threaded reply into ${res.incident?.id} (by Message-ID)`,
        threaded_by_number: `Threaded reply into ${res.incident?.id} (by ticket number)`,
        created: `Created ${res.incident?.id} from email`,
        created_guest: `Created ${res.incident?.id} for guest requester`,
      };
      pushToast({
        title: msgMap[res.action] || "Email processed",
        description: res.plainTextBody ? `Sanitized text: ${res.plainTextBody.slice(0, 80)}` : undefined,
        variant: res.action === "rate_limited" ? "danger" : res.action === "ignored_auto_reply" ? "warning" : "success",
      });
      setEmailOpen(false);
    } catch (err) {
      pushToast({ title: err.message, variant: "danger" });
    }
  };

  const activeAlertsList = getActiveAlerts(scopedAlerts);
  const displayedAlerts = alertTab === "active" ? activeAlertsList : scopedAlerts;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-text flex items-center gap-2">
            <Activity className="h-5 w-5 text-primary" />
            Monitoring Alerts (Event Intake)
          </h1>
          <p className="text-xs text-text-muted">
            Inbound alerts from Datadog, Prometheus, Zabbix, and Webhooks with automatic CMDB correlation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-border bg-surface p-0.5 text-xs">
            <button
              type="button"
              onClick={() => { setAlertTab("active"); setPage(1); }}
              className={cn(
                "rounded px-2.5 py-1 font-medium cursor-pointer tabular-nums",
                alertTab === "active" ? "bg-selected text-primary" : "text-text-muted hover:text-text-default"
              )}
            >
              Active ({activeAlertsList.length})
            </button>
            <button
              type="button"
              onClick={() => { setAlertTab("all"); setPage(1); }}
              className={cn(
                "rounded px-2.5 py-1 font-medium cursor-pointer tabular-nums",
                alertTab === "all" ? "bg-selected text-primary" : "text-text-muted hover:text-text-default"
              )}
            >
              All ({scopedAlerts.length})
            </button>
          </div>
          <Button size="sm" variant="primary" onClick={() => setAlertOpen(true)}>
            <Zap className="h-3.5 w-3.5" /> Simulate alert
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setEmailOpen(true)}>
            <Mail className="h-3.5 w-3.5" /> Simulate email
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setRulesOpen(true)}>
            <Sliders className="h-3.5 w-3.5" /> Event Rules
          </Button>
        </div>
      </div>

      {dataStewardTasks.length > 0 && (
        <div className="rounded-lg border border-warning-border bg-warning-bg/30 p-3 space-y-2">
          <div className="text-xs font-semibold text-warning flex items-center gap-1.5">
            <Database className="h-3.5 w-3.5" />
            Data Steward Tasks ({dataStewardTasks.length})
          </div>
          <div className="space-y-1.5 text-xs">
            {dataStewardTasks.slice(0, 5).map((task) => (
              <div key={task.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-warning-border/60 bg-surface px-2.5 py-1.5">
                <span>
                  <span className="font-mono font-semibold">{task.id}</span> · Unknown CI hostname{" "}
                  <span className="font-mono text-danger">{task.hostname}</span> ({task.alertSource})
                </span>
                <Link href={`/incidents/${task.incidentId}`} className="font-mono text-primary hover:underline">
                  {task.incidentId} →
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {pendingEmailReviews.length > 0 && (
        <div className="rounded-lg border border-info-border bg-info-bg/20 p-3 space-y-2">
          <div className="text-xs font-semibold text-info flex items-center gap-1.5">
            <Mail className="h-3.5 w-3.5" />
            Pending Email Reviews ({pendingEmailReviews.length})
          </div>
          <div className="space-y-1.5 text-xs">
            {pendingEmailReviews.slice(0, 5).map((rev) => (
              <div key={rev.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-border bg-surface px-2.5 py-1.5">
                <span className="truncate">
                  <span className="font-mono font-semibold">{rev.from}</span> → {rev.subject} ({rev.reason})
                </span>
                <Link href={`/incidents/${rev.incidentId}`} className="font-mono text-primary hover:underline">
                  {rev.incidentId} →
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {displayedAlerts.length === 0 && isScopeActive ? (
        <ScopeEmptyState entity="alerts" />
      ) : (
      <div className="rounded-lg border border-border bg-surface overflow-hidden">
      <div className="divide-y divide-border">
        {displayedAlerts.slice((page - 1) * pageSize, page * pageSize).map((al) => {
          const expanded = expandedId === al.id;
          return (
            <div
              key={al.id}
              onMouseEnter={(e) => al.incidentId && scheduleOpen(al.incidentId, e.currentTarget)}
              onMouseLeave={scheduleClose}
              className="p-3.5 space-y-2 text-[13px]"
            >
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
                    {groupMap[al.supportGroupId]?.name || "—"}
                  </span>
                  <span className="rounded bg-surface-2 border border-border px-2 py-0.5 text-[11px]">
                    {al.status}
                  </span>
                  {al.incidentId && (
                    <span className="inline-flex items-center gap-1">
                      <Link
                        href={`/incidents/${al.incidentId}`}
                        className="font-mono font-semibold text-primary hover:underline"
                      >
                        {al.incidentId} →
                      </Link>
                      <IncidentPreviewEyeButton incidentId={al.incidentId} />
                    </span>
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
      <TablePagination
        totalRows={displayedAlerts.length}
        page={page}
        pageSize={pageSize || DEFAULT_PAGE_SIZE}
        onPageChange={setPage}
        onPageSizeChange={(nextSize) => {
          writeSavedPageSize("monitoring-alerts", nextSize);
          setPageSize(nextSize);
          setPage(1);
        }}
      />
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
            {eventRules.map((r) => (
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

      {/* Simulate Alert Dialog */}
      <Dialog open={alertOpen} onOpenChange={setAlertOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Simulate Monitoring Alert</DialogTitle>
          </DialogHeader>
          <div className="space-y-2.5 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-text-muted">Source</span>
                <select
                  value={alertForm.source}
                  onChange={(e) => setAlertForm((f) => ({ ...f, source: e.target.value }))}
                  className="h-8 w-full rounded border border-border bg-surface px-2"
                >
                  <option>Prometheus</option>
                  <option>Datadog</option>
                  <option>Zabbix</option>
                  <option>Webhook</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-text-muted">Severity</span>
                <select
                  value={alertForm.severity}
                  onChange={(e) => setAlertForm((f) => ({ ...f, severity: e.target.value }))}
                  className="h-8 w-full rounded border border-border bg-surface px-2"
                >
                  <option>Critical</option>
                  <option>High</option>
                  <option>Warning</option>
                  <option>Low</option>
                </select>
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-text-muted">Status</span>
              <select
                value={alertForm.status}
                onChange={(e) => setAlertForm((f) => ({ ...f, status: e.target.value }))}
                className="h-8 w-full rounded border border-border bg-surface px-2"
              >
                <option value="firing">Firing (create / deduplicate / group)</option>
                <option value="resolved">Resolved (auto-close if unaccepted)</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-text-muted">Hostname (try an unknown host for Data Steward task)</span>
              <Input
                value={alertForm.hostname}
                onChange={(e) => setAlertForm((f) => ({ ...f, hostname: e.target.value }))}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-text-muted">Metric / Title</span>
              <Input
                value={alertForm.metric}
                onChange={(e) => setAlertForm((f) => ({ ...f, metric: e.target.value }))}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-text-muted">Fingerprint</span>
              <Input
                value={alertForm.fingerprint}
                onChange={(e) => setAlertForm((f) => ({ ...f, fingerprint: e.target.value }))}
              />
            </label>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setAlertOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSimulateAlert}>Send alert</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Simulate Inbound Email Dialog */}
      <Dialog open={emailOpen} onOpenChange={setEmailOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Simulate Inbound Email</DialogTitle>
          </DialogHeader>
          <div className="space-y-2.5 text-xs">
            <label className="block space-y-1">
              <span className="text-text-muted">From</span>
              <Input
                value={emailForm.from}
                onChange={(e) => setEmailForm((f) => ({ ...f, from: e.target.value }))}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-text-muted">Subject (include [INC-000101] to thread reply)</span>
              <Input
                value={emailForm.subject}
                onChange={(e) => setEmailForm((f) => ({ ...f, subject: e.target.value }))}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-text-muted">HTML Body (converted to plain text)</span>
              <Textarea
                rows={4}
                value={emailForm.bodyHtml}
                onChange={(e) => setEmailForm((f) => ({ ...f, bodyHtml: e.target.value }))}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-text-muted">In-Reply-To Message-ID (optional)</span>
              <Input
                value={emailForm.inReplyTo}
                onChange={(e) => setEmailForm((f) => ({ ...f, inReplyTo: e.target.value }))}
                placeholder="msg-..."
              />
            </label>
            <label className="flex items-center gap-2 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={emailForm.isAutoReply}
                onChange={(e) => setEmailForm((f) => ({ ...f, isAutoReply: e.target.checked }))}
              />
              <span>Mark as Auto-Submitted / Out of Office</span>
            </label>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setEmailOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSimulateEmail}>Process email</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
