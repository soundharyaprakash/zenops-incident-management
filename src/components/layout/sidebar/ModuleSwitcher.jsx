"use client";

import React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  ChevronDown,
  Database,
  GitPullRequest,
  Inbox,
  Wrench,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/primitives";
import { cn } from "@/utils";

const MODULES = [
  { id: "incident", label: "Incident Management", icon: AlertCircle, live: true, href: "/incidents" },
  { id: "problem", label: "Problem", icon: Wrench, live: false },
  { id: "change", label: "Change", icon: GitPullRequest, live: false },
  { id: "request", label: "Service Request", icon: Inbox, live: false },
  { id: "cmdb", label: "CMDB", icon: Database, live: true, href: "/cis", crossZone: true },
];

export function ModuleSwitcher({ collapsed = false }) {
  const router = useRouter();

  const trigger = (
    <button
      type="button"
      aria-label="Switch ZenOps module"
      className={cn(
        "flex w-full items-center justify-between rounded-md border border-border bg-sunken px-2.5 h-9 text-xs font-medium text-text-default hover:border-border-strong cursor-pointer transition-colors",
        collapsed && "justify-center px-0"
      )}
    >
      <span className="flex items-center gap-2 min-w-0">
        <AlertCircle className="h-[18px] w-[18px] text-primary shrink-0" strokeWidth={1.75} />
        {!collapsed && <span className="truncate">Incident Management</span>}
      </span>
      {!collapsed && <ChevronDown className="h-3.5 w-3.5 text-text-muted shrink-0" />}
    </button>
  );

  return (
    <DropdownMenu>
      {collapsed ? (
        <TooltipProvider delayDuration={150}>
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent side="right">Module: Incident Management</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      ) : (
        <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      )}
      <DropdownMenuContent align="start" className="w-60">
        <DropdownMenuLabel>ZenOps Modules</DropdownMenuLabel>
        {MODULES.map((m) => {
          const Icon = m.icon;
          const isCurrent = m.id === "incident";
          if (m.crossZone && m.href) {
            return (
              <DropdownMenuItem key={m.id} asChild className="justify-between">
                <a href={m.href}>
                  <span className="flex items-center gap-2">
                    <Icon className="h-4 w-4 text-text-muted" strokeWidth={1.75} />
                    <span>{m.label}</span>
                  </span>
                </a>
              </DropdownMenuItem>
            );
          }
          return (
            <DropdownMenuItem
              key={m.id}
              disabled={!m.live}
              onClick={() => m.href && router.push(m.href)}
              className="justify-between"
            >
              <span className="flex items-center gap-2">
                <Icon className="h-4 w-4 text-text-muted" strokeWidth={1.75} />
                <span>{m.label}</span>
              </span>
              {isCurrent ? (
                <Check className="h-3.5 w-3.5 text-primary" />
              ) : !m.live ? (
                <span className="rounded bg-sunken border border-border px-1.5 py-0.5 text-[10px] text-text-muted">
                  Coming soon
                </span>
              ) : null}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
