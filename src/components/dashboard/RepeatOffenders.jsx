"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useIncidentStore } from "@/store/useIncidentStore";
import { formatEnInNumber } from "./dashboardUtils";
import { CiHoverCard } from "./CiHoverCard";

/**
 * Repeat Offender CIs (Top 10 by default).
 * Shows CI name via CiHoverCard (plain trigger, no /cis/{id} link since CMDB is a separate app).
 */
export function RepeatOffenders({ offenders = [], loading = false }) {
  const pushToast = useIncidentStore((s) => s.pushToast);
  const [raisedIds, setRaisedIds] = useState({});
  const [limit, setLimit] = useState(10);

  const visible = offenders.slice(0, limit);

  return (
    <section
      aria-label="Repeat offender CIs"
      className="rounded-card border border-border bg-surface p-5 shadow-card flex flex-col"
    >
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-[14px] font-semibold text-text-default">
            Repeat Offender CIs (Top {limit})
          </h3>
          <p className="text-[11px] text-text-muted">
            Configuration Items linked to the highest number of filtered incidents
          </p>
        </div>
        {offenders.length > 5 && (
          <button
            type="button"
            onClick={() => setLimit((l) => (l === 10 ? 5 : 10))}
            className="text-[12px] text-text-muted hover:text-text-default cursor-pointer"
          >
            {limit === 10 ? "Show Top 5" : "Show Top 10"}
          </button>
        )}
      </div>

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-9 rounded bg-sunken animate-pulse" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="py-10 text-center text-[12px] text-text-muted border border-dashed border-border rounded-md">
          No repeat offender CIs for selected filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 divide-y md:divide-y-0 text-[13px]">
          {visible.map(({ ci, count, openCount, lastIncidentAt, problemId, sampleIncidentId }) => {
            const isRaised = Boolean(raisedIds[ci.id] || problemId);
            return (
              <div
                key={ci.id}
                data-copilot-entity="ci"
                data-copilot-id={ci.id}
                className="flex items-center justify-between gap-3 py-2.5 border-b border-border/60"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <CiHoverCard
                    ci={ci}
                    openCount={openCount}
                    lastIncidentAt={lastIncidentAt}
                    problemId={problemId}
                  />
                  {ci.location && (
                    <span className="hidden sm:inline text-[11px] text-text-muted truncate">
                      · {ci.location}
                    </span>
                  )}
                  {problemId && (
                    <Link
                      href={`/incidents/${sampleIncidentId || ""}`}
                      className="rounded-lozenge border border-border bg-sunken px-1.5 py-0.5 font-mono text-[10px] text-text-muted hover:text-primary shrink-0"
                    >
                      Problem exists
                    </Link>
                  )}
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="font-mono text-[12px] font-semibold tabular-nums text-text-default">
                    {formatEnInNumber(count)}
                  </span>
                  <span className="text-[11px] text-text-muted tabular-nums">
                    ({openCount} open)
                  </span>
                  <Button
                    size="xs"
                    variant="ghost"
                    disabled={isRaised}
                    title={isRaised ? "Problem exists" : "Raise problem"}
                    aria-label={isRaised ? `Problem exists for ${ci.name}` : `Raise problem for ${ci.name}`}
                    onClick={() => {
                      setRaisedIds((prev) => ({ ...prev, [ci.id]: true }));
                      pushToast({
                        title: `Problem draft raised for ${ci.name}`,
                        variant: "success",
                      });
                    }}
                  >
                    {isRaised ? (
                      <Check className="h-3.5 w-3.5 text-success" />
                    ) : (
                      <Wrench className="h-3.5 w-3.5 text-text-muted" />
                    )}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
