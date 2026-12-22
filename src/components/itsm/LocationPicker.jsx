"use client";

import React, { useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import * as Popover from "@radix-ui/react-popover";
import { Check, ChevronDown, Cloud, MapPin, Search, X } from "lucide-react";
import { useLocationFilter } from "@/components/providers/LocationProvider";
import { LOCATION_REMOTE_ID, LOCATION_UNASSIGNED_ID } from "@/lib/location/locations";
import { cn } from "@/utils";

const LocationMiniMap = dynamic(
  () => import("./LocationMiniMap").then((m) => m.LocationMiniMap),
  { ssr: false }
);

function flattenSites(nodes, tab, q, hideEmpty, out = []) {
  nodes.forEach((node) => {
    const loc = node.location;
    if (tab === "sites" && (loc.type === "Cloud Region" || loc.id === LOCATION_REMOTE_ID)) {
      return;
    }
    const childMatches = [];
    flattenSites(node.children || [], tab, q, hideEmpty, childMatches);
    const selfMatches = !q || loc.name.toLowerCase().includes(q) || (loc.code || "").toLowerCase().includes(q);
    if (hideEmpty && node.totalCount === 0 && childMatches.length === 0) return;
    if (selfMatches || childMatches.length > 0) {
      out.push(node);
      out.push(...childMatches);
    }
  });
  return out;
}

/**
 * Enterprise Location Picker (ported from CMDB LocationPicker.tsx).
 * - Sites & Cloud Regions tabs
 * - Search, Hide empty, collapsible mini map
 * - Hierarchical checkboxes (parent includes all children)
 * - Remote & Unassigned rows
 * - Counts show INCIDENT counts (not CI counts)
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
  const searchRef = useRef(null);

  const selectedSet = useMemo(() => new Set(selectedLocationIds), [selectedLocationIds]);
  const q = search.trim().toLowerCase();

  const visibleNodes = useMemo(() => {
    if (tab === "cloud") {
      const list = [];
      locationTree.nodesById.forEach((node) => {
        if (node.location.type !== "Cloud Region") return;
        if (hideEmpty && node.totalCount === 0) return;
        if (q && !node.location.name.toLowerCase().includes(q) && !(node.location.regionCode || "").toLowerCase().includes(q)) return;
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
      if (loc.type === "Region" || loc.type === "Country" || loc.type === "Zone") return;
      if (hideEmpty && node.totalCount === 0) return;
      pts.push({
        id: loc.id,
        name: loc.name,
        latitude: loc.latitude,
        longitude: loc.longitude,
        cloudProvider: loc.cloudProvider,
        count: node.totalCount,
      });
    });
    return pts;
  }, [locationTree, tab, hideEmpty]);

  const handleToggleParent = (node) => {
    const isChecked = selectedSet.has(node.location.id);
    if (isChecked) {
      setSelectedLocationIds(selectedLocationIds.filter((id) => id !== node.location.id));
    } else {
      setSelectedLocationIds([...selectedLocationIds, node.location.id]);
    }
  };

  const showRemote =
    tab === "sites" &&
    locationTree.remoteNode &&
    (!hideEmpty || locationTree.remoteNode.totalCount > 0) &&
    (!q || "remote work from home".includes(q));

  const showUnassigned =
    (!hideEmpty || locationTree.unassignedCount > 0) &&
    (!q || "unassigned no location".includes(q));

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setTimeout(() => searchRef.current?.focus(), 20);
        } else {
          setSearch("");
        }
      }}
    >
      <Popover.Trigger asChild>
        <button
          type="button"
          title={triggerTooltip}
          aria-label={`Location filter: ${triggerLabel}`}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-button border px-2 py-1 text-xs font-medium transition-colors cursor-pointer shrink-0",
            variant === "header" ? "h-8" : "h-9",
            isLocationFilterActive
              ? "border-primary/40 bg-selected text-primary"
              : "border-border bg-surface text-text-secondary hover:text-text-default hover:bg-sunken"
          )}
        >
          <MapPin className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
          <span className="hidden md:inline truncate max-w-[130px]">{triggerLabel}</span>
          <ChevronDown className="h-3 w-3 opacity-70 shrink-0" />
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={6}
          collisionPadding={12}
          className="z-50 w-[calc(100vw-1.5rem)] sm:w-80 rounded-card border border-border bg-surface text-text-default shadow-dropdown overflow-hidden no-print"
        >
          {/* Tabs */}
          <div className="flex items-center justify-between border-b border-border px-2 pt-2">
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setTab("sites")}
                className={cn(
                  "inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer",
                  tab === "sites"
                    ? "border-primary text-primary"
                    : "border-transparent text-text-muted hover:text-text-default"
                )}
              >
                <MapPin className="h-3 w-3" /> Sites
              </button>
              <button
                type="button"
                onClick={() => setTab("cloud")}
                className={cn(
                  "inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer",
                  tab === "cloud"
                    ? "border-primary text-primary"
                    : "border-transparent text-text-muted hover:text-text-default"
                )}
              >
                <Cloud className="h-3 w-3" /> Cloud Regions
              </button>
            </div>

            {isLocationFilterActive && (
              <button
                type="button"
                onClick={clearLocationFilter}
                className="text-[11px] font-medium text-primary hover:underline px-1.5 pb-1 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          {/* Search & Hide empty */}
          <div className="p-2 border-b border-border/70 space-y-2">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search locations..."
                aria-label="Search locations"
                className="w-full h-8 pl-8 pr-7 rounded-input border border-border bg-sunken text-xs text-text-default placeholder:text-text-muted focus:outline-none focus:border-primary"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearch("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-default cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            <label className="inline-flex items-center gap-1.5 text-[11px] text-text-muted cursor-pointer px-0.5">
              <input
                type="checkbox"
                checked={hideEmpty}
                onChange={(e) => setHideEmpty(e.target.checked)}
                className="rounded border-border"
              />
              <span>Hide empty (0 incidents)</span>
            </label>
          </div>

          {/* Collapsible Mini Map */}
          <LocationMiniMap
            markers={mapMarkers}
            selectedIds={selectedLocationIds}
            hoveredId={hoveredId}
            onSelect={(id) => toggleLocationId(id)}
            onHover={setHoveredId}
          />

          {/* Tree Rows */}
          <div role="listbox" aria-label="Locations" className="max-h-64 overflow-y-auto p-1.5 space-y-0.5">
            <button
              type="button"
              onClick={clearLocationFilter}
              className={cn(
                "w-full flex items-center justify-between px-2 py-1.5 rounded-md text-xs text-left cursor-pointer",
                !isLocationFilterActive ? "bg-selected text-primary font-semibold" : "hover:bg-sunken"
              )}
            >
              <span>All Locations</span>
              {!isLocationFilterActive && <Check className="h-3.5 w-3.5" />}
            </button>

            {visibleNodes.length === 0 && !showRemote && !showUnassigned ? (
              <div className="py-5 text-center text-xs text-text-muted">No matching locations.</div>
            ) : (
              visibleNodes.map((node) => {
                const isSelected = selectedSet.has(node.location.id);
                const indentPx = tab === "cloud" ? 0 : Math.min(node.depth * 12, 48);
                return (
                  <button
                    key={node.location.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setHoveredId(node.location.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onClick={() => handleToggleParent(node)}
                    style={{ paddingLeft: `${8 + indentPx}px` }}
                    className={cn(
                      "w-full flex items-center justify-between gap-2 pr-2 py-1.5 rounded-md text-xs text-left transition-colors cursor-pointer",
                      hoveredId === node.location.id ? "bg-sunken" : "hover:bg-sunken/70",
                      isSelected && "bg-selected/70 text-primary font-semibold"
                    )}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className={cn(
                          "inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border",
                          isSelected ? "border-primary bg-primary text-white" : "border-border-strong bg-surface"
                        )}
                      >
                        {isSelected && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                      </span>
                      <span className="truncate">{node.location.name}</span>
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-text-muted shrink-0">
                      {node.totalCount}
                    </span>
                  </button>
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
                  "w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md text-xs text-left border-t border-border/50 mt-1 pt-2 cursor-pointer",
                  selectedSet.has(LOCATION_REMOTE_ID)
                    ? "bg-selected/70 text-primary font-semibold"
                    : "hover:bg-sunken/70"
                )}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className={cn(
                      "inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border",
                      selectedSet.has(LOCATION_REMOTE_ID)
                        ? "border-primary bg-primary text-white"
                        : "border-border-strong bg-surface"
                    )}
                  >
                    {selectedSet.has(LOCATION_REMOTE_ID) && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                  </span>
                  <span className="truncate">Remote / Work From Home</span>
                </span>
                <span className="font-mono text-[11px] tabular-nums text-text-muted">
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
                  "w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md text-xs text-left cursor-pointer",
                  selectedSet.has(LOCATION_UNASSIGNED_ID)
                    ? "bg-selected/70 text-primary font-semibold"
                    : "hover:bg-sunken/70"
                )}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className={cn(
                      "inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border",
                      selectedSet.has(LOCATION_UNASSIGNED_ID)
                        ? "border-primary bg-primary text-white"
                        : "border-border-strong bg-surface"
                    )}
                  >
                    {selectedSet.has(LOCATION_UNASSIGNED_ID) && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                  </span>
                  <span className="truncate">Unassigned</span>
                </span>
                <span className="font-mono text-[11px] tabular-nums text-text-muted">
                  {locationTree.unassignedCount}
                </span>
              </button>
            )}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
