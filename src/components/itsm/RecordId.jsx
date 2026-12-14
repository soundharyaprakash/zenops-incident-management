"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";
import { copyToClipboard, cn } from "@/utils";

/**
 * Monospace record ID with click-to-copy.
 * @param {{ id: string, className?: string, stopPropagation?: boolean }} props
 */
export function RecordId({ id, className, stopPropagation = true }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e) => {
    if (stopPropagation) e.stopPropagation();
    const ok = await copyToClipboard(id);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={`Copy ${id}`}
      className={cn(
        "group inline-flex items-center gap-1 font-mono text-xs font-medium text-text tabular-nums hover:text-primary transition-colors cursor-pointer",
        className
      )}
    >
      <span>{id}</span>
      {copied ? (
        <Check className="h-3 w-3 text-success shrink-0" aria-label="Copied" />
      ) : (
        <Copy className="h-3 w-3 opacity-0 group-hover:opacity-70 transition-opacity shrink-0" aria-hidden="true" />
      )}
    </button>
  );
}
