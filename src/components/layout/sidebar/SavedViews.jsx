"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  ChevronDown,
  ChevronRight,
  MoreHorizontal,
  Pin,
  Plus,
  Trash2,
  Pencil,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/primitives";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/itsm/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useIncidentStore } from "@/store/useIncidentStore";
import { useTicker } from "@/components/providers/TickerProvider";
import { computeSlaStatus } from "@/lib/rules/slaEngine";
import { SYSTEM_VIEW_IDS, formatBadgeCount } from "./nav-config";
import { cn } from "@/utils";

const VIEWS_OPEN_KEY = "zenops-sidebar-views-open-v1";
const PINNED_KEY = "zenops-sidebar-pinned-v1";

function countForView(view, incidents, currentUserId, nowMs) {
  const f = view.filters || {};
  return incidents.filter((inc) => {
    if (f.states?.length && !f.states.includes(inc.state)) return false;
    if (f.priorities?.length && !f.priorities.includes(inc.priority)) return false;
    if (f.assignedToMe && inc.assignedToId !== currentUserId) return false;
    if (f.unassignedOnly && inc.assignedToId) return false;
    if (f.onHoldReason && inc.onHoldReason !== f.onHoldReason) return false;
    if (f.slaStatus?.length) {
      const s = computeSlaStatus(inc.slaResolution, nowMs).status;
      if (!f.slaStatus.includes(s)) return false;
    }
    return true;
  }).length;
}

export function SavedViews({
  collapsed = false,
  activeViewId = "",
  onNavigate,
}) {
  const savedViews = useIncidentStore((s) => s.savedViews);
  const addSavedView = useIncidentStore((s) => s.addSavedView);
  const updateSavedView = useIncidentStore((s) => s.updateSavedView);
  const removeSavedView = useIncidentStore((s) => s.removeSavedView);
  const incidents = useIncidentStore((s) => s.incidents);
  const currentUserId = useIncidentStore((s) => s.currentUserId);
  const pushToast = useIncidentStore((s) => s.pushToast);
  const nowMs = useTicker();

  const [sectionOpen, setSectionOpen] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [newViewName, setNewViewName] = useState("");
  const [pinnedIds, setPinnedIds] = useState([]);
  const [renameTarget, setRenameTarget] = useState(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    try {
      const openVal = window.localStorage.getItem(VIEWS_OPEN_KEY);
      if (openVal === "false") setSectionOpen(false);
      const pinVal = window.localStorage.getItem(PINNED_KEY);
      if (pinVal) setPinnedIds(JSON.parse(pinVal));
    } catch {
      // ignore
    }
  }, []);

  const toggleSection = () => {
    setSectionOpen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(VIEWS_OPEN_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const togglePin = (id) => {
    setPinnedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev];
      try {
        window.localStorage.setItem(PINNED_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const pinnedViews = useMemo(
    () => pinnedIds.map((id) => savedViews.find((v) => v.id === id)).filter(Boolean),
    [pinnedIds, savedViews]
  );

  const visibleViews = showAll ? savedViews : savedViews.slice(0, 5);

  if (collapsed) return null;

  const renderViewRow = (v, isPinnedSection = false) => {
    const isActive = activeViewId === v.id;
    const isSystem = SYSTEM_VIEW_IDS.has(v.id);
    const isPinned = pinnedIds.includes(v.id);
    const count = countForView(v, incidents, currentUserId, nowMs);
    const badgeText = formatBadgeCount(count);

    return (
      <div
        key={`${isPinnedSection ? "pin" : "view"}-${v.id}`}
        className={cn(
          "group relative flex items-center justify-between h-8 rounded-md px-3 text-[13px] transition-colors",
          isActive
            ? "bg-selected text-primary font-medium before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-[3px] before:rounded-r before:bg-primary"
            : "text-text-secondary hover:bg-sunken hover:text-text-default"
        )}
      >
        <Link
          href={`/incidents?view=${v.id}`}
          onClick={onNavigate}
          title={v.name}
          aria-current={isActive ? "page" : undefined}
          className="flex items-center gap-2 min-w-0 flex-1 h-full"
        >
          {isPinnedSection ? (
            <Pin className="h-3.5 w-3.5 shrink-0 text-primary" strokeWidth={1.75} />
          ) : (
            <Bookmark className="h-3.5 w-3.5 shrink-0 text-text-muted" strokeWidth={1.75} />
          )}
          <span className="truncate">{v.name}</span>
        </Link>

        <div className="flex items-center gap-1 shrink-0 ml-1">
          {badgeText && (
            <span className="rounded-full bg-sunken border border-border px-1.5 py-0.2 font-mono text-[10px] text-text-muted tabular-nums group-hover:hidden">
              {badgeText}
            </span>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={`Options for ${v.name}`}
                className="hidden group-hover:inline-flex h-6 w-6 items-center justify-center rounded hover:bg-surface text-text-muted hover:text-text-default cursor-pointer"
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem
                onClick={() => {
                  setRenameTarget(v);
                  setRenameDraft(v.name);
                }}
              >
                <Pencil className="h-3.5 w-3.5" /> Rename
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => togglePin(v.id)}>
                <Pin className="h-3.5 w-3.5" /> {isPinned ? "Unpin from top" : "Pin to top"}
              </DropdownMenuItem>
              {!isSystem && (
                <DropdownMenuItem
                  onClick={() => setDeleteTarget(v)}
                  className="text-danger"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* PINNED Section */}
      {pinnedViews.length > 0 && (
        <div role="group" aria-labelledby="sidebar-sec-pinned" className="pt-4">
          <div
            id="sidebar-sec-pinned"
            className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-text-muted"
          >
            PINNED
          </div>
          <div className="space-y-0.5">
            {pinnedViews.map((v) => renderViewRow(v, true))}
          </div>
        </div>
      )}

      {/* SAVED VIEWS Section */}
      <div role="group" aria-labelledby="sidebar-sec-saved-views" className="pt-4">
        <div className="flex items-center justify-between px-3 pb-1">
          <button
            type="button"
            onClick={toggleSection}
            aria-expanded={sectionOpen}
            id="sidebar-sec-saved-views"
            className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-text-muted hover:text-text-default cursor-pointer"
          >
            {sectionOpen ? (
              <ChevronDown className="h-3 w-3" />
            ) : (
              <ChevronRight className="h-3 w-3" />
            )}
            <span>SAVED VIEWS</span>
          </button>

          <Popover open={addOpen} onOpenChange={setAddOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label="Save current filters as view"
                title="Save current filters as view"
                className="rounded p-0.5 text-text-muted hover:bg-sunken hover:text-text-default cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-60 p-3 text-xs space-y-2">
              <div className="font-semibold text-text-default">Save view</div>
              <Input
                value={newViewName}
                onChange={(e) => setNewViewName(e.target.value)}
                placeholder="View name…"
                className="h-7 text-xs"
                autoFocus
              />
              <div className="flex justify-end gap-1.5">
                <Button size="xs" variant="ghost" onClick={() => setAddOpen(false)}>
                  Cancel
                </Button>
                <Button
                  size="xs"
                  variant="primary"
                  disabled={!newViewName.trim()}
                  onClick={() => {
                    addSavedView({
                      name: newViewName.trim(),
                      filters: { states: ["New", "Assigned", "In Progress", "On Hold", "Reopened"] },
                      scope: "personal",
                    });
                    pushToast({ title: `Saved view "${newViewName.trim()}"`, variant: "success" });
                    setNewViewName("");
                    setAddOpen(false);
                  }}
                >
                  Save
                </Button>
              </div>
            </PopoverContent>
          </Popover>
        </div>

        {sectionOpen && (
          <div className="space-y-0.5">
            {visibleViews.map((v) => renderViewRow(v, false))}
            {savedViews.length > 5 && (
              <button
                type="button"
                onClick={() => setShowAll(!showAll)}
                className="w-full text-left px-3 py-1 text-[12px] text-primary hover:underline cursor-pointer"
              >
                {showAll ? "Show less" : `Show all (${savedViews.length})`}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Rename Modal */}
      <Dialog open={Boolean(renameTarget)} onOpenChange={(o) => !o && setRenameTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Rename Saved View</DialogTitle>
          </DialogHeader>
          <Input value={renameDraft} onChange={(e) => setRenameDraft(e.target.value)} autoFocus />
          <DialogFooter>
            <Button variant="secondary" onClick={() => setRenameTarget(null)}>Cancel</Button>
            <Button
              variant="primary"
              disabled={!renameDraft.trim()}
              onClick={() => {
                if (renameTarget) {
                  updateSavedView(renameTarget.id, { name: renameDraft.trim() });
                  pushToast({ title: "Saved view renamed", variant: "success" });
                }
                setRenameTarget(null);
              }}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={`Delete "${deleteTarget?.name}"?`}
        description="This saved view will be removed from your sidebar."
        confirmLabel="Delete"
        variant="danger"
        onConfirm={() => {
          if (deleteTarget) {
            removeSavedView(deleteTarget.id);
            pushToast({ title: `Deleted "${deleteTarget.name}"`, variant: "success" });
          }
          setDeleteTarget(null);
        }}
      />
    </>
  );
}
