"use client";

import React, { useState } from "react";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function LifecycleTab({ settings, updateSettings, pushToast }) {
  const [newHoldReason, setNewHoldReason] = useState("");
  const [draftDays, setDraftDays] = useState({
    autoCloseDays: settings.autoCloseDays,
    reopenWindowDays: settings.reopenWindowDays,
  });

  const lifecycleDirty =
    draftDays.autoCloseDays !== settings.autoCloseDays ||
    draftDays.reopenWindowDays !== settings.reopenWindowDays;

  return (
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
  );
}
