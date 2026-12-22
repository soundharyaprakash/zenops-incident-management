"use client";

import React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const DASHBOARD_SHORTCUTS = [
  { keys: ["R"], desc: "Refresh dashboard metrics" },
  { keys: ["F"], desc: "Focus dashboard filter controls" },
  { keys: ["G", "Q"], desc: "Go to Incident Queue" },
  { keys: ["?"], desc: "Open this shortcuts dialog" },
  { keys: ["Esc"], desc: "Close open drawer or dialog" },
];

export function ShortcutsDialog({ open, onOpenChange }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Dashboard Shortcuts</DialogTitle>
          <DialogDescription>Keyboard navigation for Operations Dashboard.</DialogDescription>
        </DialogHeader>
        <div className="divide-y divide-border rounded-md border border-border bg-sunken text-xs">
          {DASHBOARD_SHORTCUTS.map((s) => (
            <div key={s.desc} className="flex items-center justify-between px-3 py-2">
              <span className="text-text-default">{s.desc}</span>
              <div className="flex items-center gap-1">
                {s.keys.map((k) => (
                  <kbd
                    key={k}
                    className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[11px] text-text-default"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
