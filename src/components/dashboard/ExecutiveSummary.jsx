"use client";

import React from "react";

/**
 * Auto-generated 1-2 sentence executive summary under the page header.
 * Announced via aria-live="polite" on refresh.
 */
export function ExecutiveSummary({ summary }) {
  if (!summary) return null;
  return (
    <p
      aria-live="polite"
      className="text-[13px] text-text-secondary leading-snug"
    >
      {summary}
    </p>
  );
}
