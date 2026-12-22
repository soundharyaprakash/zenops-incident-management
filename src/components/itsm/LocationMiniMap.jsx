"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Minus, Plus, RotateCcw } from "lucide-react";
import { cn } from "@/utils";

const MAP_COLLAPSED_KEY = "zenops_location_map_collapsed";
const VB_W = 360;
const VB_H = 150;

function project(lat, lng) {
  const x = ((lng + 180) / 360) * VB_W;
  const y = ((90 - lat) / 180) * VB_H;
  return { x, y };
}

function getProviderColor(provider) {
  if (provider === "AWS") return "#F59E0B";
  if (provider === "Azure") return "#0EA5E9";
  if (provider === "GCP") return "#10B981";
  return "#1F6BFF";
}

// Simplified landmass silhouettes (equirectangular 360x150)
const LAND_PATHS = [
  "M 35,28 L 95,22 L 108,45 L 92,62 L 62,65 L 48,52 Z", // North America
  "M 86,74 L 116,78 L 122,112 L 104,132 L 90,104 Z", // South America
  "M 168,26 L 214,22 L 222,48 L 176,52 Z", // Europe
  "M 168,54 L 210,56 L 224,92 L 204,120 L 182,112 L 166,78 Z", // Africa
  "M 218,22 L 308,24 L 314,58 L 288,76 L 250,74 L 222,52 Z", // Asia
  "M 288,96 L 326,96 L 330,122 L 292,120 Z", // Australia
];

const INDIA_PATH = "M 248,52 L 260,50 L 266,64 L 257,76 L 249,64 Z";

export function LocationMiniMap({
  markers = [],
  selectedIds = [],
  hoveredId = null,
  onSelect,
  onHover,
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

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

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

  // Focus around India when default zoom > 1, otherwise full world
  const viewBox = useMemo(() => {
    const w = VB_W / zoom;
    const h = VB_H / zoom;
    const cx = zoom > 1.2 ? 257 : VB_W / 2;
    const cy = zoom > 1.2 ? 64 : VB_H / 2;
    const x = Math.max(0, Math.min(VB_W - w, cx - w / 2));
    const y = Math.max(0, Math.min(VB_H - h, cy - h / 2));
    return `${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`;
  }, [zoom]);

  return (
    <div className="border-b border-border/70 bg-sunken/50">
      <div className="flex items-center justify-between px-3 py-1.5">
        <button
          type="button"
          onClick={toggleCollapsed}
          className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-text-muted hover:text-text-default cursor-pointer"
        >
          {collapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          <span>Map ({markers.length} pinned)</span>
        </button>

        {!collapsed && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.6).toFixed(1))))}
              className="rounded border border-border bg-surface p-0.5 text-text-muted hover:text-text-default cursor-pointer"
            >
              <Minus className="h-3 w-3" />
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() => setZoom((z) => Math.min(4, Number((z + 0.6).toFixed(1))))}
              className="rounded border border-border bg-surface p-0.5 text-text-muted hover:text-text-default cursor-pointer"
            >
              <Plus className="h-3 w-3" />
            </button>
            {zoom > 1 && (
              <button
                type="button"
                aria-label="Reset map view"
                onClick={() => setZoom(1)}
                className="rounded border border-border bg-surface p-0.5 text-text-muted hover:text-text-default cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            )}
          </div>
        )}
      </div>

      {!collapsed && (
        <div className="px-2 pb-2">
          <svg
            viewBox={viewBox}
            className="w-full h-24 rounded-md border border-border/60 bg-app"
            role="img"
            aria-label="Location distribution mini map"
          >
            {LAND_PATHS.map((d, idx) => (
              <path
                key={idx}
                d={d}
                className="fill-border/50 dark:fill-white/10 stroke-border/80"
                strokeWidth="0.4"
              />
            ))}
            <path
              d={INDIA_PATH}
              className="fill-primary/15 stroke-primary/40"
              strokeWidth="0.5"
            />
            {markers.map((m) => {
              const { x, y } = project(m.latitude, m.longitude);
              const isSelected = selectedSet.has(m.id);
              const isHovered = hoveredId === m.id;
              const r = isSelected ? 4.2 : isHovered ? 3.8 : m.count > 0 ? 3 : 2.1;
              const color = getProviderColor(m.cloudProvider);
              return (
                <g
                  key={m.id}
                  onClick={() => onSelect?.(m.id)}
                  onMouseEnter={() => onHover?.(m.id)}
                  onMouseLeave={() => onHover?.(null)}
                  className="cursor-pointer"
                >
                  <title>{`${m.name} (${m.count} incidents)`}</title>
                  {(isSelected || isHovered) && (
                    <circle cx={x} cy={y} r={r + 2.5} fill={color} opacity="0.28" />
                  )}
                  <circle
                    cx={x}
                    cy={y}
                    r={r}
                    fill={m.count > 0 || isSelected ? color : "#94A3B8"}
                    stroke="white"
                    strokeWidth={isSelected ? "1.1" : "0.6"}
                    className={cn(m.count === 0 && !isSelected && "opacity-60")}
                  />
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
}
