"use client";

import React from "react";
import { Sparkles, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * AI Suggestion Chip with brand gradient border, confidence %, Accept & Dismiss.
 */
export function AiSuggestionChip({
  label,
  confidence = 92,
  onAccept,
  onDismiss,
  accepted = false,
}) {
  return (
    <div className="ai-gradient-border p-2.5 flex items-center justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0">
        <span
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-white"
          style={{ background: "var(--brand-gradient)" }}
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              AI Categorization
            </span>
            <span className="rounded bg-surface-2 border border-border px-1 py-0.2 text-[10px] font-mono font-semibold text-text tabular-nums">
              {confidence}%
            </span>
          </div>
          <div className="text-[13px] font-medium text-text truncate">{label}</div>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {accepted ? (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-success px-2">
            <Check className="h-3.5 w-3.5" /> Applied
          </span>
        ) : (
          <>
            <Button size="xs" variant="primary" type="button" onClick={onAccept}>
              <Check className="h-3 w-3" /> Accept
            </Button>
            <Button size="xs" variant="ghost" type="button" onClick={onDismiss} aria-label="Dismiss">
              <X className="h-3.5 w-3.5" />
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
