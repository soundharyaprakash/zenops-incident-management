"use client";

import React, { useEffect, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { formatEnInCurrency, formatEnInNumber, formatInrCompact } from "./dashboardUtils";

const IMPACT_KEY = "zenops-dashboard-business-impact-v1";

/**
 * Expandable "Business impact" strip (collapsed by default, persisted in localStorage).
 */
export function BusinessImpact({
  totalCostInr = 0,
  impactedUsers = 0,
  degradedServicesCount = 0,
  topServices = [],
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(IMPACT_KEY) === "true") setOpen(true);
    } catch {
      // ignore
    }
  }, []);

  const toggle = () => {
    setOpen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(IMPACT_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  return (
    <div className="space-y-2 no-print">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="inline-flex items-center gap-1 text-[12px] font-medium text-text-muted hover:text-text-default cursor-pointer"
      >
        {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
        <span>Business impact</span>
      </button>

      {open && (
        <div className="rounded-lg border border-border bg-surface px-4 py-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-[12px]">
          <div>
            <div className="text-text-muted">Active outage cost</div>
            <div
              title={formatEnInCurrency(totalCostInr)}
              className="text-[16px] font-semibold font-mono tabular-nums text-text-default mt-0.5"
            >
              {formatInrCompact(totalCostInr)}
            </div>
          </div>
          <div>
            <div className="text-text-muted">Impacted users</div>
            <div className="text-[16px] font-semibold font-mono tabular-nums text-text-default mt-0.5">
              {formatEnInNumber(impactedUsers)}
            </div>
          </div>
          <div>
            <div className="text-text-muted">Services degraded</div>
            <div className="text-[16px] font-semibold font-mono tabular-nums text-text-default mt-0.5">
              {formatEnInNumber(degradedServicesCount)}
            </div>
          </div>
          <div>
            <div className="text-text-muted">Top costly services</div>
            <div className="text-text-default font-medium truncate mt-1">
              {topServices.length
                ? topServices.map((s) => `${s.name} (${formatInrCompact(s.cost)})`).join(" · ")
                : "None"}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
