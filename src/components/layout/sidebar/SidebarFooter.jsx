"use client";

import React from "react";
import Link from "next/link";
import { ExternalLink, HelpCircle, Keyboard } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/primitives";
import { useIncidentStore } from "@/store/useIncidentStore";
import { isRequesterRole } from "@/lib/rules/rbacRules";
import { cn } from "@/utils";

/**
 * Sticky sidebar footer with Self-Service Portal link, Help, Keyboard Shortcuts,
 * and version label.
 */
export function SidebarFooter({ collapsed = false, onOpenShortcuts, onNavigate }) {
  const currentRole = useIncidentStore((s) => s.currentRole);
  const isRequester = isRequesterRole(currentRole);

  return (
    <div className="shrink-0 border-t border-border bg-surface p-3 space-y-2">
      {/* Self-Service Portal secondary link */}
      {collapsed ? (
        <TooltipProvider delayDuration={120}>
          <Tooltip>
            <TooltipTrigger asChild>
              <Link
                href="/portal/incidents/new"
                onClick={onNavigate}
                aria-label="Self-Service Portal View"
                className="flex h-8 w-full items-center justify-center rounded-md border border-border bg-sunken text-text-secondary hover:text-text-default"
              >
                <ExternalLink className="h-4 w-4" strokeWidth={1.75} />
              </Link>
            </TooltipTrigger>
            <TooltipContent side="right">Self-Service Portal View</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      ) : (
        <Link
          href="/portal/incidents/new"
          onClick={onNavigate}
          className="flex items-center justify-between rounded-md border border-border bg-sunken px-2.5 py-1.5 text-[12px] font-medium text-text-secondary hover:text-text-default hover:border-border-strong transition-colors"
        >
          <span className="truncate">Self-Service Portal View</span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-text-muted" strokeWidth={1.75} />
        </Link>
      )}

      {/* Compact Help / Shortcuts / Version row */}
      <div
        className={cn(
          "flex items-center text-[11px] text-text-muted",
          collapsed ? "flex-col gap-1.5" : "justify-between px-1"
        )}
      >
        <div className={cn("flex items-center gap-1", collapsed && "flex-col")}>
          {!isRequester && (
            <Link
              href="/incidents/settings"
              onClick={onNavigate}
              title="Help & documentation"
              aria-label="Help and documentation"
              className="rounded p-1 hover:bg-sunken hover:text-text-default transition-colors"
            >
              <HelpCircle className="h-4 w-4" strokeWidth={1.75} />
            </Link>
          )}

          <button
            type="button"
            onClick={onOpenShortcuts}
            title="Keyboard shortcuts (?)"
            aria-label="Keyboard shortcuts"
            className="rounded p-1 hover:bg-sunken hover:text-text-default transition-colors cursor-pointer"
          >
            <Keyboard className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        {!collapsed && <span className="font-mono text-[11px]">v1.0</span>}
      </div>
    </div>
  );
}
