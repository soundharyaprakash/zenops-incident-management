"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, AlertTriangle, Clock, Flame, Hourglass, UserX } from "lucide-react";
import { useIncidentStore } from "@/store/useIncidentStore";
import { useCmdbData } from "@/components/providers/CmdbDataProvider";
import { useLocationFilter } from "@/components/providers/LocationProvider";
import { getActiveAlerts } from "@/lib/selectors";
import { ScopeEmptyState } from "@/components/itsm/ScopeEmptyState";
import { useTicker } from "@/components/providers/TickerProvider";
import { useTimezone } from "@/components/providers/TimezoneProvider";
import { computeSlaStatus } from "@/lib/rules/slaEngine";
import {
  getBusinessServices,
  getGroupMap,
  getGroups,
  getServiceMap,
} from "@/services/incident-service";
import { KPI_TARGETS, exportDashboardCsv, generateSummary } from "./dashboardUtils";
import { CardErrorBoundary } from "./CardErrorBoundary";
import { DashboardHeader } from "./DashboardHeader";
import { SectionHeader } from "./SectionHeader";
import { ExecutiveSummary } from "./ExecutiveSummary";
import { BusinessImpact } from "./BusinessImpact";
import { KpiCard } from "./KpiCard";
import { KpiDetailDrawer } from "./KpiDetailDrawer";
import { AttentionBar } from "./AttentionBar";
import { MajorIncidentsStrip } from "./MajorIncidentsStrip";
import { PerformanceRow } from "./PerformanceRow";
import { AgedBacklog } from "./AgedBacklog";
import { TrendChart } from "./TrendChart";
import { PriorityBreakdown } from "./PriorityBreakdown";
import { SlaWatchlist } from "./SlaWatchlist";
import { AlertSourcesCard } from "./AlertSourcesCard";
import { ServicesImpactCard } from "./ServicesImpactCard";
import { IncidentsByLocation } from "./IncidentsByLocation";
import { RepeatOffenders } from "./RepeatOffenders";
import { RecentIncidentActivity } from "./RecentIncidentActivity";
import { InsightsTabs } from "./InsightsTabs";
import { SaveDashboardViewDialog } from "./SavedViews";
import { ShortcutsDialog } from "./ShortcutsDialog";

const MORE_METRICS_KEY = "zenops-dashboard-more-metrics-v1";
const SAVED_DASH_VIEWS_KEY = "zenops-dashboard-views-v1";

function matchesAgeAndSla(inc, ageFilter, nowMs) {
  if (!ageFilter) return true;
  const ageDays = Math.max(0, (nowMs - new Date(inc.openedAt).getTime()) / 86400_000);
  const { bucket, slaStatus } = ageFilter;
  const bucketMatch =
    (bucket === "0-5" && ageDays < 5) ||
    (bucket === "6-15" && ageDays >= 5 && ageDays < 15) ||
    (bucket === "16-30" && ageDays >= 15 && ageDays < 30) ||
    (bucket === ">30" && ageDays >= 30);
  if (!bucketMatch) return false;
  const info = computeSlaStatus(inc.slaResolution, nowMs);
  const key =
    info.status === "paused"
      ? "paused"
      : info.isBreached
      ? "breached"
      : info.isAtRisk
      ? "approaching"
      : "ongoing";
  return key === slaStatus;
}

function calcRealDelta(current, previous) {
  if (typeof previous !== "number" || previous <= 0) return null;
  const diff = current - previous;
  if (diff === 0) return "0";
  return diff > 0 ? `+${diff}` : `${diff}`;
}

function DashboardContent() {
  const BUSINESS_SERVICES = getBusinessServices();
  const SERVICE_MAP = getServiceMap();
  const GROUPS = getGroups();
  const GROUP_MAP = getGroupMap();
  const { ciMap: CI_MAP } = useCmdbData();

  const router = useRouter();
  const searchParams = useSearchParams();
  const nowMs = useTicker();
  const { formatDateKey, formatShortDayLabel, timezone } = useTimezone();
  const filterSelectRef = useRef(null);

  const { scopedIncidents: incidents, scopedAlerts, isScopeActive } = useLocationFilter();
  const businessCalendar = useIncidentStore((s) => s.settings.businessCalendar);
  const pushToast = useIncidentStore((s) => s.pushToast);

  const [rangeDays, setRangeDays] = useState(() => Number(searchParams.get("days")) || 90);
  const [groupFilter, setGroupFilter] = useState(() => searchParams.get("group") || "all");
  const [serviceFilter, setServiceFilter] = useState(() => searchParams.get("service") || "all");
  const [priorityFilter, setPriorityFilter] = useState(() =>
    searchParams.get("priority") ? Number(searchParams.get("priority")) : null
  );
  const [ageFilter, setAgeFilter] = useState(null);
  const [autoRefreshSec, setAutoRefreshSec] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [lastRefreshedAt, setLastRefreshedAt] = useState(() => new Date().toISOString());
  const [showMoreMetrics, setShowMoreMetrics] = useState(false);
  const [detailKpi, setDetailKpi] = useState(null);
  const [saveViewOpen, setSaveViewOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [savedDashViews, setSavedDashViews] = useState([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      if (window.localStorage.getItem(MORE_METRICS_KEY) === "true") setShowMoreMetrics(true);
      const vRaw = window.localStorage.getItem(SAVED_DASH_VIEWS_KEY);
      if (vRaw) setSavedDashViews(JSON.parse(vRaw));
    } catch {
      // ignore
    }
  }, []);

  const toggleMoreMetrics = () => {
    setShowMoreMetrics((prev) => {
      const next = !prev;
      try { window.localStorage.setItem(MORE_METRICS_KEY, String(next)); } catch { /* ignore */ }
      return next;
    });
  };

  useEffect(() => {
    const params = new URLSearchParams();
    if (rangeDays !== 90) params.set("days", String(rangeDays));
    if (groupFilter !== "all") params.set("group", groupFilter);
    if (serviceFilter !== "all") params.set("service", serviceFilter);
    if (priorityFilter) params.set("priority", String(priorityFilter));
    const qs = params.toString();
    router.replace(qs ? `/incidents/dashboard?${qs}` : "/incidents/dashboard", { scroll: false });
  }, [rangeDays, groupFilter, serviceFilter, priorityFilter, router]);

  useEffect(() => {
    if (!autoRefreshSec) return;
    const id = setInterval(() => setLastRefreshedAt(new Date().toISOString()), autoRefreshSec * 1000);
    return () => clearInterval(id);
  }, [autoRefreshSec]);

  const handleManualRefresh = useCallback(() => {
    setRefreshing(true);
    setTimeout(() => {
      setLastRefreshedAt(new Date().toISOString());
      setRefreshing(false);
      pushToast({ title: "Dashboard refreshed", variant: "success" });
    }, 240);
  }, [pushToast]);

  useEffect(() => {
    let gPressed = false;
    let gTimer = null;
    const onKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (["input", "textarea", "select"].includes(tag)) return;
      if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        handleManualRefresh();
      } else if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        filterSelectRef.current?.focus();
      } else if (e.key === "?" || (e.key === "/" && e.shiftKey)) {
        e.preventDefault();
        setShortcutsOpen(true);
      } else if (e.key === "g" || e.key === "G") {
        gPressed = true;
        clearTimeout(gTimer);
        gTimer = setTimeout(() => { gPressed = false; }, 800);
      } else if ((e.key === "q" || e.key === "Q") && gPressed) {
        e.preventDefault();
        router.push("/incidents");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      clearTimeout(gTimer);
    };
  }, [router, handleManualRefresh]);

  const resetFilters = () => {
    setRangeDays(90);
    setGroupFilter("all");
    setServiceFilter("all");
    setPriorityFilter(null);
    setAgeFilter(null);
  };

  const hasCustomFilters =
    rangeDays !== 90 || groupFilter !== "all" || serviceFilter !== "all" || Boolean(priorityFilter) || Boolean(ageFilter);

  const matchNonDateFilters = useCallback(
    (i) => {
      if (groupFilter !== "all" && i.assignmentGroupId !== groupFilter) return false;
      if (serviceFilter !== "all" && i.businessServiceId !== serviceFilter) return false;
      if (priorityFilter && i.priority !== priorityFilter) return false;
      return true;
    },
    [groupFilter, serviceFilter, priorityFilter]
  );

  const baseFiltered = useMemo(() => {
    const cutoff = nowMs - rangeDays * 86400_000;
    return incidents.filter((i) => new Date(i.openedAt).getTime() >= cutoff && matchNonDateFilters(i));
  }, [incidents, rangeDays, nowMs, matchNonDateFilters]);

  const prevWindowIncidents = useMemo(() => {
    const endMs = nowMs - rangeDays * 86400_000;
    const startMs = endMs - rangeDays * 86400_000;
    return incidents.filter((i) => {
      const t = new Date(i.openedAt).getTime();
      return t >= startMs && t < endMs && matchNonDateFilters(i);
    });
  }, [incidents, rangeDays, nowMs, matchNonDateFilters]);

  const filtered = useMemo(() => {
    if (!ageFilter) return baseFiltered;
    return baseFiltered.filter((i) => matchesAgeAndSla(i, ageFilter, nowMs));
  }, [baseFiltered, ageFilter, nowMs]);

  const stats = useMemo(() => {
    const open = filtered.filter((i) => !["Resolved", "Closed", "Cancelled"].includes(i.state));
    const p1p2Open = open.filter((i) => i.priority <= 2);
    const unassignedOpen = open.filter((i) => !i.assignedToId);
    const resolved = filtered.filter((i) => ["Resolved", "Closed"].includes(i.state));
    const reopened = resolved.filter((i) => (i.reopenCount || 0) > 0);
    const fcrResolved = resolved.filter((i) => i.escalationLevel === "L1" && (i.reopenCount || 0) === 0);
    const backlog7d = open.filter((i) => nowMs - new Date(i.openedAt).getTime() > 7 * 86400_000);
    const activeMajor = open.filter((i) => i.isMajor);
    const responded = filtered.filter((i) => Boolean(i.slaResponse?.stoppedAt && i.openedAt));

    let slaMetCount = 0;
    let slaChecked = 0;
    const atRisk = [];
    const breached = [];
    const paused = [];
    let breaching1hCount = 0;

    filtered.forEach((i) => {
      const info = computeSlaStatus(i.slaResolution, nowMs, businessCalendar);
      slaChecked += 1;
      if (!info.isBreached) slaMetCount += 1;
      const isOpen = !["Resolved", "Closed", "Cancelled"].includes(i.state);
      if (!isOpen) return;
      if (info.status === "paused") paused.push({ incident: i, slaInfo: info });
      else if (info.isBreached) breached.push({ incident: i, slaInfo: info });
      else if (info.isAtRisk) {
        atRisk.push({ incident: i, slaInfo: info });
        if (info.remainingMs <= 3600_000) breaching1hCount += 1;
      } else if (info.remainingMs <= 3600_000) {
        breaching1hCount += 1;
      }
    });

    atRisk.sort((a, b) => a.slaInfo.remainingMs - b.slaInfo.remainingMs);
    breached.sort((a, b) => a.slaInfo.remainingMs - b.slaInfo.remainingMs);
    paused.sort((a, b) => b.slaInfo.percent - a.slaInfo.percent);

    const slaComplianceNum = slaChecked ? Number(((slaMetCount / slaChecked) * 100).toFixed(1)) : 100;
    const reopenRateNum = resolved.length ? Number(((reopened.length / resolved.length) * 100).toFixed(1)) : 0;

    const costByService = {};
    const degradedSvcIds = new Set();
    let impactedUsers = 0;
    const totalCostInr = open.reduce((sum, i) => {
      const svc = SERVICE_MAP[i.businessServiceId];
      if (svc) degradedSvcIds.add(svc.id);
      impactedUsers += i.usersAffected || 0;
      const incCost = i.estimatedCostInr || 0;
      if (svc) costByService[svc.name] = (costByService[svc.name] || 0) + incCost;
      return sum + incCost;
    }, 0);

    const topServicesCost = Object.entries(costByService)
      .map(([name, cost]) => ({ name, cost }))
      .sort((a, b) => b.cost - a.cost)
      .slice(0, 3);

    return {
      totalCount: filtered.length,
      open,
      openCount: open.length,
      p1p2Open,
      unassignedOpen,
      unassignedCount: unassignedOpen.length,
      unassignedP1P2Count: p1p2Open.filter((i) => !i.assignedToId).length,
      overdueCount: breached.length,
      overdueIncidents: breached.map((b) => b.incident),
      atRiskCount: atRisk.length,
      atRiskIncidents: atRisk.map((a) => a.incident),
      breaching1hCount,
      activeMajorCount: activeMajor.length,
      activeMajor,
      slaComplianceNum,
      slaCompliance: `${slaComplianceNum}%`,
      reopenRateNum,
      reopenRate: `${reopenRateNum}%`,
      reopenedIncidents: reopened,
      fcrIncidents: fcrResolved,
      respondedIncidents: responded,
      backlog7d,
      backlog7dCount: backlog7d.length,
      atRisk,
      breached,
      paused,
      totalCostInr: Math.round(totalCostInr),
      impactedUsers,
      degradedServicesCount: degradedSvcIds.size,
      topServicesCost,
    };
  }, [filtered, nowMs, businessCalendar, SERVICE_MAP]);

  const prevStats = useMemo(() => {
    if (!prevWindowIncidents.length) return null;
    const prevOpen = prevWindowIncidents.filter((i) => !["Resolved", "Closed", "Cancelled"].includes(i.state));
    return {
      openCount: prevOpen.length,
      p1p2Count: prevOpen.filter((i) => i.priority <= 2).length,
      unassignedCount: prevOpen.filter((i) => !i.assignedToId).length,
    };
  }, [prevWindowIncidents]);

  const baseOpenIncidents = useMemo(
    () => baseFiltered.filter((i) => !["Resolved", "Closed", "Cancelled"].includes(i.state)),
    [baseFiltered]
  );

  const groupBreakdown = useMemo(
    () => GROUPS.map((g) => ({ name: g.name, open: stats.open.filter((i) => i.assignmentGroupId === g.id).length })),
    [GROUPS, stats.open]
  );

  const summaryText = useMemo(
    () => generateSummary(stats, prevStats, groupBreakdown),
    [stats, prevStats, groupBreakdown]
  );

  const dailyData = useMemo(() => {
    const days = [];
    for (let d = 6; d >= 0; d--) {
      const dayStart = new Date(nowMs - d * 86400_000);
      const label = formatShortDayLabel(dayStart, timezone);
      const dayIso = formatDateKey(dayStart, timezone);
      const created = filtered.filter((i) => i.openedAt && formatDateKey(i.openedAt, timezone) === dayIso).length;
      const resolved = filtered.filter((i) => i.resolvedAt && formatDateKey(i.resolvedAt, timezone) === dayIso).length;
      days.push({ day: label, Created: created, Resolved: resolved });
    }
    return days;
  }, [filtered, nowMs, formatDateKey, formatShortDayLabel, timezone]);

  const serviceBreakdown = useMemo(() => {
    const map = {};
    filtered.forEach((i) => {
      const svc = SERVICE_MAP[i.businessServiceId];
      if (!svc) return;
      if (!map[svc.id]) map[svc.id] = { id: svc.id, name: svc.name, count: 0, openP1P2: 0, cost: 0 };
      map[svc.id].count += 1;
      const isOpen = !["Resolved", "Closed", "Cancelled"].includes(i.state);
      if (isOpen && i.priority <= 2) map[svc.id].openP1P2 += 1;
      if (isOpen) map[svc.id].cost += i.estimatedCostInr || 0;
    });
    return Object.values(map).sort((a, b) => b.count - a.count).slice(0, 8);
  }, [filtered, SERVICE_MAP]);

  const channelMix = useMemo(() => {
    const counts = {};
    filtered.forEach((i) => { counts[i.channel] = (counts[i.channel] || 0) + 1; });
    return Object.entries(counts).map(([name, value]) => ({ name, value, avgRes: "—" }));
  }, [filtered]);

  const repeatOffenders = useMemo(() => {
    const map = {};
    filtered.forEach((i) => {
      if (!i.ciId || !CI_MAP[i.ciId]) return;
      if (!map[i.ciId]) {
        map[i.ciId] = { ci: CI_MAP[i.ciId], count: 0, openCount: 0, lastIncidentAt: i.openedAt, problemId: i.problemId || null, sampleIncidentId: i.id };
      }
      map[i.ciId].count += 1;
      if (!["Resolved", "Closed", "Cancelled"].includes(i.state)) map[i.ciId].openCount += 1;
      if (new Date(i.openedAt) > new Date(map[i.ciId].lastIncidentAt)) map[i.ciId].lastIncidentAt = i.openedAt;
      if (i.problemId) { map[i.ciId].problemId = i.problemId; map[i.ciId].sampleIncidentId = i.id; }
    });
    return Object.values(map).sort((a, b) => b.count - a.count).slice(0, 10);
  }, [filtered, CI_MAP]);

  const drawerIncidents = useMemo(() => {
    if (!detailKpi) return [];
    switch (detailKpi.id) {
      case "open": return stats.open;
      case "p1p2": return stats.p1p2Open;
      case "unassigned": return stats.unassignedOpen;
      case "overdue": return stats.overdueIncidents;
      case "atRisk": return stats.atRiskIncidents;
      case "backlog": return stats.backlog7d;
      case "mtta": return stats.respondedIncidents;
      case "fcr": return stats.fcrIncidents;
      case "reopen": return stats.reopenedIncidents;
      case "sla":
      default: return filtered;
    }
  }, [detailKpi, stats, filtered]);

  const isStale = nowMs - new Date(lastRefreshedAt).getTime() > 5 * 60_000;

  if (!mounted) {
    return (
      <div className="space-y-6 pb-12">
        <div className="h-20 rounded-card bg-surface border border-border animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-32 rounded-card bg-surface border border-border animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1600px] mx-auto space-y-6 pb-12">
      <DashboardHeader
        isStale={isStale}
        lastRefreshedAt={lastRefreshedAt}
        showMoreMetrics={showMoreMetrics}
        toggleMoreMetrics={toggleMoreMetrics}
        onExportCsv={() => {
          exportDashboardCsv(stats, [...stats.atRisk, ...stats.breached, ...stats.paused].slice(0, 10), timezone);
          pushToast({ title: "Exported dashboard CSV", variant: "success" });
        }}
        autoRefreshSec={autoRefreshSec}
        setAutoRefreshSec={setAutoRefreshSec}
        setSaveViewOpen={setSaveViewOpen}
        savedDashViews={savedDashViews}
        setRangeDays={setRangeDays}
        setGroupFilter={setGroupFilter}
        setServiceFilter={setServiceFilter}
        setPriorityFilter={setPriorityFilter}
        setShortcutsOpen={setShortcutsOpen}
        pushToast={pushToast}
        filterSelectRef={filterSelectRef}
        rangeDays={rangeDays}
        groupFilter={groupFilter}
        serviceFilter={serviceFilter}
        priorityFilter={priorityFilter}
        ageFilter={ageFilter}
        setAgeFilter={setAgeFilter}
        GROUPS={GROUPS}
        GROUP_MAP={GROUP_MAP}
        BUSINESS_SERVICES={BUSINESS_SERVICES}
        SERVICE_MAP={SERVICE_MAP}
        handleManualRefresh={handleManualRefresh}
        refreshing={refreshing}
        hasCustomFilters={hasCustomFilters}
        resetFilters={resetFilters}
      />

      {incidents.length === 0 && isScopeActive ? (
        <ScopeEmptyState entity="incidents" />
      ) : (
        <>
          <div className="space-y-2">
            <ExecutiveSummary summary={summaryText} />
            <BusinessImpact
              totalCostInr={stats.totalCostInr}
              impactedUsers={stats.impactedUsers}
              degradedServicesCount={stats.degradedServicesCount}
              topServices={stats.topServicesCost}
            />
          </div>

          <AttentionBar
            unassignedP1P2Count={stats.unassignedP1P2Count}
            breaching1hCount={stats.breaching1hCount}
            activeMajorCount={stats.activeMajorCount}
          />
          <CardErrorBoundary>
            <MajorIncidentsStrip majorIncidents={stats.activeMajor} nowMs={nowMs} />
          </CardErrorBoundary>

          <section className="space-y-3" aria-label="Incident volume and status">
            <SectionHeader
              title="Incident Volume & Status"
              infoHint={{
                concept: "Current active incident load broken down by criticality, assignment ownership, and Resolution SLA health.",
                whyItMatters: "Immediate visibility into unassigned and breaching tickets prevents outages from escalating.",
                target: "Target: Open < 45 · P1/P2 < 8 · Unassigned < 5 · Overdue 0 · SLA at risk < 4",
              }}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 sm:gap-4">
              <CardErrorBoundary>
                <KpiCard id="open" icon={AlertCircle} label="Open" value={stats.openCount} numericValue={stats.openCount} previousValue={prevStats?.openCount} delta={calcRealDelta(stats.openCount, prevStats?.openCount)} subtitle={`of ${stats.totalCount} in range`} polarity="lower-better" targetConfig={KPI_TARGETS.open} href="/incidents?view=view-all" refreshing={refreshing} onOpenDetail={setDetailKpi} />
              </CardErrorBoundary>
              <CardErrorBoundary>
                <KpiCard id="p1p2" icon={Flame} label="Critical (P1/P2)" value={stats.p1p2Open.length} numericValue={stats.p1p2Open.length} previousValue={prevStats?.p1p2Count} delta={calcRealDelta(stats.p1p2Open.length, prevStats?.p1p2Count)} subtitle={`${stats.unassignedP1P2Count} unassigned`} polarity="lower-better" targetConfig={KPI_TARGETS.p1p2} href="/incidents?view=view-p1-p2-unassigned" refreshing={refreshing} onOpenDetail={setDetailKpi} />
              </CardErrorBoundary>
              <CardErrorBoundary>
                <KpiCard id="unassigned" icon={UserX} label="Unassigned" value={stats.unassignedCount} numericValue={stats.unassignedCount} previousValue={prevStats?.unassignedCount} delta={calcRealDelta(stats.unassignedCount, prevStats?.unassignedCount)} subtitle="Needs owner triage" polarity="lower-better" targetConfig={KPI_TARGETS.unassigned} href="/incidents?view=view-p1-p2-unassigned" refreshing={refreshing} onOpenDetail={setDetailKpi} />
              </CardErrorBoundary>
              <CardErrorBoundary>
                <KpiCard id="overdue" icon={AlertTriangle} label="Overdue" value={stats.overdueCount} numericValue={stats.overdueCount} subtitle="Resolution SLA breached" polarity="lower-better" targetConfig={KPI_TARGETS.overdue} href="/incidents/sla" refreshing={refreshing} onOpenDetail={setDetailKpi} />
              </CardErrorBoundary>
              <CardErrorBoundary>
                <KpiCard id="atRisk" icon={Clock} label="SLA at Risk" value={stats.atRiskCount} numericValue={stats.atRiskCount} subtitle={`${stats.breaching1hCount} breaching <1h`} polarity="lower-better" targetConfig={KPI_TARGETS.atRisk} href="/incidents?view=view-breaching-1h" refreshing={refreshing} onOpenDetail={setDetailKpi} />
              </CardErrorBoundary>
            </div>

            {showMoreMetrics && (
              <div className="pt-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
                <CardErrorBoundary>
                  <KpiCard id="backlog" icon={Hourglass} label="Backlog > 7 days" value={stats.backlog7dCount} numericValue={stats.backlog7dCount} subtitle="Open older than 7 days" polarity="lower-better" targetConfig={KPI_TARGETS.backlog} href="/incidents" refreshing={refreshing} onOpenDetail={setDetailKpi} />
                </CardErrorBoundary>
              </div>
            )}
          </section>

          <section className="space-y-3" aria-label="SLA and response performance">
            <SectionHeader
              title="SLA & Response Performance"
              infoHint={{
                concept: "Resolution SLA compliance, Mean Time to Acknowledge (MTTA), First-Contact Resolution (FCR), and Reopen Rate computed from incident timestamps and flags.",
                whyItMatters: "Tracks how quickly the team responds, resolves at L1 without escalation, and prevents repeat tickets.",
                target: "Target: SLA ≥ 95% · MTTA ≤ 15m · FCR ≥ 70% · Reopen < 3%",
              }}
              actionLabel="Open SLA Monitor"
              actionHref="/incidents/sla"
            />
            <CardErrorBoundary>
              <PerformanceRow incidents={filtered} slaCompliance={stats.slaCompliance} slaComplianceNum={stats.slaComplianceNum} reopenRate={stats.reopenRate} reopenRateNum={stats.reopenRateNum} refreshing={refreshing} onOpenDetail={setDetailKpi} />
            </CardErrorBoundary>
          </section>

          <section id="reports" className="space-y-3" aria-label="Incident trend">
            <SectionHeader title="Incident Trend" />
            <CardErrorBoundary>
              <TrendChart incidents={filtered} prevWindowIncidents={prevWindowIncidents} majorIncidents={stats.activeMajor} maxDays={rangeDays} nowMs={nowMs} onResetFilters={resetFilters} />
            </CardErrorBoundary>
          </section>

          <section className="space-y-3" aria-label="Backlog and priority spread">
            <SectionHeader title="Backlog & Priority Spread" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              <div className="lg:col-span-8">
                <CardErrorBoundary>
                  <AgedBacklog openIncidents={baseOpenIncidents} nowMs={nowMs} selectedAgeFilter={ageFilter} onSelectSegment={setAgeFilter} />
                </CardErrorBoundary>
              </div>
              <div className="lg:col-span-4">
                <CardErrorBoundary>
                  <PriorityBreakdown openIncidents={stats.open} selectedPriority={priorityFilter} onSelectPriority={setPriorityFilter} nowMs={nowMs} onResetFilters={resetFilters} />
                </CardErrorBoundary>
              </div>
            </div>
          </section>

          <section className="space-y-3" aria-label="What to fix first">
            <SectionHeader title="What to Fix First" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              <div className="lg:col-span-5">
                <CardErrorBoundary>
                  <SlaWatchlist atRisk={stats.atRisk} breached={stats.breached} paused={stats.paused} />
                </CardErrorBoundary>
              </div>
              <div className="lg:col-span-3">
                <CardErrorBoundary>
                  <AlertSourcesCard alerts={getActiveAlerts(scopedAlerts)} />
                </CardErrorBoundary>
              </div>
              <div className="lg:col-span-4">
                <CardErrorBoundary>
                  <ServicesImpactCard openIncidents={stats.open} selectedServiceId={serviceFilter} onSelectService={setServiceFilter} />
                </CardErrorBoundary>
              </div>
            </div>
          </section>

          <section className="space-y-3" aria-label="Incidents by location">
            <SectionHeader title="Incidents by Location" />
            <CardErrorBoundary>
              <IncidentsByLocation incidents={filtered} nowMs={nowMs} />
            </CardErrorBoundary>
          </section>

          <section className="space-y-3" aria-label="Repeat offender CIs">
            <SectionHeader title="Repeat Offender CIs" />
            <CardErrorBoundary>
              <RepeatOffenders offenders={repeatOffenders} />
            </CardErrorBoundary>
          </section>

          <section className="space-y-3" aria-label="Recent incident activity">
            <SectionHeader title="Recent Incident Activity" />
            <CardErrorBoundary>
              <RecentIncidentActivity incidents={filtered} limit={10} />
            </CardErrorBoundary>
          </section>

          <CardErrorBoundary>
            <InsightsTabs incidents={filtered} serviceBreakdown={serviceBreakdown} channelMix={channelMix} nowMs={nowMs} onSelectService={(id) => setServiceFilter((prev) => (prev === id ? "all" : id))} />
          </CardErrorBoundary>
        </>
      )}

      <KpiDetailDrawer open={Boolean(detailKpi)} onOpenChange={(v) => !v && setDetailKpi(null)} kpi={detailKpi} incidents={drawerIncidents} dailyData={dailyData} />

      <SaveDashboardViewDialog
        open={saveViewOpen}
        onOpenChange={setSaveViewOpen}
        onSave={(name) => {
          const next = [...savedDashViews, { id: `dv-${Date.now()}`, name, days: rangeDays, group: groupFilter, service: serviceFilter, priority: priorityFilter }];
          setSavedDashViews(next);
          try { window.localStorage.setItem(SAVED_DASH_VIEWS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
          pushToast({ title: `Saved view "${name}"`, variant: "success" });
        }}
      />

      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
    </div>
  );
}

export function DashboardScreen() {
  return (
    <Suspense fallback={<div className="h-64 rounded-card bg-surface border border-border animate-pulse" />}>
      <DashboardContent />
    </Suspense>
  );
}
