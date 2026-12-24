"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  Bookmark,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  FileSpreadsheet,
  Flame,
  Hourglass,
  Keyboard,
  Lock,
  MoreHorizontal,
  Plus,
  Printer,
  RefreshCw,
  UserX,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useIncidentStore } from "@/store/useIncidentStore";
import { useLocationFilter } from "@/components/providers/LocationProvider";
import { ScopeEmptyState } from "@/components/itsm/ScopeEmptyState";
import { useTicker } from "@/components/providers/TickerProvider";
import { useTimezone } from "@/components/providers/TimezoneProvider";
import { computeSlaStatus } from "@/lib/rules/slaEngine";
import { BUSINESS_SERVICES, SERVICE_MAP } from "@/data/services";
import { GROUPS, GROUP_MAP } from "@/data/groups";
import { CI_MAP } from "@/data/cis";
import { copyToClipboard, formatRelativeTime, cn } from "@/utils";
import {
  KPI_TARGETS,
  exportDashboardCsv,
  generateSummary,
} from "@/components/dashboard/dashboardUtils";
import { CardErrorBoundary } from "@/components/dashboard/CardErrorBoundary";
import { SectionHeader } from "@/components/dashboard/SectionHeader";
import { ExecutiveSummary } from "@/components/dashboard/ExecutiveSummary";
import { BusinessImpact } from "@/components/dashboard/BusinessImpact";
import { KpiCard } from "@/components/dashboard/KpiCard";
import { KpiDetailDrawer } from "@/components/dashboard/KpiDetailDrawer";
import { AttentionBar } from "@/components/dashboard/AttentionBar";
import { MajorIncidentsStrip } from "@/components/dashboard/MajorIncidentsStrip";
import { PerformanceRow } from "@/components/dashboard/PerformanceRow";
import { AgedBacklog } from "@/components/dashboard/AgedBacklog";
import { TrendChart } from "@/components/dashboard/TrendChart";
import { PriorityBreakdown } from "@/components/dashboard/PriorityBreakdown";
import { SlaWatchlist } from "@/components/dashboard/SlaWatchlist";
import { AlertSourcesCard } from "@/components/dashboard/AlertSourcesCard";
import { ServicesImpactCard } from "@/components/dashboard/ServicesImpactCard";
import { IncidentsByLocation } from "@/components/dashboard/IncidentsByLocation";
import { RepeatOffenders } from "@/components/dashboard/RepeatOffenders";
import { RecentIncidentActivity } from "@/components/dashboard/RecentIncidentActivity";
import { InsightsTabs } from "@/components/dashboard/InsightsTabs";
import { SaveDashboardViewDialog } from "@/components/dashboard/SavedViews";
import { ShortcutsDialog } from "@/components/dashboard/ShortcutsDialog";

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

/**
 * Compute real percentage or count delta vs previous period.
 * Returns null if previousCount is 0 (never estimates or fabricates a delta).
 */
function calcRealDelta(current, previous) {
  if (typeof previous !== "number" || previous <= 0) return null;
  const diff = current - previous;
  if (diff === 0) return "0";
  return diff > 0 ? `+${diff}` : `${diff}`;
}

function DashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nowMs = useTicker();
  const { formatDateKey, formatShortDayLabel, timezone } = useTimezone();
  const filterSelectRef = useRef(null);

  const { scopedIncidents: incidents, scopedAlerts: alerts, isScopeActive } = useLocationFilter();
  const businessCalendar = useIncidentStore((s) => s.settings.businessCalendar);
  const pushToast = useIncidentStore((s) => s.pushToast);

  const [rangeDays, setRangeDays] = useState(() => Number(searchParams.get("days")) || 90);
  const [groupFilter, setGroupFilter] = useState(() => searchParams.get("group") || "all");
  const [serviceFilter, setServiceFilter] = useState(() => searchParams.get("service") || "all");
  const [priorityFilter, setPriorityFilter] = useState(() =>
    searchParams.get("priority") ? Number(searchParams.get("priority")) : null
  );
  const [ageFilter, setAgeFilter] = useState(null); // { bucket, slaStatus } | null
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
      try {
        window.localStorage.setItem(MORE_METRICS_KEY, String(next));
      } catch {
        // ignore
      }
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
    const id = setInterval(() => {
      setLastRefreshedAt(new Date().toISOString());
    }, autoRefreshSec * 1000);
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

  // Keyboard shortcuts: R refresh, F focus filters, ? shortcuts, G then Q -> queue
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
        gTimer = setTimeout(() => {
          gPressed = false;
        }, 800);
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
    rangeDays !== 90 ||
    groupFilter !== "all" ||
    serviceFilter !== "all" ||
    Boolean(priorityFilter) ||
    Boolean(ageFilter);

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
    return incidents.filter((i) => {
      if (new Date(i.openedAt).getTime() < cutoff) return false;
      return matchNonDateFilters(i);
    });
  }, [incidents, rangeDays, nowMs, matchNonDateFilters]);

  // Previous equal-length window for real trend comparison (no fabrication)
  const prevWindowIncidents = useMemo(() => {
    const endMs = nowMs - rangeDays * 86400_000;
    const startMs = endMs - rangeDays * 86400_000;
    return incidents.filter((i) => {
      const t = new Date(i.openedAt).getTime();
      if (t < startMs || t >= endMs) return false;
      return matchNonDateFilters(i);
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

      if (info.status === "paused") {
        paused.push({ incident: i, slaInfo: info });
      } else if (info.isBreached) {
        breached.push({ incident: i, slaInfo: info });
      } else if (info.isAtRisk) {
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
  }, [filtered, nowMs, businessCalendar]);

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
    () =>
      GROUPS.map((g) => ({
        name: g.name,
        open: stats.open.filter((i) => i.assignmentGroupId === g.id).length,
      })),
    [stats.open]
  );

  const summaryText = useMemo(
    () => generateSummary(stats, prevStats, groupBreakdown),
    [stats, prevStats, groupBreakdown]
  );

  // Real 7-day daily series from filtered incidents (for KpiDetailDrawer trend)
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
  }, [filtered]);

  const channelMix = useMemo(() => {
    const counts = {};
    filtered.forEach((i) => {
      counts[i.channel] = (counts[i.channel] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({
      name,
      value,
      avgRes: "—",
    }));
  }, [filtered]);

  const repeatOffenders = useMemo(() => {
    const map = {};
    filtered.forEach((i) => {
      if (!i.ciId || !CI_MAP[i.ciId]) return;
      if (!map[i.ciId]) {
        map[i.ciId] = {
          ci: CI_MAP[i.ciId],
          count: 0,
          openCount: 0,
          lastIncidentAt: i.openedAt,
          problemId: i.problemId || null,
          sampleIncidentId: i.id,
        };
      }
      map[i.ciId].count += 1;
      if (!["Resolved", "Closed", "Cancelled"].includes(i.state)) map[i.ciId].openCount += 1;
      if (new Date(i.openedAt) > new Date(map[i.ciId].lastIncidentAt)) {
        map[i.ciId].lastIncidentAt = i.openedAt;
      }
      if (i.problemId) {
        map[i.ciId].problemId = i.problemId;
        map[i.ciId].sampleIncidentId = i.id;
      }
    });
    return Object.values(map).sort((a, b) => b.count - a.count).slice(0, 10);
  }, [filtered]);

  // Exact drawer incident list matching the clicked KPI card
  const drawerIncidents = useMemo(() => {
    if (!detailKpi) return [];
    switch (detailKpi.id) {
      case "open":
        return stats.open;
      case "p1p2":
        return stats.p1p2Open;
      case "unassigned":
        return stats.unassignedOpen;
      case "overdue":
        return stats.overdueIncidents;
      case "atRisk":
        return stats.atRiskIncidents;
      case "backlog":
        return stats.backlog7d;
      case "mtta":
        return stats.respondedIncidents;
      case "fcr":
        return stats.fcrIncidents;
      case "reopen":
        return stats.reopenedIncidents;
      case "sla":
      default:
        return filtered;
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
    <div className="space-y-6 pb-12">
      {/* 1. CMDB-matched Header + Breadcrumb + Tenant & Freshness Badges */}
      <div className="space-y-3">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-text-muted">
          <Link href="/incidents" className="hover:text-primary hover:underline">
            Incidents
          </Link>
          <span>/</span>
          <span className="font-medium text-text-default">Operations Dashboard</span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold text-text-default tracking-tight">
                Operations Dashboard
              </h1>

              {isStale ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-warning/15 border border-warning/30 text-warning text-xs font-semibold">
                  <span className="relative flex h-2 w-2">
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-warning" />
                  </span>
                  <span>Data delayed (&gt;5m)</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-success-bg dark:bg-success/15 border border-success/30 text-success text-xs font-semibold">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-success" />
                  </span>
                  <span>Live</span>
                </span>
              )}

              <span className="inline-flex items-center gap-1 text-xs text-text-muted bg-sunken px-2 py-0.5 rounded border border-border/60">
                <Lock className="w-3 h-3 text-text-muted" />
                Isolated to ZenDev Software Technologies
              </span>
            </div>

            <p className="text-xs text-text-secondary mt-1">
              Real-time incident volume, Resolution SLA health, alert intake &amp; service impact · Updated{" "}
              <span suppressHydrationWarning>{formatRelativeTime(lastRefreshedAt)}</span>
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap no-print">
            <Button
              variant="secondary"
              size="sm"
              onClick={toggleMoreMetrics}
              aria-expanded={showMoreMetrics}
            >
              {showMoreMetrics ? "Fewer Metrics" : "More Metrics"}
              {showMoreMetrics ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                exportDashboardCsv(stats, [...stats.atRisk, ...stats.breached, ...stats.paused].slice(0, 10), timezone);
                pushToast({ title: "Exported dashboard CSV", variant: "success" });
              }}
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-success" />
              Export CSV
            </Button>

            <Button asChild variant="primary" size="sm">
              <Link href="/incidents/new">
                <Plus className="h-3.5 w-3.5" />
                Create Incident
              </Link>
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon" variant="secondary" className="h-8 w-8" aria-label="More options">
                  <MoreHorizontal className="h-4 w-4" strokeWidth={1.5} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>Auto-refresh</DropdownMenuLabel>
                {[
                  { sec: 0, label: "Off" },
                  { sec: 30, label: "Every 30s" },
                  { sec: 60, label: "Every 1m" },
                  { sec: 300, label: "Every 5m" },
                ].map((opt) => (
                  <DropdownMenuItem key={opt.sec} onClick={() => setAutoRefreshSec(opt.sec)}>
                    <span className="flex-1">{opt.label}</span>
                    {autoRefreshSec === opt.sec && <span className="text-primary">✓</span>}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuLabel>Views &amp; Actions</DropdownMenuLabel>
                <DropdownMenuItem onClick={() => setSaveViewOpen(true)}>
                  <Bookmark className="h-3.5 w-3.5" /> Save current filters as view
                </DropdownMenuItem>
                {savedDashViews.map((v) => (
                  <DropdownMenuItem
                    key={v.id}
                    onClick={() => {
                      setRangeDays(v.days);
                      setGroupFilter(v.group);
                      setServiceFilter(v.service);
                      setPriorityFilter(v.priority || null);
                    }}
                  >
                    <span className="truncate flex-1">{v.name}</span>
                  </DropdownMenuItem>
                ))}
                <DropdownMenuItem
                  onClick={() => {
                    copyToClipboard(window.location.href);
                    pushToast({ title: "Dashboard link copied", variant: "success" });
                  }}
                >
                  <Copy className="h-3.5 w-3.5" /> Copy link
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => window.print()}>
                  <Printer className="h-3.5 w-3.5" /> Print / Save as PDF
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setShortcutsOpen(true)}>
                  <Keyboard className="h-3.5 w-3.5" /> Keyboard shortcuts (?)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* URL-Synced Filter Bar */}
        <div className="rounded-card border border-border bg-surface p-3 shadow-card flex flex-wrap items-center gap-2 no-print">
          <select
            ref={filterSelectRef}
            value={rangeDays}
            onChange={(e) => setRangeDays(Number(e.target.value))}
            aria-label="Date range"
            className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs text-text-default"
          >
            <option value={7}>Last 7 days</option>
            <option value={14}>Last 14 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>

          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            aria-label="Assignment group filter"
            className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs text-text-default"
          >
            <option value="all">All groups</option>
            {GROUPS.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>

          <select
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            aria-label="Business service filter"
            className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs text-text-default"
          >
            <option value="all">All services</option>
            {BUSINESS_SERVICES.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>

          <select
            value={priorityFilter ?? "all"}
            onChange={(e) => setPriorityFilter(e.target.value === "all" ? null : Number(e.target.value))}
            aria-label="Priority filter"
            className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs text-text-default"
          >
            <option value="all">All priorities</option>
            <option value={1}>P1 – Critical</option>
            <option value={2}>P2 – High</option>
            <option value={3}>P3 – Moderate</option>
            <option value={4}>P4 – Low</option>
          </select>

          <Button
            size="icon"
            variant="secondary"
            className="h-8 w-8 ml-auto"
            aria-label="Refresh dashboard"
            title="Refresh (R)"
            onClick={handleManualRefresh}
          >
            <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} strokeWidth={1.5} />
          </Button>

          {hasCustomFilters && (
            <div className="w-full flex flex-wrap items-center gap-1.5 pt-2 border-t border-border/60 text-[12px]">
              {rangeDays !== 90 && (
                <button
                  type="button"
                  onClick={() => setRangeDays(90)}
                  className="inline-flex items-center gap-1 rounded border border-border bg-sunken px-2 py-0.5 text-text-default cursor-pointer"
                >
                  Range: {rangeDays}d <X className="h-3 w-3" />
                </button>
              )}
              {groupFilter !== "all" && (
                <button
                  type="button"
                  onClick={() => setGroupFilter("all")}
                  className="inline-flex items-center gap-1 rounded border border-border bg-sunken px-2 py-0.5 text-text-default cursor-pointer"
                >
                  Group: {GROUP_MAP[groupFilter]?.name} <X className="h-3 w-3" />
                </button>
              )}
              {serviceFilter !== "all" && (
                <button
                  type="button"
                  onClick={() => setServiceFilter("all")}
                  className="inline-flex items-center gap-1 rounded border border-border bg-sunken px-2 py-0.5 text-text-default cursor-pointer"
                >
                  Service: {SERVICE_MAP[serviceFilter]?.name} <X className="h-3 w-3" />
                </button>
              )}
              {priorityFilter && (
                <button
                  type="button"
                  onClick={() => setPriorityFilter(null)}
                  className="inline-flex items-center gap-1 rounded border border-border bg-sunken px-2 py-0.5 text-text-default cursor-pointer"
                >
                  Priority: P{priorityFilter} <X className="h-3 w-3" />
                </button>
              )}
              {ageFilter && (
                <button
                  type="button"
                  onClick={() => setAgeFilter(null)}
                  className="inline-flex items-center gap-1 rounded border border-border bg-sunken px-2 py-0.5 text-text-default cursor-pointer"
                >
                  Backlog: {ageFilter.bucket}d · {ageFilter.slaStatus} <X className="h-3 w-3" />
                </button>
              )}
              <button
                type="button"
                onClick={resetFilters}
                className="text-primary font-medium hover:underline ml-1 cursor-pointer"
              >
                Reset
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 2. Executive Summary + Expandable Business Impact */}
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

      {/* 3. Attention Bar & Major Incidents Strip (hidden when empty) */}
      <AttentionBar
        unassignedP1P2Count={stats.unassignedP1P2Count}
        breaching1hCount={stats.breaching1hCount}
        activeMajorCount={stats.activeMajorCount}
      />
      <CardErrorBoundary>
        <MajorIncidentsStrip majorIncidents={stats.activeMajor} nowMs={nowMs} />
      </CardErrorBoundary>

      {/* 4. INCIDENT VOLUME & STATUS (5 KPI Cards: 5 -> 2 -> 1) */}
      <section className="space-y-3" aria-label="Incident volume and status">
        <SectionHeader
          title="Incident Volume & Status"
          infoHint={{
            concept: "Current active incident load broken down by criticality, assignment ownership, and Resolution SLA health.",
            whyItMatters: "Immediate visibility into unassigned and breaching tickets prevents outages from escalating.",
            target: "Target: Open < 45 · P1/P2 < 8 · Unassigned < 5 · Overdue 0 · SLA at risk < 4",
          }}
          readingOrder="How much active load do we have right now — volume, severity, ownership, and SLA exposure"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 sm:gap-4">
          <CardErrorBoundary>
            <KpiCard
              id="open"
              icon={AlertCircle}
              label="Open"
              value={stats.openCount}
              numericValue={stats.openCount}
              previousValue={prevStats?.openCount}
              delta={calcRealDelta(stats.openCount, prevStats?.openCount)}
              subtitle={`of ${stats.totalCount} in range`}
              polarity="lower-better"
              targetConfig={KPI_TARGETS.open}
              href="/incidents?view=view-all"
              refreshing={refreshing}
              onOpenDetail={setDetailKpi}
            />
          </CardErrorBoundary>

          <CardErrorBoundary>
            <KpiCard
              id="p1p2"
              icon={Flame}
              label="Critical (P1/P2)"
              value={stats.p1p2Open.length}
              numericValue={stats.p1p2Open.length}
              previousValue={prevStats?.p1p2Count}
              delta={calcRealDelta(stats.p1p2Open.length, prevStats?.p1p2Count)}
              subtitle={`${stats.unassignedP1P2Count} unassigned`}
              polarity="lower-better"
              targetConfig={KPI_TARGETS.p1p2}
              href="/incidents?view=view-p1-p2-unassigned"
              refreshing={refreshing}
              onOpenDetail={setDetailKpi}
            />
          </CardErrorBoundary>

          <CardErrorBoundary>
            <KpiCard
              id="unassigned"
              icon={UserX}
              label="Unassigned"
              value={stats.unassignedCount}
              numericValue={stats.unassignedCount}
              previousValue={prevStats?.unassignedCount}
              delta={calcRealDelta(stats.unassignedCount, prevStats?.unassignedCount)}
              subtitle="Needs owner triage"
              polarity="lower-better"
              targetConfig={KPI_TARGETS.unassigned}
              href="/incidents?view=view-p1-p2-unassigned"
              refreshing={refreshing}
              onOpenDetail={setDetailKpi}
            />
          </CardErrorBoundary>

          <CardErrorBoundary>
            <KpiCard
              id="overdue"
              icon={AlertTriangle}
              label="Overdue"
              value={stats.overdueCount}
              numericValue={stats.overdueCount}
              subtitle="Resolution SLA breached"
              polarity="lower-better"
              targetConfig={KPI_TARGETS.overdue}
              href="/incidents/sla"
              refreshing={refreshing}
              onOpenDetail={setDetailKpi}
            />
          </CardErrorBoundary>

          <CardErrorBoundary>
            <KpiCard
              id="atRisk"
              icon={Clock}
              label="SLA at Risk"
              value={stats.atRiskCount}
              numericValue={stats.atRiskCount}
              subtitle={`${stats.breaching1hCount} breaching <1h`}
              polarity="lower-better"
              targetConfig={KPI_TARGETS.atRisk}
              href="/incidents?view=view-breaching-1h"
              refreshing={refreshing}
              onOpenDetail={setDetailKpi}
            />
          </CardErrorBoundary>
        </div>

        {/* Collapsible Secondary Metrics (keeps Backlog > 7 days) */}
        {showMoreMetrics && (
          <div className="pt-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
            <CardErrorBoundary>
              <KpiCard
                id="backlog"
                icon={Hourglass}
                label="Backlog > 7 days"
                value={stats.backlog7dCount}
                numericValue={stats.backlog7dCount}
                subtitle="Open older than 7 days"
                polarity="lower-better"
                targetConfig={KPI_TARGETS.backlog}
                href="/incidents"
                refreshing={refreshing}
                onOpenDetail={setDetailKpi}
              />
            </CardErrorBoundary>
          </div>
        )}
      </section>

      {/* 5. SLA & RESPONSE PERFORMANCE (4 Cards + Progress Bars) */}
      <section className="space-y-3" aria-label="SLA and response performance">
        <SectionHeader
          title="SLA & Response Performance"
          infoHint={{
            concept: "Resolution SLA compliance, Mean Time to Acknowledge (MTTA), First-Contact Resolution (FCR), and Reopen Rate computed from incident timestamps and flags.",
            whyItMatters: "Tracks how quickly the team responds, resolves at L1 without escalation, and prevents repeat tickets.",
            target: "Target: SLA ≥ 95% · MTTA ≤ 15m · FCR ≥ 70% · Reopen < 3%",
          }}
          readingOrder="How fast and reliably are we meeting our Resolution SLA commitments"
          actionLabel="Open SLA Monitor"
          actionHref="/incidents/sla"
        />

        <CardErrorBoundary>
          <PerformanceRow
            incidents={filtered}
            slaCompliance={stats.slaCompliance}
            slaComplianceNum={stats.slaComplianceNum}
            reopenRate={stats.reopenRate}
            reopenRateNum={stats.reopenRateNum}
            refreshing={refreshing}
            onOpenDetail={setDetailKpi}
          />
        </CardErrorBoundary>
      </section>

      {/* 6. Full-Width Trend Chart */}
      <section id="reports" className="space-y-3" aria-label="Incident trend">
        <SectionHeader
          title="Incident Trend"
          readingOrder="Is incoming volume rising or falling compared to resolution throughput"
        />
        <CardErrorBoundary>
          <TrendChart
            incidents={filtered}
            prevWindowIncidents={prevWindowIncidents}
            majorIncidents={stats.activeMajor}
            maxDays={rangeDays}
            nowMs={nowMs}
            onResetFilters={resetFilters}
          />
        </CardErrorBoundary>
      </section>

      {/* 7. BACKLOG & PRIORITY SPREAD (2 columns) */}
      <section className="space-y-3" aria-label="Backlog and priority spread">
        <SectionHeader
          title="Backlog & Priority Spread"
          readingOrder="Where are aged open tickets sitting by SLA state and P1–P4 priority"
        />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-7">
            <CardErrorBoundary>
              <AgedBacklog
                openIncidents={baseOpenIncidents}
                nowMs={nowMs}
                selectedAgeFilter={ageFilter}
                onSelectSegment={setAgeFilter}
              />
            </CardErrorBoundary>
          </div>
          <div className="lg:col-span-5">
            <CardErrorBoundary>
              <PriorityBreakdown
                openIncidents={stats.open}
                selectedPriority={priorityFilter}
                onSelectPriority={setPriorityFilter}
                nowMs={nowMs}
                onResetFilters={resetFilters}
              />
            </CardErrorBoundary>
          </div>
        </div>
      </section>

      {/* 8. WHAT TO FIX FIRST (3 columns) */}
      <section className="space-y-3" aria-label="What to fix first">
        <SectionHeader
          title="What to Fix First"
          readingOrder="Triage live SLA risks, noisy monitoring sources, and highest-cost impacted services"
        />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-5">
            <CardErrorBoundary>
              <SlaWatchlist
                atRisk={stats.atRisk}
                breached={stats.breached}
                paused={stats.paused}
              />
            </CardErrorBoundary>
          </div>
          <div className="lg:col-span-3">
            <CardErrorBoundary>
              <AlertSourcesCard alerts={alerts} />
            </CardErrorBoundary>
          </div>
          <div className="lg:col-span-4">
            <CardErrorBoundary>
              <ServicesImpactCard
                openIncidents={stats.open}
                selectedServiceId={serviceFilter}
                onSelectService={setServiceFilter}
              />
            </CardErrorBoundary>
          </div>
        </div>
      </section>

      {/* 9. INCIDENTS BY LOCATION (from linked CI.location) */}
      <section className="space-y-3" aria-label="Incidents by location">
        <SectionHeader
          title="Incidents by Location"
          readingOrder="Which data centers or branches carry the heaviest open load based on linked CI location"
        />
        <CardErrorBoundary>
          <IncidentsByLocation incidents={filtered} nowMs={nowMs} />
        </CardErrorBoundary>
      </section>

      {/* 10. REPEAT OFFENDER CIs (Top 10, no /cis/{id} link) */}
      <section className="space-y-3" aria-label="Repeat offender CIs">
        <SectionHeader
          title="Repeat Offender CIs"
          readingOrder="Identify noisy infrastructure components that warrant Problem Management investigation"
        />
        <CardErrorBoundary>
          <RepeatOffenders offenders={repeatOffenders} />
        </CardErrorBoundary>
      </section>

      {/* 11. RECENT INCIDENT ACTIVITY (Audit stream) */}
      <section className="space-y-3" aria-label="Recent incident activity">
        <SectionHeader
          title="Recent Incident Activity"
          readingOrder="Audit the latest field-level state and assignment transitions across filtered incidents"
        />
        <CardErrorBoundary>
          <RecentIncidentActivity incidents={filtered} limit={10} />
        </CardErrorBoundary>
      </section>

      {/* 12. MORE INSIGHTS (Collapsed by default) */}
      <CardErrorBoundary>
        <InsightsTabs
          incidents={filtered}
          serviceBreakdown={serviceBreakdown}
          channelMix={channelMix}
          nowMs={nowMs}
          onSelectService={(id) => setServiceFilter((prev) => (prev === id ? "all" : id))}
        />
      </CardErrorBoundary>
      </>
      )}

      <KpiDetailDrawer
        open={Boolean(detailKpi)}
        onOpenChange={(v) => !v && setDetailKpi(null)}
        kpi={detailKpi}
        incidents={drawerIncidents}
        dailyData={dailyData}
      />

      <SaveDashboardViewDialog
        open={saveViewOpen}
        onOpenChange={setSaveViewOpen}
        onSave={(name) => {
          const next = [
            ...savedDashViews,
            { id: `dv-${Date.now()}`, name, days: rangeDays, group: groupFilter, service: serviceFilter, priority: priorityFilter },
          ];
          setSavedDashViews(next);
          try {
            window.localStorage.setItem(SAVED_DASH_VIEWS_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
          pushToast({ title: `Saved view "${name}"`, variant: "success" });
        }}
      />

      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
    </div>
  );
}

export default function OperationsDashboardPage() {
  return (
    <Suspense fallback={<div className="h-64 rounded-card bg-surface border border-border animate-pulse" />}>
      <DashboardContent />
    </Suspense>
  );
}
