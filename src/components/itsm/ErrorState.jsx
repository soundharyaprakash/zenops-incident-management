"use client";

import React, { useState } from "react";
import { AlertCircle, Check, Copy, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { copyToClipboard, cn } from "@/utils";

/**
 * Standardized ErrorState (§2.3): what failed, Retry button, Copy error ID.
 * @param {{
 *   title?: string,
 *   message?: string,
 *   errorId?: string,
 *   onRetry?: () => void,
 *   className?: string
 * }} props
 */
export function ErrorState({
  title = "Unable to load this view",
  message = "An unexpected error occurred while reading incident data. Try again or copy the error ID for support.",
  errorId = "ERR-INC-4091",
  onRetry,
  className,
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyToClipboard(errorId);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-danger-border bg-surface px-6 py-10 text-center",
        className
      )}
    >
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-danger-border bg-danger-bg text-danger">
        <AlertCircle className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
      </div>
      <h2 className="text-section font-semibold text-text">{title}</h2>
      <p className="mt-1 max-w-md text-secondary text-text-muted">{message}</p>
      <div className="mt-4 flex items-center gap-2">
        {onRetry && (
          <Button size="sm" variant="primary" onClick={onRetry}>
            <RotateCw className="h-3.5 w-3.5" /> Retry
          </Button>
        )}
        <Button size="sm" variant="secondary" onClick={handleCopy}>
          {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
          <span className="font-mono text-meta">{copied ? "Copied" : errorId}</span>
        </Button>
      </div>
    </div>
  );
}
