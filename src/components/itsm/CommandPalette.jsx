"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import {
  Search,
  AlertCircle,
  Server,
  User,
  BookOpen,
  Plus,
  LayoutDashboard,
  ListFilter,
} from "lucide-react";
import { useIncidentStore } from "@/store/useIncidentStore";
import { CIS } from "@/data/cis";
import { USERS } from "@/data/users";
import { KNOWLEDGE_ARTICLES } from "@/data/knowledge";
import { PriorityBadge } from "./PriorityBadge";

/**
 * Global Command Palette (⌘K / Ctrl+K) searching incidents, CIs, users, and knowledge.
 */
export function CommandPalette({ open, onOpenChange }) {
  const router = useRouter();
  const incidents = useIncidentStore((s) => s.incidents);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const down = (e) => {
      if ((e.key === "k" && (e.metaKey || e.ctrlKey))) {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [open, onOpenChange]);

  if (!open) return null;

  const navigate = (href) => {
    onOpenChange(false);
    setQuery("");
    router.push(href);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 pt-[12vh] px-4"
      onClick={() => onOpenChange(false)}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-lg border border-border bg-surface text-text shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <Command label="Global Search" shouldFilter>
          <div className="flex items-center border-b border-border px-3">
            <Search className="mr-2 h-4 w-4 text-text-muted shrink-0" />
            <Command.Input
              value={query}
              onValueChange={setQuery}
              placeholder="Search incidents, CIs, users, knowledge articles…"
              className="flex h-11 w-full bg-transparent text-[13px] outline-none placeholder:text-text-muted"
              autoFocus
            />
            <kbd className="rounded border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-text-muted">
              ESC
            </kbd>
          </div>

          <Command.List className="max-h-[360px] overflow-y-auto p-1.5 text-[13px]">
            <Command.Empty className="py-8 text-center text-xs text-text-muted">
              No matching records found.
            </Command.Empty>

            <Command.Group heading="Quick Actions" className="px-1 py-1 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
              <Command.Item
                value="New Incident create"
                onSelect={() => navigate("/incidents/new")}
                className="flex items-center gap-2 rounded-[5px] px-2.5 py-2 text-[13px] text-text aria-selected:bg-surface-3 aria-selected:text-primary cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Create New Incident
              </Command.Item>
              <Command.Item
                value="Operations Dashboard"
                onSelect={() => navigate("/incidents/dashboard")}
                className="flex items-center gap-2 rounded-[5px] px-2.5 py-2 text-[13px] text-text aria-selected:bg-surface-3 aria-selected:text-primary cursor-pointer"
              >
                <LayoutDashboard className="h-3.5 w-3.5" /> Go to Operations Dashboard
              </Command.Item>
              <Command.Item
                value="Incident Queue"
                onSelect={() => navigate("/incidents")}
                className="flex items-center gap-2 rounded-[5px] px-2.5 py-2 text-[13px] text-text aria-selected:bg-surface-3 aria-selected:text-primary cursor-pointer"
              >
                <ListFilter className="h-3.5 w-3.5" /> Go to Incident Queue
              </Command.Item>
            </Command.Group>

            <Command.Group heading="Incidents" className="px-1 py-1 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
              {incidents.slice(0, 20).map((inc) => (
                <Command.Item
                  key={inc.id}
                  value={`${inc.id} ${inc.shortDescription}`}
                  onSelect={() => navigate(`/incidents/${inc.id}`)}
                  className="flex items-center justify-between gap-2 rounded-[5px] px-2.5 py-1.5 text-[13px] text-text aria-selected:bg-surface-3 cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <AlertCircle className="h-3.5 w-3.5 text-text-muted shrink-0" />
                    <span className="font-mono text-xs text-primary shrink-0">{inc.id}</span>
                    <span className="truncate">{inc.shortDescription}</span>
                  </div>
                  <PriorityBadge priority={inc.priority} compact />
                </Command.Item>
              ))}
            </Command.Group>

            <Command.Group heading="Configuration Items (CMDB)" className="px-1 py-1 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
              {CIS.map((ci) => (
                <Command.Item
                  key={ci.id}
                  value={`${ci.name} ${ci.class} ${ci.location}`}
                  onSelect={() => navigate(`/incidents?ci=${ci.id}`)}
                  className="flex items-center justify-between gap-2 rounded-[5px] px-2.5 py-1.5 text-[13px] text-text aria-selected:bg-surface-3 cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Server className="h-3.5 w-3.5 text-text-muted shrink-0" />
                    <span className="font-mono text-xs">{ci.name}</span>
                  </div>
                  <span className="text-[11px] text-text-muted">{ci.class}</span>
                </Command.Item>
              ))}
            </Command.Group>

            <Command.Group heading="Users" className="px-1 py-1 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
              {USERS.slice(0, 12).map((u) => (
                <Command.Item
                  key={u.id}
                  value={`${u.name} ${u.email} ${u.department}`}
                  onSelect={() => navigate(`/incidents?search=${encodeURIComponent(u.name)}`)}
                  className="flex items-center justify-between gap-2 rounded-[5px] px-2.5 py-1.5 text-[13px] text-text aria-selected:bg-surface-3 cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <User className="h-3.5 w-3.5 text-text-muted shrink-0" />
                    <span className="truncate">{u.name}</span>
                  </div>
                  <span className="text-[11px] text-text-muted">{u.department}</span>
                </Command.Item>
              ))}
            </Command.Group>

            <Command.Group heading="Knowledge & Known Errors" className="px-1 py-1 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
              {KNOWLEDGE_ARTICLES.map((kb) => (
                <Command.Item
                  key={kb.id}
                  value={`${kb.id} ${kb.title}`}
                  onSelect={() => navigate(`/incidents/new`)}
                  className="flex items-center gap-2 rounded-[5px] px-2.5 py-1.5 text-[13px] text-text aria-selected:bg-surface-3 cursor-pointer"
                >
                  <BookOpen className="h-3.5 w-3.5 text-text-muted shrink-0" />
                  <span className="font-mono text-xs text-accent shrink-0">{kb.id}</span>
                  <span className="truncate">{kb.title}</span>
                </Command.Item>
              ))}
            </Command.Group>
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
