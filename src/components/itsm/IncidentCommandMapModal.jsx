"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { AlertTriangle, ArrowRight, ChevronRight, Flame, Globe, MapPin, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocationFilter } from "@/components/providers/LocationProvider";
import { useTicker } from "@/components/providers/TickerProvider";
import { computeSlaStatus } from "@/lib/rules/slaEngine";
import { isActiveIncident, resolveRecordLocationIds } from "@/lib/location/locations";
import { cn } from "@/utils";

const VB_W = 360;
const VB_H = 180;

const CONTINENT_PATHS = [
  "M 35,34 L 95,26 L 108,54 L 92,74 L 62,78 L 48,62 Z",
  "M 86,89 L 116,94 L 122,134 L 104,158 L 90,125 Z",
  "M 168,31 L 214,26 L 222,58 L 176,62 Z",
  "M 168,65 L 210,67 L 224,110 L 204,144 L 182,134 L 166,94 Z",
  "M 218,26 L 308,29 L 314,70 L 288,91 L 250,89 L 222,62 Z",
  "M 288,115 L 326,115 L 330,146 L 292,144 Z",
];
const INDIA_PATH = "M 248,62 L 260,60 L 266,77 L 257,91 L 249,77 Z";

const PRIORITY_META = {
  1: { label: "P1 Critical", color: "#E11D48" },
  2: { label: "P2 High", color: "#D97706" },
  3: { label: "P3 Medium", color: "#0166FC" },
  4: { label: "P4 Low", color: "#0FA98F" },
  0: { label: "No open", color: "#64748B" },
};

function project(lat, lng) {
  return {
    x: ((lng + 180) / 360) * VB_W,
    y: ((90 - lat) / 180) * VB_H,
  };
}

function useAnimatedCount(target, enabled) {
  const [display, setDisplay] = useState(target);
  useEffect(() => {
    if (!enabled) {
      setDisplay(target);
      return;
    }
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setDisplay(target);
      return;
    }
    const startVal = 0;
    const duration = 520;
    const startMs = performance.now();
    let rafId = null;
    const tick = (now) => {
      const progress = Math.min(1, (now - startMs) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(startVal + (target - startVal) * eased));
      if (progress < 1) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [target, enabled]);
  return display;
}

/**
 * Incident Command Map — Full Step 1 + Step 2:
 * 1. Dotted world map (SVG pattern clipped to continent outlines), brighter India, light & dark themes
 * 2. Glowing site halos sized by open count & coloured by worst priority; P1 radar pulse; numeric labels & legend
 * 3. Circular SLA urgency ring around each pin showing time left on most urgent SLA
 * 4. Click site -> smooth camera fly + slide-in Site Card (open, P1/P2, overdue, top 3 incidents, "View all")
 * 5. Top bar animated totals for Open, P1, SLA at risk (click to filter the map)
 * 6. Bottom strip with latest P1/P2 incidents (click to fly to its site)
 * 7. Breadcrumb World -> India -> City, keyboard accessible, list view on mobile
 */
export function IncidentCommandMapModal({ open, onOpenChange }) {
  const { locationTree, scopedIncidents } = useLocationFilter();
  const nowMs = useTicker();

  const [level, setLevel] = useState("world"); // "world" | "india" | "city"
  const [selectedSiteId, setSelectedSiteId] = useState(null);
  const [kpiFilter, setKpiFilter] = useState("all"); // "all" | "open" | "p1" | "sla_risk"

  const allSites = useMemo(() => {
    const out = [];
    locationTree.nodesById.forEach((node) => {
      const loc = node.location;
      if (typeof loc.latitude !== "number" || typeof loc.longitude !== "number") return;
      if (["Region", "Country", "Zone"].includes(loc.type)) return;

      const matchedOpen = scopedIncidents.filter((inc) => {
        if (!isActiveIncident(inc)) return false;
        const ids = resolveRecordLocationIds(inc);
        return ids.some((id) => node.descendantIds.includes(id));
      });

      const openCount = matchedOpen.length;
      const p1Count = matchedOpen.filter((i) => Number(i.priority) === 1).length;
      const p1p2 = matchedOpen.filter((i) => Number(i.priority) <= 2).length;
      const slaInfos = matchedOpen
        .filter((i) => Boolean(i.slaResolution))
        .map((i) => ({ inc: i, info: computeSlaStatus(i.slaResolution, nowMs) }));

      const overdue = slaInfos.filter((x) => x.info.isBreached).length;
      const atRisk = slaInfos.filter((x) => x.info.isBreached || x.info.isAtRisk).length;

      // Pick the single most urgent SLA for the pin ring
      let urgentSla = null;
      for (const entry of slaInfos) {
        if (!urgentSla) {
          urgentSla = entry.info;
          continue;
        }
        const rank = (x) => (x.isBreached ? 0 : x.status === "paused" ? 2 : 1);
        if (
          rank(entry.info) < rank(urgentSla) ||
          (rank(entry.info) === rank(urgentSla) && entry.info.remainingMs < urgentSla.remainingMs)
        ) {
          urgentSla = entry.info;
        }
      }

      const worstPriority =
        openCount === 0
          ? 0
          : Math.min(...matchedOpen.map((i) => Number(i.priority) || 4));
      const topIncidents = [...matchedOpen]
        .sort((a, b) => (Number(a.priority) || 4) - (Number(b.priority) || 4))
        .slice(0, 3);

      out.push({
        id: loc.id,
        name: loc.name,
        code: loc.regionCode || loc.code || "",
        country: loc.country || "",
        latitude: loc.latitude,
        longitude: loc.longitude,
        openCount,
        p1Count,
        p1p2,
        overdue,
        atRisk,
        urgentSla,
        worstPriority,
        topIncidents,
      });
    });

    return out.sort(
      (a, b) =>
        (a.worstPriority || 99) - (b.worstPriority || 99) ||
        b.openCount - a.openCount
    );
  }, [locationTree, scopedIncidents, nowMs]);

  // Top-bar global totals (derived strictly from scopedIncidents)
  const totals = useMemo(() => {
    const openIncs = scopedIncidents.filter(isActiveIncident);
    const openTotal = openIncs.length;
    const p1Total = openIncs.filter((i) => Number(i.priority) === 1).length;
    const riskTotal = openIncs.filter((i) => {
      if (!i.slaResolution) return false;
      const st = computeSlaStatus(i.slaResolution, nowMs);
      return st.isBreached || st.isAtRisk;
    }).length;
    return { openTotal, p1Total, riskTotal };
  }, [scopedIncidents, nowMs]);

  const animOpen = useAnimatedCount(totals.openTotal, open);
  const animP1 = useAnimatedCount(totals.p1Total, open);
  const animRisk = useAnimatedCount(totals.riskTotal, open);

  const visibleSites = useMemo(() => {
    if (kpiFilter === "open") return allSites.filter((s) => s.openCount > 0);
    if (kpiFilter === "p1") return allSites.filter((s) => s.p1Count > 0);
    if (kpiFilter === "sla_risk") return allSites.filter((s) => s.atRisk > 0);
    return allSites;
  }, [allSites, kpiFilter]);

  // Latest open P1/P2 incidents mapped to a pinned site for the bottom strip
  const latestP1P2 = useMemo(() => {
    const siteByLocId = new Map(allSites.map((s) => [s.id, s]));
    return scopedIncidents
      .filter((i) => isActiveIncident(i) && Number(i.priority) <= 2)
      .sort((a, b) => new Date(b.openedAt || b.createdAt || 0) - new Date(a.openedAt || a.createdAt || 0))
      .slice(0, 8)
      .map((inc) => {
        const ids = resolveRecordLocationIds(inc);
        const site = ids.map((id) => siteByLocId.get(id)).find(Boolean) || null;
        return { inc, site };
      });
  }, [scopedIncidents, allSites]);

  const selectedSite = useMemo(
    () => allSites.find((s) => s.id === selectedSiteId) || null,
    [allSites, selectedSiteId]
  );

  // Camera transform for smooth SVG/CSS fly animation
  const cameraTransform = useMemo(() => {
    if (selectedSite) {
      const { x, y } = project(selectedSite.latitude, selectedSite.longitude);
      const scale = 2.9;
      const tx = VB_W / 2 - x * scale;
      const ty = VB_H / 2 - y * scale;
      return `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${scale})`;
    }
    if (level === "india") {
      const scale = 2.2;
      const tx = VB_W / 2 - 257 * scale;
      const ty = VB_H / 2 - 75 * scale;
      return `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${scale})`;
    }
    return "translate(0px, 0px) scale(1)";
  }, [level, selectedSite]);

  const selectSite = (site) => {
    if (!site) return;
    setSelectedSiteId(site.id);
    setLevel("city");
  };

  const goWorld = () => {
    setSelectedSiteId(null);
    setLevel("world");
  };

  const goIndia = () => {
    setSelectedSiteId(null);
    setLevel("india");
  };

  const toggleKpi = (key) => {
    setKpiFilter((prev) => (prev === key ? "all" : key));
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[80] bg-slate-900/35 dark:bg-[#0B1426]/65 backdrop-blur-sm" />
        <DialogPrimitive.Content
          aria-label="Incident Command Map"
          className="fixed inset-2 sm:inset-4 z-[81] flex flex-col rounded-card border border-border bg-[#F4F7FC] dark:bg-[#0B1426] text-text-default shadow-card overflow-hidden outline-none"
        >
          {/* Header with Breadcrumb + Frosted Animated Clickable KPI Totals */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-border bg-white/85 dark:bg-[#0B1426]/85 backdrop-blur-md">
            <div className="flex items-center gap-3 min-w-0">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary border border-primary/25">
                <Globe className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <DialogPrimitive.Title className="text-sm font-bold text-text-default leading-tight truncate">
                  Incident Command Map
                </DialogPrimitive.Title>
                {/* Breadcrumb: World -> India -> City */}
                <nav aria-label="Map zoom breadcrumb" className="flex items-center gap-1 text-[11px] text-text-muted mt-0.5">
                  <button
                    type="button"
                    onClick={goWorld}
                    className={cn(
                      "hover:text-primary cursor-pointer",
                      level === "world" && "text-primary font-semibold"
                    )}
                  >
                    World
                  </button>
                  {(level === "india" || level === "city") && (
                    <>
                      <ChevronRight className="h-3 w-3 opacity-60" />
                      <button
                        type="button"
                        onClick={goIndia}
                        className={cn(
                          "hover:text-primary cursor-pointer",
                          level === "india" && "text-primary font-semibold"
                        )}
                      >
                        India
                      </button>
                    </>
                  )}
                  {selectedSite && (
                    <>
                      <ChevronRight className="h-3 w-3 opacity-60" />
                      <span className="text-text-default font-semibold truncate">
                        {selectedSite.name}
                      </span>
                    </>
                  )}
                </nav>
              </div>
            </div>

            {/* Item 5: Animated KPI Totals (click to filter map) */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => toggleKpi("open")}
                aria-pressed={kpiFilter === "open"}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors cursor-pointer",
                  kpiFilter === "open"
                    ? "border-primary bg-primary text-white"
                    : "border-border bg-surface text-text-default hover:bg-sunken"
                )}
              >
                <span>Open</span>
                <span className="font-mono">{animOpen}</span>
              </button>
              <button
                type="button"
                onClick={() => toggleKpi("p1")}
                aria-pressed={kpiFilter === "p1"}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors cursor-pointer",
                  kpiFilter === "p1"
                    ? "border-rose-600 bg-rose-600 text-white"
                    : "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20"
                )}
              >
                <Flame className="h-3 w-3" />
                <span>P1</span>
                <span className="font-mono">{animP1}</span>
              </button>
              <button
                type="button"
                onClick={() => toggleKpi("sla_risk")}
                aria-pressed={kpiFilter === "sla_risk"}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors cursor-pointer",
                  kpiFilter === "sla_risk"
                    ? "border-amber-600 bg-amber-600 text-white"
                    : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400 hover:bg-amber-500/20"
                )}
              >
                <AlertTriangle className="h-3 w-3" />
                <span>SLA at risk</span>
                <span className="font-mono">{animRisk}</span>
              </button>

              <DialogPrimitive.Close asChild>
                <button
                  type="button"
                  aria-label="Close Incident Command Map"
                  className="ml-1 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface hover:bg-sunken text-text-secondary cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </DialogPrimitive.Close>
            </div>
          </div>

          {/* Body: Desktop Dotted Map + Slide-in Site Card | Mobile List View */}
          <div className="flex-1 min-h-0 flex relative overflow-hidden">
            {/* Desktop / Tablet Dotted SVG World Map */}
            <div className="hidden md:flex flex-1 relative items-center justify-center p-4 overflow-hidden">
              <svg
                viewBox={`0 0 ${VB_W} ${VB_H}`}
                className="w-full h-full max-h-full select-none"
                role="img"
                aria-label="Dotted world map of active incident locations"
              >
                <defs>
                  <clipPath id="cmd-world-clip">
                    {CONTINENT_PATHS.map((d, i) => (
                      <path key={i} d={d} />
                    ))}
                  </clipPath>
                  <clipPath id="cmd-india-clip">
                    <path d={INDIA_PATH} />
                  </clipPath>
                  <linearGradient id="cmd-india-grad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#0166FC" />
                    <stop offset="50%" stopColor="#01B5F9" />
                    <stop offset="100%" stopColor="#06DAE1" />
                  </linearGradient>
                  <pattern id="cmd-dots-world" width="4" height="4" patternUnits="userSpaceOnUse">
                    <circle cx="1.5" cy="1.5" r="1.05" className="fill-[#BFD4F6] dark:fill-[#2B4B7E]" />
                  </pattern>
                  <pattern id="cmd-dots-india" width="3.5" height="3.5" patternUnits="userSpaceOnUse">
                    <circle cx="1.5" cy="1.5" r="1.15" fill="url(#cmd-india-grad)" />
                  </pattern>
                </defs>

                <g
                  style={{
                    transform: cameraTransform,
                    transformOrigin: "0 0",
                    transition: "transform 480ms cubic-bezier(0.22, 1, 0.36, 1)",
                  }}
                  className="motion-reduce:transition-none"
                >
                  {/* Dotted continents */}
                  <rect
                    x="0"
                    y="0"
                    width={VB_W}
                    height={VB_H}
                    fill="url(#cmd-dots-world)"
                    clipPath="url(#cmd-world-clip)"
                  />
                  {/* Brighter dotted India highlight with brand gradient */}
                  <path
                    d={INDIA_PATH}
                    fill="url(#cmd-india-grad)"
                    fillOpacity="0.16"
                    stroke="url(#cmd-india-grad)"
                    className="cursor-pointer"
                    strokeWidth="0.7"
                    onClick={goIndia}
                  />
                  <rect
                    x="0"
                    y="0"
                    width={VB_W}
                    height={VB_H}
                    fill="url(#cmd-dots-india)"
                    clipPath="url(#cmd-india-clip)"
                    className="pointer-events-none"
                  />

                  {/* Site Halos, SLA Urgency Rings & Pins */}
                  {visibleSites.map((site) => {
                    const { x, y } = project(site.latitude, site.longitude);
                    const meta = PRIORITY_META[site.worstPriority] || PRIORITY_META[0];
                    const isSelected = selectedSiteId === site.id;
                    const haloR = Math.min(16, 4.5 + Math.sqrt(site.openCount) * 2.4);
                    const pinR = site.openCount > 0 ? 4.2 : 2.6;

                    // Item 3: SLA Urgency Ring
                    const ringR = pinR + 1.8;
                    const circ = 2 * Math.PI * ringR;
                    const sla = site.urgentSla;
                    const ringColor = sla
                      ? sla.isBreached
                        ? "#E11D48"
                        : sla.isAtRisk || sla.status === "paused"
                        ? "#D97706"
                        : "#0FA98F"
                      : null;
                    const remainingFrac = sla
                      ? sla.isBreached
                        ? 1
                        : Math.max(0.08, 1 - Math.max(0, Math.min(100, Number(sla.percent) || 0)) / 100)
                      : 0;

                    return (
                      <g
                        key={site.id}
                        role="button"
                        tabIndex={0}
                        aria-label={`${site.name}: ${site.openCount} open incidents, worst priority ${meta.label}${sla ? `, urgent SLA ${sla.formattedRemaining}` : ""}`}
                        onClick={() => selectSite(site)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            selectSite(site);
                          }
                        }}
                        className="cursor-pointer focus:outline-none"
                      >
                        <title>
                          {`${site.name} · ${site.openCount} open · ${meta.label}${sla ? ` · SLA ${sla.isBreached ? "Breached" : sla.formattedRemaining}` : ""}`}
                        </title>
                        {/* Softer glowing halo sized by open incidents */}
                        {site.openCount > 0 && (
                          <circle
                            cx={x}
                            cy={y}
                            r={haloR}
                            fill={meta.color}
                            opacity={isSelected ? 0.26 : 0.13}
                          />
                        )}
                        {/* Radar pulse on P1 sites */}
                        {site.worstPriority === 1 && (
                          <circle
                            cx={x}
                            cy={y}
                            r={pinR}
                            fill="none"
                            stroke={meta.color}
                            strokeWidth="1"
                            className="animate-cmd-map-radar motion-reduce:animate-none"
                          />
                        )}
                        {/* SLA Urgency Ring */}
                        {sla && ringColor && (
                          <circle
                            cx={x}
                            cy={y}
                            r={ringR}
                            fill="none"
                            stroke={ringColor}
                            strokeWidth="1.05"
                            strokeLinecap={sla.status === "paused" ? "butt" : "round"}
                            strokeDasharray={sla.status === "paused" ? "2 1.8" : circ}
                            strokeDashoffset={sla.status === "paused" ? 0 : circ * (1 - remainingFrac)}
                            transform={`rotate(-90 ${x} ${y})`}
                          />
                        )}
                        <circle
                          cx={x}
                          cy={y}
                          r={isSelected ? pinR + 0.9 : pinR}
                          fill={meta.color}
                          stroke="white"
                          strokeWidth={isSelected ? 1.2 : 0.8}
                        />
                        {site.openCount > 0 && (
                          <text
                            x={x}
                            y={y + 1.5}
                            textAnchor="middle"
                            fontSize="4.1"
                            fontWeight="700"
                            fill="white"
                            className="pointer-events-none font-mono"
                          >
                            {site.openCount}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </g>
              </svg>

              {/* Quick camera pill buttons + priority legend */}
              <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between gap-2 pointer-events-none">
                <div className="flex items-center gap-1.5 pointer-events-auto">
                  <Button type="button" size="xs" variant={level === "world" ? "primary" : "secondary"} onClick={goWorld}>
                    World
                  </Button>
                  <Button type="button" size="xs" variant={level === "india" ? "primary" : "secondary"} onClick={goIndia}>
                    India
                  </Button>
                </div>

                <div className="hidden lg:flex items-center gap-2.5 rounded-full border border-border bg-white/80 dark:bg-[#0B1426]/80 backdrop-blur-md shadow-sm px-3 py-1 text-[11px] font-medium text-text-secondary pointer-events-auto">
                  {[1, 2, 3, 4, 0].map((p) => (
                    <span key={p} className="inline-flex items-center gap-1">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: PRIORITY_META[p].color }}
                        aria-hidden="true"
                      />
                      <span>{PRIORITY_META[p].label}</span>
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Mobile List View (< 768px) */}
            <div className="md:hidden flex-1 overflow-y-auto p-3 space-y-2">
              {visibleSites.map((site) => {
                const meta = PRIORITY_META[site.worstPriority] || PRIORITY_META[0];
                return (
                  <button
                    key={site.id}
                    type="button"
                    onClick={() => selectSite(site)}
                    className="w-full rounded-xl border border-border bg-surface p-3 text-left flex items-center justify-between gap-3 hover:border-primary/40 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: meta.color }}
                        />
                        <span className="text-sm font-semibold text-text-default truncate">
                          {site.name}
                        </span>
                      </div>
                      <div className="text-[11px] text-text-muted mt-0.5 tabular-nums">
                        {site.openCount} open · {site.p1p2} P1/P2 · {site.overdue} overdue
                      </div>
                    </div>
                    <span className="font-mono text-xs font-bold rounded-full px-2 py-0.5 bg-sunken text-text-default shrink-0">
                      {site.openCount}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Slide-in Site Detail Card */}
            {selectedSite && (
              <aside
                aria-label={`${selectedSite.name} details`}
                className="w-full md:w-[340px] shrink-0 border-l border-border bg-surface shadow-card flex flex-col overflow-y-auto p-4 space-y-4 absolute md:static inset-0 md:inset-auto z-20"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-primary shrink-0" />
                      <h3 className="text-base font-bold text-text-default truncate">
                        {selectedSite.name}
                      </h3>
                    </div>
                    <div className="text-[11px] text-text-muted font-mono mt-0.5">
                      {selectedSite.code || selectedSite.country}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Close site card"
                    onClick={() => {
                      setSelectedSiteId(null);
                      setLevel("india");
                    }}
                    className="rounded-md p-1 text-text-muted hover:bg-sunken hover:text-text-default cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* KPI Mini Grid */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-lg border border-border bg-sunken/60 p-2.5 text-center">
                    <div className="font-mono text-lg font-bold text-text-default tabular-nums">
                      {selectedSite.openCount}
                    </div>
                    <div className="text-[10px] text-text-muted">Open</div>
                  </div>
                  <div className="rounded-lg border border-border bg-sunken/60 p-2.5 text-center">
                    <div className="font-mono text-lg font-bold text-warning tabular-nums">
                      {selectedSite.p1p2}
                    </div>
                    <div className="text-[10px] text-text-muted">P1/P2</div>
                  </div>
                  <div className="rounded-lg border border-border bg-sunken/60 p-2.5 text-center">
                    <div className="font-mono text-lg font-bold text-danger tabular-nums">
                      {selectedSite.overdue}
                    </div>
                    <div className="text-[10px] text-text-muted">Overdue</div>
                  </div>
                </div>

                {/* Top 3 Open Incidents */}
                <div className="space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
                    Top open incidents
                  </div>
                  {selectedSite.topIncidents.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-border py-5 text-center text-xs text-text-muted">
                      No active incidents at this site.
                    </div>
                  ) : (
                    selectedSite.topIncidents.map((inc) => (
                      <Link
                        key={inc.id}
                        href={`/incidents/${inc.id}`}
                        onClick={() => onOpenChange(false)}
                        className="block rounded-lg border border-border bg-app p-2.5 hover:border-primary/40 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-mono font-bold text-primary">{inc.id}</span>
                          <span
                            className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold text-white"
                            style={{
                              backgroundColor:
                                (PRIORITY_META[Number(inc.priority)] || PRIORITY_META[4]).color,
                            }}
                          >
                            P{inc.priority}
                          </span>
                        </div>
                        <div className="text-xs text-text-default mt-1 line-clamp-2">
                          {inc.shortDescription}
                        </div>
                      </Link>
                    ))
                  )}
                </div>

                <Button asChild variant="primary" size="sm" className="w-full mt-auto">
                  <Link
                    href={`/incidents?location=${encodeURIComponent(selectedSite.id)}`}
                    onClick={() => onOpenChange(false)}
                  >
                    View all incidents
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </aside>
            )}
          </div>

          {/* Item 6: Bottom Strip — Latest P1/P2 Incidents (frosted, matches theme) */}
          {latestP1P2.length > 0 && (
            <div className="shrink-0 border-t border-border bg-white/85 dark:bg-[#0B1426]/85 backdrop-blur-md px-3 py-2 flex items-center gap-2 overflow-x-auto [scrollbar-width:thin]">
              <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-text-muted pr-1">
                Latest P1/P2
              </span>
              {latestP1P2.map(({ inc, site }) => (
                <button
                  key={inc.id}
                  type="button"
                  disabled={!site}
                  onClick={() => site && selectSite(site)}
                  className={cn(
                    "shrink-0 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] transition-colors",
                    site
                      ? "border-border bg-surface hover:border-primary/50 hover:bg-selected cursor-pointer"
                      : "border-border/60 bg-sunken/50 opacity-60 cursor-default"
                  )}
                  title={site ? `Fly to ${site.name}` : "No pinned location"}
                >
                  <span
                    className="rounded px-1 py-0.5 text-[9px] font-bold text-white leading-none"
                    style={{
                      backgroundColor: Number(inc.priority) === 1 ? "#E11D48" : "#D97706",
                    }}
                  >
                    P{inc.priority}
                  </span>
                  <span className="font-mono font-semibold text-primary">{inc.id}</span>
                  <span className="max-w-[140px] truncate text-text-default">
                    {inc.shortDescription}
                  </span>
                  {site && (
                    <span className="text-[10px] text-text-muted">· {site.name}</span>
                  )}
                </button>
              ))}
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
