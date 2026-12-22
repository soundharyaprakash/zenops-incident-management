"use client";

import React from "react";
import { Check, ChevronDown, Layers } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLocationFilter } from "@/components/providers/LocationProvider";
import { ENVIRONMENT_OPTIONS } from "@/lib/location/locations";
import { cn } from "@/utils";

/**
 * Global Environment scope dropdown matching CMDB Header.tsx.
 * Options: All, Production, Staging/QA, Test, Development, DR.
 */
export function EnvironmentPicker() {
  const {
    selectedEnvironment,
    setSelectedEnvironment,
    isEnvironmentFilterActive,
  } = useLocationFilter();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Environment filter: ${selectedEnvironment}`}
          title="Filter by Environment"
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-button border px-2 text-xs font-medium transition-colors cursor-pointer shrink-0",
            isEnvironmentFilterActive
              ? "border-primary/40 bg-selected text-primary"
              : "border-border bg-surface text-text-secondary hover:text-text-default hover:bg-sunken"
          )}
        >
          <Layers className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
          <span className="hidden sm:inline whitespace-nowrap">
            {selectedEnvironment === "All" ? "All Envs" : selectedEnvironment}
          </span>
          <ChevronDown className="h-3 w-3 opacity-70 shrink-0" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel>Environment Scope</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {ENVIRONMENT_OPTIONS.map((env) => {
          const active = selectedEnvironment === env;
          return (
            <DropdownMenuItem
              key={env}
              onClick={() => setSelectedEnvironment(env)}
              className={cn(active && "bg-selected text-primary font-semibold")}
            >
              <span className="flex-1">{env}</span>
              {active && <Check className="h-3.5 w-3.5 text-primary" />}
            </DropdownMenuItem>
          );
        })}
        <DropdownMenuSeparator />
        <div className="px-2 py-1 text-[10px] text-text-muted">
          Records without an environment appear only under &ldquo;All&rdquo;.
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
