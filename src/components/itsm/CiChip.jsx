"use client";

import React from "react";
import {
  Network,
  Server,
  Database,
  AppWindow,
  Laptop,
  ShieldCheck,
  Box,
} from "lucide-react";
import { getCiMap } from "@/services/incident-service";

const CI_MAP = getCiMap();
import { cn } from "@/utils";

const CLASS_ICONS = {
  Network: Network,
  Server: Server,
  Database: Database,
  Application: AppWindow,
  Endpoint: Laptop,
  Identity: ShieldCheck,
};

/**
 * Configuration Item chip with class icon, name, and Trust Score dot.
 * @param {{ ciId?: string, ci?: object, showTrust?: boolean, className?: string }} props
 */
export function CiChip({ ciId, ci: ciProp, showTrust = true, className }) {
  const ci = ciProp || (ciId ? CI_MAP[ciId] : null);
  if (!ci) {
    return <span className="text-xs text-text-muted">—</span>;
  }

  const Icon = CLASS_ICONS[ci.class] || Box;
  const trustColor =
    ci.trustScore >= 90
      ? "bg-success"
      : ci.trustScore >= 80
      ? "bg-warning"
      : "bg-danger";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[5px] border border-border bg-surface-2 px-1.5 py-0.5 text-xs text-text max-w-full",
        className
      )}
      title={`${ci.name} (${ci.class} · ${ci.environment} · Trust Score ${ci.trustScore}%)`}
    >
      <Icon className="h-3 w-3 text-text-muted shrink-0" aria-hidden="true" />
      <span className="truncate font-mono text-[11px]">{ci.name}</span>
      {showTrust && (
        <span
          className={cn("h-1.5 w-1.5 rounded-full shrink-0", trustColor)}
          aria-label={`Trust score ${ci.trustScore}%`}
        />
      )}
    </span>
  );
}
