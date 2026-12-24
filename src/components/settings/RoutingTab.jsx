"use client";

import React from "react";
import { ArrowUp, ArrowDown } from "lucide-react";
import { getGroups, getUserMap } from "@/services/incident-service";
import { ESCALATION_LEVELS, normalizeRoutingRules } from "@/lib/rules/routing";
import { cn } from "@/utils";

export function RoutingTab({ settings, updateSettings, pushToast }) {
  const GROUPS = getGroups();
  const USER_MAP = getUserMap();

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
        <div>
          <h2 className="text-section font-semibold">Assignment &amp; Routing Rules</h2>
          <p className="text-xs text-text-muted">
            First match wins (CI → Business Service → Category → Default). Default group can be changed but never disabled or removed.
          </p>
        </div>
        <div className="divide-y divide-border text-xs">
          {normalizeRoutingRules(settings.routingRules).map((r, idx, arr) => {
            const isDefault = Boolean(r.isDefault || r.type === "default");
            const nonDefaultCount = arr.filter((x) => !x.isDefault && x.type !== "default").length;
            const updateRule = (patch) => {
              const next = arr.map((item) =>
                item.id === r.id ? { ...item, ...patch } : item
              );
              updateSettings({ routingRules: normalizeRoutingRules(next) });
            };
            const moveRule = (dir) => {
              const targetIdx = idx + dir;
              if (isDefault || targetIdx < 0 || targetIdx >= nonDefaultCount) return;
              const copy = [...arr];
              const temp = copy[idx];
              copy[idx] = copy[targetIdx];
              copy[targetIdx] = temp;
              const renumbered = copy.map((item, i) =>
                item.isDefault ? item : { ...item, priority: i + 1 }
              );
              updateSettings({ routingRules: normalizeRoutingRules(renumbered) });
            };

            return (
              <div key={r.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-[11px] text-text-muted">
                      {isDefault ? "Fallback" : `#${idx + 1}`}
                    </span>
                    <span className="font-semibold text-text">{r.name}</span>
                    {isDefault && (
                      <span className="rounded bg-sunken border border-border px-1.5 py-0.5 text-[10px] font-medium text-text-muted">
                        Default (required)
                      </span>
                    )}
                  </div>
                  <div className="text-text-muted">When: {r.condition}</div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {r.type === "category" || isDefault ? (
                    <select
                      value={r.targetGroupId}
                      aria-label={`Target group for ${r.name}`}
                      onChange={(e) => {
                        updateRule({ targetGroupId: e.target.value });
                        pushToast({ title: `Updated target group for ${r.name}`, variant: "success" });
                      }}
                      className="h-8 rounded border border-border bg-surface px-2 text-xs text-text-default"
                    >
                      {GROUPS.map((g) => (
                        <option key={g.id} value={g.id}>{g.name}</option>
                      ))}
                    </select>
                  ) : (
                    <span className="rounded border border-border bg-sunken px-2 py-1 font-mono text-[11px] text-text-muted">
                      {r.targetGroupId}
                    </span>
                  )}

                  {!isDefault && (
                    <>
                      <button
                        type="button"
                        disabled={idx === 0}
                        aria-label={`Move ${r.name} up`}
                        onClick={() => moveRule(-1)}
                        className="h-7 w-7 inline-flex items-center justify-center rounded border border-border bg-surface hover:bg-sunken disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx >= nonDefaultCount - 1}
                        aria-label={`Move ${r.name} down`}
                        onClick={() => moveRule(1)}
                        className="h-7 w-7 inline-flex items-center justify-center rounded border border-border bg-surface hover:bg-sunken disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    disabled={isDefault}
                    onClick={() => {
                      updateRule({ enabled: !r.enabled });
                      pushToast({
                        title: `${r.name} ${r.enabled ? "disabled" : "enabled"}`,
                        variant: "success",
                      });
                    }}
                    className={cn(
                      "rounded px-2.5 py-1 text-[11px] font-medium border",
                      isDefault
                        ? "bg-success-bg text-success border-success-border opacity-70 cursor-not-allowed"
                        : r.enabled
                        ? "bg-success-bg text-success border-success-border cursor-pointer"
                        : "bg-sunken text-text-muted border-border cursor-pointer"
                    )}
                  >
                    {r.enabled ? "Enabled" : "Disabled"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* On-Call Schedule & Escalation Levels */}
      <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
        <div>
          <h2 className="text-section font-semibold">On-Call Schedule &amp; Escalation Levels</h2>
          <p className="text-xs text-text-muted">
            Escalates automatically when an incident is not accepted within its response SLA target.
          </p>
        </div>
        <div className="space-y-3 text-xs">
          {GROUPS.map((g) => {
            const sched = settings.onCallSchedule?.[g.id] || {};
            return (
              <div key={g.id} className="rounded-md border border-border bg-sunken/40 p-3 space-y-2">
                <div className="font-semibold text-text-default">{g.name}</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                  {ESCALATION_LEVELS.map((lvl) => {
                    const entry = sched[lvl];
                    const person = entry?.onCallUserId ? USER_MAP[entry.onCallUserId] : null;
                    return (
                      <div key={lvl} className="rounded border border-border bg-surface px-2 py-1.5">
                        <div className="text-[10px] font-bold uppercase text-primary">{lvl}</div>
                        <div className="font-medium text-text-default truncate">
                          {person?.name || "—"}
                        </div>
                        <div className="text-[10px] text-text-muted truncate">
                          {entry?.shift || "Standard"}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
