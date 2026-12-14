"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Columns3,
  Download,
  Eye,
  Flame,
  GitBranch,
  Kanban,
  MoreHorizontal,
  Plus,
  Rows3,
  Table2,
  UserPlus,
  X,
} from "lucide-react";
import { DataTable } from "@/components/itsm/DataTable";
import { FilterBar } from "@/components/itsm/FilterBar";
import { PriorityBadge } from "@/components/itsm/PriorityBadge";
import { StateBadge } from "@/components/itsm/StateBadge";
import { SlaTimer } from "@/components/itsm/SlaTimer";
import { RecordId } from "@/components/itsm/RecordId";
import { UserChip } from "@/components/itsm/UserChip";
import { CiChip } from "@/components/itsm/CiChip";
import { TableSkeleton } from "@/components/itsm/Skeletons";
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
import { Textarea } from "@/components/ui/input";
import { useIncidentStore } from "@/store/useIncidentStore";
import { listIncidents, updateIncident, transitionIncident, addJournalEntry } from "@/services/incident-service";
import { USER_MAP } from "@/data/users";
import { GROUP_MAP, GROUPS } from "@/data/groups";
import { SERVICE_MAP } from "@/data/services";
import { CI_MAP } from "@/data/cis";
import { computeSlaStatus } from "@/lib/rules/slaEngine";
import { formatExactTime, formatRelativeTime, cn } from "@/utils";
import { useTicker } from "@/components/providers/TickerProvider";

function IncidentQueueContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nowMs = useTicker();
  const searchInputRef = useRef(null);

  const density = useIncidentStore((s) => s.density);
  const setDensity = useIncidentStore((s) => s.setDensity);
  const savedViews = useIncidentStore((s) => s.savedViews);
  const addSavedView = useIncidentStore((s) => s.addSavedView);
  const currentUserId = useIncidentStore((s) => s.currentUserId);
  const pushToast = useIncidentStore((s) => s.pushToast);
  const storeIncidents = useIncidentStore((s) => s.incidents);

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [filters, setFilters] = useState({});
  const [activeViewId, setActiveViewId] = useState("view-all");
  const [rowSelection, setRowSelection] = useState({});
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const [peekIncident, setPeekIncident] = useState(null);
  const [columnVisibility, setColumnVisibility] = useState({
    channel: false,
    category: false,
    location: false,
    reopenCount: false,
    usersAffected: false,
  });

  // Bulk action dialogs
  const [bulkPriorityModal, setBulkPriorityModal] = useState(false);
  const [bulkPriorityVal, setBulkPriorityVal] = useState(2);
  const [bulkPriorityReason, setBulkPriorityReason] = useState("");
  const [bulkCommentModal, setBulkCommentModal] = useState(false);
  const [bulkCommentText, setBulkCommentText] = useState("");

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
        return;
      }
    }
    if (ci || search) {
      setActiveViewId("");
      setFilters({
        ...(ci ? { ciIds: [ci] } : {}),
        ...(search ? { search } : {}),
      });
    }
  }, [searchParams, savedViews]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listIncidents({ filters, pageSize: 200 });
      setItems(res.items);
      setTotal(res.total);
    } finally {
      setLoading(false);
    }
  }, [filters, storeIncidents]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Keyboard shortcuts: j/k move, Enter open, x select, a assign to me, c new, / search
  useEffect(() => {
    const onKeyDown = (e) => {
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
        updateIncident(inc.id, {
          assignedToId: currentUserId,
          state: inc.state === "New" ? "Assigned" : inc.state,
        }).then(() => {
          pushToast({ title: `Assigned ${inc.id} to you`, variant: "success" });
        });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [items, focusedIndex, router, currentUserId, pushToast]);

  const selectedIds = useMemo(
    () => Object.keys(rowSelection).filter((k) => rowSelection[k]),
    [rowSelection]
  );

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
    a.download = `zenops-incidents-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ title: `Exported ${items.length} incidents to CSV`, variant: "success" });
  };

  const handleBulkAssignMe = async () => {
    for (const id of selectedIds) {
      await updateIncident(id, { assignedToId: currentUserId });
    }
    setRowSelection({});
    pushToast({ title: `Assigned ${selectedIds.length} incidents to you`, variant: "success" });
  };

  const handleBulkGroup = async (groupId) => {
    for (const id of selectedIds) {
      await updateIncident(id, { assignmentGroupId: groupId, assignedToId: null });
    }
    setRowSelection({});
    pushToast({
      title: `Reassigned ${selectedIds.length} incidents to ${GROUP_MAP[groupId]?.name}`,
      variant: "success",
    });
  };

  const handleBulkResolve = async () => {
    for (const id of selectedIds) {
      await transitionIncident(id, "Resolved", {
        resolutionCode: "Fixed",
        resolutionNotes: "Bulk resolved by operator.",
      }).catch(() => {});
    }
    setRowSelection({});
    pushToast({ title: `Resolved selected incidents`, variant: "success" });
  };

  const columns = useMemo(
    () => [
      {
        id: "select",
        size: 36,
        enableSorting: false,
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
        size: 105,
        cell: ({ row }) => <PriorityBadge priority={row.original.priority} compact />,
      },
      {
        accessorKey: "id",
        header: "ID",
        size: 118,
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5">
            <RecordId id={row.original.id} />
            {row.original.isMajor && (
              <span title="Major Incident" className="text-danger">
                <Flame className="h-3.5 w-3.5" />
              </span>
            )}
            {(row.original.parentId || row.original.childCount > 0) && (
              <span
                title={
                  row.original.childCount > 0
                    ? `Parent of ${row.original.childCount} children`
                    : `Child of ${row.original.parentId}`
                }
                className="inline-flex items-center gap-0.5 text-[10px] font-mono text-text-muted"
              >
                <GitBranch className="h-3 w-3" />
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
            <div className="min-w-0 max-w-[360px]">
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
              <div className="flex items-center gap-2 text-[11px] text-text-muted truncate mt-0.5">
                <span>{caller?.name || "Unknown"}</span>
                {caller?.isVip && <span className="text-warning font-semibold">VIP</span>}
                {ci && (
                  <>
                    <span>·</span>
                    <span className="font-mono">{ci.name}</span>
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
        cell: ({ row }) => <StateBadge state={row.original.state} />,
      },
      {
        accessorKey: "businessServiceId",
        header: "Business service",
        size: 150,
        cell: ({ row }) => (
          <span className="text-xs text-text truncate block max-w-[140px]">
            {SERVICE_MAP[row.original.businessServiceId]?.name || "—"}
          </span>
        ),
      },
      {
        accessorKey: "assignmentGroupId",
        header: "Assignment group",
        size: 140,
        cell: ({ row }) => (
          <span className="text-xs text-text-muted truncate block max-w-[130px]">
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
            title={formatExactTime(row.original.updatedAt)}
            className="text-xs text-text-muted tabular-nums"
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
        cell: ({ row }) => <span className="text-xs text-text-muted">{row.original.channel}</span>,
      },
      {
        accessorKey: "category",
        header: "Category",
        size: 130,
        cell: ({ row }) => (
          <span className="text-xs text-text-muted">
            {row.original.category} › {row.original.subcategory}
          </span>
        ),
      },
      {
        id: "location",
        header: "Location",
        size: 110,
        cell: ({ row }) => (
          <span className="text-xs text-text-muted">
            {USER_MAP[row.original.callerId]?.location || "—"}
          </span>
        ),
      },
      {
        accessorKey: "reopenCount",
        header: "Reopens",
        size: 80,
        cell: ({ row }) => (
          <span className="text-xs font-mono tabular-nums">{row.original.reopenCount || 0}</span>
        ),
      },
      {
        accessorKey: "usersAffected",
        header: "Users",
        size: 80,
        cell: ({ row }) => (
          <span className="text-xs font-mono tabular-nums">{row.original.usersAffected || 1}</span>
        ),
      },
      {
        id: "actions",
        header: "",
        size: 64,
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
            <Button
              size="icon-sm"
              variant="ghost"
              title="Quick peek"
              onClick={() => setPeekIncident(row.original)}
            >
              <Eye className="h-3.5 w-3.5 text-text-muted" />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon-sm" variant="ghost" aria-label="Row actions">
                  <MoreHorizontal className="h-3.5 w-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => router.push(`/incidents/${row.original.id}`)}>
                  Open workspace
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() =>
                    updateIncident(row.original.id, {
                      assignedToId: currentUserId,
                      state: row.original.state === "New" ? "Assigned" : row.original.state,
                    }).then(() => pushToast({ title: `Assigned ${row.original.id} to you`, variant: "success" }))
                  }
                >
                  Assign to me
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ),
      },
    ],
    [nowMs, router, currentUserId, pushToast]
  );

  return (
    <div className="space-y-3">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h1 className="text-lg font-semibold text-text">Incident Queue</h1>
          <span className="rounded-md border border-border bg-surface-2 px-2 py-0.5 font-mono text-xs text-text-muted tabular-nums">
            {total}
          </span>

          {/* Saved view selector */}
          <select
            aria-label="Saved view"
            value={activeViewId}
            onChange={(e) => {
              const v = savedViews.find((sv) => sv.id === e.target.value);
              setActiveViewId(e.target.value);
              if (v) setFilters({ ...v.filters });
            }}
            className="h-7 rounded-md border border-border bg-surface px-2 text-xs text-text"
          >
            <option value="">Custom filter</option>
            {savedViews.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Table / Board Toggle */}
          <div className="inline-flex rounded-md border border-border bg-surface p-0.5">
            <span className="inline-flex items-center gap-1 rounded-[4px] bg-surface-3 px-2 py-1 text-xs font-medium text-primary">
              <Table2 className="h-3.5 w-3.5" /> Table
            </span>
            <Link
              href="/incidents/board"
              className="inline-flex items-center gap-1 rounded-[4px] px-2 py-1 text-xs text-text-muted hover:text-text"
            >
              <Kanban className="h-3.5 w-3.5" /> Board
            </Link>
          </div>

          {/* Density Toggle */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="secondary">
                <Rows3 className="h-3.5 w-3.5" />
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
                <Columns3 className="h-3.5 w-3.5" /> Columns
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-52 p-2.5 text-xs space-y-1.5">
              <div className="font-semibold text-text-muted uppercase text-[10px] tracking-wider">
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
            <Download className="h-3.5 w-3.5" /> Export
          </Button>
        </div>
      </div>

      {/* Filter Bar */}
      <FilterBar
        filters={filters}
        onChange={(next) => {
          setActiveViewId("");
          setFilters(next);
        }}
        onSaveView={(name, f) => {
          addSavedView({ name, filters: f });
          pushToast({ title: `Saved view "${name}"`, variant: "success" });
        }}
        searchInputRef={searchInputRef}
      />

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/40 bg-surface-3 px-3.5 py-2 text-xs">
          <div className="flex items-center gap-2 font-medium text-primary tabular-nums">
            <span>{selectedIds.length} selected</span>
            <button
              type="button"
              onClick={() => setRowSelection({})}
              className="text-text-muted hover:text-text underline cursor-pointer"
            >
              Clear
            </button>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <Button size="xs" variant="secondary" onClick={handleBulkAssignMe}>
              <UserPlus className="h-3 w-3" /> Assign to me
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="xs" variant="secondary">Assign to group</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {GROUPS.map((g) => (
                  <DropdownMenuItem key={g.id} onClick={() => handleBulkGroup(g.id)}>
                    {g.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button size="xs" variant="secondary" onClick={() => setBulkPriorityModal(true)}>
              Change priority
            </Button>
            <Button size="xs" variant="secondary" onClick={() => setBulkCommentModal(true)}>
              Add comment
            </Button>
            <Button size="xs" variant="primary" onClick={handleBulkResolve}>
              Resolve
            </Button>
          </div>
        </div>
      )}

      {/* Main Data Table */}
      {loading ? (
        <TableSkeleton rows={10} />
      ) : (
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
      )}

      {/* Quick-Peek Side Drawer */}
      {peekIncident && (
        <div className="fixed inset-y-0 right-0 z-40 w-full max-w-md border-l border-border bg-surface shadow-2xl flex flex-col">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div className="flex items-center gap-2">
              <RecordId id={peekIncident.id} />
              <PriorityBadge priority={peekIncident.priority} compact />
              <StateBadge state={peekIncident.state} />
            </div>
            <button
              type="button"
              onClick={() => setPeekIncident(null)}
              className="rounded p-1 text-text-muted hover:bg-surface-2 hover:text-text cursor-pointer"
              aria-label="Close quick peek"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4 text-[13px]">
            <div>
              <h2 className="font-semibold text-text text-sm">{peekIncident.shortDescription}</h2>
              <p className="mt-1.5 text-xs text-text-muted whitespace-pre-wrap">
                {peekIncident.description}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-surface-2 p-3 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Resolution SLA
              </div>
              <SlaTimer sla={peekIncident.slaResolution} />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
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
              <div className="rounded-lg border border-border p-3 text-xs">
                <div className="text-text-muted mb-1">Latest activity</div>
                <p className="text-text">{peekIncident.journal[0].body}</p>
              </div>
            )}
          </div>

          <div className="border-t border-border p-3 flex items-center justify-between gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                updateIncident(peekIncident.id, { assignedToId: currentUserId }).then(() => {
                  pushToast({ title: `Assigned ${peekIncident.id} to you`, variant: "success" });
                })
              }
            >
              Assign to me
            </Button>
            <Button asChild size="sm" variant="primary">
              <Link href={`/incidents/${peekIncident.id}`}>Open full workspace →</Link>
            </Button>
          </div>
        </div>
      )}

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
                <option value={5}>P5 Planning</option>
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
                pushToast({ title: "Updated priority on selected incidents", variant: "success" });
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
