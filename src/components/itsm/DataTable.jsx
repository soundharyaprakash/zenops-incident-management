"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { cn } from "@/utils";
import { EmptyState } from "./EmptyState";

const DENSITY_HEIGHT = {
  compact: 34,
  default: 42,
  comfortable: 52,
};

const MemoTableRow = React.memo(function MemoTableRow({
  row,
  rowHeight,
  isSelected,
  isFocused,
  onRowClick,
  onRowHover,
  extraClassName,
  pinnedIds,
}) {
  return (
    <tr
      style={{ height: rowHeight }}
      onClick={() => onRowClick?.(row.original)}
      onMouseEnter={() => onRowHover?.(row.original)}
      className={cn(
        "group transition-colors duration-fast cursor-pointer",
        isSelected
          ? "bg-selected border-l-2 border-l-brand-500"
          : isFocused
          ? "bg-raised ring-1 ring-inset ring-brand-500/50"
          : "bg-surface hover:bg-sunken dark:hover:bg-raised",
        extraClassName
      )}
    >
      {row.getVisibleCells().map((cell, cellIdx) => {
        const allCells = row.getVisibleCells();
        const isPinned = pinnedIds?.includes(cell.column.id);
        let leftOffset = 0;
        let isLastPinned = false;
        if (isPinned) {
          for (let i = 0; i < cellIdx; i++) {
            if (pinnedIds.includes(allCells[i].column.id)) {
              leftOffset += allCells[i].column.getSize();
            }
          }
          isLastPinned = !allCells.slice(cellIdx + 1).some((c) => pinnedIds.includes(c.column.id));
        }
        return (
          <td
            key={cell.id}
            style={{
              width: cell.column.getSize(),
              minWidth: cell.column.getSize(),
              ...(isPinned ? { left: leftOffset } : {}),
            }}
            className={cn(
              "px-3 py-1 align-middle whitespace-nowrap",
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
 * Virtualized enterprise DataTable using @tanstack/react-table + @tanstack/react-virtual.
 * Supports column resizing, pinned columns, memoized rows, and density modes.
 */
export function DataTable({
  data = [],
  columns = [],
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
  maxHeight = "calc(100vh - 280px)",
}) {
  const [sorting, setSorting] = useState([]);
  const [columnSizing, setColumnSizing] = useState({});
  const parentRef = useRef(null);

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
    },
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
    getRowId: (row) => row.id,
  });

  const { rows } = table.getRowModel();
  const rowHeight = DENSITY_HEIGHT[density] || DENSITY_HEIGHT.default;

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => rowHeight,
    overscan: 10,
  });

  if (data.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  const virtualRows = rowVirtualizer.getVirtualItems();
  const totalSize = rowVirtualizer.getTotalSize();
  const paddingTop = virtualRows.length > 0 ? virtualRows[0].start : 0;
  const paddingBottom =
    virtualRows.length > 0
      ? totalSize - virtualRows[virtualRows.length - 1].end
      : 0;

  return (
    <div
      ref={parentRef}
      style={{ maxHeight }}
      className="relative overflow-auto rounded-card border border-border bg-surface shadow-card"
    >
      <table className="w-full min-w-max border-collapse text-left text-[13px]">
        <thead className="sticky top-0 z-10 bg-sunken border-b border-border">
          {table.getHeaderGroups().map((hg) => (
            <tr key={hg.id}>
              {hg.headers.map((header, hIdx) => {
                const canSort = header.column.getCanSort();
                const sorted = header.column.getIsSorted();
                const isPinnedHeader = pinnedColumnIds?.includes(header.column.id);
                let headerLeft = 0;
                let isLastPinnedHeader = false;
                if (isPinnedHeader) {
                  for (let i = 0; i < hIdx; i++) {
                    if (pinnedColumnIds.includes(hg.headers[i].column.id)) {
                      headerLeft += hg.headers[i].getSize();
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
                      width: header.getSize(),
                      minWidth: header.getSize(),
                      ...(isPinnedHeader ? { left: headerLeft } : {}),
                    }}
                    className={cn(
                      "relative h-9 px-3 text-meta font-semibold uppercase tracking-wider text-text-muted select-none whitespace-nowrap group bg-sunken",
                      isPinnedHeader && "sticky z-20",
                      isLastPinnedHeader && "border-r border-border"
                    )}
                  >
                    {header.isPlaceholder ? null : canSort ? (
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className="inline-flex items-center gap-1 hover:text-text cursor-pointer"
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {sorted === "asc" ? (
                          <ArrowUp className="h-3 w-3 text-primary" />
                        ) : sorted === "desc" ? (
                          <ArrowDown className="h-3 w-3 text-primary" />
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-40" />
                        )}
                      </button>
                    ) : (
                      flexRender(header.column.columnDef.header, header.getContext())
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

        <tbody className="divide-y divide-border">
          {paddingTop > 0 && (
            <tr>
              <td colSpan={table.getVisibleLeafColumns().length} style={{ height: paddingTop }} />
            </tr>
          )}

          {virtualRows.map((vRow) => {
            const row = rows[vRow.index];
            return (
              <MemoTableRow
                key={row.id}
                row={row}
                rowHeight={rowHeight}
                isSelected={row.getIsSelected()}
                isFocused={vRow.index === focusedIndex}
                onRowClick={onRowClick}
                onRowHover={onRowHover}
                extraClassName={getRowClassName?.(row.original)}
                pinnedIds={pinnedColumnIds}
              />
            );
          })}

          {paddingBottom > 0 && (
            <tr>
              <td colSpan={table.getVisibleLeafColumns().length} style={{ height: paddingBottom }} />
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
