"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/primitives";
import { cn } from "@/utils";
import { formatBadgeCount } from "./nav-config";

/**
 * Single sidebar navigation item (36px height, 6px radius).
 * Tooltips render ONLY when the sidebar is collapsed and close on click.
 */
export function SidebarItem({
  label,
  href,
  icon: Icon,
  isActive = false,
  collapsed = false,
  badge,
  shortcutHint,
  onClick,
}) {
  const pathname = usePathname();
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const formattedCount = badge ? formatBadgeCount(badge.count) : null;

  useEffect(() => {
    setTooltipOpen(false);
  }, [pathname]);

  const handleClick = (e) => {
    setTooltipOpen(false);
    onClick?.(e);
  };

  const content = (
    <Link
      href={href}
      onClick={handleClick}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "relative flex items-center justify-between h-9 rounded-lg px-3 text-[13.5px] transition-colors duration-fast",
        isActive
          ? "bg-selected text-brand-500 dark:text-brand-400 font-medium"
          : "text-text-secondary hover:bg-sunken hover:text-text-default",
        collapsed && "justify-center px-0"
      )}
    >
      <span className={cn("flex items-center gap-2 min-w-0", collapsed && "justify-center")}>
        {Icon && (
          <Icon
            className={cn("h-[18px] w-[18px] shrink-0", isActive ? "text-primary" : "text-text-muted")}
            strokeWidth={1.75}
            aria-hidden="true"
          />
        )}
        {!collapsed && (
          <span className="truncate" title={label}>
            {label}
          </span>
        )}
      </span>

      {/* Expanded badge pill */}
      {!collapsed && formattedCount && (
        <span
          title={badge.tooltip}
          className={cn(
            "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold leading-none tabular-nums shrink-0",
            badge.tone === "danger" && "bg-danger-bg text-danger border border-danger-border",
            badge.tone === "warning" && "bg-warning-bg text-warning border border-warning-border",
            (!badge.tone || badge.tone === "muted") && "bg-sunken text-text-muted border border-border"
          )}
        >
          {badge.pulse && (
            <span className="h-1.5 w-1.5 rounded-full bg-danger animate-pulse motion-reduce:animate-none" />
          )}
          {formattedCount}
        </span>
      )}

      {/* Rail mode mini dot */}
      {collapsed && formattedCount && (
        <span
          title={badge.tooltip}
          className={cn(
            "absolute right-1.5 top-1.5 h-2 w-2 rounded-full",
            badge.tone === "danger"
              ? "bg-danger"
              : badge.tone === "warning"
              ? "bg-warning"
              : "bg-text-muted"
          )}
        />
      )}
    </Link>
  );

  if (collapsed) {
    return (
      <TooltipProvider delayDuration={120}>
        <Tooltip open={tooltipOpen} onOpenChange={setTooltipOpen}>
          <TooltipTrigger asChild>{content}</TooltipTrigger>
          <TooltipContent side="right" className="flex items-center gap-2 text-xs z-50">
            <span>{label}</span>
            {formattedCount && (
              <span className="font-mono font-semibold text-primary">({formattedCount})</span>
            )}
            {shortcutHint && (
              <span className="text-text-muted font-mono text-[10px]">{shortcutHint}</span>
            )}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return content;
}
