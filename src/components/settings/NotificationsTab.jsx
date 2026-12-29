"use client";

import React from "react";
import {
  ALL_NOTIFICATION_CHANNELS,
  DEFAULT_NOTIFICATION_POLICY,
  resolveEffectiveChannels,
} from "@/lib/rules/notifications";
import { cn } from "@/utils";

export function NotificationsTab({
  settings,
  updateSettings,
  userNotificationPrefs,
  updateUserNotificationPrefs,
  pushToast,
}) {
  const policy = settings.notificationPolicy || DEFAULT_NOTIFICATION_POLICY;
  const effective = resolveEffectiveChannels(userNotificationPrefs, policy);
  const labelMap = {
    in_app: "In-app bell",
    email: "Email (simulated)",
    teams: "Microsoft Teams (simulated)",
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-border bg-surface p-4 space-y-3 text-xs">
        <div>
          <h2 className="text-section font-semibold">Admin Notification Channel Policy</h2>
          <p className="text-secondary text-text-muted">
            Controls which channels users can enable and the maximum number allowed per user.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {ALL_NOTIFICATION_CHANNELS.map((ch) => {
            const checked = (policy.allowedChannels || []).includes(ch);
            return (
              <label key={ch} className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => {
                    const nextAllowed = checked
                      ? policy.allowedChannels.filter((c) => c !== ch)
                      : [...policy.allowedChannels, ch];
                    updateSettings({
                      notificationPolicy: { ...policy, allowedChannels: nextAllowed },
                    });
                    pushToast({ title: "Notification policy updated", variant: "success" });
                  }}
                />
                <span>{labelMap[ch]}</span>
              </label>
            );
          })}
        </div>
        <label className="flex items-center gap-2">
          <span className="text-text-muted">Max channels per user:</span>
          <select
            value={policy.maxChannelsPerUser ?? 3}
            onChange={(e) => {
              updateSettings({
                notificationPolicy: { ...policy, maxChannelsPerUser: Number(e.target.value) },
              });
              pushToast({ title: "Channel limit updated", variant: "success" });
            }}
            className="h-7 rounded border border-border bg-surface px-2"
          >
            <option value={1}>1</option>
            <option value={2}>2</option>
            <option value={3}>3</option>
          </select>
        </label>
      </div>

      <div className="rounded-lg border border-border bg-surface p-4 space-y-3 text-xs">
        <div>
          <h2 className="text-section font-semibold">My Notification Channels</h2>
          <p className="text-secondary text-text-muted">
            Effective active channels (capped at {policy.maxChannelsPerUser} by admin):{" "}
            <span className="font-mono text-text">{effective.join(", ") || "none"}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {ALL_NOTIFICATION_CHANNELS.map((ch) => {
            const allowed = (policy.allowedChannels || []).includes(ch);
            const checked = (userNotificationPrefs.channels || []).includes(ch) && allowed;
            return (
              <label
                key={ch}
                className={cn(
                  "inline-flex items-center gap-2",
                  allowed ? "cursor-pointer" : "opacity-50 cursor-not-allowed"
                )}
              >
                <input
                  type="checkbox"
                  disabled={!allowed}
                  checked={checked}
                  onChange={() => {
                    const current = userNotificationPrefs.channels || [];
                    const next = checked
                      ? current.filter((c) => c !== ch)
                      : [...current, ch];
                    updateUserNotificationPrefs({ channels: next });
                    pushToast({ title: "Notification preferences saved", variant: "success" });
                  }}
                />
                <span>{labelMap[ch]}</span>
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );
}
