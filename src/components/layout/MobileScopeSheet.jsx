"use client";

import React, { useMemo, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Building2, Check, Layers, MapPin, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useIncidentStore } from "@/store/useIncidentStore";
import { useLocationFilter } from "@/components/providers/LocationProvider";
import { ENVIRONMENT_OPTIONS, LOCATION_UNASSIGNED_ID } from "@/lib/location/locations";
import { cn } from "@/utils";

/**
 * Mobile-only (< 768px) Scope bottom sheet consolidating Tenant, Location, and Environment.
 * Shows an active dot on the header trigger icon when any scope filter is applied.
 */
export function MobileScopeSheet() {
  const activeTenant = useIncidentStore((s) => s.activeTenant || "ZenDev Software Technologies");
  const {
    selectedLocationIds,
    toggleLocationId,
    clearLocationFilter,
    selectedEnvironment,
    setSelectedEnvironment,
    resetScope,
    locationTree,
    isScopeActive,
  } = useLocationFilter();

  const [open, setOpen] = useState(false);
  const selectedSet = useMemo(() => new Set(selectedLocationIds), [selectedLocationIds]);

  const locationOptions = useMemo(() => {
    const out = [];
    locationTree.nodesById.forEach((node) => {
      if (["Region", "Country", "Zone"].includes(node.location.type)) return;
      out.push(node);
    });
    return out.sort((a, b) => b.totalCount - a.totalCount || a.location.name.localeCompare(b.location.name));
  }, [locationTree]);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger asChild>
        <button
          type="button"
          aria-label="Open scope filter (Location and Environment)"
          className="relative flex h-11 w-11 items-center justify-center rounded-md text-text-secondary hover:bg-sunken hover:text-text-default cursor-pointer"
        >
          <SlidersHorizontal className="h-5 w-5" strokeWidth={1.75} />
          {isScopeActive && (
            <span
              className="absolute right-2 top-2 h-2 w-2 rounded-full bg-primary ring-2 ring-surface"
              aria-hidden="true"
            />
          )}
        </button>
      </DialogPrimitive.Trigger>

      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="md:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px]" />
        <DialogPrimitive.Content
          aria-labelledby="mobile-scope-title"
          className="md:hidden fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] rounded-t-2xl border-t border-border bg-surface text-text-default shadow-2xl flex flex-col outline-none pb-[env(safe-area-inset-bottom)]"
        >
          {/* Sticky Header */}
          <div className="shrink-0 flex items-center justify-between border-b border-border px-4 py-3">
            <DialogPrimitive.Title id="mobile-scope-title" className="text-sm font-semibold">
              Scope Filter
            </DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label="Close scope filter"
              className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-sunken text-text-muted cursor-pointer"
            >
              <X className="h-5 w-5" />
            </DialogPrimitive.Close>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
            {/* Tenant */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-text-muted">
                <Building2 className="h-3.5 w-3.5" /> Tenant
              </div>
              <div className="rounded-lg border border-border bg-sunken px-3 py-2.5 text-sm font-medium text-text-default">
                {activeTenant}
              </div>
            </div>

            {/* Environment */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-text-muted">
                <Layers className="h-3.5 w-3.5" /> Environment
              </div>
              <div className="grid grid-cols-2 gap-2">
                {ENVIRONMENT_OPTIONS.map((env) => {
                  const active = selectedEnvironment === env;
                  return (
                    <button
                      key={env}
                      type="button"
                      onClick={() => setSelectedEnvironment(env)}
                      className={cn(
                        "flex items-center justify-between min-h-[44px] px-3 rounded-lg border text-sm font-medium transition-colors cursor-pointer",
                        active
                          ? "border-primary bg-selected text-primary"
                          : "border-border bg-surface text-text-secondary hover:bg-sunken"
                      )}
                    >
                      <span className="truncate">{env}</span>
                      {active && <Check className="h-4 w-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Location */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-text-muted">
                  <MapPin className="h-3.5 w-3.5" /> Location
                </span>
                {selectedLocationIds.length > 0 && (
                  <button
                    type="button"
                    onClick={clearLocationFilter}
                    className="text-xs font-medium text-primary hover:underline cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="space-y-1">
                {locationOptions.map((node) => {
                  const active = selectedSet.has(node.location.id);
                  return (
                    <button
                      key={node.location.id}
                      type="button"
                      onClick={() => toggleLocationId(node.location.id)}
                      className={cn(
                        "w-full flex items-center justify-between min-h-[44px] px-3 rounded-lg border text-sm text-left cursor-pointer",
                        active
                          ? "border-primary bg-selected text-primary font-semibold"
                          : "border-border bg-surface text-text-default hover:bg-sunken"
                      )}
                    >
                      <span className="truncate">{node.location.name}</span>
                      <span className="inline-flex items-center gap-1.5 shrink-0 ml-2">
                        {(node.location.regionCode || node.location.code) && (
                          <span className="font-mono text-[10px] text-text-muted/80">
                            {node.location.regionCode || node.location.code}
                          </span>
                        )}
                        <span
                          className={cn(
                            "inline-flex items-center justify-center min-w-[22px] rounded-full px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums leading-none",
                            active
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
                  );
                })}

                <button
                  type="button"
                  onClick={() => toggleLocationId(LOCATION_UNASSIGNED_ID)}
                  className={cn(
                    "w-full flex items-center justify-between min-h-[44px] px-3 rounded-lg border text-sm text-left cursor-pointer",
                    selectedSet.has(LOCATION_UNASSIGNED_ID)
                      ? "border-primary bg-selected text-primary font-semibold"
                      : "border-border bg-surface text-text-default hover:bg-sunken"
                  )}
                >
                  <span>Unassigned</span>
                  <span
                    className={cn(
                      "inline-flex items-center justify-center min-w-[22px] rounded-full px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums leading-none ml-2",
                      selectedSet.has(LOCATION_UNASSIGNED_ID)
                        ? "bg-primary/15 text-primary"
                        : "bg-sunken text-text-default"
                    )}
                  >
                    {locationTree.unassignedCount}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Sticky Footer */}
          <div className="shrink-0 border-t border-border px-4 py-3 flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              className="flex-1 min-h-[44px]"
              disabled={!isScopeActive}
              onClick={resetScope}
            >
              <RotateCcw className="h-4 w-4" /> Reset scope
            </Button>
            <Button
              size="sm"
              variant="primary"
              className="flex-1 min-h-[44px]"
              onClick={() => setOpen(false)}
            >
              Done
            </Button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
