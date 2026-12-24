"use client";

import React from "react";
import Link from "next/link";
import { GitBranch, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/primitives";
import { JournalComposer } from "@/components/itsm/JournalComposer";
import { JournalEntry } from "@/components/itsm/JournalEntry";
import { StateBadge } from "@/components/itsm/StateBadge";
import { SlaTimer } from "@/components/itsm/SlaTimer";
import { AuditTimeline } from "@/components/itsm/AuditTimeline";
import {
  addJournalEntry,
  addModuleLink,
  createIncidentFromFailedChange,
  removeModuleLink,
} from "@/services/incident-service";
import { MODULE_LINK_TYPES, getRepeatIncidentsForProblem } from "@/lib/rules/moduleLinks";
import { canTransition } from "@/lib/rules/stateMachine";
import { computeSlaStatus, explainSlaCalculation } from "@/lib/rules/slaEngine";
import { formatRelativeTime, cn } from "@/utils";

export function DetailTabs({
  incident,
  incidents,
  ci,
  isRequester,
  activeTab,
  setActiveTab,
  journalFilter,
  setJournalFilter,
  filteredJournal,
  childIncidents,
  linkedAlerts,
  RESOLUTION_CODES,
  csat,
  setCsat,
  linkType,
  setLinkType,
  linkTargetId,
  setLinkTargetId,
  nowMs,
  businessCalendar,
  formatDateTime,
  safeUpdate,
  handleStateClick,
  pushToast,
}) {
  return (
    <section className="rounded-lg border border-border bg-surface p-4 min-w-0">
      <div className="mb-3 rounded-md border border-border bg-surface-2 p-3 text-[13px] whitespace-pre-wrap text-text">
        {incident.description}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="activity">
            Activity ({(incident.journal || []).length})
          </TabsTrigger>
          <TabsTrigger value="resolution">Resolution</TabsTrigger>
          {!isRequester && (
            <TabsTrigger value="related">
              Related ({childIncidents.length + linkedAlerts.length + (incident.moduleLinks || []).length})
            </TabsTrigger>
          )}
          <TabsTrigger value="sla">SLA</TabsTrigger>
          {!isRequester && (
            <TabsTrigger value="audit">
              Audit ({(incident.audit || []).length})
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="activity" className="space-y-3">
          <JournalComposer
            allowWorkNotes={!isRequester}
            showSimulateCaller={incident.state === "On Hold"}
            onSimulateCallerReply={async () => {
              await addJournalEntry(incident.id, {
                type: "comment",
                body: "Hi team, I have attached the requested logs. Please check.",
                isCallerSimulation: true,
              });
              pushToast({
                title: "Caller replied",
                description: "Incident auto-returned from On Hold → In Progress.",
                variant: "success",
              });
            }}
            onSubmit={async ({ type, body }) => {
              await addJournalEntry(incident.id, { type, body });
              pushToast({
                title: type === "work_note" ? "Work note posted" : "Comment sent to caller",
                variant: "success",
              });
            }}
          />

          <div className="flex items-center gap-1.5">
            {[
              { id: "all", label: "All" },
              { id: "comment", label: "Comments" },
              ...(!isRequester ? [{ id: "work_note", label: "Work notes" }] : []),
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setJournalFilter(f.id)}
                className={cn(
                  "rounded-md border px-2.5 py-1 text-xs cursor-pointer",
                  journalFilter === f.id
                    ? "border-primary bg-surface-3 text-primary font-medium"
                    : "border-border bg-surface text-text-muted hover:text-text"
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            {filteredJournal.map((entry) => (
              <JournalEntry key={entry.id} entry={entry} />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="resolution" className="space-y-3 text-[13px]">
          <div className="rounded-md border border-border bg-surface-2 p-2.5 text-xs text-text-muted">
            Fields marked with <span className="text-danger">*</span> are required to resolve this incident.
          </div>
          <div>
            <label className="block text-xs font-medium text-text-muted mb-1">Workaround</label>
            <Textarea
              value={incident.workaround || ""}
              onChange={(e) => safeUpdate({ workaround: e.target.value })}
              rows={2}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-text-muted mb-1">
              Resolution code <span className="text-danger">*</span>
            </label>
            <select
              value={incident.resolutionCode || ""}
              onChange={(e) => safeUpdate({ resolutionCode: e.target.value })}
              className="h-8 w-full rounded-md border border-border bg-surface px-2.5 text-[13px]"
            >
              <option value="">Select resolution code…</option>
              {RESOLUTION_CODES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-text-muted mb-1">
              Resolution notes <span className="text-danger">*</span>
            </label>
            <Textarea
              value={incident.resolutionNotes || ""}
              onChange={(e) => safeUpdate({ resolutionNotes: e.target.value })}
              rows={4}
              placeholder="Document root cause and verification steps…"
            />
          </div>

          <div className="border-t border-border pt-3 flex items-center justify-between">
            <div className="text-xs text-text-muted">
              Customer satisfaction:
              <span className="inline-flex items-center gap-1 ml-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setCsat(n)}
                    className="cursor-pointer"
                    aria-label={`Rate ${n} stars`}
                  >
                    <Star
                      className={cn(
                        "h-4 w-4",
                        n <= csat ? "fill-warning text-warning" : "text-text-muted"
                      )}
                    />
                  </button>
                ))}
              </span>
            </div>
            {canTransition(incident, "Resolved").allowed && (
              <Button size="sm" variant="primary" onClick={() => handleStateClick("Resolved")}>
                Resolve Incident
              </Button>
            )}
          </div>
        </TabsContent>

        {!isRequester && (
          <TabsContent value="related" className="space-y-4 text-xs">
            {incident.parentId && (
              <div className="rounded-md border border-border bg-surface-2 p-3 flex items-center justify-between">
                <div>
                  <div className="text-text-muted">Parent Incident</div>
                  <Link href={`/incidents/${incident.parentId}`} className="font-mono font-semibold text-primary hover:underline">
                    {incident.parentId}
                  </Link>
                </div>
                <GitBranch className="h-4 w-4 text-text-muted" />
              </div>
            )}

            <div className="rounded-md border border-border p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-text">Typed Module Links</span>
                <Button
                  size="xs"
                  variant="secondary"
                  onClick={async () => {
                    const chgId = `CHG-${String(Math.floor(100000 + Math.random() * 899999))}`;
                    const created = await createIncidentFromFailedChange({
                      changeId: chgId,
                      title: `Deployment rollback on ${ci?.name || "service"}`,
                      ciId: incident.ciId,
                      businessServiceId: incident.businessServiceId,
                    });
                    pushToast({ title: `Simulated failed change ${chgId} → opened ${created.id}`, variant: "warning" });
                  }}
                >
                  Simulate failed change → incident
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={linkType}
                  onChange={(e) => setLinkType(e.target.value)}
                  className="h-7 rounded border border-border bg-surface px-2 text-xs"
                >
                  {MODULE_LINK_TYPES.map((lt) => (
                    <option key={lt.id} value={lt.id}>{lt.label}</option>
                  ))}
                </select>
                <Input
                  value={linkTargetId}
                  onChange={(e) => setLinkTargetId(e.target.value)}
                  placeholder="e.g. CHG-000321, PRB-000045, REQ-001, KB-104"
                  className="h-7 w-64 text-xs"
                />
                <Button
                  size="xs"
                  variant="primary"
                  onClick={async () => {
                    try {
                      await addModuleLink(incident.id, { type: linkType, targetId: linkTargetId });
                      setLinkTargetId("");
                      pushToast({ title: "Link added & audited", variant: "success" });
                    } catch (err) {
                      pushToast({ title: err.message, variant: "danger" });
                    }
                  }}
                >
                  Add link
                </Button>
              </div>

              {(incident.moduleLinks || []).length > 0 ? (
                <div className="divide-y divide-border rounded border border-border bg-surface-2">
                  {incident.moduleLinks.map((lnk) => (
                    <div key={lnk.id} className="flex items-center justify-between gap-2 px-2.5 py-1.5">
                      <div className="min-w-0">
                        <span className="rounded bg-surface border border-border px-1.5 py-0.5 text-[10px] font-medium mr-1.5">
                          {MODULE_LINK_TYPES.find((t) => t.id === lnk.type)?.label || lnk.type}
                        </span>
                        <span className="font-mono font-semibold text-primary">{lnk.targetId}</span>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await removeModuleLink(incident.id, lnk.id);
                          pushToast({ title: "Link removed & audited", variant: "success" });
                        }}
                        className="text-danger hover:underline cursor-pointer text-[11px]"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-text-muted text-[11px]">No typed module links yet.</div>
              )}
            </div>

            {(() => {
              const repeats = getRepeatIncidentsForProblem(incidents, incident).slice(0, 5);
              if (!repeats.length) return null;
              return (
                <div className="rounded-md border border-border p-3 space-y-2">
                  <div className="font-semibold text-text">
                    Repeat Incidents (same CI or category) · {repeats.length}
                  </div>
                  <div className="divide-y divide-border rounded border border-border bg-surface-2">
                    {repeats.map((rep) => (
                      <Link key={rep.id} href={`/incidents/${rep.id}`} className="flex items-center justify-between gap-2 px-2.5 py-1.5 hover:bg-surface">
                        <span className="truncate"><span className="font-mono text-primary">{rep.id}</span> · {rep.shortDescription}</span>
                        <StateBadge state={rep.state} />
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })()}

            {childIncidents.length > 0 && (
              <div>
                <div className="font-semibold mb-2">
                  Child Incidents (showing {childIncidents.length} of {incident.childCount || childIncidents.length}) · Resolve-sync enabled
                </div>
                <div className="rounded-md border border-border divide-y divide-border">
                  {childIncidents.map((ch) => (
                    <Link
                      key={ch.id}
                      href={`/incidents/${ch.id}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-surface-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-primary">{ch.id}</span>
                        <span className="truncate">{ch.shortDescription}</span>
                      </div>
                      <StateBadge state={ch.state} />
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="rounded-md border border-border p-2.5">
                <div className="text-text-muted">Problem</div>
                <div className="font-mono font-semibold mt-0.5">{incident.problemId || "—"}</div>
              </div>
              <div className="rounded-md border border-border p-2.5">
                <div className="text-text-muted">Known Error</div>
                <div className="font-mono font-semibold mt-0.5">{incident.knownErrorId || "—"}</div>
              </div>
              <div className="rounded-md border border-border p-2.5">
                <div className="text-text-muted">Caused-by Change</div>
                <div className="font-mono font-semibold mt-0.5">{incident.causedByChangeId || "—"}</div>
              </div>
            </div>

            {linkedAlerts.length > 0 && (
              <div>
                <div className="font-semibold mb-1.5">Monitoring Alerts</div>
                <div className="rounded-md border border-border divide-y divide-border">
                  {linkedAlerts.map((al) => (
                    <div key={al.id} className="px-3 py-2 flex items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-primary">{al.id}</span> · {al.source} · {al.metric}
                      </div>
                      <span className="text-text-muted">{formatRelativeTime(al.receivedAt)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </TabsContent>
        )}

        <TabsContent value="sla" className="space-y-3 text-xs">
          {[incident.slaResponse, incident.slaResolution].map((sla) => {
            if (!sla) return null;
            const info = computeSlaStatus(sla, nowMs, businessCalendar);
            const exp = explainSlaCalculation(sla, businessCalendar, nowMs);
            return (
              <div key={sla.id} className="rounded-lg border border-border p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-sm text-text">{sla.name}</div>
                    <div className="text-text-muted">
                      Calendar: {sla.calendar} · Target: {sla.targetMinutes}m
                    </div>
                  </div>
                  <SlaTimer sla={sla} />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-border text-[11px]">
                  <div>
                    <span className="text-text-muted">Started:</span>{" "}
                    <span suppressHydrationWarning>{formatDateTime(sla.startedAt, { includeAbbreviation: true })}</span>
                  </div>
                  <div>
                    <span className="text-text-muted">Escalation 75%:</span>{" "}
                    {info.percent >= 75 ? "Fired (Warning)" : "Pending"}
                  </div>
                  <div>
                    <span className="text-text-muted">Escalation 100%:</span>{" "}
                    {info.isBreached ? "Fired (Breach)" : "Pending"}
                  </div>
                </div>
                {exp && (
                  <div className="rounded border border-border bg-surface-2 px-2.5 py-2 text-[11px] text-text-muted space-y-1">
                    <div className="font-semibold text-text">How this due time was calculated</div>
                    <div>
                      Mode: <span className="text-text">{exp.modeLabel}</span> · Hours:{" "}
                      <span className="text-text">{exp.workingHoursLabel}</span> ({exp.calendarTimezone})
                    </div>
                    <div>
                      Holidays skipped:{" "}
                      <span className="text-text">
                        {exp.holidaysInWindow.length > 0 ? exp.holidaysInWindow.join(", ") : "None"}
                      </span>{" "}
                      · Paused time: <span className="text-text">{exp.pausedMinutes}m</span>
                    </div>
                    <div>
                      Due:{" "}
                      <span className="text-text" suppressHydrationWarning>
                        {exp.dueAt ? formatDateTime(exp.dueAt, { includeAbbreviation: true }) : "—"}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </TabsContent>

        {!isRequester && (
          <TabsContent value="audit">
            <AuditTimeline audit={incident.audit || []} recordId={incident.id} />
          </TabsContent>
        )}
      </Tabs>
    </section>
  );
}
