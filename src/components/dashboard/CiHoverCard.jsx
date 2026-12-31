"use client";

import React from "react";
import Link from "next/link";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/primitives";
import { getGroupMap, getServiceMap } from "@/services/incident-service";

const GROUP_MAP = getGroupMap();
const SERVICE_MAP = getServiceMap();
import { formatRelativeTime } from "@/utils";

/**
 * Keyboard & hover-friendly CI metadata popover card.
 */
export function CiHoverCard({ ci, openCount = 0, lastIncidentAt, problemId }) {
  const group = GROUP_MAP[ci.supportGroupId]?.name || ci.supportGroupName || "—";
  const svc = SERVICE_MAP[ci.businessServiceId];

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="font-mono text-[12px] font-medium text-text-default hover:text-primary hover:underline truncate text-left cursor-pointer"
        >
          {ci.name}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-3 text-[12px] space-y-2">
        <div className="flex items-center justify-between gap-2 border-b border-border pb-1.5">
          <span className="font-mono font-semibold text-text-default">{ci.name}</span>
          <span className="text-[11px] text-text-muted">{ci.class}</span>
        </div>
        <div className="grid grid-cols-2 gap-y-1 gap-x-2 text-[11px]">
          <span className="text-text-muted">Environment</span>
          <span className="text-text-default font-medium">{ci.environment || "—"}</span>
          <span className="text-text-muted">Owning group</span>
          <span className="text-text-default font-medium">{group}</span>
          <span className="text-text-muted">Service</span>
          <span className="text-text-default font-medium truncate">{svc?.name || "—"}</span>
          <span className="text-text-muted">Criticality</span>
          <span className="text-text-default font-medium truncate">{ci.businessCriticality || svc?.criticality || "Standard"}</span>
          <span className="text-text-muted">Open incidents</span>
          <span className="font-mono text-text-default">{openCount}</span>
          <span className="text-text-muted">Last incident</span>
          <span className="text-text-default">{lastIncidentAt ? formatRelativeTime(lastIncidentAt) : "—"}</span>
        </div>
        <div className="pt-1.5 border-t border-border flex items-center justify-between">
          <span className="text-[11px] text-text-muted">
            Problem: <strong className="font-mono text-text-default">{problemId || "None"}</strong>
          </span>
          <Link href={`/incidents?ci=${ci.id}`} className="text-[11px] text-primary hover:underline">
            View incidents →
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
