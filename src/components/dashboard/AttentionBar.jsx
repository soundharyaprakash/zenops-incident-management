"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { formatEnInNumber } from "./dashboardUtils";

/**
 * Slim single-line inline alert bar. Hidden completely when all counts are zero.
 */
export function AttentionBar({
  unassignedP1P2Count = 0,
  breaching1hCount = 0,
  activeMajorCount = 0,
}) {
  if (unassignedP1P2Count === 0 && breaching1hCount === 0 && activeMajorCount === 0) {
    return null;
  }

  const parts = [];
  if (unassignedP1P2Count > 0) {
    parts.push({
      key: "unassigned",
      href: "/incidents?view=view-p1-p2-unassigned",
      text: `${formatEnInNumber(unassignedP1P2Count)} unassigned P1/P2`,
    });
  }
  if (breaching1hCount > 0) {
    parts.push({
      key: "breaching",
      href: "/incidents?view=view-breaching-1h",
      text: `${formatEnInNumber(breaching1hCount)} SLAs breaching within 1h`,
    });
  }
  if (activeMajorCount > 0) {
    parts.push({
      key: "major",
      href: "/incidents/major",
      text: `${formatEnInNumber(activeMajorCount)} major incident${activeMajorCount > 1 ? "s" : ""} active`,
    });
  }

  const isSevere = activeMajorCount > 0 || breaching1hCount > 0;

  return (
    <div
      role="region"
      aria-label="Immediate attention items"
      className={
        isSevere
          ? "flex items-center gap-2 rounded-lg border border-danger-border bg-danger-bg/60 px-3.5 py-2 text-[12px] text-danger"
          : "flex items-center gap-2 rounded-lg border border-warning-border bg-warning-bg/60 px-3.5 py-2 text-[12px] text-warning"
      }
    >
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-medium">
        {parts.map((p, idx) => (
          <React.Fragment key={p.key}>
            {idx > 0 && <span className="opacity-60">·</span>}
            <Link href={p.href} className="hover:underline tabular-nums">
              {p.text}
            </Link>
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}
