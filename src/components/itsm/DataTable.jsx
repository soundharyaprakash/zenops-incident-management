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

/**
 * Virtualized enterprise DataTable using @tanstack/react-table + @tanstack/react-virtual.
 */
export function DataTable({
  data = [],
  columns = [],
  density = "default",
  rowSelection = {},
  onRowSelectionChange,
  columnVisibility = {},
  onColumnVisibilityChange,
  focusedIndex = -1,
  onRowClick,
  onRowHover,
  getRowClassName,
  emptyTitle = "No records found",
  emptyDescription = "Try adjusting your filters or search query.",
  maxHeight = "calc(100vh - 280px)",
}) {
  const [sorting, setSorting] = useState([]);
  const parentRef = useRef(null);

  const memoCols = useMemo(() => columns, [columns]);

  const table = useReactTable({
    data,
    columns: memoCols,
    state: {
      sorting,
      rowSelection,
      columnVisibility,
    },
    enableRowSelection: true,
    onSortingChange: setSorting,
    onRowSelectionChange,
    onColumnVisibilityChange,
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
      className="relative overflow-auto rounded-lg border border-border bg-surface"
    >
      <table className="w-full border-collapse text-left text-[13px]">
        <thead className="sticky top-0 z-10 bg-surface-2 border-b border-border">
          {table.getHeaderGroups().map((hg) => (
            <tr key={hg.id}>
              {hg.headers.map((header) => {
                const canSort = header.column.getCanSort();
                const sorted = header.column.getIsSorted();
                return (
                  <th
                    key={header.id}
                    style={{ width: header.getSize() }}
                    className="h-9 px-3 text-[11px] font-semibold uppercase tracking-wider text-text-muted select-none whitespace-nowrap"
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
            const isSelected = row.getIsSelected();
            const isFocused = vRow.index === focusedIndex;

            return (
              <tr
                key={row.id}
                data-index={vRow.index}
                style={{ height: rowHeight }}
                onClick={() => onRowClick?.(row.original)}
                onMouseEnter={() => onRowHover?.(row.original)}
                className={cn(
                  "transition-colors duration-fast cursor-pointer",
                  isSelected
                    ? "bg-surface-3"
                    : isFocused
                    ? "bg-surface-2 ring-1 ring-inset ring-primary/50"
                    : "hover:bg-surface-2/70",
                  getRowClassName?.(row.original)
                )}
              >
                {row.getVisibleCells().map((cell) => (
                  <td
                    key={cell.id}
                    className="px-3 py-1 align-middle whitespace-nowrap"
                  >
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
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
