"use client";

import React from "react";
import { Crown, Bot, UserX } from "lucide-react";
import { getInitials, cn } from "@/utils";
import { getUserMap } from "@/services/incident-service";

const USER_MAP = getUserMap();

/**
 * User avatar + name + VIP crown.
 * @param {{ userId?: string, user?: object, compact?: boolean, showTitle?: boolean, className?: string }} props
 */
export function UserChip({ userId, user: userProp, compact = false, showTitle = false, className }) {
  const user = userProp || (userId ? USER_MAP[userId] : null);

  if (!user) {
    return (
      <span className={cn("inline-flex items-center gap-1.5 text-xs text-text-muted", className)}>
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-dashed border-border bg-surface-2">
          <UserX className="h-3 w-3 text-text-muted" aria-hidden="true" />
        </span>
        <span>Unassigned</span>
      </span>
    );
  }

  return (
    <span className={cn("inline-flex items-center gap-1.5 min-w-0", className)}>
      <span
        className={cn(
          "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold",
          user.isSystem
            ? "bg-info-bg text-info border border-info-border"
            : user.isVip
            ? "bg-warning-bg text-warning border border-warning-border"
            : "bg-surface-3 text-primary border border-border"
        )}
      >
        {user.isSystem ? <Bot className="h-3 w-3" /> : getInitials(user.name)}
      </span>
      <span className="truncate text-[13px] text-text font-medium">
        {user.name}
      </span>
      {user.isVip && (
        <span
          title="VIP Caller — Stricter SLA applies"
          className="inline-flex items-center gap-0.5 rounded bg-warning-bg border border-warning-border px-1 py-0.5 text-[10px] font-semibold text-warning shrink-0"
        >
          <Crown className="h-2.5 w-2.5" aria-hidden="true" />
          {!compact && <span>VIP</span>}
        </span>
      )}
      {showTitle && user.title && (
        <span className="text-xs text-text-muted truncate hidden sm:inline">
          · {user.title}
        </span>
      )}
    </span>
  );
}
