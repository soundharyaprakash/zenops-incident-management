"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight, Maximize2, Minus, Plus, RotateCcw } from "lucide-react";
import { IncidentCommandMapModal } from "./IncidentCommandMapModal";
import { cn } from "@/utils";

const MAP_COLLAPSED_KEY = "zenops_location_map_collapsed";
const VB_W = 360;
const VB_H = 180;
const MAX_ZOOM = 6;

function project(lat, lng) {
  const x = ((lng + 180) / 360) * VB_W;
  const y = ((90 - lat) / 180) * VB_H;
  return { x, y };
}

function getProviderColor(provider) {
  if (provider === "AWS") return "#F59E0B";
  if (provider === "Azure") return "#0EA5E9";
  if (provider === "GCP") return "#10B981";
  return "#0166FC";
}

function formatTooltip(m) {
  const countLabel = `${m.count} active incident${m.count === 1 ? "" : "s"}`;
  return m.code ? `${m.name} · ${m.code} · ${countLabel}` : `${m.name} · ${countLabel}`;
}

// Equirectangular 360x180 landmass silhouettes (replace with guide paths if provided)
export const WORLD_CONTINENT_PATHS = [
  "M 35,34 L 95,26 L 108,54 L 92,74 L 62,78 L 48,62 Z", // North America
  "M 86,89 L 116,94 L 122,134 L 104,158 L 90,125 Z", // South America
  "M 168,31 L 214,26 L 222,58 L 176,62 Z", // Europe
  "M 168,65 L 210,67 L 224,110 L 204,144 L 182,134 L 166,94 Z", // Africa
  "M 218,26 L 308,29 L 314,70 L 288,91 L 250,89 L 222,62 Z", // Asia
  "M 288,115 L 326,115 L 330,146 L 292,144 Z", // Australia
];

export const INDIA_HIGHLIGHT_PATH = "M 248,62 L 260,60 L 266,77 L 257,91 L 249,77 Z";

const CLOUD_LEGEND = [
  { label: "AWS", color: "#F59E0B" },
  { label: "Azure", color: "#0EA5E9" },
  { label: "GCP", color: "#10B981" },
];

export function LocationMiniMap({
  markers = [],
  selectedIds = [],
  hoveredId = null,
  tab = "sites",
  searchQuery = "",
  forceCompact = false,
  autoCollapseShort = false,
  onSelect,
  onHover,
  remoteCount = 0,
  unassignedCount = 0,
  remoteSelected = false,
  unassignedSelected = false,
  onToggleRemote,
  onToggleUnassigned,
}) {
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem(MAP_COLLAPSED_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: VB_W / 2, y: VB_H / 2 });
  const [expanded, setExpanded] = useState(false);
  const dragRef = useRef(null);
  const svgRef = useRef(null);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const clampPan = useCallback((cx, cy, z) => {
    const halfW = VB_W / (2 * z);
    const halfH = VB_H / (2 * z);
    return {
      x: Math.max(halfW, Math.min(VB_W - halfW, cx)),
      y: Math.max(halfH, Math.min(VB_H - halfH, cy)),
    };
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(MAP_COLLAPSED_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const resetView = useCallback(() => {
    setZoom(1);
    setPan({ x: VB_W / 2, y: VB_H / 2 });
  }, []);

  // Auto-fit to search matches or selected locations (1.6x padding, 2:1 aspect ratio)
  useEffect(() => {
    const targets =
      searchQuery
        ? markers.filter(
            (m) =>
              m.name.toLowerCase().includes(searchQuery) ||
              (m.code || "").toLowerCase().includes(searchQuery)
          )
        : selectedIds.length > 0
        ? markers.filter((m) => selectedSet.has(m.id))
        : [];

    if (targets.length === 0) return;
    const pts = targets.map((m) => project(m.latitude, m.longitude));
    const minX = Math.min(...pts.map((p) => p.x));
    const maxX = Math.max(...pts.map((p) => p.x));
    const minY = Math.min(...pts.map((p) => p.y));
    const maxY = Math.max(...pts.map((p) => p.y));
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const boxW = Math.max(30, (maxX - minX) * 1.6);
    const boxH = Math.max(15, (maxY - minY) * 1.6);
    const nextZoom = Math.max(1, Math.min(4, Math.min(VB_W / boxW, VB_H / boxH)));
    setZoom(Number(nextZoom.toFixed(2)));
    setPan(clampPan(cx, cy, nextZoom));
  }, [searchQuery, selectedIds, markers, selectedSet, clampPan]);

  const isCollapsed = autoCollapseShort ? true : collapsed;

  // Native non-passive wheel listener so zooming never scrolls the page
  useEffect(() => {
    const el = svgRef.current;
    if (!el || isCollapsed) return;
    const onWheel = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const delta = e.deltaY < 0 ? 0.6 : -0.6;
      setZoom((prev) => {
        const next = Math.max(1, Math.min(MAX_ZOOM, Number((prev + delta).toFixed(2))));
        setPan((p) => clampPan(p.x, p.y, next));
        return next;
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [isCollapsed, clampPan]);

  const viewBoxObj = useMemo(() => {
    const w = VB_W / zoom;
    const h = VB_H / zoom;
    const c = clampPan(pan.x, pan.y, zoom);
    const x = c.x - w / 2;
    const y = c.y - h / 2;
    return { x, y, w, h, str: `${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}` };
  }, [zoom, pan, clampPan]);

  // Cluster pins within 14px/zoom; no clustering at zoom >= 4
  const clustered = useMemo(() => {
    const items = markers.map((m) => ({ m, ...project(m.latitude, m.longitude) }));
    if (zoom >= 4) {
      return items.map((it) => ({ type: "single", ...it }));
    }
    const threshold = 14 / zoom;
    const used = new Set();
    const out = [];

    for (let i = 0; i < items.length; i++) {
      if (used.has(i)) continue;
      used.add(i);
      const group = [items[i]];
      for (let j = i + 1; j < items.length; j++) {
        if (used.has(j)) continue;
        if (Math.hypot(items[i].x - items[j].x, items[i].y - items[j].y) <= threshold) {
          used.add(j);
          group.push(items[j]);
        }
      }
      if (group.length === 1) {
        out.push({ type: "single", ...group[0] });
      } else {
        const cx = group.reduce((s, g) => s + g.x, 0) / group.length;
        const cy = group.reduce((s, g) => s + g.y, 0) / group.length;
        const total = group.reduce((s, g) => s + g.m.count, 0);
        const hasOpenP1 = group.some((g) => g.m.hasOpenP1);
        const ids = group.map((g) => g.m.id);
        out.push({
          type: "cluster",
          x: cx,
          y: cy,
          count: total,
          hasOpenP1,
          memberCount: group.length,
          ids,
          label: group.map((g) => g.m.name).join(", "),
        });
      }
    }
    return out;
  }, [markers, zoom]);

  const handlePointerDown = (e) => {
    if (zoom <= 1) return;
    dragRef.current = { startX: e.clientX, startY: e.clientY, panX: pan.x, panY: pan.y };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    const d = dragRef.current;
    if (!d) return;
    const scale = viewBoxObj.w / Math.max(1, e.currentTarget.clientWidth);
    setPan(
      clampPan(
        d.panX - (e.clientX - d.startX) * scale,
        d.panY - (e.clientY - d.startY) * scale,
        zoom
      )
    );
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const isCloudTab = tab === "cloud";

  return (
    <div className="border-b border-border/70 bg-sunken/50 shrink-0">
      <div className="flex items-center justify-between px-3 py-1.5">
        <button
          type="button"
          onClick={toggleCollapsed}
          className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-text-muted hover:text-text-default cursor-pointer"
        >
          {isCollapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          <span>Map ({markers.length} pinned){autoCollapseShort ? " · hidden on short screen" : ""}</span>
        </button>

        {!isCollapsed && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Expand Incident Command Map"
              title="Expand Incident Command Map"
              onClick={() => setExpanded(true)}
              className="inline-flex items-center gap-1 rounded border border-border bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-primary hover:bg-selected cursor-pointer"
            >
              <Maximize2 className="h-2.5 w-2.5" />
              <span>Expand</span>
            </button>
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() =>
                setZoom((z) => {
                  const next = Math.max(1, Number((z - 0.8).toFixed(2)));
                  setPan((p) => clampPan(p.x, p.y, next));
                  return next;
                })
              }
              className="rounded border border-border bg-surface p-0.5 text-text-muted hover:text-text-default cursor-pointer"
            >
              <Minus className="h-3 w-3" />
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() =>
                setZoom((z) => {
                  const next = Math.min(MAX_ZOOM, Number((z + 0.8).toFixed(2)));
                  setPan((p) => clampPan(p.x, p.y, next));
                  return next;
                })
              }
              className="rounded border border-border bg-surface p-0.5 text-text-muted hover:text-text-default cursor-pointer"
            >
              <Plus className="h-3 w-3" />
            </button>
            {zoom > 1 && (
              <button
                type="button"
                aria-label="Reset map view"
                onClick={resetView}
                className="rounded border border-border bg-surface p-0.5 text-text-muted hover:text-text-default cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            )}
          </div>
        )}
      </div>

      {!isCollapsed && (
        <div className="px-2 pb-2 space-y-1.5">
          <svg
            ref={svgRef}
            viewBox={viewBoxObj.str}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={cn(
              "w-full rounded-card border border-border bg-[#F4F7FC] dark:bg-[#0B1426] select-none transition-[transform] duration-[260ms] ease-out motion-reduce:transition-none",
              forceCompact ? "h-[72px]" : "h-[88px] sm:h-[128px]",
              zoom > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-default"
            )}
            role="img"
            aria-label="Location distribution mini map"
          >
            <defs>
              <linearGradient id="mini-india-grad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#0166FC" />
                <stop offset="50%" stopColor="#01B5F9" />
                <stop offset="100%" stopColor="#06DAE1" />
              </linearGradient>
            </defs>
            {WORLD_CONTINENT_PATHS.map((d, idx) => (
              <path
                key={idx}
                d={d}
                className="fill-[#BFD4F6]/80 dark:fill-[#1D3557]/80 stroke-[#93B4E8]/70 dark:stroke-[#2D4F7C]"
                strokeWidth="0.45"
              />
            ))}
            <path
              d={INDIA_HIGHLIGHT_PATH}
              fill="url(#mini-india-grad)"
              fillOpacity="0.28"
              stroke="url(#mini-india-grad)"
              strokeWidth="0.7"
            />
            {clustered.map((item, idx) => {
              if (item.type === "cluster") {
                const anySelected = item.ids.some((id) => selectedSet.has(id));
                const anyHovered = item.ids.includes(hoveredId);
                const r = (anyHovered || anySelected ? 6.5 : 5.6) / Math.sqrt(zoom);
                return (
                  <g
                    key={`cluster-${idx}`}
                    onClick={() => {
                      const nextZoom = Math.min(MAX_ZOOM, Math.max(4, Number((zoom + 1.5).toFixed(2))));
                      setZoom(nextZoom);
                      setPan(clampPan(item.x, item.y, nextZoom));
                    }}
                    className="cursor-pointer"
                  >
                    <title>{`${item.memberCount} sites: ${item.label} · ${item.count} active incident${item.count === 1 ? "" : "s"}`}</title>
                    {item.hasOpenP1 && (
                      <circle
                        cx={item.x}
                        cy={item.y}
                        r={r * 1.45}
                        fill="#E11D48"
                        opacity="0.35"
                        className="animate-pulse motion-reduce:animate-none"
                      />
                    )}
                    <circle
                      cx={item.x}
                      cy={item.y}
                      r={r}
                      fill={item.hasOpenP1 ? "#E11D48" : anySelected ? "#0166FC" : "#0EA5E9"}
                      stroke="white"
                      strokeWidth={1 / Math.sqrt(zoom)}
                    />
                    <text
                      x={item.x}
                      y={item.y + 1.8 / Math.sqrt(zoom)}
                      textAnchor="middle"
                      fontSize={5.2 / Math.sqrt(zoom)}
                      fontWeight="700"
                      fill="white"
                      className="pointer-events-none font-mono"
                    >
                      {item.memberCount}
                    </text>
                  </g>
                );
              }

              const { m, x, y } = item;
              const isSelected = selectedSet.has(m.id);
              const isHovered = hoveredId === m.id;
              const baseR = isSelected ? 4.4 : isHovered ? 3.9 : m.count > 0 ? 3.1 : 2.1;
              const r = baseR / Math.sqrt(zoom);
              const color = m.hasOpenP1 && !isCloudTab ? "#E11D48" : getProviderColor(m.cloudProvider);
              return (
                <g
                  key={m.id}
                  onClick={() => onSelect?.(m.id)}
                  onMouseEnter={() => onHover?.(m.id)}
                  onMouseLeave={() => onHover?.(null)}
                  className="cursor-pointer"
                >
                  <title>{formatTooltip(m)}</title>
                  {m.hasOpenP1 && !isCloudTab && (
                    <circle
                      cx={x}
                      cy={y}
                      r={r * 1.9}
                      fill="#E11D48"
                      opacity="0.35"
                      className="animate-pulse motion-reduce:animate-none"
                    />
                  )}
                  {(isSelected || isHovered) && (
                    <circle cx={x} cy={y} r={r * 1.65} fill={color} opacity="0.28" />
                  )}
                  <circle
                    cx={x}
                    cy={y}
                    r={r}
                    fill={m.count > 0 || isSelected ? color : "#94A3B8"}
                    stroke="white"
                    strokeWidth={(isSelected ? 1.1 : 0.6) / Math.sqrt(zoom)}
                    className={cn(m.count === 0 && !isSelected && "opacity-60")}
                  />
                </g>
              );
            })}
          </svg>

          {/* Cloud Provider Legend + Remote/Unassigned Quick Chips */}
          <div className="flex items-center justify-between gap-2 flex-wrap px-0.5">
            {isCloudTab ? (
              <div className="flex items-center gap-2 text-[10px] text-text-muted">
                {CLOUD_LEGEND.map((item) => (
                  <span key={item.label} className="inline-flex items-center gap-1">
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                      aria-hidden="true"
                    />
                    {item.label}
                  </span>
                ))}
              </div>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] text-text-muted">
                <span className="h-2 w-2 rounded-full bg-rose-600 shrink-0" aria-hidden="true" />
                Open P1
              </span>
            )}

            {(onToggleRemote || onToggleUnassigned) && (
              <div className="flex items-center gap-1.5 flex-wrap ml-auto">
                {onToggleRemote && (
                  <button
                    type="button"
                    onClick={onToggleRemote}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors cursor-pointer",
                      remoteSelected
                        ? "border-primary/40 bg-selected text-primary font-semibold"
                        : "border-border bg-surface text-text-secondary hover:bg-sunken"
                    )}
                  >
                    <span>Remote</span>
                    <span className="font-mono tabular-nums opacity-80">{remoteCount}</span>
                  </button>
                )}
                {onToggleUnassigned && (
                  <button
                    type="button"
                    onClick={onToggleUnassigned}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors cursor-pointer",
                      unassignedSelected
                        ? "border-primary/40 bg-selected text-primary font-semibold"
                        : "border-border bg-surface text-text-secondary hover:bg-sunken"
                    )}
                  >
                    <span>Unassigned</span>
                    <span className="font-mono tabular-nums opacity-80">{unassignedCount}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      <IncidentCommandMapModal open={expanded} onOpenChange={setExpanded} />
    </div>
  );
}
