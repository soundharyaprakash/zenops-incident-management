"use client";

import React from "react";

/**
 * Labelled navigation section (11px uppercase tracking-wide, 16px top spacing).
 * In rail mode, renders a thin horizontal divider instead of text.
 */
export function SidebarSection({ id, label, collapsed = false, children }) {
  const headingId = `sidebar-sec-${id}`;
  return (
    <div role="group" aria-labelledby={collapsed ? undefined : headingId} className="pt-4 first:pt-1">
      {collapsed ? (
        <div className="mx-2 my-1.5 h-px bg-border" aria-hidden="true" />
      ) : (
        <div
          id={headingId}
          className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-text-muted select-none"
        >
          {label}
        </div>
      )}
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}
