"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DEFAULT_BUSINESS_CALENDAR } from "@/lib/rules/slaEngine";
import { cn } from "@/utils";

export function SlaTab({ settings, updateSettings, pushToast }) {
  const [newHoliday, setNewHoliday] = useState("");
  const bizCal = settings.businessCalendar || DEFAULT_BUSINESS_CALENDAR;

  return (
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
  );
}
