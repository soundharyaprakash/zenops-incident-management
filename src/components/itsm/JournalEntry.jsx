"use client";

import React from "react";
import { Lock, Mail } from "lucide-react";
import { UserChip } from "./UserChip";
import { formatRelativeTime, formatExactTime, cn } from "@/utils";

/**
 * Single journal timeline entry (Work note = internal, Comment = public).
 * @param {{ entry: object }} props
 */
export function JournalEntry({ entry }) {
  const isWorkNote = entry.type === "work_note";

  return (
    <div
      className={cn(
        "rounded-lg border p-3 text-[13px]",
        isWorkNote
          ? "border-warning-border bg-warning-bg/40"
          : "border-border bg-surface"
      )}
    >
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <UserChip userId={entry.authorId} compact />
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide border",
              isWorkNote
                ? "border-warning-border bg-warning-bg text-warning"
                : "border-info-border bg-info-bg text-info"
            )}
          >
            {isWorkNote ? (
              <>
                <Lock className="h-2.5 w-2.5" aria-hidden="true" /> Work note
              </>
            ) : (
              <>
                <Mail className="h-2.5 w-2.5" aria-hidden="true" /> Additional comment
              </>
            )}
          </span>
        </div>

        <time
          dateTime={entry.createdAt}
          title={formatExactTime(entry.createdAt)}
          className="text-[11px] text-text-muted shrink-0 tabular-nums"
        >
          {formatRelativeTime(entry.createdAt)}
        </time>
      </div>

      <p className="whitespace-pre-wrap text-text leading-relaxed">{entry.body}</p>
    </div>
  );
}
