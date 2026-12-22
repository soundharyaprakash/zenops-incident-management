"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Flame,
  Video,
  Globe,
  Send,
  Clock,
  Users,
  FileCheck2,
  GitBranch,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/primitives";
import { RecordId } from "@/components/itsm/RecordId";
import { PriorityBadge } from "@/components/itsm/PriorityBadge";
import { StateBadge } from "@/components/itsm/StateBadge";
import { UserChip } from "@/components/itsm/UserChip";
import { MiniDependencyGraph } from "@/components/itsm/MiniDependencyGraph";
import { EmptyState } from "@/components/itsm/EmptyState";
import { OutOfScopeNotice } from "@/components/itsm/OutOfScopeNotice";
import { useIncidentStore } from "@/store/useIncidentStore";
import { useTicker } from "@/components/providers/TickerProvider";
import { useTimezone } from "@/components/providers/TimezoneProvider";
import { sendMajorUpdate, updateIncident } from "@/services/incident-service";
import { formatDurationMs } from "@/lib/rules/slaEngine";

const TEMPLATES = {
  Initial: "We are investigating an active P1 disruption affecting this service. Engineering war room is engaged.",
  Update: "Root cause analysis is underway and mitigation steps are being executed. Next update in 30 minutes.",
  Resolved: "Service has been restored and verified across all branches. Monitoring remains heightened.",
};

export default function MajorIncidentCommandCenterPage() {
  const { id } = useParams();
  const nowMs = useTicker();
  const { formatDateTime } = useTimezone();

  const incidents = useIncidentStore((s) => s.incidents);
  const pushToast = useIncidentStore((s) => s.pushToast);

  const mi = useMemo(() => incidents.find((i) => i.id === id) || null, [incidents, id]);

  const [template, setTemplate] = useState("Update");
  const [recipients, setRecipients] = useState("All Employees, Executive Leadership");
  const [message, setMessage] = useState(TEMPLATES.Update);
  const [nextUpdateMin, setNextUpdateMin] = useState(30);

  if (!mi) {
    return (
      <EmptyState
        title={`Major Incident ${id} not found`}
        action={
          <Button asChild size="sm" variant="primary">
            <Link href="/incidents/major">Back to Major Incidents</Link>
          </Button>
        }
      />
    );
  }

  const elapsedMs = Math.max(0, nowMs - new Date(mi.openedAt).getTime());
  const nextUpdateMs = mi.nextUpdateDueAt
    ? Math.max(0, new Date(mi.nextUpdateDueAt).getTime() - nowMs)
    : 0;
  const children = incidents.filter((i) => (mi.childIds || []).includes(i.id));

  return (
    <div className="space-y-4">
      <OutOfScopeNotice record={mi} />
      {/* Red-accent Command Header */}
      <div className="rounded-lg border border-danger-border bg-surface p-4 border-t-4 border-t-danger space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded bg-danger px-2 py-0.5 text-[11px] font-semibold text-white">
                <Flame className="h-3 w-3" /> MAJOR INCIDENT COMMAND
              </span>
              <RecordId id={mi.id} />
              <PriorityBadge priority={mi.priority} />
              <StateBadge state={mi.state} />
            </div>
            <h1 className="text-lg font-semibold text-text">{mi.shortDescription}</h1>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {mi.warRoomUrl && (
              <Button asChild size="sm" variant="danger">
                <a href={mi.warRoomUrl} target="_blank" rel="noreferrer">
                  <Video className="h-3.5 w-3.5" /> Join War Room
                </a>
              </Button>
            )}
            <Button asChild size="sm" variant="secondary">
              <Link href={`/incidents/${mi.id}`}>Open Incident Record</Link>
            </Button>
          </div>
        </div>

        {/* Big Counters */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2 border-t border-border">
          <div className="rounded-md bg-surface-2 border border-border p-2.5">
            <div className="text-meta text-text-muted">Elapsed Time</div>
            <div className="text-major-timer font-mono font-semibold text-danger tabular-nums">
              {formatDurationMs(elapsedMs)}
            </div>
          </div>
          <div className="rounded-md bg-surface-2 border border-border p-2.5">
            <div className="text-meta text-text-muted">Next Update Due</div>
            <div
              className={`text-kpi font-mono font-semibold tabular-nums ${
                nextUpdateMs < 5 * 60_000 ? "text-danger" : "text-warning"
              }`}
            >
              {formatDurationMs(nextUpdateMs)}
            </div>
          </div>
          <div className="rounded-md bg-surface-2 border border-border p-2.5">
            <div className="text-meta text-text-muted">Users Affected</div>
            <div className="text-kpi font-mono font-semibold text-text tabular-nums flex items-center gap-1.5">
              <Users className="h-4 w-4 text-text-muted" /> {mi.usersAffected || 199}
            </div>
          </div>
          <div className="rounded-md bg-surface-2 border border-border p-2.5 flex flex-col justify-between gap-1.5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-meta text-text-muted">Status Page</div>
                <div className="text-secondary font-semibold flex items-center gap-1 mt-0.5">
                  <Globe className="h-3.5 w-3.5 text-primary" />
                  {mi.statusPagePublished ? "Published (Public)" : "Internal only"}
                </div>
              </div>
              <Switch
                checked={Boolean(mi.statusPagePublished)}
                onCheckedChange={(v) =>
                  updateIncident(mi.id, { statusPagePublished: Boolean(v) }).then(() =>
                    pushToast({
                      title: v ? "Published to Status Page" : "Unpublished from Status Page",
                      variant: "success",
                    })
                  )
                }
              />
            </div>
            {mi.statusPagePublished && (
              <div className="rounded border border-border bg-surface px-2 py-1 text-meta text-text-muted truncate">
                Preview: Investigating disruption on {mi.shortDescription}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-4 items-start">
        <div className="space-y-4">
          {/* Stakeholder Communication Composer */}
          <section className="rounded-lg border border-border bg-surface p-4 space-y-3">
            <h2 className="text-sm font-semibold">Stakeholder Communication</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div>
                <label className="block text-text-muted mb-1">Template</label>
                <select
                  value={template}
                  onChange={(e) => {
                    setTemplate(e.target.value);
                    setMessage(TEMPLATES[e.target.value] || "");
                  }}
                  className="h-8 w-full rounded-md border border-border bg-surface px-2"
                >
                  <option value="Initial">Initial</option>
                  <option value="Update">Update</option>
                  <option value="Resolved">Resolved</option>
                </select>
              </div>
              <div>
                <label className="block text-text-muted mb-1">Recipients</label>
                <Input value={recipients} onChange={(e) => setRecipients(e.target.value)} />
              </div>
              <div>
                <label className="block text-text-muted mb-1">Next update in (min)</label>
                <Input
                  type="number"
                  value={nextUpdateMin}
                  onChange={(e) => setNextUpdateMin(Number(e.target.value))}
                />
              </div>
            </div>
            <Textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
            <div className="flex justify-end">
              <Button
                size="sm"
                variant="primary"
                onClick={async () => {
                  await sendMajorUpdate(mi.id, {
                    template,
                    recipients,
                    message,
                    nextUpdateMinutes: nextUpdateMin,
                  });
                  pushToast({ title: "Stakeholder update sent", variant: "success" });
                }}
              >
                <Send className="h-3.5 w-3.5" /> Send Update
              </Button>
            </div>

            {/* Comms Log */}
            <div className="pt-2 border-t border-border space-y-2">
              <div className="text-xs font-semibold text-text-muted">Communication Log</div>
              {(mi.stakeholderComms || []).map((c) => (
                <div key={c.id} className="rounded-md border border-border bg-surface-2 p-2.5 text-xs space-y-1">
                  <div className="flex items-center justify-between text-text-muted">
                    <span className="font-semibold text-text">{c.template} · {c.recipients}</span>
                    <span className="tabular-nums" suppressHydrationWarning>{formatDateTime(c.sentAt, { includeAbbreviation: true })}</span>
                  </div>
                  <p className="text-text">{c.message}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Linked Child Incidents */}
          <section className="rounded-lg border border-border bg-surface p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold flex items-center gap-1.5">
                <GitBranch className="h-4 w-4 text-text-muted" />
                Linked Child Incidents ({mi.childCount || children.length})
              </h2>
              <span className="text-xs text-text-muted">Showing {children.length} recent</span>
            </div>
            <div className="rounded-md border border-border divide-y divide-border text-xs">
              {children.map((ch) => (
                <Link
                  key={ch.id}
                  href={`/incidents/${ch.id}`}
                  className="flex items-center justify-between px-3 py-2 hover:bg-surface-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-primary">{ch.id}</span>
                    <span className="truncate">{ch.shortDescription}</span>
                  </div>
                  <StateBadge state={ch.state} />
                </Link>
              ))}
            </div>
          </section>
        </div>

        {/* Right: Roles, Impacted CIs, PIR */}
        <aside className="space-y-4">
          <div className="rounded-lg border border-border bg-surface p-4 space-y-2.5 text-xs">
            <h2 className="text-sm font-semibold">Command Roles</h2>
            <div className="flex items-center justify-between">
              <span className="text-text-muted">Major Incident Manager</span>
              <UserChip userId={mi.majorIncidentManagerId || mi.assignedToId} compact />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-muted">Comms Lead</span>
              <UserChip userId={mi.majorRoles?.commsLeadId || "usr-04"} compact />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-muted">Tech Lead</span>
              <UserChip userId={mi.majorRoles?.techLeadId || "usr-08"} compact />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-muted">Scribe</span>
              <UserChip userId={mi.majorRoles?.scribeId || "usr-05"} compact />
            </div>
          </div>

          <div className="rounded-lg border border-border bg-surface p-4 space-y-2">
            <h2 className="text-sm font-semibold">Impacted Service Topology</h2>
            <MiniDependencyGraph ciId={mi.ciId} height={200} />
          </div>

          <div className="rounded-lg border border-border bg-surface p-4 space-y-2 text-xs">
            <h2 className="text-sm font-semibold flex items-center gap-1.5">
              <FileCheck2 className="h-4 w-4 text-accent" />
              Post-Incident Review (PIR)
            </h2>
            <p className="text-text-muted">
              A linked PIR is mandatory before closing this Major Incident.
            </p>
            {mi.pirId ? (
              <div className="rounded border border-success-border bg-success-bg px-2.5 py-2 text-success font-medium">
                Linked PIR: <span className="font-mono">{mi.pirId}</span>
              </div>
            ) : (
              <Button
                size="sm"
                variant="secondary"
                className="w-full"
                onClick={() =>
                  updateIncident(mi.id, { pirId: `PIR-${mi.id.slice(-4)}` }).then(() =>
                    pushToast({ title: "Post-Incident Review created & linked", variant: "success" })
                  )
                }
              >
                Create & Link PIR
              </Button>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
