"use client";

import React, { useState } from "react";
import { RotateCcw, Save, AlertTriangle, ArrowUp, ArrowDown } from "lucide-react";
import { PageHeader } from "@/components/itsm/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useIncidentStore } from "@/store/useIncidentStore";
import { ConfirmDialog } from "@/components/itsm/ConfirmDialog";
import { EmptyState } from "@/components/itsm/EmptyState";
import { isRequesterRole } from "@/lib/rules/rbacRules";
import Link from "next/link";
import { GROUPS } from "@/data/groups";
import { USER_MAP } from "@/data/users";
import { ESCALATION_LEVELS, normalizeRoutingRules } from "@/lib/rules/routing";
import { DEFAULT_BUSINESS_CALENDAR } from "@/lib/rules/slaEngine";
import { cn } from "@/utils";

const SETTINGS_TABS = [
  { id: "matrix", label: "Priority Matrix" },
  { id: "categories", label: "Categories" },
  { id: "sla", label: "SLA Definitions" },
  { id: "routing", label: "Routing Rules" },
  { id: "lifecycle", label: "Auto-Close & On-Hold" },
  { id: "danger", label: "Danger Zone" },
];

export default function IncidentSettingsPage() {
  const currentRole = useIncidentStore((s) => s.currentRole);
  const settings = useIncidentStore((s) => s.settings);
  const updateSettings = useIncidentStore((s) => s.updateSettings);
  const resetDemoData = useIncidentStore((s) => s.resetDemoData);
  const pushToast = useIncidentStore((s) => s.pushToast);

  const [activeTab, setActiveTab] = useState("matrix");
  const [resetOpen, setResetOpen] = useState(false);
  const [newHoldReason, setNewHoldReason] = useState("");
  const [newHoliday, setNewHoliday] = useState("");
  const bizCal = settings.businessCalendar || DEFAULT_BUSINESS_CALENDAR;
  const [draftDays, setDraftDays] = useState({
    autoCloseDays: settings.autoCloseDays,
    reopenWindowDays: settings.reopenWindowDays,
  });

  if (isRequesterRole(currentRole)) {
    return (
      <EmptyState
        title="Access denied"
        description="Requesters do not have permission to access incident settings."
        action={
          <Button asChild variant="primary" size="sm">
            <Link href="/incidents">Back to My Incidents</Link>
          </Button>
        }
      />
    );
  }

  const lifecycleDirty =
    draftDays.autoCloseDays !== settings.autoCloseDays ||
    draftDays.reopenWindowDays !== settings.reopenWindowDays;

  const handleMatrixChange = (imp, urg, val) => {
    updateSettings({
      priorityMatrix: {
        ...settings.priorityMatrix,
        [`${imp}-${urg}`]: Number(val),
      },
    });
    pushToast({ title: "Priority matrix updated for ZenDev tenant", variant: "success" });
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <PageHeader
        title="Incident Settings"
        description="Tenant configuration for ZenDev Software Technologies (persisted in browser storage)."
      />

      <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-6 items-start">
        {/* Left-nav Tab Rail */}
        <nav aria-label="Settings sections" className="rounded-lg border border-border bg-surface p-1.5 space-y-0.5">
          {SETTINGS_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={cn(
                "w-full text-left rounded-md px-3 py-2 text-[13px] font-medium transition-colors cursor-pointer",
                activeTab === t.id
                  ? "bg-surface-3 text-primary"
                  : t.id === "danger"
                  ? "text-danger hover:bg-danger-bg/40"
                  : "text-text-muted hover:bg-surface-2 hover:text-text"
              )}
            >
              {t.label}
            </button>
          ))}
        </nav>

        {/* Settings Panel */}
        <div className="space-y-4">
          {activeTab === "matrix" && (
            <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
              <div>
                <h2 className="text-section font-semibold">Impact × Urgency Priority Matrix</h2>
                <p className="text-secondary text-text-muted">
                  Applies immediately to new incidents for this tenant. Uses standard P1–P4 matrix (Impact × Urgency).
                </p>
              </div>
              {/* Mobile stacked cards (< 768px) */}
              <div className="md:hidden space-y-3">
                {[1, 2, 3].map((imp) => (
                  <div key={imp} className="rounded-lg border border-border bg-sunken/40 p-3 space-y-2.5">
                    <div className="text-xs font-semibold text-text-default">
                      Impact: {imp === 1 ? "1 – High" : imp === 2 ? "2 – Medium" : "3 – Low"}
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      {[1, 2, 3].map((urg) => {
                        const key = `${imp}-${urg}`;
                        return (
                          <label key={urg} className="flex items-center justify-between gap-3 text-xs">
                            <span className="text-text-muted shrink-0">
                              Urgency {urg === 1 ? "1 – High" : urg === 2 ? "2 – Medium" : "3 – Low"}
                            </span>
                            <select
                              value={settings.priorityMatrix[key] ?? 4}
                              onChange={(e) => handleMatrixChange(imp, urg, e.target.value)}
                              className="h-10 w-36 rounded border border-border bg-surface px-2 font-mono text-base lg:text-xs"
                            >
                              <option value={1}>P1 Critical</option>
                              <option value={2}>P2 High</option>
                              <option value={3}>P3 Moderate</option>
                              <option value={4}>P4 Low</option>
                            </select>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <table className="hidden md:table w-full max-w-lg border-collapse text-xs">
                <thead>
                  <tr className="text-text-muted">
                    <th className="p-2 text-left">Impact \ Urgency</th>
                    <th className="p-2">1 – High</th>
                    <th className="p-2">2 – Medium</th>
                    <th className="p-2">3 – Low</th>
                  </tr>
                </thead>
                <tbody>
                  {[1, 2, 3].map((imp) => (
                    <tr key={imp} className="border-t border-border">
                      <td className="p-2 font-medium">
                        {imp === 1 ? "1 – High" : imp === 2 ? "2 – Medium" : "3 – Low"}
                      </td>
                      {[1, 2, 3].map((urg) => {
                        const key = `${imp}-${urg}`;
                        return (
                          <td key={urg} className="p-2">
                            <select
                              value={settings.priorityMatrix[key] ?? 4}
                              onChange={(e) => handleMatrixChange(imp, urg, e.target.value)}
                              className="h-8 w-full rounded border border-border bg-surface px-2 font-mono"
                            >
                              <option value={1}>P1 Critical</option>
                              <option value={2}>P2 High</option>
                              <option value={3}>P3 Moderate</option>
                              <option value={4}>P4 Low</option>
                            </select>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === "categories" && (
            <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
              <h2 className="text-section font-semibold">Categories & Subcategories</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                {Object.entries(settings.categoryTree).map(([cat, subs]) => (
                  <div key={cat} className="rounded-md border border-border bg-surface-2 p-3">
                    <div className="font-semibold text-text mb-1.5">{cat}</div>
                    <ul className="space-y-1 text-text-muted">
                      {subs.map((s) => (
                        <li key={s}>• {s}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "sla" && (
            <div className="space-y-4">
              <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
                <h2 className="text-section font-semibold">SLA Definitions</h2>
                <div className="divide-y divide-border text-xs">
                  {settings.slaDefinitions.map((d) => (
                    <div key={d.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-text">{d.name}</div>
                        <div className="text-text-muted">{d.calendar} · VIP multiplier ×{d.vipMultiplier}</div>
                      </div>
                      <div className="font-mono tabular-nums">
                        Resp: {d.responseMin}m · Res: {d.resolutionMin}m
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Editable Business Calendar */}
              <div className="rounded-lg border border-border bg-surface p-4 space-y-4 text-xs">
                <div>
                  <h2 className="text-section font-semibold">Business Calendar</h2>
                  <p className="text-text-muted">
                    Used for non-24x7 SLA policies. Independent of each user&apos;s display timezone.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-medium text-text-muted mb-1">Calendar timezone</label>
                    <Input
                      value={bizCal.timezone}
                      onChange={(e) =>
                        updateSettings({
                          businessCalendar: { ...bizCal, timezone: e.target.value },
                        })
                      }
                      className="font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-text-muted mb-1">Start hour (0–23)</label>
                    <Input
                      type="number"
                      min={0}
                      max={23}
                      value={bizCal.startHour}
                      onChange={(e) =>
                        updateSettings({
                          businessCalendar: { ...bizCal, startHour: Number(e.target.value) },
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-text-muted mb-1">End hour (1–24)</label>
                    <Input
                      type="number"
                      min={1}
                      max={24}
                      value={bizCal.endHour}
                      onChange={(e) =>
                        updateSettings({
                          businessCalendar: { ...bizCal, endHour: Number(e.target.value) },
                        })
                      }
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="font-medium text-text-muted">Working days</div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { d: 0, label: "Sun" },
                      { d: 1, label: "Mon" },
                      { d: 2, label: "Tue" },
                      { d: 3, label: "Wed" },
                      { d: 4, label: "Thu" },
                      { d: 5, label: "Fri" },
                      { d: 6, label: "Sat" },
                    ].map(({ d, label }) => {
                      const active = (bizCal.workDays || []).includes(d);
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() => {
                            const nextDays = active
                              ? bizCal.workDays.filter((x) => x !== d)
                              : [...bizCal.workDays, d].sort((a, b) => a - b);
                            updateSettings({
                              businessCalendar: { ...bizCal, workDays: nextDays },
                            });
                          }}
                          className={cn(
                            "rounded border px-2.5 py-1 font-medium cursor-pointer",
                            active
                              ? "border-primary bg-selected text-primary"
                              : "border-border bg-surface text-text-muted"
                          )}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2 border-t border-border pt-3">
                  <div className="font-medium text-text-muted">Holidays (YYYY-MM-DD)</div>
                  <div className="flex flex-wrap gap-1.5">
                    {(bizCal.holidays || []).map((h) => (
                      <span
                        key={h}
                        className="inline-flex items-center gap-1 rounded border border-border bg-surface-2 px-2 py-0.5 font-mono"
                      >
                        {h}
                        <button
                          type="button"
                          aria-label={`Remove holiday ${h}`}
                          onClick={() =>
                            updateSettings({
                              businessCalendar: {
                                ...bizCal,
                                holidays: bizCal.holidays.filter((x) => x !== h),
                              },
                            })
                          }
                          className="text-text-muted hover:text-danger cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2 max-w-xs">
                    <Input
                      type="date"
                      value={newHoliday}
                      onChange={(e) => setNewHoliday(e.target.value)}
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        if (!newHoliday || (bizCal.holidays || []).includes(newHoliday)) return;
                        updateSettings({
                          businessCalendar: {
                            ...bizCal,
                            holidays: [...(bizCal.holidays || []), newHoliday].sort(),
                          },
                        });
                        setNewHoliday("");
                        pushToast({ title: `Added holiday ${newHoliday}`, variant: "success" });
                      }}
                    >
                      Add
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "routing" && (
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
          )}

          {activeTab === "lifecycle" && (
            <div className="rounded-lg border border-border bg-surface p-4 space-y-4 text-xs">
              <h2 className="text-section font-semibold">Auto-Close & On-Hold Policies</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg">
                <div>
                  <label className="block font-medium text-text-muted mb-1">
                    Auto-close after Resolved (days)
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={30}
                    value={draftDays.autoCloseDays}
                    onChange={(e) => setDraftDays((d) => ({ ...d, autoCloseDays: Number(e.target.value) }))}
                  />
                </div>
                <div>
                  <label className="block font-medium text-text-muted mb-1">
                    Reopen window (days)
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={30}
                    value={draftDays.reopenWindowDays}
                    onChange={(e) => setDraftDays((d) => ({ ...d, reopenWindowDays: Number(e.target.value) }))}
                  />
                </div>
              </div>

              {lifecycleDirty && (
                <div className="flex items-center justify-between rounded-md border border-warning-border bg-warning-bg px-3 py-2">
                  <span className="text-warning font-medium">Unsaved lifecycle changes</span>
                  <div className="flex items-center gap-2">
                    <Button
                      size="xs"
                      variant="secondary"
                      onClick={() =>
                        setDraftDays({
                          autoCloseDays: settings.autoCloseDays,
                          reopenWindowDays: settings.reopenWindowDays,
                        })
                      }
                    >
                      Discard
                    </Button>
                    <Button
                      size="xs"
                      variant="primary"
                      onClick={() => {
                        updateSettings(draftDays);
                        pushToast({ title: "Lifecycle settings saved", variant: "success" });
                      }}
                    >
                      Save
                    </Button>
                  </div>
                </div>
              )}

              <div className="border-t border-border pt-3 space-y-2 max-w-lg">
                <div className="font-semibold text-text">On-Hold Reasons</div>
                <div className="flex flex-wrap gap-1.5">
                  {settings.onHoldReasons.map((r) => (
                    <span key={r} className="rounded border border-border bg-surface-2 px-2 py-1">
                      {r}
                    </span>
                  ))}
                </div>
                <div className="flex gap-2 pt-1">
                  <Input
                    value={newHoldReason}
                    onChange={(e) => setNewHoldReason(e.target.value)}
                    placeholder="Add new on-hold reason…"
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      if (!newHoldReason.trim()) return;
                      updateSettings({
                        onHoldReasons: [...settings.onHoldReasons, newHoldReason.trim()],
                      });
                      setNewHoldReason("");
                      pushToast({ title: "On-hold reason added", variant: "success" });
                    }}
                  >
                    <Save className="h-3.5 w-3.5" /> Add
                  </Button>
                </div>
              </div>
            </div>
          )}

          {activeTab === "danger" && (
            <div className="rounded-lg border border-danger-border bg-surface p-4 space-y-3">
              <div className="flex items-center gap-2 text-danger font-semibold text-section">
                <AlertTriangle className="h-4 w-4" /> Danger Zone
              </div>
              <p className="text-secondary text-text-muted">
                Restore all 120 seed incidents, alerts, saved views, and tenant settings to their original defaults.
              </p>
              <Button size="sm" variant="danger" onClick={() => setResetOpen(true)}>
                <RotateCcw className="h-3.5 w-3.5" /> Reset demo data
              </Button>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset demo data?"
        description="This will restore all 120 seed incidents, alerts, saved views, and tenant settings to their initial state."
        confirmLabel="Reset demo data"
        variant="danger"
        confirmTextRequired="RESET"
        onConfirm={() => {
          resetDemoData();
          setResetOpen(false);
          pushToast({ title: "Demo data restored", variant: "success" });
        }}
      />
    </div>
  );
}
