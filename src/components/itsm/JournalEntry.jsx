"use client";

import React from "react";
import { Lock, Mail, Link2 } from "lucide-react";
import { UserChip } from "./UserChip";
import { useTimezone } from "@/components/providers/TimezoneProvider";
import { copyToClipboard, formatRelativeTime, cn } from "@/utils";

/**
 * Single journal timeline entry (Work note = internal, Comment = public) with permalink.
 * @param {{ entry: object }} props
 */
export function JournalEntry({ entry }) {
  const { formatDateTime } = useTimezone();
  const isWorkNote = entry.type === "work_note";

  return (
    <div
      id={entry.id}
      className={cn(
        "rounded-lg border p-3 text-[13px] scroll-mt-24",
        isWorkNote
          ? "border-warning-border bg-warning-bg/40"
          : "border-info-border/50 bg-info-bg/20"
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

        <div className="flex items-center gap-1.5 shrink-0">
          <time
            dateTime={entry.createdAt}
            title={formatDateTime(entry.createdAt, { includeAbbreviation: true })}
            className="text-meta text-text-muted tabular-nums"
          >
            {formatRelativeTime(entry.createdAt)}
          </time>
          <button
            type="button"
            title="Copy permalink to entry"
            onClick={() => {
              if (typeof window !== "undefined") {
                copyToClipboard(`${window.location.href.split("#")[0]}#${entry.id}`);
              }
            }}
            className="rounded p-0.5 text-text-muted hover:text-text cursor-pointer"
            aria-label="Copy entry permalink"
          >
            <Link2 className="h-3 w-3" />
          </button>
        </div>
      </div>

      <p className="whitespace-pre-wrap text-text leading-relaxed">{entry.body}</p>
    </div>
  );
}
