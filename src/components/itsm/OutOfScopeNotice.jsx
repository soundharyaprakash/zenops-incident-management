"use client";

import React from "react";
import { AlertCircle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocationFilter } from "@/components/providers/LocationProvider";

/**
 * Displayed on direct record routes (/incidents/[id], /incidents/major/[id])
 * when the opened record is outside the active global Location/Environment scope.
 */
export function OutOfScopeNotice({ record }) {
  const { isScopeActive, isRecordInScope, resetScope, triggerLabel, selectedEnvironment } =
    useLocationFilter();

  if (!record || !isScopeActive || isRecordInScope(record)) return null;

  return (
    <div
      role="status"
      className="rounded-lg border border-warning-border bg-warning-bg/60 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-warning"
    >
      <div className="flex items-center gap-2 min-w-0">
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span>
          <strong className="font-semibold">Outside current scope:</strong>{" "}
          This record is outside your active filter ({triggerLabel} ·{" "}
          {selectedEnvironment === "All" ? "All Envs" : selectedEnvironment}).
        </span>
      </div>
      <Button size="xs" variant="secondary" onClick={resetScope}>
        <RotateCcw className="h-3 w-3" /> Reset scope
      </Button>
    </div>
  );
}
