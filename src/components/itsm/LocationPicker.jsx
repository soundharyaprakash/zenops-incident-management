"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import * as Popover from "@radix-ui/react-popover";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, Cloud, MapPin, Search, X } from "lucide-react";
import { useLocationFilter } from "@/components/providers/LocationProvider";
import { LOCATION_REMOTE_ID, LOCATION_UNASSIGNED_ID } from "@/lib/location/locations";
import { cn } from "@/utils";

const LocationMiniMap = dynamic(
  () => import("./LocationMiniMap").then((m) => m.LocationMiniMap),
  { ssr: false }
);

const GROUP_TYPES = new Set(["Region", "Country", "Zone"]);

function flattenSites(nodes, tab, q, hideEmpty, out = []) {
  nodes.forEach((node) => {
    const loc = node.location;
    if (tab === "sites" && (loc.type === "Cloud Region" || loc.id === LOCATION_REMOTE_ID)) {
      return;
    }
    const childMatches = [];
    flattenSites(node.children || [], tab, q, hideEmpty, childMatches);
    const selfMatches =
      !q ||
      loc.name.toLowerCase().includes(q) ||
      (loc.code || "").toLowerCase().includes(q);
    if (hideEmpty && node.totalCount === 0 && childMatches.length === 0) return;
    if (selfMatches || childMatches.length > 0) {
      out.push(node);
      out.push(...childMatches);
    }
  });
  return out;
}

/**
 * Responsive Enterprise Location Picker (CMDB-aligned JSX port).
 * - < 640px: opens as a full-width bottom sheet (keyboard-safe via visualViewport)
 * - >= 640px: opens as a Radix Popover constrained by available width/height & collisionPadding
 * - Short screens (<= 680px height): auto-collapses the mini-map so list stays >= 180px tall
 * - Touch targets >= 40px on mobile, long names truncate, code/count never wrap
 */
export function LocationPicker({ variant = "header" }) {
  const {
    selectedLocationIds,
    setSelectedLocationIds,
    toggleLocationId,
    clearLocationFilter,
    locationTree,
    isLocationFilterActive,
    triggerLabel,
    triggerTooltip,
  } = useLocationFilter();

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("sites");
  const [search, setSearch] = useState("");
  const [hideEmpty, setHideEmpty] = useState(false);
  const [hoveredId, setHoveredId] = useState(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isMobile, setIsMobile] = useState(false);
  const [viewportH, setViewportH] = useState(800);
  const searchRef = useRef(null);

  // Track responsive breakpoint & visualViewport height (handles on-screen keyboard cleanly)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const update = () => {
      setIsMobile(window.innerWidth < 640);
      setViewportH(window.visualViewport?.height || window.innerHeight);
    };
    update();
    window.addEventListener("resize", update, { passive: true });
    window.addEventListener("orientationchange", update, { passive: true });
    window.visualViewport?.addEventListener("resize", update, { passive: true });
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
      window.visualViewport?.removeEventListener("resize", update);
    };
  }, []);

  const isShortScreen = viewportH <= 640;
  const isCompactHeight = !isShortScreen && viewportH <= 720;

  const selectedSet = useMemo(() => new Set(selectedLocationIds), [selectedLocationIds]);
  const q = search.trim().toLowerCase();

  const visibleNodes = useMemo(() => {
    if (tab === "cloud") {
      const list = [];
      locationTree.nodesById.forEach((node) => {
        if (node.location.type !== "Cloud Region") return;
        if (
          q &&
          !node.location.name.toLowerCase().includes(q) &&
          !(node.location.regionCode || "").toLowerCase().includes(q) &&
          !(node.location.code || "").toLowerCase().includes(q)
        ) {
          return;
        }
        list.push(node);
      });
      return list;
    }
    return flattenSites(locationTree.roots, "sites", q, hideEmpty, []);
  }, [locationTree, tab, q, hideEmpty]);

  const mapMarkers = useMemo(() => {
    const pts = [];
    locationTree.nodesById.forEach((node) => {
      const loc = node.location;
      if (typeof loc.latitude !== "number" || typeof loc.longitude !== "number") return;
      if (tab === "cloud" && loc.type !== "Cloud Region") return;
      if (tab === "sites" && loc.type === "Cloud Region") return;
      if (GROUP_TYPES.has(loc.type)) return;
      if (tab === "sites" && hideEmpty && node.totalCount === 0) return;
      pts.push({
        id: loc.id,
        name: loc.name,
        code: loc.regionCode || loc.code || "",
        latitude: loc.latitude,
        longitude: loc.longitude,
        cloudProvider: loc.cloudProvider,
        count: node.totalCount,
        hasOpenP1: Boolean(node.hasOpenP1),
      });
    });
    return pts;
  }, [locationTree, tab, hideEmpty]);

  const showRemote =
    tab === "sites" &&
    locationTree.remoteNode &&
    (!hideEmpty || locationTree.remoteNode.totalCount > 0) &&
    (!q || "remote work from home".includes(q));

  const showUnassigned =
    (!hideEmpty || tab === "cloud" || locationTree.unassignedCount > 0) &&
    (!q || "unassigned no location".includes(q));

  const selectableItems = useMemo(() => {
    const list = [{ id: "__all__", label: "All locations" }];
    visibleNodes.forEach((node) => {
      list.push({ id: node.location.id, label: node.location.name, node });
    });
    if (showRemote) list.push({ id: LOCATION_REMOTE_ID, label: "Remote / Work From Home" });
    if (showUnassigned) list.push({ id: LOCATION_UNASSIGNED_ID, label: "Unassigned" });
    return list;
  }, [visibleNodes, showRemote, showUnassigned]);

  const handleToggleNode = (id) => {
    if (id === "__all__") {
      clearLocationFilter();
      return;
    }
    if (selectedSet.has(id)) {
      setSelectedLocationIds(selectedLocationIds.filter((item) => item !== id));
    } else {
      setSelectedLocationIds([...selectedLocationIds, id]);
    }
  };

  const handleOpenChange = (next) => {
    setOpen(next);
    setActiveIndex(-1);
    if (next) {
      setTimeout(() => searchRef.current?.focus(), 30);
    } else {
      setSearch("");
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(selectableItems.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter" && activeIndex >= 0 && selectableItems[activeIndex]) {
      e.preventDefault();
      handleToggleNode(selectableItems[activeIndex].id);
    } else if (
      e.key.length === 1 &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      document.activeElement !== searchRef.current
    ) {
      searchRef.current?.focus();
    }
  };

  const triggerButton = (
    <button
      type="button"
      title={triggerTooltip}
      aria-label={`Location filter: ${triggerLabel}`}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-button border px-2.5 py-1 text-xs font-bold text-primary transition-colors cursor-pointer shrink-0",
        variant === "header" ? "h-8" : "h-9",
        isLocationFilterActive
          ? "border-primary/45 bg-selected"
          : "border-border bg-surface hover:bg-sunken"
      )}
    >
      <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" strokeWidth={2} />
      <span className="hidden md:inline truncate max-w-[140px]">{triggerLabel}</span>
      <span aria-hidden="true" className="text-[9px] leading-none opacity-80 shrink-0">
        {open ? "▲" : "▼"}
      </span>
    </button>
  );

  // Shared content used in BOTH mobile bottom sheet and desktop popover
  const pickerBody = (
    <>
      {/* 1. Segmented Pill Tabs (fixed top) */}
      <div className="flex items-center justify-between gap-2 border-b border-border px-2.5 py-2 shrink-0">
        <div className="inline-flex rounded-full bg-sunken p-0.5 border border-border/60">
          <button
            type="button"
            onClick={() => {
              setTab("sites");
              setActiveIndex(-1);
            }}
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-3 py-1.5 sm:py-1 text-xs font-semibold transition-all cursor-pointer",
              tab === "sites"
                ? "bg-primary text-white shadow-sm"
                : "text-text-muted hover:text-text-default"
            )}
          >
            <MapPin className="h-3 w-3" /> Sites
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("cloud");
              setActiveIndex(-1);
            }}
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-3 py-1.5 sm:py-1 text-xs font-semibold transition-all cursor-pointer",
              tab === "cloud"
                ? "bg-primary text-white shadow-sm"
                : "text-text-muted hover:text-text-default"
            )}
          >
            <Cloud className="h-3 w-3" /> Cloud Regions
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isLocationFilterActive && (
            <button
              type="button"
              onClick={clearLocationFilter}
              className="text-[11px] font-semibold text-primary hover:underline px-1 cursor-pointer"
            >
              Clear
            </button>
          )}
          {isMobile && (
            <button
              type="button"
              aria-label="Close location picker"
              onClick={() => setOpen(false)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-text-muted hover:bg-sunken hover:text-text-default cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* 2. Search + Hide empty (Sites tab only, fixed top) */}
      <div className="p-2 border-b border-border/70 space-y-2 shrink-0">
        <div className="relative">
          <Search className="h-3.5 w-3.5 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchRef}
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setActiveIndex(-1);
            }}
            placeholder="Search locations..."
            aria-label="Search locations"
            className="w-full h-9 sm:h-8 pl-8 pr-8 rounded-input border border-border bg-sunken text-base sm:text-xs text-text-default placeholder:text-text-muted focus:outline-none focus:border-primary"
          />
          {search && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setSearch("");
                searchRef.current?.focus();
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-default cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {tab === "sites" && (
          <label className="inline-flex items-center gap-1.5 text-[11px] text-text-muted cursor-pointer px-0.5 select-none">
            <input
              type="checkbox"
              checked={hideEmpty}
              onChange={(e) => setHideEmpty(e.target.checked)}
              className="rounded border-border"
            />
            <span>Hide empty (0 active incidents)</span>
          </label>
        )}
      </div>

      {/* 3. Collapsible Mini Map (auto-collapses on short screens so list stays >= 180px) */}
      <LocationMiniMap
        markers={mapMarkers}
        selectedIds={selectedLocationIds}
        hoveredId={hoveredId}
        tab={tab}
        searchQuery={q}
        autoCollapseShort={isShortScreen}
        forceCompact={isCompactHeight}
        onSelect={(id) => toggleLocationId(id)}
        onHover={setHoveredId}
        remoteCount={locationTree.remoteNode?.totalCount || 0}
        unassignedCount={locationTree.unassignedCount || 0}
        remoteSelected={selectedSet.has(LOCATION_REMOTE_ID)}
        unassignedSelected={selectedSet.has(LOCATION_UNASSIGNED_ID)}
        onToggleRemote={() => toggleLocationId(LOCATION_REMOTE_ID)}
        onToggleUnassigned={() => toggleLocationId(LOCATION_UNASSIGNED_ID)}
      />

      {/* 4. Scrollable Tree (min-h-[180px], slim scrollbar, touch targets >= 40px on mobile) */}
      <div
        role="listbox"
        aria-label="Locations"
        className="flex-1 min-h-[180px] overflow-y-auto overscroll-contain p-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] space-y-0.5 [scrollbar-width:thin]"
      >
        <button
          type="button"
          onClick={clearLocationFilter}
          className={cn(
            "w-full flex items-center justify-between min-h-[40px] sm:min-h-0 px-2 py-2 sm:py-1.5 rounded-md text-xs text-left cursor-pointer",
            activeIndex === 0 && "ring-1 ring-primary/40",
            !isLocationFilterActive ? "bg-selected text-primary font-semibold" : "hover:bg-sunken"
          )}
        >
          <span className="truncate">All locations</span>
          {!isLocationFilterActive && <Check className="h-3.5 w-3.5 shrink-0" />}
        </button>

        {visibleNodes.length === 0 && !showRemote && !showUnassigned ? (
          <div className="py-6 text-center text-xs text-text-muted">No matching locations.</div>
        ) : (
          visibleNodes.map((node, idx) => {
            const loc = node.location;
            const isGroup = tab === "sites" && GROUP_TYPES.has(loc.type);
            const isSelected = selectedSet.has(loc.id);
            const indentPx = tab === "cloud" ? 0 : Math.min(node.depth * 10, 40);
            const isActiveRow = activeIndex === idx + 1;
            const codeLabel = loc.regionCode || loc.code || "";

            return (
              <React.Fragment key={loc.id}>
                {isGroup && node.depth === 0 && (
                  <div className="px-2 pt-2 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-text-muted/80 select-none">
                    {loc.name}
                  </div>
                )}
                <button
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHoveredId(loc.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => handleToggleNode(loc.id)}
                  style={{ paddingLeft: `${8 + indentPx}px` }}
                  className={cn(
                    "w-full flex items-center justify-between gap-2 min-h-[40px] sm:min-h-0 pr-2 py-2 sm:py-1.5 rounded-md text-xs text-left transition-colors cursor-pointer",
                    isActiveRow && "ring-1 ring-primary/40",
                    hoveredId === loc.id ? "bg-sunken" : "hover:bg-sunken/70",
                    isSelected && "bg-selected/80 text-primary font-semibold"
                  )}
                >
                  <span className="flex items-center gap-2 min-w-0 flex-1">
                    <span
                      className={cn(
                        "inline-flex h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 items-center justify-center rounded border",
                        isSelected
                          ? "border-primary bg-primary text-white"
                          : "border-border-strong bg-surface"
                      )}
                    >
                      {isSelected && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                    </span>
                    <span className={cn("truncate min-w-0", isGroup && "font-medium")}>
                      {loc.name}
                    </span>
                  </span>

                  <span className="inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                    {codeLabel && (
                      <span className="hidden sm:inline font-mono text-[10px] text-text-muted/80 whitespace-nowrap">
                        {codeLabel}
                      </span>
                    )}
                    <span
                      className={cn(
                        "inline-flex items-center justify-center min-w-[20px] rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums leading-none whitespace-nowrap",
                        isSelected
                          ? "bg-primary/15 text-primary"
                          : node.totalCount > 0
                          ? "bg-sunken text-text-default"
                          : "bg-sunken/60 text-text-muted"
                      )}
                    >
                      {node.totalCount}
                    </span>
                  </span>
                </button>
              </React.Fragment>
            );
          })
        )}

        {showRemote && (
          <button
            type="button"
            role="option"
            aria-selected={selectedSet.has(LOCATION_REMOTE_ID)}
            onClick={() => toggleLocationId(LOCATION_REMOTE_ID)}
            className={cn(
              "w-full flex items-center justify-between gap-2 min-h-[40px] sm:min-h-0 px-2 py-2 sm:py-1.5 rounded-md text-xs text-left border-t border-border/50 mt-1 pt-2 cursor-pointer",
              selectedSet.has(LOCATION_REMOTE_ID)
                ? "bg-selected/80 text-primary font-semibold"
                : "hover:bg-sunken/70"
            )}
          >
            <span className="flex items-center gap-2 min-w-0">
              <span
                className={cn(
                  "inline-flex h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 items-center justify-center rounded border",
                  selectedSet.has(LOCATION_REMOTE_ID)
                    ? "border-primary bg-primary text-white"
                    : "border-border-strong bg-surface"
                )}
              >
                {selectedSet.has(LOCATION_REMOTE_ID) && (
                  <Check className="h-2.5 w-2.5" strokeWidth={3} />
                )}
              </span>
              <span className="truncate">Remote / Work From Home</span>
            </span>
            <span className="inline-flex items-center justify-center min-w-[20px] rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums leading-none whitespace-nowrap bg-sunken text-text-default shrink-0">
              {locationTree.remoteNode.totalCount}
            </span>
          </button>
        )}

        {showUnassigned && (
          <button
            type="button"
            role="option"
            aria-selected={selectedSet.has(LOCATION_UNASSIGNED_ID)}
            onClick={() => toggleLocationId(LOCATION_UNASSIGNED_ID)}
            className={cn(
              "w-full flex items-center justify-between gap-2 min-h-[40px] sm:min-h-0 px-2 py-2 sm:py-1.5 rounded-md text-xs text-left cursor-pointer",
              selectedSet.has(LOCATION_UNASSIGNED_ID)
                ? "bg-selected/80 text-primary font-semibold"
                : "hover:bg-sunken/70"
            )}
          >
            <span className="flex items-center gap-2 min-w-0">
              <span
                className={cn(
                  "inline-flex h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 items-center justify-center rounded border",
                  selectedSet.has(LOCATION_UNASSIGNED_ID)
                    ? "border-primary bg-primary text-white"
                    : "border-border-strong bg-surface"
                )}
              >
                {selectedSet.has(LOCATION_UNASSIGNED_ID) && (
                  <Check className="h-2.5 w-2.5" strokeWidth={3} />
                )}
              </span>
              <span className="truncate">Unassigned</span>
            </span>
            <span className="inline-flex items-center justify-center min-w-[20px] rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums leading-none whitespace-nowrap bg-sunken text-text-default shrink-0">
              {locationTree.unassignedCount}
            </span>
          </button>
        )}
      </div>
    </>
  );

  // Under 640px: full-width bottom sheet (keyboard-safe via visualViewport height)
  if (isMobile) {
    return (
      <Dialog.Root open={open} onOpenChange={handleOpenChange}>
        <Dialog.Trigger asChild>{triggerButton}</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px]" />
          <Dialog.Content
            aria-label="Select location"
            onKeyDown={handleKeyDown}
            style={{ maxHeight: `${Math.max(280, Math.floor(viewportH * 0.88))}px` }}
            className="fixed inset-x-0 bottom-0 z-50 w-full flex flex-col rounded-t-2xl border-t border-border bg-surface text-text-default shadow-2xl overflow-hidden outline-none no-print"
          >
            <div className="mx-auto mt-2 mb-1 h-1 w-10 rounded-full bg-border-strong shrink-0" aria-hidden="true" />
            {pickerBody}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    );
  }

  // >= 640px: Radix Popover constrained by available width & height
  return (
    <Popover.Root open={open} onOpenChange={handleOpenChange}>
      <Popover.Trigger asChild>{triggerButton}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={6}
          collisionPadding={12}
          onKeyDown={handleKeyDown}
          style={{
            maxHeight: "min(calc(var(--radix-popover-content-available-height, 560px) - 8px), 84dvh)",
            maxWidth: "min(350px, var(--radix-popover-content-available-width, calc(100vw - 24px)))",
          }}
          className="z-50 w-[350px] flex flex-col rounded-card border border-border bg-surface text-text-default shadow-dropdown overflow-hidden no-print"
        >
          {pickerBody}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
