"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  flexRender,
} from "@tanstack/react-table";
import { ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { cn } from "@/utils";
import { EmptyState } from "@/components/ui/empty-state";
import {
  DEFAULT_PAGE_SIZE,
  TablePagination,
  readSavedPageSize,
  writeSavedPageSize,
} from "./TablePagination";
import { useIncidentPreview } from "./IncidentPreviewCard";

const DENSITY_HEIGHT = {
  compact: 36,
  default: 44,
  comfortable: 54,
};

function getAlignClass(align) {
  if (align === "center") return "text-center";
  if (align === "right") return "text-right";
  return "text-left";
}

function getHeaderFlexClass(align) {
  if (align === "center") return "justify-center";
  if (align === "right") return "justify-end";
  return "justify-start";
}

const MemoTableRow = React.memo(function MemoTableRow({
  row,
  rowHeight,
  isSelected,
  isFocused,
  onRowClick,
  onRowHover,
  extraClassName,
  pinnedIds,
  colWidths,
  onPreviewEnter,
  onPreviewLeave,
}) {
  const allCells = row.getVisibleCells();
  return (
    <tr
      data-row-id={row.original?.id}
      {...(typeof row.original?.id === "string" && /^INC-\d{6}$/.test(row.original.id)
        ? { "data-copilot-entity": "incident", "data-copilot-id": row.original.id }
        : {})}
      style={{ height: rowHeight }}
      onClick={() => onRowClick?.(row.original)}
      onMouseEnter={(e) => {
        onRowHover?.(row.original);
        onPreviewEnter?.(row.original?.id, e.currentTarget);
      }}
      onMouseLeave={() => onPreviewLeave?.()}
      className={cn(
        "group transition-colors duration-fast cursor-pointer",
        isSelected
          ? "bg-selected"
          : isFocused
          ? "bg-raised ring-1 ring-inset ring-brand-500/50"
          : "bg-surface hover:bg-sunken dark:hover:bg-raised",
        extraClassName
      )}
    >
      {allCells.map((cell, cellIdx) => {
        const colId = cell.column.id;
        const align = cell.column.columnDef.meta?.align || (colId === "select" ? "center" : "left");
        const isPinned = pinnedIds?.includes(colId);
        let leftOffset = 0;
        let isLastPinned = false;
        if (isPinned) {
          for (let i = 0; i < cellIdx; i++) {
            if (pinnedIds.includes(allCells[i].column.id)) {
              leftOffset += colWidths[i];
            }
          }
          isLastPinned = !allCells.slice(cellIdx + 1).some((c) => pinnedIds.includes(c.column.id));
        }
        return (
          <td
            key={cell.id}
            style={{
              width: colWidths[cellIdx],
              minWidth: colWidths[cellIdx],
              maxWidth: colWidths[cellIdx],
              ...(isPinned ? { left: leftOffset } : {}),
            }}
            className={cn(
              "box-border px-3 py-1.5 align-middle",
              cell.column.columnDef.meta?.wrap ? "whitespace-normal" : "whitespace-nowrap overflow-hidden",
              getAlignClass(align),
              isSelected && cellIdx === 0 && "shadow-[inset_3px_0_0_0_var(--brand-500)]",
              isPinned &&
                (isSelected
                  ? "sticky z-[3] bg-selected"
                  : isFocused
                  ? "sticky z-[3] bg-raised"
                  : "sticky z-[3] bg-surface group-hover:bg-sunken dark:group-hover:bg-raised"),
              isLastPinned && "border-r border-border"
            )}
          >
            {flexRender(cell.column.columnDef.cell, cell.getContext())}
          </td>
        );
      })}
    </tr>
  );
});

/**
 * Shared enterprise DataTable using @tanstack/react-table.
 * - Single source of truth pixel column widths (`colWidths`) shared identically by header & body.
 * - A `meta.flex` column (or `shortDescription`) absorbs leftover width on wide viewports (1600/1920px).
 * - Zero inner vertical scroll box — grows naturally to fit all rows (15 / 50 / 100).
 * - Page-level sticky header directly below Header (56px) + Breadcrumb (40px) + Major Banner.
 * - Horizontal scroll only when columns exceed container width, with synced header & pinned left columns.
 */
export function DataTable({
  data = [],
  columns = [],
  tableId = "default",
  density = "default",
  rowSelection = {},
  onRowSelectionChange,
  columnVisibility = {},
  onColumnVisibilityChange,
  columnOrder = [],
  onColumnOrderChange,
  pinnedColumnIds = ["priority", "id"],
  focusedIndex = -1,
  onRowClick,
  onRowHover,
  getRowClassName,
  emptyTitle = "No records found",
  emptyDescription = "Try adjusting your filters or search query.",
  paginate = true,
  page: controlledPage,
  onPageChange,
  pageSize: controlledPageSize,
  onPageSizeChange,
  onVisibleRowsChange,
  enableRowPreview = true,
}) {
  const [sorting, setSorting] = useState([]);
  const [columnSizing, setColumnSizing] = useState({});
  const [internalPage, setInternalPage] = useState(1);
  const [internalPageSize, setInternalPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [containerWidth, setContainerWidth] = useState(0);
  const { scheduleOpen, scheduleClose } = useIncidentPreview();

  const tableTopRef = useRef(null);
  const stickyHeaderRef = useRef(null);
  const bodyScrollRef = useRef(null);

  useEffect(() => {
    if (controlledPageSize === undefined) {
      setInternalPageSize(readSavedPageSize(tableId));
    }
  }, [tableId, controlledPageSize]);

  // Measure container width so flexible column absorbs leftover width identically in header & body
  useEffect(() => {
    const el = bodyScrollRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const update = () => setContainerWidth(el.clientWidth || 0);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [data.length]);

  const activePageSize = controlledPageSize ?? internalPageSize;
  const totalPages = Math.max(1, Math.ceil(data.length / activePageSize));
  const rawPage = controlledPage ?? internalPage;
  const activePage = Math.min(Math.max(1, rawPage), totalPages);

  const scrollToTableTop = () => {
    if (tableTopRef.current) {
      tableTopRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handlePageChange = (nextPage) => {
    const clamped = Math.min(Math.max(1, nextPage), totalPages);
    if (onPageChange) onPageChange(clamped);
    else setInternalPage(clamped);
    scrollToTableTop();
  };

  const handlePageSizeChange = (nextSize) => {
    writeSavedPageSize(tableId, nextSize);
    if (onPageSizeChange) onPageSizeChange(nextSize);
    else setInternalPageSize(nextSize);
    if (onPageChange) onPageChange(1);
    else setInternalPage(1);
    scrollToTableTop();
  };

  const handleBodyScroll = () => {
    if (stickyHeaderRef.current && bodyScrollRef.current) {
      stickyHeaderRef.current.scrollLeft = bodyScrollRef.current.scrollLeft;
    }
  };

  const memoCols = useMemo(() => columns, [columns]);

  const table = useReactTable({
    data,
    columns: memoCols,
    state: {
      sorting,
      rowSelection,
      columnVisibility,
      columnSizing,
      ...(columnOrder.length ? { columnOrder } : {}),
      ...(paginate
        ? { pagination: { pageIndex: activePage - 1, pageSize: activePageSize } }
        : {}),
    },
    autoResetPageIndex: false,
    enableRowSelection: true,
    enableColumnResizing: true,
    columnResizeMode: "onChange",
    onSortingChange: setSorting,
    onRowSelectionChange,
    onColumnVisibilityChange,
    onColumnOrderChange,
    onColumnSizingChange: setColumnSizing,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    ...(paginate ? { getPaginationRowModel: getPaginationRowModel() } : {}),
    getRowId: (row) => row.id,
  });

  const { rows } = table.getRowModel();
  const visibleLeafCols = table.getVisibleLeafColumns();
  const rowHeight = DENSITY_HEIGHT[density] || DENSITY_HEIGHT.default;

  const lastVisibleKeyRef = useRef("");
  const visibleKey = rows.map((r) => r.id).join("|");
  useEffect(() => {
    if (!onVisibleRowsChange) return;
    if (lastVisibleKeyRef.current === visibleKey) return;
    lastVisibleKeyRef.current = visibleKey;
    onVisibleRowsChange(rows.map((r) => r.original));
  }, [visibleKey, rows, onVisibleRowsChange]);

  // Single source of truth pixel widths shared identically by header and body
  const colWidths = useMemo(() => {
    const base = visibleLeafCols.map((c) => c.getSize());
    const sumBase = base.reduce((s, w) => s + w, 0);
    if (containerWidth <= sumBase || base.length === 0) return base;

    const extra = containerWidth - sumBase;
    let flexIdx = visibleLeafCols.findIndex((c) => c.columnDef.meta?.flex);
    if (flexIdx < 0) {
      flexIdx = visibleLeafCols.findIndex((c) => c.id === "shortDescription");
    }
    if (flexIdx < 0) flexIdx = base.length - 1;

    return base.map((w, i) => (i === flexIdx ? w + extra : w));
  }, [visibleLeafCols, containerWidth]);

  if (data.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  const totalTableWidth = colWidths.reduce((sum, w) => sum + w, 0);

  return (
    <div
      ref={tableTopRef}
      className="rounded-card border border-border bg-surface shadow-card scroll-mt-[calc(104px+var(--major-banner-h,0px))]"
    >
      {/* Page-level sticky header synced horizontally with table body */}
      <div
        ref={stickyHeaderRef}
        className="sticky top-[calc(96px+var(--major-banner-h,0px))] z-20 overflow-hidden bg-sunken border-b border-border rounded-t-card"
      >
        <table
          style={{ width: totalTableWidth }}
          className="table-fixed border-collapse text-left text-[13px]"
        >
          <colgroup>
            {colWidths.map((w, i) => (
              <col key={visibleLeafCols[i].id} style={{ width: w }} />
            ))}
          </colgroup>
          <thead className="bg-sunken">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header, hIdx) => {
                  const colId = header.column.id;
                  const align = header.column.columnDef.meta?.align || (colId === "select" ? "center" : "left");
                  const canSort = header.column.getCanSort();
                  const sorted = header.column.getIsSorted();
                  const isPinnedHeader = pinnedColumnIds?.includes(colId);
                  let headerLeft = 0;
                  let isLastPinnedHeader = false;
                  if (isPinnedHeader) {
                    for (let i = 0; i < hIdx; i++) {
                      if (pinnedColumnIds.includes(hg.headers[i].column.id)) {
                        headerLeft += colWidths[i];
                      }
                    }
                    isLastPinnedHeader = !hg.headers
                      .slice(hIdx + 1)
                      .some((h) => pinnedColumnIds.includes(h.column.id));
                  }
                  return (
                    <th
                      key={header.id}
                      style={{
                        width: colWidths[hIdx],
                        minWidth: colWidths[hIdx],
                        maxWidth: colWidths[hIdx],
                        ...(isPinnedHeader ? { left: headerLeft } : {}),
                      }}
                      className={cn(
                        "box-border relative h-10 px-3 text-meta font-semibold uppercase tracking-wider text-text-muted select-none whitespace-nowrap overflow-hidden group bg-sunken",
                        getAlignClass(align),
                        isPinnedHeader && "sticky z-20",
                        isLastPinnedHeader && "border-r border-border"
                      )}
                    >
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className={cn(
                            "inline-flex items-center gap-1 w-full hover:text-text cursor-pointer",
                            getHeaderFlexClass(align)
                          )}
                        >
                          <span className="truncate">
                            {flexRender(header.column.columnDef.header, header.getContext())}
                          </span>
                          {sorted === "asc" ? (
                            <ArrowUp className="h-3 w-3 shrink-0 text-primary" />
                          ) : sorted === "desc" ? (
                            <ArrowDown className="h-3 w-3 shrink-0 text-primary" />
                          ) : (
                            <ArrowUpDown className="h-3 w-3 shrink-0 opacity-40" />
                          )}
                        </button>
                      ) : (
                        <div className={cn("flex items-center", getHeaderFlexClass(align))}>
                          {flexRender(header.column.columnDef.header, header.getContext())}
                        </div>
                      )}

                      {header.column.getCanResize() && (
                        <div
                          onMouseDown={header.getResizeHandler()}
                          onTouchStart={header.getResizeHandler()}
                          className="absolute right-0 top-1.5 bottom-1.5 w-1 cursor-col-resize rounded hover:bg-primary/60 opacity-0 group-hover:opacity-100"
                          title="Drag to resize column"
                        />
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
        </table>
      </div>

      {/* Natural-height table body with exact same pixel colWidths */}
      <div
        ref={bodyScrollRef}
        onScroll={handleBodyScroll}
        className="overflow-x-auto bg-surface"
      >
        <table
          style={{ width: totalTableWidth }}
          className="table-fixed border-collapse text-left text-[13px]"
        >
          <colgroup>
            {colWidths.map((w, i) => (
              <col key={visibleLeafCols[i].id} style={{ width: w }} />
            ))}
          </colgroup>
          <tbody key={`p-${activePage}-${activePageSize}`} className="zen-page-rows divide-y divide-border">
            {rows.map((row, idx) => (
              <MemoTableRow
                key={row.id}
                row={row}
                rowHeight={rowHeight}
                isSelected={row.getIsSelected()}
                isFocused={idx === focusedIndex}
                onRowClick={onRowClick}
                onRowHover={onRowHover}
                extraClassName={getRowClassName?.(row.original)}
                pinnedIds={pinnedColumnIds}
                colWidths={colWidths}
                onPreviewEnter={(id, el) => {
                  if (enableRowPreview && typeof id === "string" && /^INC-\d{6}$/.test(id)) {
                    scheduleOpen(id, el);
                  }
                }}
                onPreviewLeave={scheduleClose}
              />
            ))}
          </tbody>
        </table>
      </div>

      {paginate && (
        <TablePagination
          totalRows={data.length}
          page={activePage}
          pageSize={activePageSize}
          onPageChange={handlePageChange}
          onPageSizeChange={handlePageSizeChange}
          className="rounded-b-card"
        />
      )}
    </div>
  );
}
