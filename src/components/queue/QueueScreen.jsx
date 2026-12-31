"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Columns3, Download, Kanban, Pin, Plus, Rows3, Table2 } from "lucide-react";
import { PageHeader } from "@/components/itsm/PageHeader";
import { DataTable } from "@/components/itsm/DataTable";
import { useIncidentPreview } from "@/components/itsm/IncidentPreviewCard";
import {
  DEFAULT_PAGE_SIZE,
  TablePagination,
  readSavedPageSize,
  writeSavedPageSize,
} from "@/components/itsm/TablePagination";
import { FilterBar } from "@/components/itsm/FilterBar";
import { TableSkeleton } from "@/components/itsm/Skeletons";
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
import { useIncidentStore } from "@/store/useIncidentStore";
import { useCmdbData } from "@/components/providers/CmdbDataProvider";
import {
  addJournalEntry,
  getGroupMap,
  getGroups,
  getServiceMap,
  getUserMap,
  listIncidents,
  recordAuditEvent,
  transitionIncident,
  updateIncident,
} from "@/services/incident-service";
import { useTimezone } from "@/components/providers/TimezoneProvider";
import { useLocationFilter } from "@/components/providers/LocationProvider";
import { filterByGlobalScope } from "@/lib/location/locations";
import { useTicker } from "@/components/providers/TickerProvider";
import { useQueueColumns } from "./useQueueColumns";
import { QueueBulkBar } from "./QueueBulkBar";
import { QueuePeekDrawer } from "./QueuePeekDrawer";

const OPEN_STATES_FILTER = { states: ["New", "Assigned", "In Progress", "On Hold"] };

function IncidentQueueContent() {
  const USER_MAP = getUserMap();
  const GROUP_MAP = getGroupMap();
  const GROUPS = getGroups();
  const SERVICE_MAP = getServiceMap();
  const { ciMap: CI_MAP } = useCmdbData();

  const { formatDateTime, formatDateKey, timezone } = useTimezone();
  const { selectedLocationIds, selectedEnvironment, isScopeActive, locationTree } = useLocationFilter();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nowMs = useTicker();
  const searchInputRef = useRef(null);
  const { openImmediately } = useIncidentPreview();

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
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [pageItems, setPageItems] = useState([]);
  const [mobileSelectionMode, setMobileSelectionMode] = useState(false);
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [filters, setFilters] = useState(OPEN_STATES_FILTER);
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

  // Hydrate saved page size and sync URL ?page= / ?size= / ?view= / ?ci= / ?search= / ?date=
  useEffect(() => {
    const savedSize = readSavedPageSize("incident-queue");
    const urlSize = Number(searchParams.get("size"));
    if ([15, 50, 100].includes(urlSize)) setPageSize(urlSize);
    else setPageSize(savedSize);

    const urlPage = Number(searchParams.get("page"));
    if (Number.isInteger(urlPage) && urlPage >= 1) setPage(urlPage);

    const viewId = searchParams.get("view");
    const ci = searchParams.get("ci");
    const search = searchParams.get("search");
    const dateParam = searchParams.get("date");
    if (viewId) {
      const found = savedViews.find((v) => v.id === viewId);
      if (found) {
        setActiveViewId(found.id);
        setFilters({ ...found.filters });
        setViewDirty(false);
        return;
      }
      if (viewId === "view-all-incidents") {
        setActiveViewId("view-all-incidents");
        setFilters({});
        setViewDirty(false);
        return;
      }
    }
    if (ci || search || dateParam) {
      setActiveViewId("");
      setFilters({
        ...(ci ? { ciIds: [ci] } : {}),
        ...(search ? { search } : {}),
        ...(dateParam ? { date: dateParam } : {}),
      });
      setViewDirty(false);
    }
  }, [searchParams, savedViews]);

  const updateUrlPage = useCallback((nextPage, nextSize) => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (nextPage > 1) url.searchParams.set("page", String(nextPage));
    else url.searchParams.delete("page");
    if (nextSize && nextSize !== DEFAULT_PAGE_SIZE) url.searchParams.set("size", String(nextSize));
    else url.searchParams.delete("size");
    window.history.replaceState(window.history.state, "", url.toString());
  }, []);

  const handlePageChange = useCallback(
    (nextPage) => {
      setPage(nextPage);
      setFocusedIndex(-1);
      updateUrlPage(nextPage, pageSize);
    },
    [pageSize, updateUrlPage]
  );

  const handlePageSizeChange = useCallback(
    (nextSize) => {
      writeSavedPageSize("incident-queue", nextSize);
      setPageSize(nextSize);
      setPage(1);
      setFocusedIndex(-1);
      updateUrlPage(1, nextSize);
    },
    [updateUrlPage]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listIncidents({ filters, pageSize: 200 });
      let scoped = filterByGlobalScope(
        res.items,
        selectedLocationIds,
        locationTree.descendantsById,
        selectedEnvironment,
        CI_MAP
      );
      if (filters.date) {
        scoped = scoped.filter(
          (i) => i.openedAt && formatDateKey(i.openedAt, timezone) === filters.date
        );
      }
      setItems(scoped);
      setTotal(scoped.length);
    } finally {
      setLoading(false);
    }
  }, [filters, selectedLocationIds, selectedEnvironment, locationTree.descendantsById, CI_MAP, formatDateKey, timezone]);

  const handleVisibleRowsChange = useCallback((nextRows) => {
    setPageItems((prev) => {
      if (
        prev.length === nextRows.length &&
        prev.every((row, idx) => row?.id === nextRows[idx]?.id)
      ) {
        return prev;
      }
      return nextRows;
    });
  }, []);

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

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape" && peekIndex >= 0) {
        setPeekIndex(-1);
        return;
      }
      const tag = e.target?.tagName?.toLowerCase();
      if (["input", "textarea", "select"].includes(tag)) return;

      const activeList = pageItems.length ? pageItems : items.slice((page - 1) * pageSize, page * pageSize);
      if (e.key === "/") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "c") {
        e.preventDefault();
        router.push("/incidents/new");
      } else if (e.key === "j") {
        e.preventDefault();
        setFocusedIndex((idx) => Math.min(Math.max(0, activeList.length - 1), idx + 1));
      } else if (e.key === "k") {
        e.preventDefault();
        setFocusedIndex((idx) => Math.max(0, idx - 1));
      } else if (e.key === " " && focusedIndex >= 0 && activeList[focusedIndex]) {
        e.preventDefault();
        const inc = activeList[focusedIndex];
        const rowEl = document.querySelector(`tr[data-row-id="${inc.id}"]`);
        openImmediately(inc.id, rowEl ? rowEl.getBoundingClientRect() : null);
      } else if (e.key === "Enter" && focusedIndex >= 0 && activeList[focusedIndex]) {
        e.preventDefault();
        router.push(`/incidents/${activeList[focusedIndex].id}`);
      } else if (e.key === "x" && focusedIndex >= 0 && activeList[focusedIndex]) {
        e.preventDefault();
        const id = activeList[focusedIndex].id;
        setRowSelection((prev) => ({ ...prev, [id]: !prev[id] }));
      } else if (e.key === "a" && focusedIndex >= 0 && activeList[focusedIndex]) {
        e.preventDefault();
        const inc = activeList[focusedIndex];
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
  }, [items, pageItems, page, pageSize, focusedIndex, peekIndex, router, currentUserId, pushToast, openImmediately]);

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
    recordAuditEvent({
      action: "system.csv_export",
      targetType: "system",
      targetId: "incident-queue",
      field: "export",
      oldValue: "—",
      newValue: `Exported ${items.length} incidents to CSV`,
      source: "ui",
    });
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

  const columns = useQueueColumns({
    USER_MAP,
    GROUP_MAP,
    SERVICE_MAP,
    CI_MAP,
    nowMs,
    router,
    currentUserId,
    pushToast,
    formatDateTime,
    updateIncident,
    onPeekIndex: setPeekIndex,
  });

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
                    <DropdownMenuItem onClick={() => updateSavedView(activeView.id, { pinned: !activeView.pinned })}>
                      {activeView.pinned ? "Unpin view" : "Pin view"}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => { setRenameDraft(activeView.name); setRenameViewModal(true); }}>
                      Rename view
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => { setDefaultSavedView(activeView.id); pushToast({ title: `Set "${activeView.name}" as default`, variant: "success" }); }}>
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
                setPage(1);
                setFocusedIndex(-1);
                updateUrlPage(1, pageSize);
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
          <div className="md:hidden space-y-3">
            {items.length === 0 ? (
              <div className="rounded-card border border-dashed border-border bg-surface p-8 text-center text-sm text-text-muted">
                No incidents match your filters.
              </div>
            ) : (
              <>
                {items.slice((page - 1) * pageSize, page * pageSize).map((inc) => (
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

                <TablePagination
                  totalRows={items.length}
                  page={page}
                  pageSize={pageSize}
                  onPageChange={handlePageChange}
                  onPageSizeChange={handlePageSizeChange}
                  compact
                  className="rounded-card border border-border"
                />
              </>
            )}
          </div>

          <div className="hidden md:block">
            <DataTable
              tableId="incident-queue"
              data={items}
              columns={columns}
              density={density}
              rowSelection={rowSelection}
              onRowSelectionChange={setRowSelection}
              columnVisibility={columnVisibility}
              onColumnVisibilityChange={setColumnVisibility}
              focusedIndex={focusedIndex}
              page={page}
              onPageChange={handlePageChange}
              pageSize={pageSize}
              onPageSizeChange={handlePageSizeChange}
              onVisibleRowsChange={handleVisibleRowsChange}
              onRowClick={(inc) => router.push(`/incidents/${inc.id}`)}
              getRowClassName={(inc) =>
                inc.isMajor ? "border-l-[3px] border-l-danger" : ""
              }
            />
          </div>
        </>
      )}

      <QueueBulkBar
        selectedIds={selectedIds}
        items={items}
        GROUPS={GROUPS}
        setRowSelection={setRowSelection}
        onBulkAssignMe={handleBulkAssignMe}
        onBulkGroup={handleBulkGroup}
        onBulkResolve={handleBulkResolve}
        bulkPriorityModal={bulkPriorityModal}
        setBulkPriorityModal={setBulkPriorityModal}
        bulkPriorityVal={bulkPriorityVal}
        setBulkPriorityVal={setBulkPriorityVal}
        bulkPriorityReason={bulkPriorityReason}
        setBulkPriorityReason={setBulkPriorityReason}
        bulkCommentModal={bulkCommentModal}
        setBulkCommentModal={setBulkCommentModal}
        bulkCommentText={bulkCommentText}
        setBulkCommentText={setBulkCommentText}
        bulkResolveConfirm={bulkResolveConfirm}
        setBulkResolveConfirm={setBulkResolveConfirm}
        renameViewModal={renameViewModal}
        setRenameViewModal={setRenameViewModal}
        renameDraft={renameDraft}
        setRenameDraft={setRenameDraft}
        activeView={activeView}
        updateSavedView={updateSavedView}
        updateIncident={updateIncident}
        addJournalEntry={addJournalEntry}
        pushToast={pushToast}
      />

      <QueuePeekDrawer
        peekIncident={peekIncident}
        peekIndex={peekIndex}
        totalItems={items.length}
        setPeekIndex={setPeekIndex}
        SERVICE_MAP={SERVICE_MAP}
        currentUserId={currentUserId}
        updateIncident={updateIncident}
        pushToast={pushToast}
      />
    </div>
  );
}

export function QueueScreen() {
  return (
    <Suspense fallback={<TableSkeleton rows={10} />}>
      <IncidentQueueContent />
    </Suspense>
  );
}
