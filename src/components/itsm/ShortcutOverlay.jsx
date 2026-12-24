"use client";

import React, { useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useIncidentStore } from "@/store/useIncidentStore";
import { isRequesterRole } from "@/lib/rules/rbacRules";

const SHORTCUT_GROUPS = [
  {
    title: "Global",
    items: [
      { keys: ["⌘", "K"], desc: "Open Command Palette" },
      { keys: ["?"], desc: "Show Keyboard Shortcuts" },
      { keys: ["c"], desc: "Create New Incident" },
      { keys: ["Esc"], desc: "Close dialog or drawer" },
    ],
  },
  {
    title: "Incident Queue",
    items: [
      { keys: ["/"], desc: "Focus search input" },
      { keys: ["j", "k"], desc: "Move row focus down / up" },
      { keys: ["Enter"], desc: "Open focused incident" },
      { keys: ["x"], desc: "Select / deselect focused row" },
      { keys: ["a"], desc: "Assign focused row to me" },
    ],
  },
  {
    title: "Incident Workspace",
    items: [
      { keys: ["⌘", "Enter"], desc: "Submit work note or comment" },
    ],
  },
];

/**
 * Keyboard shortcuts overlay triggered by `?`.
 */
export function ShortcutOverlay({ open, onOpenChange }) {
  const currentRole = useIncidentStore((s) => s.currentRole);
  const isRequester = isRequesterRole(currentRole);

  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (["input", "textarea", "select"].includes(tag)) return;
      if (e.key === "?" || (e.key === "/" && e.shiftKey)) {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Keyboard Shortcuts</DialogTitle>
          <DialogDescription>
            Navigate ZenOps Incident Management without leaving the keyboard.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 text-xs">
          {SHORTCUT_GROUPS.map((grp) => {
            const items = isRequester
              ? grp.items.filter((it) => !["a", "x"].includes(it.keys[0]))
              : grp.items;
            return (
              <div key={grp.title} className="space-y-1.5">
                <div className="text-meta font-semibold uppercase tracking-wider text-text-muted">
                  {grp.title}
                </div>
                <div className="divide-y divide-border rounded-md border border-border bg-surface-2">
                  {items.map((item) => (
                    <div key={item.desc} className="flex items-center justify-between px-3 py-2">
                      <span className="text-text">{item.desc}</span>
                      <div className="flex items-center gap-1">
                        {item.keys.map((k) => (
                          <kbd
                            key={k}
                            className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-meta text-text"
                          >
                            {k}
                          </kbd>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
