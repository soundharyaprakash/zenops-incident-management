"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  Eye,
  Flame,
  GitBranch,
  Kanban,
  MoreHorizontal,
  Pin,
  Plus,
  Rows3,
  Table2,
  UserPlus,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/itsm/PageHeader";
import { DataTable } from "@/components/itsm/DataTable";
import { FilterBar } from "@/components/itsm/FilterBar";
import { PriorityBadge } from "@/components/itsm/PriorityBadge";
import { StateBadge } from "@/components/itsm/StateBadge";
import { SlaTimer } from "@/components/itsm/SlaTimer";
import { RecordId } from "@/components/itsm/RecordId";
import { UserChip } from "@/components/itsm/UserChip";
import { CiChip } from "@/components/itsm/CiChip";
import { TableSkeleton } from "@/components/itsm/Skeletons";
import { ConfirmDialog } from "@/components/itsm/ConfirmDialog";
import { ScopeEmptyState } from "@/components/itsm/ScopeEmptyState";
import { IncidentMobileCard, MobileCardListSkeleton } from "@/components/itsm/IncidentMobileCard";
import { Button } from "@/components/ui/button";
import { Checkbox, Popover, PopoverContent, PopoverTrigger } from "@/components/ui/primitives";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { useIncidentStore } from "@/store/useIncidentStore";
import { listIncidents, updateIncident, transitionIncident, addJournalEntry } from "@/services/incident-service";
import { USER_MAP } from "@/data/users";
import { GROUP_MAP, GROUPS } from "@/data/groups";
import { SERVICE_MAP } from "@/data/services";
import { CI_MAP } from "@/data/cis";
import { computeSlaStatus } from "@/lib/rules/slaEngine";
import { formatRelativeTime, cn } from "@/utils";
import { useTimezone } from "@/components/providers/TimezoneProvider";
import { useLocationFilter } from "@/components/providers/LocationProvider";
import { filterByGlobalScope } from "@/lib/location/locations";
import { useTicker } from "@/components/providers/TickerProvider";

function IncidentQueueContent() {
  const { formatDateTime, formatDateKey, timezone } = useTimezone();
  const { selectedLocationIds, selectedEnvironment, isScopeActive, resetScope, locationTree } = useLocationFilter();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nowMs = useTicker();
  const searchInputRef = useRef(null);

  const density = useIncidentStore((s) => s.density);
  const setDensity = useIncidentStore((s) => s.setDensity);
  const savedViews = useIncidentStore((s) => s.savedViews);
  const addSavedView = useIncidentStore((s) => s.addSavedView);
  const updateSavedView = useIncidentStore((s) => s.updateSavedView);
  const setDefaultSavedView = useIncidentStore((s) => s.setDefaultSavedView);
  const currentUserId = useIncidentStore((s) => s.currentUserId);
  const pushToast = useIncidentStore((s) => s.pushToast);
  const storeIncidents = useIncidentStore((s) => s.incidents);

  const [loading, setLoading] = useState(true);
  const [mobileLimit, setMobileLimit] = useState(20);
  const [mobileSelectionMode, setMobileSelectionMode] = useState(false);
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [filters, setFilters] = useState({});
  const [activeViewId, setActiveViewId] = useState("view-all");
  const [viewDirty, setViewDirty] = useState(false);
  const [rowSelection, setRowSelection] = useState({});
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const [peekIndex, setPeekIndex] = useState(-1);
  const [columnVisibility, setColumnVisibility] = useState({
    channel: false,
    category: false,
    location: false,
    reopenCount: false,
    usersAffected: false,
  });

  // Bulk & view dialogs
  const [bulkPriorityModal, setBulkPriorityModal] = useState(false);
  const [bulkPriorityVal, setBulkPriorityVal] = useState(2);
  const [bulkPriorityReason, setBulkPriorityReason] = useState("");
  const [bulkCommentModal, setBulkCommentModal] = useState(false);
  const [bulkCommentText, setBulkCommentText] = useState("");
  const [bulkResolveConfirm, setBulkResolveConfirm] = useState(false);
  const [renameViewModal, setRenameViewModal] = useState(false);
  const [renameDraft, setRenameDraft] = useState("");

  // Sync URL ?view= or ?ci= or ?search=
  useEffect(() => {
    const viewId = searchParams.get("view");
    const ci = searchParams.get("ci");
    const search = searchParams.get("search");
    if (viewId) {
      const found = savedViews.find((v) => v.id === viewId);
      if (found) {
        setActiveViewId(found.id);
        setFilters({ ...found.filters });
        setViewDirty(false);
        return;
      }
    }
    if (ci || search) {
      setActiveViewId("");
      setFilters({
        ...(ci ? { ciIds: [ci] } : {}),
        ...(search ? { search } : {}),
      });
      setViewDirty(false);
    }
  }, [searchParams, savedViews]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listIncidents({ filters, pageSize: 200 });
      const scoped = filterByGlobalScope(
        res.items,
        selectedLocationIds,
        locationTree.descendantsById,
        selectedEnvironment
      );
      setItems(scoped);
      setTotal(scoped.length);
    } finally {
      setLoading(false);
    }
  }, [filters, selectedLocationIds, selectedEnvironment, locationTree.descendantsById]);

  useEffect(() => {
    loadData();
  }, [loadData, storeIncidents]);

  // Restore scroll position when returning from an incident on mobile
  useEffect(() => {
    if (loading || typeof window === "undefined") return;
    try {
      const saved = window.sessionStorage.getItem("zenops-queue-scroll-y");
      if (saved) {
        const y = Number(saved);
        if (Number.isFinite(y) && y > 0) {
          requestAnimationFrame(() => window.scrollTo(0, y));
        }
        window.sessionStorage.removeItem("zenops-queue-scroll-y");
      }
    } catch {
      // ignore
    }
  }, [loading]);

  // Keyboard shortcuts: j/k move, Enter open, x select, a assign to me, c new, / search, Esc close peek
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape" && peekIndex >= 0) {
        setPeekIndex(-1);
        return;
      }
      const tag = e.target?.tagName?.toLowerCase();
      if (["input", "textarea", "select"].includes(tag)) return;

      if (e.key === "/") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "c") {
        e.preventDefault();
        router.push("/incidents/new");
      } else if (e.key === "j") {
        e.preventDefault();
        setFocusedIndex((idx) => Math.min(items.length - 1, idx + 1));
      } else if (e.key === "k") {
        e.preventDefault();
        setFocusedIndex((idx) => Math.max(0, idx - 1));
      } else if (e.key === "Enter" && focusedIndex >= 0 && items[focusedIndex]) {
        e.preventDefault();
        router.push(`/incidents/${items[focusedIndex].id}`);
      } else if (e.key === "x" && focusedIndex >= 0 && items[focusedIndex]) {
        e.preventDefault();
        const id = items[focusedIndex].id;
        setRowSelection((prev) => ({ ...prev, [id]: !prev[id] }));
      } else if (e.key === "a" && focusedIndex >= 0 && items[focusedIndex]) {
        e.preventDefault();
        const inc = items[focusedIndex];
        const prevAssignee = inc.assignedToId;
        const prevState = inc.state;
        updateIncident(inc.id, {
          assignedToId: currentUserId,
          state: inc.state === "New" ? "Assigned" : inc.state,
        }).then(() => {
          pushToast({
            title: `Assigned ${inc.id} to you`,
            variant: "success",
            onUndo: () => updateIncident(inc.id, { assignedToId: prevAssignee, state: prevState }),
          });
        });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [items, focusedIndex, peekIndex, router, currentUserId, pushToast]);

  const selectedIds = useMemo(
    () => Object.keys(rowSelection).filter((k) => rowSelection[k]),
    [rowSelection]
  );

  const peekIncident = peekIndex >= 0 ? items[peekIndex] || null : null;
  const activeView = savedViews.find((v) => v.id === activeViewId);

  const handleExportCsv = () => {
    const headers = ["ID", "Priority", "Short Description", "State", "Service", "Group", "Assigned To", "Opened"];
    const rows = items.map((i) => [
      i.id,
      `P${i.priority}`,
      `"${i.shortDescription.replace(/"/g, '""')}"`,
      i.state,
      SERVICE_MAP[i.businessServiceId]?.name || "",
      GROUP_MAP[i.assignmentGroupId]?.name || "",
      USER_MAP[i.assignedToId]?.name || "Unassigned",
      i.openedAt,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `zenops-incidents-${formatDateKey(new Date(), timezone)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ title: `Exported ${items.length} incidents to CSV`, variant: "success" });
  };

  const handleBulkAssignMe = async () => {
    const snapshots = selectedIds.map((id) => {
      const inc = items.find((i) => i.id === id);
      return { id, prevAssignee: inc?.assignedToId || null, version: inc?.version };
    });
    let conflicts = 0;
    for (const s of snapshots) {
      try {
        await updateIncident(s.id, { assignedToId: currentUserId }, { expectedVersion: s.version });
      } catch (err) {
        if (err.code === "VERSION_CONFLICT") conflicts++;
      }
    }
    setRowSelection({});
    pushToast({
      title: conflicts
        ? `Assigned ${selectedIds.length - conflicts} (${conflicts} version conflict)`
        : `Assigned ${selectedIds.length} incidents to you`,
      variant: conflicts ? "warning" : "success",
      onUndo: async () => {
        for (const s of snapshots) {
          await updateIncident(s.id, { assignedToId: s.prevAssignee }).catch(() => {});
        }
      },
    });
  };

  const handleBulkGroup = async (groupId) => {
    const snapshots = selectedIds.map((id) => {
      const inc = items.find((i) => i.id === id);
      return { id, prevGroup: inc?.assignmentGroupId, prevAssignee: inc?.assignedToId || null, version: inc?.version };
    });
    let conflicts = 0;
    for (const s of snapshots) {
      try {
        await updateIncident(s.id, { assignmentGroupId: groupId, assignedToId: null }, { expectedVersion: s.version });
      } catch (err) {
        if (err.code === "VERSION_CONFLICT") conflicts++;
      }
    }
    setRowSelection({});
    pushToast({
      title: conflicts
        ? `Reassigned ${selectedIds.length - conflicts} (${conflicts} version conflict)`
        : `Reassigned ${selectedIds.length} incidents to ${GROUP_MAP[groupId]?.name}`,
      variant: conflicts ? "warning" : "success",
      onUndo: async () => {
        for (const s of snapshots) {
          await updateIncident(s.id, { assignmentGroupId: s.prevGroup, assignedToId: s.prevAssignee }).catch(() => {});
        }
      },
    });
  };

  const handleBulkResolve = async () => {
    let conflicts = 0;
    for (const id of selectedIds) {
      const inc = items.find((i) => i.id === id);
      await transitionIncident(id, "Resolved", {
        resolutionCode: "Fixed",
        resolutionNotes: "Bulk resolved by operator.",
        expectedVersion: inc?.version,
      }).catch((err) => {
        if (err.code === "VERSION_CONFLICT") conflicts++;
      });
    }
    setBulkResolveConfirm(false);
    setRowSelection({});
    pushToast({
      title: conflicts
        ? `Resolved ${selectedIds.length - conflicts} (${conflicts} version conflict)`
        : `Resolved ${selectedIds.length} incidents`,
      variant: conflicts ? "warning" : "success",
    });
  };

  const columns = useMemo(
    () => [
      {
        id: "select",
        size: 36,
        enableSorting: false,
        enableResizing: false,
        header: ({ table }) => (
          <Checkbox
            checked={table.getIsAllRowsSelected()}
            onCheckedChange={(v) => table.toggleAllRowsSelected(Boolean(v))}
            aria-label="Select all"
          />
        ),
        cell: ({ row }) => (
          <div onClick={(e) => e.stopPropagation()}>
            <Checkbox
              checked={row.getIsSelected()}
              onCheckedChange={(v) => row.toggleSelected(Boolean(v))}
              aria-label={`Select ${row.original.id}`}
            />
          </div>
        ),
      },
      {
        accessorKey: "priority",
        header: "Priority",
        size: 112,
        cell: ({ row }) => (
          <div className="pr-1">
            <PriorityBadge priority={row.original.priority} compact />
          </div>
        ),
      },
      {
        accessorKey: "id",
        header: "ID",
        size: 148,
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <RecordId id={row.original.id} />
            {row.original.isMajor && (
              <span title="Major Incident" className="text-danger">
                <Flame className="h-3.5 w-3.5" strokeWidth={1.5} />
              </span>
            )}
            {(row.original.parentId || row.original.childCount > 0) && (
              <span
                title={
                  row.original.childCount > 0
                    ? `Parent of ${row.original.childCount} children`
                    : `Child of ${row.original.parentId}`
                }
                className="inline-flex items-center gap-0.5 text-meta font-mono text-text-muted tabular-nums"
              >
                <GitBranch className="h-3 w-3" strokeWidth={1.5} />
                {row.original.childCount > 0 && row.original.childCount}
              </span>
            )}
          </div>
        ),
      },
      {
        accessorKey: "shortDescription",
        header: "Short description",
        size: 360,
        cell: ({ row }) => {
          const inc = row.original;
          const caller = USER_MAP[inc.callerId];
          const ci = CI_MAP[inc.ciId];
          const slaInfo = computeSlaStatus(inc.slaResolution, nowMs);
          return (
            <div className="min-w-0 max-w-[360px]" title={inc.shortDescription}>
              <div className="flex items-center gap-1.5">
                {(slaInfo.isAtRisk || slaInfo.isBreached) && (
                  <span
                    className={cn(
                      "h-2 w-2 rounded-full shrink-0",
                      slaInfo.isBreached ? "bg-danger" : "bg-warning"
                    )}
                    title={slaInfo.isBreached ? "SLA Breached" : "SLA At Risk"}
                  />
                )}
                <span className="truncate font-medium text-text">
                  {inc.shortDescription}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-secondary text-text-muted truncate mt-0.5">
                <span>{caller?.name || "Unknown"}</span>
                {caller?.isVip && <span className="text-warning font-semibold text-meta">VIP</span>}
                {ci && (
                  <>
                    <span>·</span>
                    <span className="font-mono text-meta">{ci.name}</span>
                  </>
                )}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "state",
        header: "State",
        size: 115,
        cell: ({ row }) => <StateBadge state={row.original.state} variant="dot" />,
      },
      {
        accessorKey: "businessServiceId",
        header: "Business service",
        size: 150,
        cell: ({ row }) => (
          <span className="text-secondary text-text truncate block max-w-[140px]">
            {SERVICE_MAP[row.original.businessServiceId]?.name || "—"}
          </span>
        ),
      },
      {
        accessorKey: "assignmentGroupId",
        header: "Assignment group",
        size: 140,
        cell: ({ row }) => (
          <span className="text-secondary text-text-muted truncate block max-w-[130px]">
            {GROUP_MAP[row.original.assignmentGroupId]?.name || "—"}
          </span>
        ),
      },
      {
        accessorKey: "assignedToId",
        header: "Assigned to",
        size: 155,
        cell: ({ row }) => <UserChip userId={row.original.assignedToId} compact />,
      },
      {
        id: "sla",
        header: "SLA",
        size: 150,
        enableSorting: false,
        cell: ({ row }) => <SlaTimer sla={row.original.slaResolution} compact />,
      },
      {
        accessorKey: "updatedAt",
        header: "Updated",
        size: 100,
        cell: ({ row }) => (
          <span
            title={formatDateTime(row.original.updatedAt, { includeAbbreviation: true })}
            className="text-secondary text-text-muted tabular-nums"
          >
            {formatRelativeTime(row.original.updatedAt)}
          </span>
        ),
      },
      // Optional columns
      {
        accessorKey: "channel",
        header: "Channel",
        size: 110,
        cell: ({ row }) => <span className="text-secondary text-text-muted">{row.original.channel}</span>,
      },
      {
        accessorKey: "category",
        header: "Category",
        size: 130,
        cell: ({ row }) => (
          <span className="text-secondary text-text-muted">
            {row.original.category} › {row.original.subcategory}
          </span>
        ),
      },
      {
        id: "location",
        header: "Location",
        size: 110,
        cell: ({ row }) => (
          <span className="text-secondary text-text-muted">
            {USER_MAP[row.original.callerId]?.location || "—"}
          </span>
        ),
      },
      {
        accessorKey: "reopenCount",
        header: () => <span className="block text-right">Reopens</span>,
        size: 80,
        cell: ({ row }) => (
          <span className="block text-right text-secondary font-mono tabular-nums">
            {row.original.reopenCount || 0}
          </span>
        ),
      },
      {
        accessorKey: "usersAffected",
        header: () => <span className="block text-right">Users</span>,
        size: 80,
        cell: ({ row }) => (
          <span className="block text-right text-secondary font-mono tabular-nums">
            {row.original.usersAffected || 1}
          </span>
        ),
      },
      {
        id: "actions",
        header: "",
        size: 64,
        enableSorting: false,
        enableResizing: false,
        cell: ({ row }) => (
          <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
            <Button
              size="icon-sm"
              variant="ghost"
              title="Quick peek"
              onClick={() => setPeekIndex(row.index)}
            >
              <Eye className="h-3.5 w-3.5 text-text-muted" strokeWidth={1.5} />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon-sm" variant="ghost" aria-label="Row actions">
                  <MoreHorizontal className="h-3.5 w-3.5" strokeWidth={1.5} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => router.push(`/incidents/${row.original.id}`)}>
                  Open workspace
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    const prev = row.original.assignedToId;
                    updateIncident(row.original.id, {
                      assignedToId: currentUserId,
                      state: row.original.state === "New" ? "Assigned" : row.original.state,
                    }).then(() =>
                      pushToast({
                        title: `Assigned ${row.original.id} to you`,
                        variant: "success",
                        onUndo: () => updateIncident(row.original.id, { assignedToId: prev }),
                      })
                    );
                  }}
                >
                  Assign to me
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ),
      },
    ],
    [nowMs, router, currentUserId, pushToast, formatDateTime]
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title={activeView ? activeView.name : "All incidents"}
        count={total}
        description={`${items.filter((i) => !["Resolved", "Closed", "Cancelled"].includes(i.state)).length} open of ${total} shown · Press / to search, j/k to navigate, x to select.`}
        actions={
          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Saved View Menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="secondary">
                  <span>{activeView ? activeView.name : "Custom filter"}</span>
                  {viewDirty && <span className="h-1.5 w-1.5 rounded-full bg-warning" title="Unsaved changes" />}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel>Shared Views</DropdownMenuLabel>
                {savedViews.filter((v) => v.scope !== "personal").map((v) => (
                  <DropdownMenuItem
                    key={v.id}
                    onClick={() => {
                      setActiveViewId(v.id);
                      setFilters({ ...v.filters });
                      setViewDirty(false);
                    }}
                  >
                    <span className="flex-1 truncate">{v.name}</span>
                    {v.pinned && <Pin className="h-3 w-3 text-primary" />}
                    {v.id === activeViewId && <span className="text-primary">✓</span>}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuLabel>Personal Views</DropdownMenuLabel>
                {savedViews.filter((v) => v.scope === "personal").length === 0 ? (
                  <div className="px-2 py-1.5 text-meta text-text-muted">No personal views yet</div>
                ) : (
                  savedViews.filter((v) => v.scope === "personal").map((v) => (
                    <DropdownMenuItem
                      key={v.id}
                      onClick={() => {
                        setActiveViewId(v.id);
                        setFilters({ ...v.filters });
                        setViewDirty(false);
                      }}
                    >
                      <span className="flex-1 truncate">{v.name}</span>
                      {v.id === activeViewId && <span className="text-primary">✓</span>}
                    </DropdownMenuItem>
                  ))
                )}
                {activeView && (
                  <>
                    <DropdownMenuSeparator />
                    {viewDirty && (
                      <DropdownMenuItem
                        onClick={() => {
                          updateSavedView(activeView.id, { filters });
                          setViewDirty(false);
                          pushToast({ title: `Updated "${activeView.name}"`, variant: "success" });
                        }}
                      >
                        Update &ldquo;{activeView.name}&rdquo;
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem
                      onClick={() => {
                        updateSavedView(activeView.id, { pinned: !activeView.pinned });
                      }}
                    >
                      {activeView.pinned ? "Unpin view" : "Pin view"}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => {
                        setRenameDraft(activeView.name);
                        setRenameViewModal(true);
                      }}
                    >
                      Rename view
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => {
                        setDefaultSavedView(activeView.id);
                        pushToast({ title: `Set "${activeView.name}" as default`, variant: "success" });
                      }}
                    >
                      Set as default
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Table / Board Toggle */}
            <div className="inline-flex rounded-md border border-border bg-surface p-0.5">
              <span className="inline-flex items-center gap-1 rounded-[4px] bg-surface-3 px-2 py-1 text-secondary font-medium text-primary">
                <Table2 className="h-3.5 w-3.5" strokeWidth={1.5} /> Table
              </span>
              <Link
                href="/incidents/board"
                className="inline-flex items-center gap-1 rounded-[4px] px-2 py-1 text-secondary text-text-muted hover:text-text"
              >
                <Kanban className="h-3.5 w-3.5" strokeWidth={1.5} /> Board
              </Link>
            </div>

            {/* Density Toggle */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="secondary">
                  <Rows3 className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Density
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Row Density</DropdownMenuLabel>
                {[
                  { id: "compact", label: "Compact (28px)" },
                  { id: "default", label: "Default (32px)" },
                  { id: "comfortable", label: "Comfortable (40px)" },
                ].map((d) => (
                  <DropdownMenuItem key={d.id} onClick={() => setDensity(d.id)}>
                    <span className="flex-1">{d.label}</span>
                    {density === d.id && <span className="text-primary">✓</span>}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Column Chooser */}
            <Popover>
              <PopoverTrigger asChild>
                <Button size="sm" variant="secondary">
                  <Columns3 className="h-3.5 w-3.5" strokeWidth={1.5} /> Columns
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-52 p-2.5 text-xs space-y-1.5">
                <div className="font-semibold text-text-muted uppercase text-meta tracking-wider">
                  Optional Columns
                </div>
                {[
                  { id: "channel", label: "Channel" },
                  { id: "category", label: "Category" },
                  { id: "location", label: "Location" },
                  { id: "reopenCount", label: "Reopen count" },
                  { id: "usersAffected", label: "Users affected" },
                ].map((col) => (
                  <label key={col.id} className="flex items-center gap-2 py-0.5 cursor-pointer">
                    <Checkbox
                      checked={Boolean(columnVisibility[col.id])}
                      onCheckedChange={(v) =>
                        setColumnVisibility((prev) => ({ ...prev, [col.id]: Boolean(v) }))
                      }
                    />
                    <span>{col.label}</span>
                  </label>
                ))}
              </PopoverContent>
            </Popover>

            <Button size="sm" variant="secondary" onClick={handleExportCsv}>
              <Download className="h-3.5 w-3.5" strokeWidth={1.5} /> Export
            </Button>

            <Button asChild size="sm" variant="primary">
              <Link href="/incidents/new">
                <Plus className="h-3.5 w-3.5" strokeWidth={1.5} /> New Incident
              </Link>
            </Button>
          </div>
        }
        toolbar={
          <div className="w-full">
            <FilterBar
              filters={filters}
              onChange={(next) => {
                setFilters(next);
                if (activeViewId) setViewDirty(true);
              }}
              onSaveView={(name, f) => {
                addSavedView({ name, filters: f, scope: "personal" });
                setViewDirty(false);
                pushToast({ title: `Saved personal view "${name}"`, variant: "success" });
              }}
              searchInputRef={searchInputRef}
            />
          </div>
        }
      />

      {/* Main Data Table (tablet/desktop) + Reusable Card List (mobile < 768px) */}
      {loading ? (
        <>
          <div className="md:hidden">
            <MobileCardListSkeleton count={4} />
          </div>
          <div className="hidden md:block">
            <TableSkeleton rows={10} />
          </div>
        </>
      ) : items.length === 0 && isScopeActive ? (
        <ScopeEmptyState entity="incidents" />
      ) : (
        <>
          {/* Mobile Card List (< 768px) — exact same filtered/sorted `items` */}
          <div className="md:hidden space-y-3">
            {items.length === 0 ? (
              <div className="rounded-card border border-dashed border-border bg-surface p-8 text-center text-sm text-text-muted">
                No incidents match your filters.
              </div>
            ) : (
              <>
                {items.slice(0, mobileLimit).map((inc) => (
                  <IncidentMobileCard
                    key={inc.id}
                    incident={inc}
                    nowMs={nowMs}
                    selectionMode={mobileSelectionMode || selectedIds.length > 0}
                    selected={Boolean(rowSelection[inc.id])}
                    scrollRestoreKey="zenops-queue-scroll-y"
                    onToggleSelect={(id) =>
                      setRowSelection((prev) => {
                        const next = { ...prev };
                        if (next[id]) delete next[id];
                        else next[id] = true;
                        if (Object.keys(next).length === 0) setMobileSelectionMode(false);
                        return next;
                      })
                    }
                    onEnterSelectionMode={(id) => {
                      setMobileSelectionMode(true);
                      setRowSelection((prev) => ({ ...prev, [id]: true }));
                    }}
                    onAssignToMe={(record) => {
                      const prev = record.assignedToId;
                      updateIncident(record.id, { assignedToId: currentUserId }).then(() =>
                        pushToast({
                          title: `Assigned ${record.id} to you`,
                          variant: "success",
                          onUndo: () => updateIncident(record.id, { assignedToId: prev }),
                        })
                      );
                    }}
                  />
                ))}

                {items.length > mobileLimit && (
                  <Button
                    size="sm"
                    variant="secondary"
                    className="w-full min-h-[44px]"
                    onClick={() => setMobileLimit((n) => n + 20)}
                  >
                    Load more ({items.length - mobileLimit} remaining)
                  </Button>
                )}
              </>
            )}
          </div>

          {/* Tablet/Desktop DataTable (>= 768px) */}
          <div className="hidden md:block">
            <DataTable
              data={items}
              columns={columns}
              density={density}
              rowSelection={rowSelection}
              onRowSelectionChange={setRowSelection}
              columnVisibility={columnVisibility}
              onColumnVisibilityChange={setColumnVisibility}
              focusedIndex={focusedIndex}
              onRowClick={(inc) => router.push(`/incidents/${inc.id}`)}
              getRowClassName={(inc) =>
                inc.isMajor ? "border-l-[3px] border-l-danger" : ""
              }
            />
          </div>
        </>
      )}

      {/* Bottom-Center Anchored Bulk Action Bar (sits above mobile bottom bar on < 768px) */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-[calc(54px+env(safe-area-inset-bottom))] md:bottom-5 left-1/2 -translate-x-1/2 z-30 w-[calc(100vw-24px)] md:w-auto max-w-2xl flex flex-wrap items-center justify-center gap-2 rounded-xl border border-border bg-surface px-3.5 py-2.5 text-xs shadow-xl">
          <span className="font-semibold text-primary tabular-nums">
            {selectedIds.length} selected
          </span>
          {selectedIds.length < items.length && (
            <button
              type="button"
              onClick={() => {
                const all = {};
                items.forEach((i) => { all[i.id] = true; });
                setRowSelection(all);
              }}
              className="text-primary hover:underline cursor-pointer"
            >
              Select all {items.length} matching
            </button>
          )}
          <div className="h-4 w-px bg-border" />
          <Button size="xs" variant="secondary" onClick={handleBulkAssignMe}>
            <UserPlus className="h-3 w-3" /> Assign to me
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="xs" variant="secondary">Assign to group</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="center">
              {GROUPS.map((g) => (
                <DropdownMenuItem key={g.id} onClick={() => handleBulkGroup(g.id)}>
                  {g.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button size="xs" variant="secondary" onClick={() => setBulkPriorityModal(true)}>
            Priority
          </Button>
          <Button size="xs" variant="secondary" onClick={() => setBulkCommentModal(true)}>
            Comment
          </Button>
          <Button size="xs" variant="primary" onClick={() => setBulkResolveConfirm(true)}>
            Resolve
          </Button>
          <button
            type="button"
            onClick={() => setRowSelection({})}
            className="rounded p-1 text-text-muted hover:text-text cursor-pointer"
            aria-label="Clear selection"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Quick-Peek Side Drawer (420px, Prev/Next, Esc) */}
      {peekIncident && (
        <div className="fixed inset-y-0 right-0 z-40 w-full sm:w-[420px] border-l border-border bg-surface shadow-2xl flex flex-col">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div className="flex items-center gap-2">
              <RecordId id={peekIncident.id} />
              <PriorityBadge priority={peekIncident.priority} compact />
              <StateBadge state={peekIncident.state} variant="dot" />
            </div>
            <div className="flex items-center gap-1">
              <Button
                size="icon-sm"
                variant="ghost"
                disabled={peekIndex <= 0}
                onClick={() => setPeekIndex((i) => Math.max(0, i - 1))}
                aria-label="Previous incident"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                size="icon-sm"
                variant="ghost"
                disabled={peekIndex >= items.length - 1}
                onClick={() => setPeekIndex((i) => Math.min(items.length - 1, i + 1))}
                aria-label="Next incident"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
              <Button
                size="icon-sm"
                variant="ghost"
                onClick={() => setPeekIndex(-1)}
                aria-label="Close quick peek"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4 text-[13px]">
            <div>
              <h2 className="text-section font-semibold text-text">{peekIncident.shortDescription}</h2>
              <p className="mt-1.5 text-secondary text-text-muted whitespace-pre-wrap">
                {peekIncident.description}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-surface-2 p-3 space-y-2">
              <div className="text-meta font-semibold uppercase tracking-wider text-text-muted">
                Resolution SLA
              </div>
              <SlaTimer sla={peekIncident.slaResolution} />
            </div>

            <div className="grid grid-cols-2 gap-3 text-secondary">
              <div>
                <div className="text-text-muted mb-1">Caller</div>
                <UserChip userId={peekIncident.callerId} compact />
              </div>
              <div>
                <div className="text-text-muted mb-1">Assigned to</div>
                <UserChip userId={peekIncident.assignedToId} compact />
              </div>
              <div>
                <div className="text-text-muted mb-1">Service</div>
                <div className="font-medium">
                  {SERVICE_MAP[peekIncident.businessServiceId]?.name || "—"}
                </div>
              </div>
              <div>
                <div className="text-text-muted mb-1">CI</div>
                <CiChip ciId={peekIncident.ciId} />
              </div>
            </div>

            {peekIncident.journal?.[0] && (
              <div className="rounded-lg border border-border p-3 text-secondary">
                <div className="text-text-muted mb-1">Latest activity</div>
                <p className="text-text">{peekIncident.journal[0].body}</p>
              </div>
            )}
          </div>

          <div className="border-t border-border p-3 flex items-center justify-between gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                const prev = peekIncident.assignedToId;
                updateIncident(peekIncident.id, { assignedToId: currentUserId }).then(() => {
                  pushToast({
                    title: `Assigned ${peekIncident.id} to you`,
                    variant: "success",
                    onUndo: () => updateIncident(peekIncident.id, { assignedToId: prev }),
                  });
                });
              }}
            >
              Assign to me
            </Button>
            <Button asChild size="sm" variant="primary">
              <Link href={`/incidents/${peekIncident.id}`}>Open workspace →</Link>
            </Button>
          </div>
        </div>
      )}

      {/* Bulk Resolve Light Confirm */}
      <ConfirmDialog
        open={bulkResolveConfirm}
        onOpenChange={setBulkResolveConfirm}
        title={`Resolve ${selectedIds.length} incidents?`}
        description="Selected incidents will transition to Resolved and stop their SLA clocks."
        confirmLabel={`Resolve ${selectedIds.length}`}
        onConfirm={handleBulkResolve}
      />

      {/* Bulk Priority Modal */}
      <Dialog open={bulkPriorityModal} onOpenChange={setBulkPriorityModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change Priority ({selectedIds.length} incidents)</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-medium text-text-muted mb-1">New Priority</label>
              <select
                value={bulkPriorityVal}
                onChange={(e) => setBulkPriorityVal(Number(e.target.value))}
                className="h-8 w-full rounded-md border border-border bg-surface px-2.5 text-[13px]"
              >
                <option value={1}>P1 Critical</option>
                <option value={2}>P2 High</option>
                <option value={3}>P3 Moderate</option>
                <option value={4}>P4 Low</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-text-muted mb-1">
                Override Reason <span className="text-danger">*</span>
              </label>
              <Textarea
                value={bulkPriorityReason}
                onChange={(e) => setBulkPriorityReason(e.target.value)}
                placeholder="Reason for priority change…"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setBulkPriorityModal(false)}>Cancel</Button>
            <Button
              variant="primary"
              disabled={!bulkPriorityReason.trim()}
              onClick={async () => {
                const snapshots = selectedIds.map((id) => {
                  const inc = items.find((i) => i.id === id);
                  return { id, prevPriority: inc?.priority };
                });
                for (const id of selectedIds) {
                  await updateIncident(id, {
                    priority: bulkPriorityVal,
                    priorityOverridden: true,
                    priorityOverrideReason: bulkPriorityReason.trim(),
                  });
                }
                setBulkPriorityModal(false);
                setBulkPriorityReason("");
                setRowSelection({});
                pushToast({
                  title: "Updated priority on selected incidents",
                  variant: "success",
                  onUndo: async () => {
                    for (const s of snapshots) {
                      await updateIncident(s.id, { priority: s.prevPriority, priorityOverridden: false });
                    }
                  },
                });
              }}
            >
              Apply
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Comment Modal */}
      <Dialog open={bulkCommentModal} onOpenChange={setBulkCommentModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Comment ({selectedIds.length} incidents)</DialogTitle>
          </DialogHeader>
          <Textarea
            value={bulkCommentText}
            onChange={(e) => setBulkCommentText(e.target.value)}
            placeholder="Comment visible to callers…"
          />
          <DialogFooter>
            <Button variant="secondary" onClick={() => setBulkCommentModal(false)}>Cancel</Button>
            <Button
              variant="primary"
              disabled={!bulkCommentText.trim()}
              onClick={async () => {
                for (const id of selectedIds) {
                  await addJournalEntry(id, { type: "comment", body: bulkCommentText.trim() });
                }
                setBulkCommentModal(false);
                setBulkCommentText("");
                setRowSelection({});
                pushToast({ title: "Added comment to selected incidents", variant: "success" });
              }}
            >
              Post Comment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rename View Modal */}
      <Dialog open={renameViewModal} onOpenChange={setRenameViewModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename Saved View</DialogTitle>
          </DialogHeader>
          <Input value={renameDraft} onChange={(e) => setRenameDraft(e.target.value)} />
          <DialogFooter>
            <Button variant="secondary" onClick={() => setRenameViewModal(false)}>Cancel</Button>
            <Button
              variant="primary"
              disabled={!renameDraft.trim()}
              onClick={() => {
                if (activeView) {
                  updateSavedView(activeView.id, { name: renameDraft.trim() });
                  pushToast({ title: "View renamed", variant: "success" });
                }
                setRenameViewModal(false);
              }}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function IncidentsQueuePage() {
  return (
    <Suspense fallback={<TableSkeleton rows={10} />}>
      <IncidentQueueContent />
    </Suspense>
  );
}
