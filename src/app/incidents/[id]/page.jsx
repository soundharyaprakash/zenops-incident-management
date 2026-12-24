"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Copy,
  Crown,
  Flame,
  GitBranch,
  MoreHorizontal,
  PanelRightClose,
  PanelRightOpen,
  PauseCircle,
  Printer,
  RotateCcw,
  Star,
  UserPlus,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/primitives";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PriorityBadge } from "@/components/itsm/PriorityBadge";
import { StateBadge } from "@/components/itsm/StateBadge";
import { SlaTimer } from "@/components/itsm/SlaTimer";
import { RecordId } from "@/components/itsm/RecordId";
import { UserChip } from "@/components/itsm/UserChip";
import { CiChip } from "@/components/itsm/CiChip";
import { StateStepper } from "@/components/itsm/StateStepper";
import { JournalComposer } from "@/components/itsm/JournalComposer";
import { JournalEntry } from "@/components/itsm/JournalEntry";
import { TransitionDialog } from "@/components/itsm/TransitionDialog";
import { AuditTimeline } from "@/components/itsm/AuditTimeline";
import { MiniDependencyGraph } from "@/components/itsm/MiniDependencyGraph";
import { WorkspaceSkeleton } from "@/components/itsm/Skeletons";
import { EmptyState } from "@/components/itsm/EmptyState";
import { OutOfScopeNotice } from "@/components/itsm/OutOfScopeNotice";
import { useIncidentStore } from "@/store/useIncidentStore";
import { usePermission } from "@/lib/rbac";
import { filterIncidentForRole, isRequesterRole } from "@/lib/rules/rbacRules";
import { useTicker } from "@/components/providers/TickerProvider";
import { useTimezone } from "@/components/providers/TimezoneProvider";
import {
  addJournalEntry,
  addModuleLink,
  createIncident,
  createIncidentFromFailedChange,
  promoteToMajor,
  removeModuleLink,
  submitIncidentSurvey,
  transitionIncident,
  updateIncident,
} from "@/services/incident-service";
import {
  MODULE_LINK_TYPES,
  getChangesLast7Days,
  getRepeatIncidentsForProblem,
} from "@/lib/rules/moduleLinks";
import { canTransition, getPrimaryActionForState } from "@/lib/rules/stateMachine";
import { computeSlaStatus, formatDurationMs } from "@/lib/rules/slaEngine";
import { USER_MAP, USERS } from "@/data/users";
import { GROUP_MAP, GROUPS } from "@/data/groups";
import { BUSINESS_SERVICES, RESOLUTION_CODES, SERVICE_MAP } from "@/data/services";
import { CI_MAP, CIS } from "@/data/cis";
import { KNOWLEDGE_ARTICLES } from "@/data/knowledge";
import { MONITORING_ALERTS } from "@/data/alerts";
import { copyToClipboard, formatRelativeTime, cn } from "@/utils";

export default function IncidentWorkspacePage() {
  const { id } = useParams();
  const router = useRouter();
  const nowMs = useTicker();
  const { formatDateTime } = useTimezone();

  const incidents = useIncidentStore((s) => s.incidents);
  const settings = useIncidentStore((s) => s.settings);
  const currentUserId = useIncidentStore((s) => s.currentUserId);
  const currentRole = useIncidentStore((s) => s.currentRole);
  const isRequester = isRequesterRole(currentRole);
  const pushToast = useIncidentStore((s) => s.pushToast);
  const recordRecentIncident = useIncidentStore((s) => s.recordRecentIncident);
  const canPromoteMajor = usePermission("incident:promote_major");
  const canCancel = usePermission("incident:cancel");

  const [mounted, setMounted] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    setMounted(true);
    if (id) recordRecentIncident(id);
    const onScroll = () => setScrolled(window.scrollY > 140);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [id, recordRecentIncident]);

  const rawIncident = useMemo(
    () => incidents.find((i) => i.id === id) || null,
    [incidents, id]
  );

  const incident = useMemo(
    () => filterIncidentForRole(rawIncident, currentRole, currentUserId),
    [rawIncident, currentRole, currentUserId]
  );

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [rightOpen, setRightOpen] = useState(true);
  const [journalFilter, setJournalFilter] = useState("all");
  const [transitionTarget, setTransitionTarget] = useState(null);
  const [transitionOpen, setTransitionOpen] = useState(false);
  const [promoteOpen, setPromoteOpen] = useState(false);
  const [promoteMimId, setPromoteMimId] = useState("usr-07");
  const [csat, setCsat] = useState(0);
  const [surveyComment, setSurveyComment] = useState("");
  const [linkType, setLinkType] = useState("caused_by_change");
  const [linkTargetId, setLinkTargetId] = useState("");
  const [activeTab, setActiveTab] = useState("activity");

  if (!mounted) return <WorkspaceSkeleton />;

  if (!rawIncident) {
    return (
      <EmptyState
        title={`Incident ${id} not found`}
        description="It may have been removed or demo data was reset."
        action={
          <Button asChild variant="primary" size="sm">
            <Link href="/incidents">Back to Incident Queue</Link>
          </Button>
        }
      />
    );
  }

  if (!incident) {
    return (
      <EmptyState
        title="Access denied"
        description="As a Requester, you can only view incidents you reported or are affected by."
        action={
          <Button asChild variant="primary" size="sm">
            <Link href="/incidents">Back to My Incidents</Link>
          </Button>
        }
      />
    );
  }

  const caller = USER_MAP[incident.callerId];
  const ci = CI_MAP[incident.ciId];
  const primaryAction = getPrimaryActionForState(incident.state);
  const groupMembers = USERS.filter((u) => u.groupIds.includes(incident.assignmentGroupId));
  const slaResInfo = computeSlaStatus(incident.slaResolution, nowMs);

  const filteredJournal = (incident.journal || []).filter((j) =>
    journalFilter === "all" ? true : j.type === journalFilter
  );

  const linkedAlerts = MONITORING_ALERTS.filter((a) =>
    (incident.alertIds || []).includes(a.id)
  );
  const linkedKnowledge = KNOWLEDGE_ARTICLES.filter(
    (kb) =>
      (incident.knowledgeIds || []).includes(kb.id) ||
      kb.id === incident.knownErrorId ||
      kb.category === incident.category
  );

  const childIncidents = incidents.filter((i) => (incident.childIds || []).includes(i.id));
  const similarResolved = incidents
    .filter(
      (i) =>
        i.id !== incident.id &&
        (i.state === "Resolved" || i.state === "Closed") &&
        (i.ciId === incident.ciId || i.category === incident.category)
    )
    .slice(0, 3);

  const handleStateClick = async (targetState) => {
    if (["On Hold", "Resolved", "Reopened", "Cancelled"].includes(targetState)) {
      setTransitionTarget(targetState);
      setTransitionOpen(true);
      return;
    }
    try {
      await transitionIncident(incident.id, targetState, {
        expectedVersion: incident.version,
      });
      pushToast({ title: `${incident.id} moved to ${targetState}`, variant: "success" });
    } catch (err) {
      pushToast({
        title: err.code === "VERSION_CONFLICT" ? "Version conflict" : err.message,
        description: err.code === "VERSION_CONFLICT" ? err.message : undefined,
        variant: "danger",
      });
    }
  };

  const handleConfirmTransition = async (meta) => {
    try {
      await transitionIncident(incident.id, meta.targetState, {
        ...meta,
        expectedVersion: incident.version,
      });
      setTransitionOpen(false);
      pushToast({
        title: `${incident.id} moved to ${meta.targetState}`,
        description: meta.resolveChildren ? "Child incidents resolved and synced." : undefined,
        variant: "success",
      });
    } catch (err) {
      pushToast({
        title: err.code === "VERSION_CONFLICT" ? "Version conflict" : err.message,
        description: err.code === "VERSION_CONFLICT" ? err.message : undefined,
        variant: "danger",
      });
    }
  };

  const handleClone = async () => {
    const cloned = await createIncident({
      ...incident,
      shortDescription: `[Clone] ${incident.shortDescription}`,
      assignedToId: null,
    });
    pushToast({ title: `Cloned as ${cloned.id}`, variant: "success" });
    router.push(`/incidents/${cloned.id}`);
  };

  const safeUpdate = async (patch, successTitle) => {
    try {
      await updateIncident(incident.id, patch, { expectedVersion: incident.version });
      if (successTitle) pushToast({ title: successTitle, variant: "success" });
    } catch (err) {
      pushToast({
        title: err.code === "VERSION_CONFLICT" ? "Version conflict" : err.message,
        description: err.code === "VERSION_CONFLICT" ? err.message : undefined,
        variant: "danger",
      });
    }
  };

  return (
    <div className="space-y-4">
      {/* Scroll-Compacted 1-Row Sticky Bar */}
      {scrolled && (
        <div className="sticky top-14 z-20 -mx-4 md:-mx-6 px-4 md:px-6 py-2 bg-surface/95 backdrop-blur-sm border-b border-border flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-2 min-w-0">
            <RecordId id={incident.id} />
            <PriorityBadge priority={incident.priority} compact />
            <StateBadge state={incident.state} variant="dot" />
            <span className="truncate text-section font-semibold text-text">
              {incident.shortDescription}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <SlaTimer sla={incident.slaResolution} compact showBar={false} className="min-w-0" />
            {primaryAction && (
              <Button size="xs" variant="primary" onClick={() => handleStateClick(primaryAction.targetState)}>
                {primaryAction.label}
              </Button>
            )}
          </div>
        </div>
      )}

      <OutOfScopeNotice record={incident} />

      {/* Full Header Region */}
      <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
        {/* Row 1 */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <RecordId id={incident.id} />
              <PriorityBadge priority={incident.priority} />
              <StateBadge state={incident.state} />
              {incident.isMajor && (
                <Link
                  href={`/incidents/major/${incident.id}`}
                  className="inline-flex items-center gap-1 rounded-[5px] bg-danger px-2 py-0.5 text-[11px] font-semibold text-white hover:opacity-90"
                >
                  <Flame className="h-3 w-3" /> MAJOR
                </Link>
              )}
              {caller?.isVip && (
                <span className="inline-flex items-center gap-1 rounded-[5px] border border-warning-border bg-warning-bg px-1.5 py-0.5 text-[11px] font-semibold text-warning">
                  <Crown className="h-3 w-3" /> VIP
                </span>
              )}
              {incident.reopenCount > 0 && (
                <span className="rounded border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-text-muted">
                  Reopened ×{incident.reopenCount}
                </span>
              )}
            </div>

            {editingTitle ? (
              <div className="flex items-center gap-2 max-w-2xl">
                <Input
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && titleDraft.trim()) {
                      safeUpdate({ shortDescription: titleDraft.trim() });
                      setEditingTitle(false);
                    } else if (e.key === "Escape") {
                      setEditingTitle(false);
                    }
                  }}
                />
                <Button
                  size="xs"
                  variant="primary"
                  onClick={() => {
                    if (titleDraft.trim()) {
                      safeUpdate({ shortDescription: titleDraft.trim() });
                    }
                    setEditingTitle(false);
                  }}
                >
                  Save
                </Button>
              </div>
            ) : (
              <h1
                onClick={() => {
                  setTitleDraft(incident.shortDescription);
                  setEditingTitle(true);
                }}
                title="Click to edit short description"
                className="text-base font-semibold text-text hover:text-primary cursor-text"
              >
                {incident.shortDescription}
              </h1>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
            {!isRequester && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  safeUpdate(
                    {
                      assignedToId: currentUserId,
                      state: incident.state === "New" ? "Assigned" : incident.state,
                    },
                    `Assigned ${incident.id} to you`
                  )
                }
              >
                <UserPlus className="h-3.5 w-3.5" /> Assign to me
              </Button>
            )}

            {primaryAction && (
              <Button
                size="sm"
                variant="primary"
                onClick={() => handleStateClick(primaryAction.targetState)}
              >
                {primaryAction.label}
              </Button>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon-sm" variant="secondary" aria-label="More incident actions">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                {canTransition(incident, "On Hold").allowed && (
                  <DropdownMenuItem onClick={() => handleStateClick("On Hold")}>
                    <PauseCircle className="h-3.5 w-3.5" /> Put on hold
                  </DropdownMenuItem>
                )}
                {canTransition(incident, "Reopened").allowed && (
                  <DropdownMenuItem onClick={() => handleStateClick("Reopened")}>
                    <RotateCcw className="h-3.5 w-3.5" /> Reopen incident
                  </DropdownMenuItem>
                )}
                {!incident.isMajor && (
                  <DropdownMenuItem
                    disabled={!canPromoteMajor}
                    onClick={() => canPromoteMajor && setPromoteOpen(true)}
                  >
                    <Flame className="h-3.5 w-3.5 text-danger" />
                    {canPromoteMajor ? "Promote to Major" : "Promote to Major (Manager role)"}
                  </DropdownMenuItem>
                )}
                {incident.isMajor && (
                  <DropdownMenuItem onClick={() => router.push(`/incidents/major/${incident.id}`)}>
                    <Flame className="h-3.5 w-3.5 text-danger" /> Open Major Command Center
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  onClick={() =>
                    updateIncident(incident.id, { problemId: "PRB-000045" }).then(() =>
                      pushToast({ title: "Linked to PRB-000045", variant: "success" })
                    )
                  }
                >
                  <Wrench className="h-3.5 w-3.5" /> Link Problem
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleClone}>
                  <Copy className="h-3.5 w-3.5" /> Clone incident
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    copyToClipboard(window.location.href);
                    pushToast({ title: "Link copied", variant: "success" });
                  }}
                >
                  Copy link
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => window.print()}>
                  <Printer className="h-3.5 w-3.5" /> Print
                </DropdownMenuItem>
                {canTransition(incident, "Cancelled").allowed && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      disabled={!canCancel}
                      onClick={() => canCancel && handleStateClick("Cancelled")}
                      className="text-danger"
                    >
                      {canCancel ? "Cancel incident" : "Cancel incident (Manager role)"}
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              size="icon-sm"
              variant="ghost"
              onClick={() => setRightOpen(!rightOpen)}
              title={rightOpen ? "Hide context panel" : "Show context panel"}
              aria-label="Toggle context panel"
            >
              {rightOpen ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        {/* Row 2: StateStepper */}
        <StateStepper incident={incident} onSelectState={handleStateClick} />

        {/* Row 3: SLA Band */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 rounded-md border border-border bg-surface-2 p-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                First Response SLA
              </div>
              <div className="text-[11px] text-text-muted">
                Target: {incident.slaResponse?.targetMinutes}m
              </div>
            </div>
            <SlaTimer sla={incident.slaResponse} compact className="w-44" />
          </div>

          <div className="flex items-center justify-between gap-3 md:border-l md:border-border md:pl-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Resolution SLA
              </div>
              <div className="text-[11px] text-text-muted tabular-nums">
                Breach risk: {slaResInfo.breachRiskPercent}% · Due in {caller?.timezone || "IST"}
              </div>
            </div>
            <SlaTimer sla={incident.slaResolution} className="w-48" />
          </div>
        </div>

        {/* Banners: On Hold / Auto-Close / Known Error */}
        {incident.state === "On Hold" && (
          <div className="flex items-center justify-between gap-2 rounded-md border border-warning-border bg-warning-bg px-3 py-2 text-xs text-warning">
            <span className="flex items-center gap-2 font-medium">
              <PauseCircle className="h-4 w-4 shrink-0" />
              SLA paused — On Hold: {incident.onHoldReason || "Awaiting external input"}
            </span>
            <Button size="xs" variant="secondary" onClick={() => handleStateClick("In Progress")}>
              Resume work
            </Button>
          </div>
        )}

        {incident.state === "Resolved" && (
          <div className="flex items-center justify-between gap-2 rounded-md border border-success-border bg-success-bg px-3 py-2 text-xs text-success">
            <span className="flex items-center gap-2 font-medium">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Auto-closes in{" "}
              {incident.autoCloseAt
                ? formatDurationMs(Math.max(0, new Date(incident.autoCloseAt).getTime() - nowMs))
                : `${settings.autoCloseDays}d`}{" "}
              unless the caller rejects the fix.
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <Button size="xs" variant="primary" onClick={() => handleStateClick("Closed")}>
                Confirm resolution
              </Button>
              <Button size="xs" variant="secondary" onClick={() => handleStateClick("In Progress")}>
                Reopen
              </Button>
            </div>
          </div>
        )}

        {incident.state === "Closed" && (
          <div className="rounded-md border border-border bg-surface-2 px-3 py-2.5 text-xs space-y-2">
            {incident.survey ? (
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-text">
                  Satisfaction survey submitted: <strong>{incident.survey.rating}/5</strong>
                  {incident.survey.comment ? ` — "${incident.survey.comment}"` : ""}
                </span>
                <span className="text-text-muted">Thank you</span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-text">How was your resolution experience?</span>
                  <span className="inline-flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setCsat(n)}
                        className="cursor-pointer"
                        aria-label={`Survey ${n} stars`}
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
                <div className="flex items-center gap-2">
                  <Input
                    value={surveyComment}
                    onChange={(e) => setSurveyComment(e.target.value)}
                    placeholder="Optional feedback…"
                    className="h-7 w-44 text-xs"
                  />
                  <Button
                    size="xs"
                    variant="primary"
                    disabled={csat < 1}
                    onClick={async () => {
                      await submitIncidentSurvey(incident.id, { rating: csat, comment: surveyComment });
                      pushToast({ title: "Survey submitted", variant: "success" });
                    }}
                  >
                    Submit
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {incident.knownErrorId && (
          <div className="flex items-start gap-2 rounded-md border border-info-border bg-info-bg px-3 py-2 text-xs text-info">
            <BookOpen className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">
                Known Error {incident.knownErrorId} Workaround:
              </span>{" "}
              <span className="text-text">{incident.workaround}</span>
            </div>
          </div>
        )}
      </div>

      {/* 3-Column Body */}
      <div
        className={cn(
          "grid grid-cols-1 gap-4 items-start",
          rightOpen ? "lg:grid-cols-[280px_1fr_320px]" : "lg:grid-cols-[280px_1fr]"
        )}
      >
        {/* Left: Details Panel */}
        <aside className="rounded-lg border border-border bg-surface p-3.5 space-y-4 text-xs">
          <div>
            <div className="font-semibold uppercase tracking-wider text-[10px] text-text-muted mb-2">
              People
            </div>
            <div className="space-y-2">
              <div>
                <div className="text-text-muted mb-0.5">Caller</div>
                <UserChip userId={incident.callerId} />
              </div>
              <div>
                <div className="text-text-muted mb-0.5">Affected user</div>
                <UserChip userId={incident.affectedUserId} />
              </div>
            </div>
          </div>

          <div className="border-t border-border pt-3 space-y-2.5">
            <div className="font-semibold uppercase tracking-wider text-[10px] text-text-muted">
              Classification
            </div>
            <div>
              <label className="block text-text-muted mb-1">Business service</label>
              <select
                value={incident.businessServiceId || ""}
                onChange={(e) => safeUpdate({ businessServiceId: e.target.value })}
                className="h-7 w-full rounded border border-border bg-surface px-2 text-xs"
              >
                {BUSINESS_SERVICES.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-text-muted mb-1">Configuration item</label>
              <select
                value={incident.ciId || ""}
                onChange={(e) => safeUpdate({ ciId: e.target.value })}
                className="h-7 w-full rounded border border-border bg-surface px-2 text-xs"
              >
                <option value="">None</option>
                {CIS.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="flex justify-between">
              <span className="text-text-muted">Category</span>
              <span className="font-medium">{incident.category} › {incident.subcategory}</span>
            </div>
          </div>

          <div className="border-t border-border pt-3 space-y-2.5">
            <div className="font-semibold uppercase tracking-wider text-[10px] text-text-muted">
              Assignment
            </div>
            <div>
              <label className="block text-text-muted mb-1">Assignment group</label>
              <select
                value={incident.assignmentGroupId || ""}
                onChange={(e) =>
                  safeUpdate({
                    assignmentGroupId: e.target.value,
                    assignedToId: null,
                  })
                }
                className="h-7 w-full rounded border border-border bg-surface px-2 text-xs"
              >
                {GROUPS.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-text-muted mb-1">Assigned to</label>
              <select
                value={incident.assignedToId || ""}
                onChange={(e) =>
                  safeUpdate({ assignedToId: e.target.value || null })
                }
                className="h-7 w-full rounded border border-border bg-surface px-2 text-xs"
              >
                <option value="">Unassigned</option>
                {groupMembers.map((u) => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </select>
            </div>
            <div className="flex justify-between">
              <span className="text-text-muted">Escalation</span>
              <span className="font-mono font-medium">{incident.escalationLevel || "L1"}</span>
            </div>
          </div>

          <div className="border-t border-border pt-3 space-y-1.5">
            <div className="font-semibold uppercase tracking-wider text-[10px] text-text-muted">
              Metadata
            </div>
            <div className="flex justify-between">
              <span className="text-text-muted">Channel</span>
              <span>{incident.channel}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-muted">Opened</span>
              <span className="tabular-nums" title={formatDateTime(incident.openedAt, { includeAbbreviation: true })}>
                {formatRelativeTime(incident.openedAt)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-muted">Users affected</span>
              <span className="font-mono tabular-nums">{incident.usersAffected || 1}</span>
            </div>
          </div>
        </aside>

        {/* Center: Tabs */}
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
                <label className="block text-xs font-medium text-text-muted mb-1">
                  Workaround
                </label>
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

              {/* Typed Module Links (Phase 7) */}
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

              {/* Repeat incidents for Problem correlation */}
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
                const info = computeSlaStatus(sla, nowMs);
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

        {/* Right: Context Panel */}
        {rightOpen && (
          <aside className="space-y-3 text-xs">
            {/* Caller Card */}
            {caller && (
              <div className="rounded-lg border border-border bg-surface p-3.5 space-y-2">
                <div className="font-semibold uppercase tracking-wider text-[10px] text-text-muted">
                  Caller Context
                </div>
                <UserChip user={caller} showTitle />
                <div className="grid grid-cols-2 gap-1.5 text-[11px] text-text-muted pt-1">
                  <div>Location: <span className="text-text">{caller.location}</span></div>
                  <div>Dept: <span className="text-text">{caller.department}</span></div>
                  <div>Phone: <span className="text-text">{caller.phone}</span></div>
                  <div>TZ: <span className="text-text">{caller.timezone}</span></div>
                </div>
              </div>
            )}

            {/* CI Card + Dependency Graph (hidden from Requesters) */}
            {!isRequester && (
              <div className="rounded-lg border border-border bg-surface p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold uppercase tracking-wider text-[10px] text-text-muted">
                    Configuration Item
                  </span>
                  {ci && (
                    <span className="font-mono text-[11px] font-semibold text-accent">
                      Trust {ci.trustScore}%
                    </span>
                  )}
                </div>
                {incident.ciId && !ci ? (
                  <div className="rounded border border-warning-border bg-warning-bg/30 p-2.5 text-[11px] text-warning">
                    Linked CI <span className="font-mono font-semibold">{incident.ciId}</span> was not found in the CMDB (missing or deleted).
                  </div>
                ) : (
                  <>
                    <CiChip ciId={incident.ciId} />
                    {ci && (
                      <div className="grid grid-cols-2 gap-1.5 text-[11px] text-text-muted">
                        <div>Owner: <span className="text-text">{USER_MAP[ci.ownerId]?.name || "—"}</span></div>
                        <div>Group: <span className="text-text">{GROUP_MAP[ci.supportGroupId]?.name || "—"}</span></div>
                        <div>Criticality: <span className="text-text">{ci.environment === "Production" ? "Tier 1 (High)" : "Tier 2"}</span></div>
                        <div>Impacted: <span className="text-text">{SERVICE_MAP[ci.businessServiceId]?.name || "—"}</span></div>
                      </div>
                    )}
                    <MiniDependencyGraph ciId={incident.ciId} height={190} />
                    {ci && (() => {
                      const recent7d = getChangesLast7Days(ci, nowMs);
                      if (!recent7d.length) return (
                        <div className="text-[11px] text-text-muted">No changes in the last 7 days.</div>
                      );
                      return (
                        <div className="pt-1 space-y-1">
                          <div className="text-[11px] font-semibold text-text-muted">
                            Changes (last 7 days)
                          </div>
                          {recent7d.map((chg) => (
                            <div key={chg.id} className="rounded border border-border bg-surface-2 px-2 py-1 text-[11px]">
                              <span className="font-mono text-primary">{chg.id}</span> · {chg.title}
                            </div>
                          ))}
                        </div>
                      );
                    })()}
                  </>
                )}
              </div>
            )}

            {/* Suggested Knowledge */}
            <div className="rounded-lg border border-border bg-surface p-3.5 space-y-2">
              <div className="font-semibold uppercase tracking-wider text-[10px] text-text-muted">
                Knowledge & Workarounds
              </div>
              {linkedKnowledge.slice(0, 2).map((kb) => (
                <div key={kb.id} className="rounded-md border border-border bg-surface-2 p-2 space-y-1">
                  <div className="font-mono text-[11px] text-accent font-semibold">{kb.id}</div>
                  <div className="font-medium text-text">{kb.title}</div>
                  <div className="text-[11px] text-text-muted line-clamp-2">{kb.workaround}</div>
                </div>
              ))}
            </div>

            {/* Similar Resolved Incidents */}
            {similarResolved.length > 0 && (
              <div className="rounded-lg border border-border bg-surface p-3.5 space-y-2">
                <div className="font-semibold uppercase tracking-wider text-[10px] text-text-muted">
                  Similar Resolved Incidents
                </div>
                {similarResolved.map((sim) => (
                  <Link
                    key={sim.id}
                    href={`/incidents/${sim.id}`}
                    className="block rounded-md border border-border bg-surface-2 p-2 hover:border-primary/60"
                  >
                    <div className="font-mono text-[11px] text-primary">{sim.id}</div>
                    <div className="truncate font-medium text-text">{sim.shortDescription}</div>
                    <div className="text-[11px] text-text-muted truncate mt-0.5">
                      Fix: {sim.resolutionNotes}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Transition Dialog */}
      <TransitionDialog
        open={transitionOpen}
        onOpenChange={setTransitionOpen}
        incident={incident}
        targetState={transitionTarget}
        onConfirm={handleConfirmTransition}
        onJumpToField={() => setActiveTab("resolution")}
      />

      {/* Promote to Major Modal */}
      <Dialog open={promoteOpen} onOpenChange={setPromoteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Promote {incident.id} to Major Incident</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div className="rounded-md border border-danger-border bg-danger-bg p-2.5 text-danger space-y-1">
              <div className="font-semibold flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5" /> Major Incident Criteria
              </div>
              <p>P1 severity, multi-branch impact, or revenue-critical business service.</p>
            </div>
            <div>
              <label className="block font-medium text-text-muted mb-1">
                Major Incident Manager (MIM)
              </label>
              <select
                value={promoteMimId}
                onChange={(e) => setPromoteMimId(e.target.value)}
                className="h-8 w-full rounded-md border border-border bg-surface px-2.5 text-[13px]"
              >
                {USERS.filter((u) => !u.isSystem).map((u) => (
                  <option key={u.id} value={u.id}>{u.name} ({u.title})</option>
                ))}
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setPromoteOpen(false)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={async () => {
                await promoteToMajor(incident.id, { majorIncidentManagerId: promoteMimId });
                setPromoteOpen(false);
                pushToast({ title: `${incident.id} promoted to Major Incident`, variant: "warning" });
                router.push(`/incidents/major/${incident.id}`);
              }}
            >
              Promote & Open Command Center
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
