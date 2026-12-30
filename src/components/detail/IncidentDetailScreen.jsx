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
import { Input } from "@/components/ui/input";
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
import { StateStepper } from "@/components/itsm/StateStepper";
import { TransitionDialog } from "@/components/itsm/TransitionDialog";
import { WorkspaceSkeleton } from "@/components/itsm/Skeletons";
import { EmptyState } from "@/components/ui/empty-state";
import { OutOfScopeNotice } from "@/components/itsm/OutOfScopeNotice";
import { useIncidentStore } from "@/store/useIncidentStore";
import { useCmdbData } from "@/components/providers/CmdbDataProvider";
import { usePermission } from "@/lib/rbac";
import { filterIncidentForRole, isRequesterRole } from "@/lib/rules/rbacRules";
import { useTicker } from "@/components/providers/TickerProvider";
import { useTimezone } from "@/components/providers/TimezoneProvider";
import {
  createIncident,
  getBusinessServices,
  getGroupMap,
  getGroups,
  getKnowledgeArticles,
  getMonitoringAlerts,
  getResolutionCodes,
  getServiceMap,
  getUserMap,
  getUsers,
  promoteToMajor,
  submitIncidentSurvey,
  transitionIncident,
  updateIncident,
} from "@/services/incident-service";
import { canTransition, getPrimaryActionForState } from "@/lib/rules/stateMachine";
import { computeSlaStatus, formatDurationMs } from "@/lib/rules/slaEngine";
import { copyToClipboard, cn } from "@/utils";
import { DetailSidebarLeft } from "./DetailSidebarLeft";
import { DetailSidebarRight } from "./DetailSidebarRight";
import { DetailTabs } from "./DetailTabs";

export function IncidentDetailScreen() {
  const USER_MAP = getUserMap();
  const USERS = getUsers();
  const GROUP_MAP = getGroupMap();
  const GROUPS = getGroups();
  const BUSINESS_SERVICES = getBusinessServices();
  const RESOLUTION_CODES = getResolutionCodes();
  const SERVICE_MAP = getServiceMap();
  const { status: cmdbStatus, ciMap: CI_MAP, cis: CIS } = useCmdbData();
  const KNOWLEDGE_ARTICLES = getKnowledgeArticles();
  const MONITORING_ALERTS = getMonitoringAlerts();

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

      <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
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
                    if (titleDraft.trim()) safeUpdate({ shortDescription: titleDraft.trim() });
                    setEditingTitle(false);
                  }}
                >
                  Save
                </Button>
              </div>
            ) : (
              <h1
                onClick={() => { setTitleDraft(incident.shortDescription); setEditingTitle(true); }}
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
              <Button size="sm" variant="primary" onClick={() => handleStateClick(primaryAction.targetState)}>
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
                  <DropdownMenuItem disabled={!canPromoteMajor} onClick={() => canPromoteMajor && setPromoteOpen(true)}>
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

        <StateStepper incident={incident} onSelectState={handleStateClick} />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 rounded-md border border-border bg-surface-2 p-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">First Response SLA</div>
              <div className="text-[11px] text-text-muted">Target: {incident.slaResponse?.targetMinutes}m</div>
            </div>
            <SlaTimer sla={incident.slaResponse} compact className="w-44" />
          </div>

          <div className="flex items-center justify-between gap-3 md:border-l md:border-border md:pl-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">Resolution SLA</div>
              <div className="text-[11px] text-text-muted tabular-nums">
                Breach risk: {slaResInfo.breachRiskPercent}% · Due in {caller?.timezone || "IST"}
              </div>
            </div>
            <SlaTimer sla={incident.slaResolution} className="w-48" />
          </div>
        </div>

        {incident.state === "On Hold" && (
          <div className="flex items-center justify-between gap-2 rounded-md border border-warning-border bg-warning-bg px-3 py-2 text-xs text-warning">
            <span className="flex items-center gap-2 font-medium">
              <PauseCircle className="h-4 w-4 shrink-0" />
              SLA paused — On Hold: {incident.onHoldReason || "Awaiting external input"}
            </span>
            <Button size="xs" variant="secondary" onClick={() => handleStateClick("In Progress")}>Resume work</Button>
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
              <Button size="xs" variant="primary" onClick={() => handleStateClick("Closed")}>Confirm resolution</Button>
              <Button size="xs" variant="secondary" onClick={() => handleStateClick("In Progress")}>Reopen</Button>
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
                      <button key={n} type="button" onClick={() => setCsat(n)} className="cursor-pointer" aria-label={`Survey ${n} stars`}>
                        <Star className={cn("h-4 w-4", n <= csat ? "fill-warning text-warning" : "text-text-muted")} />
                      </button>
                    ))}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Input value={surveyComment} onChange={(e) => setSurveyComment(e.target.value)} placeholder="Optional feedback…" className="h-7 w-44 text-xs" />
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
              <span className="font-semibold">Known Error {incident.knownErrorId} Workaround:</span>{" "}
              <span className="text-text">{incident.workaround}</span>
            </div>
          </div>
        )}
      </div>

      <div className={cn("grid grid-cols-1 gap-4 items-start", rightOpen ? "lg:grid-cols-[280px_1fr_320px]" : "lg:grid-cols-[280px_1fr]")}>
        <DetailSidebarLeft
          incident={incident}
          BUSINESS_SERVICES={BUSINESS_SERVICES}
          CIS={CIS}
          cmdbStatus={cmdbStatus}
          GROUPS={GROUPS}
          groupMembers={groupMembers}
          safeUpdate={safeUpdate}
          formatDateTime={formatDateTime}
        />

        <DetailTabs
          incident={incident}
          incidents={incidents}
          ci={ci}
          isRequester={isRequester}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          journalFilter={journalFilter}
          setJournalFilter={setJournalFilter}
          filteredJournal={filteredJournal}
          childIncidents={childIncidents}
          linkedAlerts={linkedAlerts}
          RESOLUTION_CODES={RESOLUTION_CODES}
          csat={csat}
          setCsat={setCsat}
          linkType={linkType}
          setLinkType={setLinkType}
          linkTargetId={linkTargetId}
          setLinkTargetId={setLinkTargetId}
          nowMs={nowMs}
          businessCalendar={settings.businessCalendar}
          formatDateTime={formatDateTime}
          safeUpdate={safeUpdate}
          handleStateClick={handleStateClick}
          pushToast={pushToast}
        />

        {rightOpen && (
          <DetailSidebarRight
            incident={incident}
            caller={caller}
            ci={ci}
            cmdbStatus={cmdbStatus}
            isRequester={isRequester}
            USER_MAP={USER_MAP}
            GROUP_MAP={GROUP_MAP}
            SERVICE_MAP={SERVICE_MAP}
            nowMs={nowMs}
            linkedKnowledge={linkedKnowledge}
            similarResolved={similarResolved}
          />
        )}
      </div>

      <TransitionDialog
        open={transitionOpen}
        onOpenChange={setTransitionOpen}
        incident={incident}
        targetState={transitionTarget}
        onConfirm={handleConfirmTransition}
        onJumpToField={() => setActiveTab("resolution")}
      />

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
              <label className="block font-medium text-text-muted mb-1">Major Incident Manager (MIM)</label>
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
