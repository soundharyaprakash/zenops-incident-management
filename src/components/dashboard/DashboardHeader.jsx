"use client";

import React from "react";
import Link from "next/link";
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  Copy,
  FileSpreadsheet,
  Keyboard,
  Lock,
  MoreHorizontal,
  Plus,
  Printer,
  RefreshCw,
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
import { copyToClipboard, formatRelativeTime, cn } from "@/utils";

export function DashboardHeader({
  isStale,
  lastRefreshedAt,
  showMoreMetrics,
  toggleMoreMetrics,
  onExportCsv,
  autoRefreshSec,
  setAutoRefreshSec,
  setSaveViewOpen,
  savedDashViews,
  setRangeDays,
  setGroupFilter,
  setServiceFilter,
  setPriorityFilter,
  setShortcutsOpen,
  pushToast,
  filterSelectRef,
  rangeDays,
  groupFilter,
  serviceFilter,
  priorityFilter,
  ageFilter,
  setAgeFilter,
  GROUPS,
  GROUP_MAP,
  BUSINESS_SERVICES,
  SERVICE_MAP,
  handleManualRefresh,
  refreshing,
  hasCustomFilters,
  resetFilters,
}) {
  return (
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

          <Button variant="secondary" size="sm" onClick={onExportCsv}>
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
  );
}
