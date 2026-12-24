"use client";

import React, { useState } from "react";
import { Filter, Search, X, BookmarkPlus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/primitives";
import { ALL_STATES } from "@/lib/rules/stateMachine";
import { getBusinessServices, getCategoryTree, getChannels, getGroupMap, getGroups, getServiceMap } from "@/services/incident-service";

const GROUPS = getGroups();
const GROUP_MAP = getGroupMap();
const BUSINESS_SERVICES = getBusinessServices();
const SERVICE_MAP = getServiceMap();
const CATEGORY_TREE = getCategoryTree();
const CHANNELS = getChannels();
import { cn } from "@/utils";

/**
 * Chip-based FilterBar with removable filter chips and "Save view".
 */
export function FilterBar({
  filters = {},
  onChange,
  onSaveView,
  searchInputRef,
}) {
  const [saveOpen, setSaveOpen] = useState(false);
  const [viewName, setViewName] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);

  const toggleArray = (key, val) => {
    const curr = filters[key] || [];
    const next = curr.includes(val) ? curr.filter((x) => x !== val) : [...curr, val];
    onChange({ ...filters, [key]: next.length ? next : undefined });
  };

  const toggleBool = (key) => {
    onChange({ ...filters, [key]: filters[key] ? undefined : true });
  };

  const chips = [];
  (filters.states || []).forEach((s) =>
    chips.push({ key: `st-${s}`, label: `State: ${s}`, onRemove: () => toggleArray("states", s) })
  );
  (filters.priorities || []).forEach((p) =>
    chips.push({ key: `pr-${p}`, label: `Priority: P${p}`, onRemove: () => toggleArray("priorities", p) })
  );
  (filters.groupIds || []).forEach((g) =>
    chips.push({
      key: `gr-${g}`,
      label: `Group: ${GROUP_MAP[g]?.name || g}`,
      onRemove: () => toggleArray("groupIds", g),
    })
  );
  (filters.serviceIds || []).forEach((s) =>
    chips.push({
      key: `sv-${s}`,
      label: `Service: ${SERVICE_MAP[s]?.name || s}`,
      onRemove: () => toggleArray("serviceIds", s),
    })
  );
  (filters.slaStatus || []).forEach((s) =>
    chips.push({ key: `sl-${s}`, label: `SLA: ${s}`, onRemove: () => toggleArray("slaStatus", s) })
  );
  (filters.categories || []).forEach((c) =>
    chips.push({ key: `ca-${c}`, label: `Category: ${c}`, onRemove: () => toggleArray("categories", c) })
  );
  (filters.channels || []).forEach((c) =>
    chips.push({ key: `ch-${c}`, label: `Channel: ${c}`, onRemove: () => toggleArray("channels", c) })
  );
  if (filters.vipOnly) {
    chips.push({ key: "vip", label: "VIP only", onRemove: () => toggleBool("vipOnly") });
  }
  if (filters.majorOnly) {
    chips.push({ key: "major", label: "Major only", onRemove: () => toggleBool("majorOnly") });
  }
  if (filters.assignedToMe) {
    chips.push({ key: "mine", label: "Assigned to me", onRemove: () => toggleBool("assignedToMe") });
  }
  if (filters.unassignedOnly) {
    chips.push({ key: "unassigned", label: "Unassigned", onRemove: () => toggleBool("unassignedOnly") });
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-text-muted" />
          <Input
            ref={searchInputRef}
            value={filters.search || ""}
            onChange={(e) => onChange({ ...filters, search: e.target.value || undefined })}
            placeholder="Search ID, description, caller, CI… ( / )"
            className="pl-8 h-8 text-xs"
          />
        </div>

        <Popover open={filterOpen} onOpenChange={setFilterOpen}>
          <PopoverTrigger asChild>
            <Button size="sm" variant="secondary">
              <Filter className="h-3.5 w-3.5" />
              Filters
              {chips.length > 0 && (
                <span className="ml-1 rounded-full bg-surface-3 px-1.5 py-0.2 text-[10px] font-semibold text-primary tabular-nums">
                  {chips.length}
                </span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-[460px] max-w-[92vw] p-3.5 max-h-[70vh] overflow-y-auto" align="start">
            <div className="space-y-3 text-xs">
              <div>
                <div className="font-semibold text-text-muted uppercase tracking-wider text-[10px] mb-1.5">
                  State
                </div>
                <div className="flex flex-wrap gap-1">
                  {ALL_STATES.map((st) => {
                    const active = (filters.states || []).includes(st);
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => toggleArray("states", st)}
                        className={cn(
                          "rounded px-2 py-1 border text-xs cursor-pointer",
                          active
                            ? "border-primary bg-surface-3 text-primary font-medium"
                            : "border-border bg-surface text-text-muted hover:text-text"
                        )}
                      >
                        {st}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="font-semibold text-text-muted uppercase tracking-wider text-[10px] mb-1.5">
                  Priority
                </div>
                <div className="flex flex-wrap gap-1">
                  {[1, 2, 3, 4].map((p) => {
                    const active = (filters.priorities || []).includes(p);
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => toggleArray("priorities", p)}
                        className={cn(
                          "rounded px-2 py-1 border text-xs cursor-pointer",
                          active
                            ? "border-primary bg-surface-3 text-primary font-medium"
                            : "border-border bg-surface text-text-muted hover:text-text"
                        )}
                      >
                        P{p}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="font-semibold text-text-muted uppercase tracking-wider text-[10px] mb-1.5">
                  SLA Status
                </div>
                <div className="flex flex-wrap gap-1">
                  {[
                    { id: "on_track", label: "On track" },
                    { id: "at_risk", label: "At risk (≥75%)" },
                    { id: "breached", label: "Breached" },
                    { id: "paused", label: "Paused" },
                  ].map((sl) => {
                    const active = (filters.slaStatus || []).includes(sl.id);
                    return (
                      <button
                        key={sl.id}
                        type="button"
                        onClick={() => toggleArray("slaStatus", sl.id)}
                        className={cn(
                          "rounded px-2 py-1 border text-xs cursor-pointer",
                          active
                            ? "border-primary bg-surface-3 text-primary font-medium"
                            : "border-border bg-surface text-text-muted hover:text-text"
                        )}
                      >
                        {sl.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="font-semibold text-text-muted uppercase tracking-wider text-[10px] mb-1.5">
                  Assignment Group
                </div>
                <div className="flex flex-wrap gap-1">
                  {GROUPS.map((g) => {
                    const active = (filters.groupIds || []).includes(g.id);
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => toggleArray("groupIds", g.id)}
                        className={cn(
                          "rounded px-2 py-1 border text-xs cursor-pointer",
                          active
                            ? "border-primary bg-surface-3 text-primary font-medium"
                            : "border-border bg-surface text-text-muted hover:text-text"
                        )}
                      >
                        {g.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="font-semibold text-text-muted uppercase tracking-wider text-[10px] mb-1.5">
                  Business Service
                </div>
                <div className="flex flex-wrap gap-1">
                  {BUSINESS_SERVICES.map((s) => {
                    const active = (filters.serviceIds || []).includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => toggleArray("serviceIds", s.id)}
                        className={cn(
                          "rounded px-2 py-1 border text-xs cursor-pointer",
                          active
                            ? "border-primary bg-surface-3 text-primary font-medium"
                            : "border-border bg-surface text-text-muted hover:text-text"
                        )}
                      >
                        {s.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="font-semibold text-text-muted uppercase tracking-wider text-[10px] mb-1.5">
                    Category
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {Object.keys(CATEGORY_TREE).map((c) => {
                      const active = (filters.categories || []).includes(c);
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => toggleArray("categories", c)}
                          className={cn(
                            "rounded px-2 py-0.5 border text-xs cursor-pointer",
                            active
                              ? "border-primary bg-surface-3 text-primary font-medium"
                              : "border-border bg-surface text-text-muted hover:text-text"
                          )}
                        >
                          {c}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <div className="font-semibold text-text-muted uppercase tracking-wider text-[10px] mb-1.5">
                    Flags
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {[
                      { key: "vipOnly", label: "VIP only" },
                      { key: "majorOnly", label: "Major only" },
                      { key: "unassignedOnly", label: "Unassigned" },
                    ].map((f) => (
                      <button
                        key={f.key}
                        type="button"
                        onClick={() => toggleBool(f.key)}
                        className={cn(
                          "rounded px-2 py-0.5 border text-xs cursor-pointer",
                          filters[f.key]
                            ? "border-primary bg-surface-3 text-primary font-medium"
                            : "border-border bg-surface text-text-muted hover:text-text"
                        )}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </PopoverContent>
        </Popover>

        {onSaveView && (
          <Popover open={saveOpen} onOpenChange={setSaveOpen}>
            <PopoverTrigger asChild>
              <Button size="sm" variant="ghost">
                <BookmarkPlus className="h-3.5 w-3.5" /> Save view
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-64 p-3" align="start">
              <div className="text-xs font-semibold mb-2">Save current filters as view</div>
              <div className="flex gap-1.5">
                <Input
                  value={viewName}
                  onChange={(e) => setViewName(e.target.value)}
                  placeholder="View name…"
                  className="h-7 text-xs"
                />
                <Button
                  size="xs"
                  variant="primary"
                  onClick={() => {
                    if (!viewName.trim()) return;
                    onSaveView(viewName.trim(), filters);
                    setViewName("");
                    setSaveOpen(false);
                  }}
                >
                  Save
                </Button>
              </div>
            </PopoverContent>
          </Popover>
        )}

        {chips.length > 0 && (
          <Button
            size="xs"
            variant="ghost"
            onClick={() => onChange({ search: filters.search })}
            className="text-text-muted"
          >
            Clear all
          </Button>
        )}
      </div>

      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {chips.map((c) => (
            <span
              key={c.key}
              className="inline-flex items-center gap-1 rounded-md border border-border bg-surface-2 px-2 py-0.5 text-xs text-text"
            >
              <span>{c.label}</span>
              <button
                type="button"
                onClick={c.onRemove}
                className="text-text-muted hover:text-text cursor-pointer"
                aria-label={`Remove ${c.label}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
