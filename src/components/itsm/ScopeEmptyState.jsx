"use client";

import React from "react";
import { FilterX, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocationFilter } from "@/components/providers/LocationProvider";

/**
 * Shared empty state shown when active global Location/Environment scope
 * returns zero records. Provides a one-click "Reset scope" button.
 */
export function ScopeEmptyState({ entity = "records", title, description }) {
  const { resetScope, triggerLabel, selectedEnvironment } = useLocationFilter();

  return (
    <div className="rounded-card border border-dashed border-border bg-surface p-10 text-center space-y-3">
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-sunken text-text-muted border border-border">
        <FilterX className="h-5 w-5" strokeWidth={1.5} />
      </div>
      <div className="text-sm font-semibold text-text-default">
        {title || `No ${entity} match your current scope`}
      </div>
      <p className="text-xs text-text-muted max-w-md mx-auto">
        {description ||
          `Active scope (${triggerLabel} · ${selectedEnvironment === "All" ? "All Envs" : selectedEnvironment}) returned 0 ${entity}. Reset scope to view all records.`}
      </p>
      <div>
        <Button size="sm" variant="primary" onClick={resetScope}>
          <RotateCcw className="h-3.5 w-3.5" />
          Reset scope
        </Button>
      </div>
    </div>
  );
}
