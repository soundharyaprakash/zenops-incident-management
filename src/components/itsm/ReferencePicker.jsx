"use client";

import React, { useMemo, useState } from "react";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/primitives";
import { Input } from "@/components/ui/input";
import { cn } from "@/utils";

/**
 * Searchable reference combobox with recent items.
 * @param {{
 *   value: string|null,
 *   onChange: (val: string) => void,
 *   items: Array<{ id: string, label: string, sublabel?: string, badge?: string }>,
 *   placeholder?: string,
 *   emptyText?: string,
 *   disabled?: boolean,
 *   className?: string,
 *   renderItem?: (item: any) => React.ReactNode
 * }} props
 */
export function ReferencePicker({
  value,
  onChange,
  items = [],
  placeholder = "Select...",
  emptyText = "No matching records",
  disabled = false,
  className,
  renderItem,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const selected = useMemo(
    () => items.find((i) => i.id === value) || null,
    [items, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 30);
    return items
      .filter(
        (i) =>
          i.label.toLowerCase().includes(q) ||
          (i.sublabel && i.sublabel.toLowerCase().includes(q))
      )
      .slice(0, 30);
  }, [items, query]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          className={cn(
            "flex h-8 w-full items-center justify-between rounded-md border border-border bg-surface px-2.5 text-[13px] text-left hover:bg-surface-2/60 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer",
            !selected && "text-text-muted",
            className
          )}
        >
          <span className="truncate">{selected ? selected.label : placeholder}</span>
          <ChevronsUpDown className="h-3.5 w-3.5 text-text-muted shrink-0 ml-2" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[300px] p-1.5" align="start">
        <div className="relative mb-1.5">
          <Search className="absolute left-2 top-2 h-3.5 w-3.5 text-text-muted" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search..."
            className="pl-7 h-7 text-xs"
            autoFocus
          />
        </div>
        <div className="max-h-56 overflow-y-auto space-y-0.5">
          {filtered.length === 0 ? (
            <div className="py-4 text-center text-xs text-text-muted">{emptyText}</div>
          ) : (
            filtered.map((item) => {
              const isSelected = item.id === value;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onChange(item.id);
                    setOpen(false);
                    setQuery("");
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-[4px] px-2 py-1.5 text-left text-xs hover:bg-surface-2 cursor-pointer",
                    isSelected && "bg-surface-3 text-primary font-medium"
                  )}
                >
                  <div className="min-w-0 flex-1">
                    {renderItem ? (
                      renderItem(item)
                    ) : (
                      <>
                        <div className="truncate font-medium text-text">{item.label}</div>
                        {item.sublabel && (
                          <div className="truncate text-[11px] text-text-muted">
                            {item.sublabel}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                  {isSelected && <Check className="h-3.5 w-3.5 text-primary shrink-0" />}
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
