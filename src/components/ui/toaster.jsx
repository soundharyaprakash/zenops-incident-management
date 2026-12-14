"use client";

import React from "react";
import { X, CheckCircle2, AlertTriangle, AlertCircle, Info } from "lucide-react";
import { useIncidentStore } from "@/store/useIncidentStore";
import { cn } from "@/utils";

const ICONS = {
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: AlertCircle,
  default: Info,
};

export function Toaster() {
  const toasts = useIncidentStore((s) => s.toasts);
  const dismissToast = useIncidentStore((s) => s.dismissToast);

  if (!toasts.length) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-full pointer-events-none"
    >
      {toasts.map((t) => {
        const Icon = ICONS[t.variant] || ICONS.default;
        return (
          <div
            key={t.id}
            className={cn(
              "pointer-events-auto flex items-start gap-2.5 rounded-lg border bg-surface px-3.5 py-2.5 text-text shadow-lg",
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
            />
            <div className="flex-1 min-w-0">
              {t.title && <div className="text-[13px] font-medium leading-snug">{t.title}</div>}
              {t.description && (
                <div className="text-xs text-text-muted mt-0.5">{t.description}</div>
              )}
              {t.action && <div className="mt-1.5">{t.action}</div>}
            </div>
            <button
              onClick={() => dismissToast(t.id)}
              className="rounded p-0.5 text-text-muted hover:text-text"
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
