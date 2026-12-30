"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  AlertCircle,
  Server,
  User,
  BookOpen,
  Plus,
  LayoutDashboard,
  ListFilter,
  Flame,
  Clock,
  History,
} from "lucide-react";
import { Command } from "cmdk";
import { useIncidentStore } from "@/store/useIncidentStore";
import { isOwnIncident, isRequesterRole } from "@/lib/rules/rbacRules";
import { useCmdbData } from "@/components/providers/CmdbDataProvider";
import { getKnowledgeArticles, getUsers } from "@/services/incident-service";

const USERS = getUsers();
const KNOWLEDGE_ARTICLES = getKnowledgeArticles();
import { PriorityBadge } from "./PriorityBadge";

/**
 * Global Command Palette (⌘K / Ctrl+K) with Recent Items, Action Verbs, and grouped results.
 */
export function CommandPalette({ open, onOpenChange }) {
  const router = useRouter();
  const { status: cmdbStatus, cis: liveCis } = useCmdbData();
  const incidents = useIncidentStore((s) => s.incidents);
  const currentRole = useIncidentStore((s) => s.currentRole);
  const currentUserId = useIncidentStore((s) => s.currentUserId);
  const isRequester = isRequesterRole(currentRole);
  const recentIds = useIncidentStore((s) => s.recentIncidentIds || []);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const down = (e) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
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

  const visibleIncidents = isRequester
    ? incidents.filter((i) => isOwnIncident(i, currentUserId))
    : incidents;

  const recentIncidents = recentIds
    .map((id) => visibleIncidents.find((i) => i.id === id))
    .filter(Boolean)
    .slice(0, 4);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 pt-[12vh] px-4"
      onClick={() => onOpenChange(false)}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-xl border border-border bg-surface text-text shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <Command label="Global Search" shouldFilter>
          <div className="flex items-center border-b border-border px-3">
            <Search className="mr-2 h-4 w-4 text-text-muted shrink-0" strokeWidth={1.5} />
            <Command.Input
              value={query}
              onValueChange={setQuery}
              placeholder="Search incidents, CIs, people, knowledge, or type an action…"
              className="flex h-11 w-full bg-transparent text-[13px] outline-none placeholder:text-text-muted"
              autoFocus
            />
            <kbd className="rounded border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-meta text-text-muted">
              ESC
            </kbd>
          </div>

          <Command.List className="max-h-[380px] overflow-y-auto p-1.5 text-[13px]">
            <Command.Empty className="py-8 text-center text-secondary text-text-muted">
              No matching records found. Try searching by ID (e.g., INC-000100) or CI name.
            </Command.Empty>

            {recentIncidents.length > 0 && !query && (
              <Command.Group heading="Recent Incidents" className="px-1 py-1 text-meta font-semibold uppercase tracking-wider text-text-muted">
                {recentIncidents.map((inc) => (
                  <Command.Item
                    key={`recent-${inc.id}`}
                    value={`recent ${inc.id} ${inc.shortDescription}`}
                    onSelect={() => navigate(`/incidents/${inc.id}`)}
                    className="flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-[13px] text-text aria-selected:bg-surface-3 cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <History className="h-3.5 w-3.5 text-text-muted shrink-0" strokeWidth={1.5} />
                      <span className="font-mono text-secondary text-primary shrink-0">{inc.id}</span>
                      <span className="truncate">{inc.shortDescription}</span>
                    </div>
                    <PriorityBadge priority={inc.priority} compact />
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            <Command.Group heading="Actions" className="px-1 py-1 text-meta font-semibold uppercase tracking-wider text-text-muted">
              <Command.Item
                value={isRequester ? "Report an issue portal action" : "Create New Incident action"}
                onSelect={() => navigate(isRequester ? "/portal/incidents/new" : "/incidents/new")}
                className="flex items-center gap-2 rounded-md px-2.5 py-2 text-[13px] text-text aria-selected:bg-surface-3 aria-selected:text-primary cursor-pointer"
              >
                <Plus className="h-4 w-4" strokeWidth={1.5} /> {isRequester ? "Report an Issue" : "Create New Incident"}
              </Command.Item>
              <Command.Item
                value="View My Open Incidents assign to me"
                onSelect={() => navigate("/incidents?view=view-my-open")}
                className="flex items-center gap-2 rounded-md px-2.5 py-2 text-[13px] text-text aria-selected:bg-surface-3 aria-selected:text-primary cursor-pointer"
              >
                <ListFilter className="h-4 w-4" strokeWidth={1.5} /> {isRequester ? "My Incidents" : "Open My Work Queue"}
              </Command.Item>
              {!isRequester && (
                <>
                  <Command.Item
                    value="Go to Operations Dashboard"
                    onSelect={() => navigate("/incidents/dashboard")}
                    className="flex items-center gap-2 rounded-md px-2.5 py-2 text-[13px] text-text aria-selected:bg-surface-3 aria-selected:text-primary cursor-pointer"
                  >
                    <LayoutDashboard className="h-4 w-4" strokeWidth={1.5} /> Go to Operations Dashboard
                  </Command.Item>
                  <Command.Item
                    value="Open Major Incident Command"
                    onSelect={() => navigate("/incidents/major")}
                    className="flex items-center gap-2 rounded-md px-2.5 py-2 text-[13px] text-text aria-selected:bg-surface-3 aria-selected:text-primary cursor-pointer"
                  >
                    <Flame className="h-4 w-4 text-danger" strokeWidth={1.5} /> Open Major Incident Command
                  </Command.Item>
                  <Command.Item
                    value="Open SLA Monitor"
                    onSelect={() => navigate("/incidents/sla")}
                    className="flex items-center gap-2 rounded-md px-2.5 py-2 text-[13px] text-text aria-selected:bg-surface-3 aria-selected:text-primary cursor-pointer"
                  >
                    <Clock className="h-4 w-4" strokeWidth={1.5} /> Open SLA Monitor
                  </Command.Item>
                </>
              )}
            </Command.Group>

            <Command.Group heading="Incidents" className="px-1 py-1 text-meta font-semibold uppercase tracking-wider text-text-muted">
              {visibleIncidents.slice(0, 20).map((inc) => (
                <Command.Item
                  key={inc.id}
                  value={`${inc.id} ${inc.shortDescription}`}
                  onSelect={() => navigate(`/incidents/${inc.id}`)}
                  className="flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-[13px] text-text aria-selected:bg-surface-3 cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <AlertCircle className="h-3.5 w-3.5 text-text-muted shrink-0" strokeWidth={1.5} />
                    <span className="font-mono text-secondary text-primary shrink-0">{inc.id}</span>
                    <span className="truncate">{inc.shortDescription}</span>
                  </div>
                  <PriorityBadge priority={inc.priority} compact />
                </Command.Item>
              ))}
            </Command.Group>

            {!isRequester && (
              <>
            <Command.Group heading="CIs (CMDB)" className="px-1 py-1 text-meta font-semibold uppercase tracking-wider text-text-muted">
              {cmdbStatus === "missing" ? (
                <div className="px-2.5 py-2 text-xs text-text-muted">
                  Open CMDB first to load CIs
                </div>
              ) : (
                liveCis.map((ci) => (
                  <Command.Item
                    key={ci.id}
                    value={`${ci.name} ${ci.class} ${ci.location}`}
                    onSelect={() => navigate(`/incidents?ci=${ci.id}`)}
                    className="flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-[13px] text-text aria-selected:bg-surface-3 cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Server className="h-3.5 w-3.5 text-text-muted shrink-0" strokeWidth={1.5} />
                      <span className="font-mono text-secondary">{ci.name}</span>
                    </div>
                    <span className="text-meta text-text-muted">{ci.class}</span>
                  </Command.Item>
                ))
              )}
            </Command.Group>

            <Command.Group heading="People" className="px-1 py-1 text-meta font-semibold uppercase tracking-wider text-text-muted">
              {USERS.slice(0, 12).map((u) => (
                <Command.Item
                  key={u.id}
                  value={`${u.name} ${u.email} ${u.department}`}
                  onSelect={() => navigate(`/incidents?search=${encodeURIComponent(u.name)}`)}
                  className="flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-[13px] text-text aria-selected:bg-surface-3 cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <User className="h-3.5 w-3.5 text-text-muted shrink-0" strokeWidth={1.5} />
                    <span className="truncate">{u.name}</span>
                  </div>
                  <span className="text-meta text-text-muted">{u.department}</span>
                </Command.Item>
              ))}
            </Command.Group>
              </>
            )}

            <Command.Group heading="Knowledge" className="px-1 py-1 text-meta font-semibold uppercase tracking-wider text-text-muted">
              {KNOWLEDGE_ARTICLES.map((kb) => (
                <Command.Item
                  key={kb.id}
                  value={`${kb.id} ${kb.title}`}
                  onSelect={() => navigate(`/incidents/new`)}
                  className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[13px] text-text aria-selected:bg-surface-3 cursor-pointer"
                >
                  <BookOpen className="h-3.5 w-3.5 text-text-muted shrink-0" strokeWidth={1.5} />
                  <span className="font-mono text-secondary text-accent shrink-0">{kb.id}</span>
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
