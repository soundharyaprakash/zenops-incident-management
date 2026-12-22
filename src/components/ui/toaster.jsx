"use client";

import React from "react";
import { X, CheckCircle2, AlertTriangle, AlertCircle, Info, Undo2 } from "lucide-react";
import { useIncidentStore } from "@/store/useIncidentStore";
import { cn } from "@/utils";

const ICONS = {
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: AlertCircle,
  default: Info,
};

/**
 * Bottom-left toast stack (max 3 visible), supports 8s Undo for reversible actions.
 */
export function Toaster() {
  const toasts = useIncidentStore((s) => s.toasts);
  const dismissToast = useIncidentStore((s) => s.dismissToast);

  if (!toasts.length) return null;

  const visible = toasts.slice(-3);

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 left-4 z-[60] flex flex-col gap-2 max-w-sm w-full pointer-events-none no-print"
    >
      {visible.map((t) => {
        const Icon = ICONS[t.variant] || ICONS.default;
        return (
          <div
            key={t.id}
            className={cn(
              "pointer-events-auto flex items-start gap-2.5 rounded-lg border bg-surface px-3.5 py-2.5 text-text shadow-lg transition-all duration-fast",
              t.variant === "danger" && "border-danger-border bg-danger-bg",
              t.variant === "warning" && "border-warning-border bg-warning-bg",
              t.variant === "success" && "border-success-border bg-success-bg"
            )}
          >
            <Icon
              className={cn(
                "h-4 w-4 mt-0.5 shrink-0",
                t.variant === "danger" && "text-danger",
                t.variant === "warning" && "text-warning",
                t.variant === "success" && "text-success",
                t.variant === "default" && "text-primary"
              )}
              strokeWidth={1.5}
            />
            <div className="flex-1 min-w-0">
              {t.title && <div className="text-[13px] font-medium leading-snug">{t.title}</div>}
              {t.description && (
                <div className="text-secondary text-text-muted mt-0.5">{t.description}</div>
              )}
              {(t.action || t.onUndo) && (
                <div className="mt-1.5 flex items-center gap-2">
                  {t.onUndo && (
                    <button
                      type="button"
                      onClick={() => {
                        t.onUndo();
                        dismissToast(t.id);
                      }}
                      className="inline-flex items-center gap-1 rounded border border-border bg-surface px-2 py-0.5 text-meta font-medium text-primary hover:bg-surface-2 cursor-pointer"
                    >
                      <Undo2 className="h-3 w-3" /> Undo
                    </button>
                  )}
                  {t.action}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="rounded p-0.5 text-text-muted hover:text-text cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
