"use client";

import React, { useState } from "react";
import { RotateCcw, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/primitives";
import { useIncidentStore } from "@/store/useIncidentStore";
import { ConfirmDialog } from "@/components/itsm/ConfirmDialog";

export default function IncidentSettingsPage() {
  const settings = useIncidentStore((s) => s.settings);
  const updateSettings = useIncidentStore((s) => s.updateSettings);
  const resetDemoData = useIncidentStore((s) => s.resetDemoData);
  const pushToast = useIncidentStore((s) => s.pushToast);

  const [resetOpen, setResetOpen] = useState(false);
  const [newHoldReason, setNewHoldReason] = useState("");

  const handleMatrixChange = (imp, urg, val) => {
    updateSettings({
      priorityMatrix: {
        ...settings.priorityMatrix,
        [`${imp}-${urg}`]: Number(val),
      },
    });
    pushToast({ title: "Priority matrix updated for this tenant", variant: "success" });
  };

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-text">Incident Settings</h1>
          <p className="text-xs text-text-muted">
            Tenant configuration for ZenDev Software Technologies (mock-persisted in localStorage).
          </p>
        </div>

        <Button size="sm" variant="danger" onClick={() => setResetOpen(true)}>
          <RotateCcw className="h-3.5 w-3.5" /> Reset demo data
        </Button>
      </div>

      <Tabs defaultValue="matrix">
        <TabsList>
          <TabsTrigger value="matrix">Priority Matrix</TabsTrigger>
          <TabsTrigger value="categories">Categories</TabsTrigger>
          <TabsTrigger value="sla">SLA Definitions</TabsTrigger>
          <TabsTrigger value="routing">Routing Rules</TabsTrigger>
          <TabsTrigger value="lifecycle">Auto-Close & On-Hold</TabsTrigger>
        </TabsList>

        <TabsContent value="matrix" className="rounded-lg border border-border bg-surface p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">Impact × Urgency Priority Matrix</h2>
              <p className="text-xs text-text-muted">
                Applies to this tenant. Supports P1–P5 (including 5 – Planning).
              </p>
            </div>
          </div>

          <table className="w-full max-w-lg border-collapse text-xs">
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
                          <option value={5}>P5 Planning</option>
                        </select>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </TabsContent>

        <TabsContent value="categories" className="rounded-lg border border-border bg-surface p-4 space-y-3">
          <h2 className="text-sm font-semibold">Categories & Subcategories</h2>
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
        </TabsContent>

        <TabsContent value="sla" className="rounded-lg border border-border bg-surface p-4 space-y-3">
          <h2 className="text-sm font-semibold">SLA Definitions</h2>
          <div className="divide-y divide-border text-xs">
            {settings.slaDefinitions.map((d) => (
              <div key={d.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-text">{d.name}</div>
                  <div className="text-text-muted">{d.calendar} · VIP multiplier ×{d.vipMultiplier}</div>
                </div>
                <div className="font-mono">
                  Resp: {d.responseMin}m · Res: {d.resolutionMin}m
                </div>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="routing" className="rounded-lg border border-border bg-surface p-4 space-y-3">
          <h2 className="text-sm font-semibold">Assignment & Routing Rules</h2>
          <div className="divide-y divide-border text-xs">
            {settings.routingRules.map((r) => (
              <div key={r.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-text">{r.priority}. {r.name}</div>
                  <div className="text-text-muted">When: {r.condition} → Target: {r.targetGroupId}</div>
                </div>
                <span className="rounded bg-success-bg text-success px-2 py-0.5 font-medium">
                  Enabled
                </span>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="lifecycle" className="rounded-lg border border-border bg-surface p-4 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg">
            <div>
              <label className="block font-medium text-text-muted mb-1">
                Auto-close after Resolved (days)
              </label>
              <Input
                type="number"
                min={1}
                max={30}
                value={settings.autoCloseDays}
                onChange={(e) => updateSettings({ autoCloseDays: Number(e.target.value) })}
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
                value={settings.reopenWindowDays}
                onChange={(e) => updateSettings({ reopenWindowDays: Number(e.target.value) })}
              />
            </div>
          </div>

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
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset demo data?"
        description="This will restore all 120 seed incidents, alerts, saved views, and tenant settings to their initial state."
        confirmLabel="Reset demo data"
        variant="danger"
        onConfirm={() => {
          resetDemoData();
          setResetOpen(false);
          pushToast({ title: "Demo data restored", variant: "success" });
        }}
      />
    </div>
  );
}
