"use client";

import React from "react";
import { RotateCcw, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export function DangerZoneTab({ onRequestReset }) {
  return (
    <div className="rounded-lg border border-danger-border bg-surface p-4 space-y-3">
      <div className="flex items-center gap-2 text-danger font-semibold text-section">
        <AlertTriangle className="h-4 w-4" /> Danger Zone
      </div>
      <p className="text-secondary text-text-muted">
        Restore all 120 seed incidents, alerts, saved views, and tenant settings to their original defaults.
      </p>
      <Button size="sm" variant="danger" onClick={onRequestReset}>
        <RotateCcw className="h-3.5 w-3.5" /> Reset demo data
      </Button>
    </div>
  );
}
