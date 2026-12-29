"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import { cn } from "@/utils";

export const DEFAULT_PAGE_SIZE = 15;
export const PAGE_SIZE_OPTIONS = [15, 50, 100];

export function readSavedPageSize(tableId) {
  if (typeof window === "undefined" || !tableId) return DEFAULT_PAGE_SIZE;
  try {
    const raw = Number(window.localStorage.getItem(`zenops-pagesize-${tableId}`));
    return PAGE_SIZE_OPTIONS.includes(raw) ? raw : DEFAULT_PAGE_SIZE;
  } catch {
    return DEFAULT_PAGE_SIZE;
  }
}

export function writeSavedPageSize(tableId, size) {
  if (typeof window === "undefined" || !tableId) return;
  try {
    window.localStorage.setItem(`zenops-pagesize-${tableId}`, String(size));
  } catch {
    // ignore
  }
}

function buildPageNumbers(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = new Set([1, totalPages, currentPage, currentPage - 1, currentPage + 1]);
  const sorted = Array.from(pages)
    .filter((p) => p >= 1 && p <= totalPages)
    .sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) out.push("...");
    out.push(sorted[i]);
  }
  return out;
}

/**
 * Redesigned shared pagination footer for every ZenOps table & mobile card list.
 * - Left: "Showing 1–15 of 239" + thin brand-gradient progress bar.
 * - Centre: segmented rows-per-page control (15 | 50 | 100) with sliding active indicator.
 * - Right: rounded pill group with first/prev/page numbers/next/last + "Go to page" (>7 pages).
 * - Keyboard Left/Right arrows change page when focused inside the pagination bar.
 * - Automatically hides when totalRows <= 15 (default minimum page size).
 */
export function TablePagination({
  totalRows = 0,
  page = 1, // 1-indexed
  pageSize = DEFAULT_PAGE_SIZE,
  onPageChange,
  onPageSizeChange,
  className,
  compact = false,
}) {
  const [jumpValue, setJumpValue] = useState("");
  const sizeIndex = Math.max(0, PAGE_SIZE_OPTIONS.indexOf(pageSize));
  const pillGroupRef = useRef(null);
  const pageBtnRefs = useRef({});
  const [indicator, setIndicator] = useState({ left: 0, width: 0, ready: false });

  const totalPages = Math.max(1, Math.ceil(totalRows / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = totalRows === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = Math.min(totalRows, safePage * pageSize);
  const progressPct = totalRows > 0 ? Math.min(100, Math.round((end / totalRows) * 100)) : 0;
  const pages = buildPageNumbers(safePage, totalPages);

  // Measure active page button to slide the gradient pill smoothly
  useEffect(() => {
    const activeBtn = pageBtnRefs.current[safePage];
    const container = pillGroupRef.current;
    if (!activeBtn || !container || compact) {
      setIndicator((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }
    const cRect = container.getBoundingClientRect();
    const bRect = activeBtn.getBoundingClientRect();
    setIndicator({
      left: bRect.left - cRect.left,
      width: bRect.width,
      ready: true,
    });
  }, [safePage, totalPages, totalRows, compact]);

  if (totalRows <= DEFAULT_PAGE_SIZE && pageSize === DEFAULT_PAGE_SIZE) {
    return null;
  }

  const handleKeyDown = (e) => {
    const tag = e.target?.tagName?.toLowerCase();
    if (tag === "input" || tag === "select") return;
    if (e.key === "ArrowLeft" && safePage > 1) {
      e.preventDefault();
      onPageChange?.(safePage - 1);
    } else if (e.key === "ArrowRight" && safePage < totalPages) {
      e.preventDefault();
      onPageChange?.(safePage + 1);
    }
  };

  const handleJumpSubmit = (e) => {
    e.preventDefault();
    const n = Number(jumpValue);
    if (Number.isInteger(n) && n >= 1 && n <= totalPages) {
      onPageChange?.(n);
      setJumpValue("");
    }
  };

  return (
    <nav
      aria-label="Table pagination"
      onKeyDown={handleKeyDown}
      className={cn(
        "border-t border-border bg-surface px-4 py-3 text-xs text-text-muted",
        className
      )}
    >
      {/* Mobile / Compact layout (no horizontal scroll) */}
      <div className={cn("flex-col gap-2.5", compact ? "flex" : "flex md:hidden")}>
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => onPageChange?.(safePage - 1)}
            aria-label="Previous page"
            className="inline-flex h-10 px-3 items-center gap-1 rounded-full border border-border bg-surface text-text-default hover:bg-sunken disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Prev</span>
          </button>

          <span className="font-medium tabular-nums text-text-default">
            Page <strong>{safePage}</strong> of <strong>{totalPages}</strong>
          </span>

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange?.(safePage + 1)}
            aria-label="Next page"
            className="inline-flex h-10 px-3 items-center gap-1 rounded-full border border-border bg-surface text-text-default hover:bg-sunken disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            <span>Next</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="tabular-nums text-[11px]">
            Showing <strong className="text-text-default">{start}–{end}</strong> of{" "}
            <strong className="text-text-default">{totalRows}</strong>
          </span>

          {onPageSizeChange && (
            <div className="relative inline-grid grid-cols-3 rounded-full border border-border bg-sunken p-0.5">
              <span
                aria-hidden="true"
                style={{ transform: `translateX(${sizeIndex * 100}%)` }}
                className="absolute inset-y-0.5 left-0.5 w-[calc((100%-4px)/3)] rounded-full shadow-sm transition-transform duration-200 ease-out motion-reduce:transition-none"
              >
                <span className="block h-full w-full rounded-full bg-gradient-to-r from-[#0166FC] to-[#0A7FE0]" />
              </span>
              {PAGE_SIZE_OPTIONS.map((opt) => {
                const active = opt === pageSize;
                return (
                  <button
                    key={opt}
                    type="button"
                    aria-label={`Show ${opt} rows per page`}
                    onClick={() => onPageSizeChange(opt)}
                    className={cn(
                      "relative z-10 h-8 min-w-[38px] px-2 font-mono text-[11px] font-semibold rounded-full cursor-pointer transition-colors",
                      active ? "text-white" : "text-text-muted hover:text-text-default"
                    )}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Desktop layout: Left (count + progress) | Centre (15 | 50 | 100) | Right (pill group + jump) */}
      {!compact && (
        <div className="hidden md:grid md:grid-cols-[1fr_auto_1fr] items-center gap-4">
          {/* Left: Showing count + thin brand-gradient progress bar */}
          <div className="min-w-0 space-y-1.5 max-w-[220px]">
            <div className="tabular-nums text-[12px] text-text-muted whitespace-nowrap">
              Showing{" "}
              <strong className="font-semibold text-text-default">{start}–{end}</strong> of{" "}
              <strong className="font-semibold text-text-default">{totalRows}</strong>
            </div>
            <div
              className="h-[3px] w-full rounded-full bg-sunken overflow-hidden"
              role="progressbar"
              aria-valuenow={progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Progress through list"
            >
              <div
                className="h-full rounded-full transition-[width] duration-300 ease-out motion-reduce:transition-none"
                style={{
                  width: `${progressPct}%`,
                  background: "var(--zen-brand-gradient, linear-gradient(90deg, #0166FC, #01B5F9, #06DAE1, #34F4B8))",
                }}
              />
            </div>
          </div>

          {/* Centre: Segmented control for rows per page (15 | 50 | 100) */}
          {onPageSizeChange ? (
            <div className="flex items-center gap-2 justify-self-center">
              <span className="text-[11px] text-text-muted whitespace-nowrap">Rows</span>
              <div
                role="group"
                aria-label="Rows per page"
                className="relative inline-grid grid-cols-3 rounded-full border border-border bg-sunken p-0.5"
              >
                <span
                  aria-hidden="true"
                  style={{ transform: `translateX(${sizeIndex * 100}%)` }}
                  className="absolute inset-y-0.5 left-0.5 w-[calc((100%-4px)/3)] rounded-full transition-transform duration-200 ease-out motion-reduce:transition-none shadow-[0_2px_10px_-2px_rgba(1,102,252,0.55)]"
                >
                  <span className="block h-full w-full rounded-full bg-gradient-to-r from-[#0166FC] to-[#0A7FE0]" />
                </span>
                {PAGE_SIZE_OPTIONS.map((opt) => {
                  const active = opt === pageSize;
                  return (
                    <button
                      key={opt}
                      type="button"
                      aria-label={`Show ${opt} rows per page`}
                      aria-pressed={active}
                      onClick={() => onPageSizeChange(opt)}
                      className={cn(
                        "relative z-10 h-8 min-w-[40px] px-2.5 font-mono text-[11px] font-semibold rounded-full cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                        active ? "text-white" : "text-text-muted hover:text-text-default"
                      )}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div />
          )}

          {/* Right: Rounded pill group + optional "Go to page" input */}
          <div className="flex items-center justify-end gap-2.5">
            <div
              ref={pillGroupRef}
              className="relative inline-flex items-center gap-0.5 rounded-full border border-border bg-sunken/60 p-1"
            >
              {/* Sliding active page indicator */}
              {indicator.ready && (
                <span
                  aria-hidden="true"
                  style={{
                    transform: `translateX(${indicator.left}px)`,
                    width: indicator.width,
                  }}
                  className="pointer-events-none absolute top-1 bottom-1 left-0 rounded-full bg-gradient-to-r from-[#0166FC] to-[#0A7FE0] shadow-[0_2px_12px_-2px_rgba(1,102,252,0.55)] transition-[transform,width] duration-200 ease-out motion-reduce:transition-none"
                />
              )}

              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => onPageChange?.(1)}
                aria-label="First page"
                className="group relative z-10 inline-flex h-8 w-8 items-center justify-center rounded-full text-text-muted hover:bg-surface hover:text-text-default disabled:opacity-35 disabled:pointer-events-none cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              >
                <ChevronsLeft className="h-3.5 w-3.5 transition-transform duration-150 group-hover:-translate-x-[2px] motion-reduce:transition-none" />
              </button>

              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => onPageChange?.(safePage - 1)}
                aria-label="Previous page"
                className="group relative z-10 inline-flex h-8 w-8 items-center justify-center rounded-full text-text-muted hover:bg-surface hover:text-text-default disabled:opacity-35 disabled:pointer-events-none cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              >
                <ChevronLeft className="h-3.5 w-3.5 transition-transform duration-150 group-hover:-translate-x-[2px] motion-reduce:transition-none" />
              </button>

              {pages.map((p, idx) =>
                p === "..." ? (
                  <span key={`gap-${idx}`} className="relative z-10 px-1.5 text-text-muted select-none">
                    …
                  </span>
                ) : (
                  <button
                    key={p}
                    ref={(el) => {
                      if (el) pageBtnRefs.current[p] = el;
                    }}
                    type="button"
                    onClick={() => onPageChange?.(p)}
                    aria-label={`Page ${p}`}
                    aria-current={p === safePage ? "page" : undefined}
                    className={cn(
                      "relative z-10 inline-flex h-8 min-w-[32px] items-center justify-center rounded-full px-2 font-mono text-xs tabular-nums cursor-pointer transition-all duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                      p === safePage
                        ? "text-white font-semibold"
                        : "bg-transparent text-text-secondary hover:bg-surface/90 hover:text-text-default hover:-translate-y-px"
                    )}
                  >
                    {p}
                  </button>
                )
              )}

              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => onPageChange?.(safePage + 1)}
                aria-label="Next page"
                className="group relative z-10 inline-flex h-8 w-8 items-center justify-center rounded-full text-text-muted hover:bg-surface hover:text-text-default disabled:opacity-35 disabled:pointer-events-none cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              >
                <ChevronRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-[2px] motion-reduce:transition-none" />
              </button>

              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => onPageChange?.(totalPages)}
                aria-label="Last page"
                className="group relative z-10 inline-flex h-8 w-8 items-center justify-center rounded-full text-text-muted hover:bg-surface hover:text-text-default disabled:opacity-35 disabled:pointer-events-none cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              >
                <ChevronsRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-[2px] motion-reduce:transition-none" />
              </button>
            </div>

            {totalPages > 7 && (
              <form onSubmit={handleJumpSubmit} className="inline-flex items-center gap-1.5">
                <label htmlFor="zen-page-jump" className="sr-only">
                  Go to page
                </label>
                <input
                  id="zen-page-jump"
                  type="number"
                  min={1}
                  max={totalPages}
                  value={jumpValue}
                  onChange={(e) => setJumpValue(e.target.value)}
                  placeholder="Go to"
                  aria-label={`Go to page (1 to ${totalPages})`}
                  className="h-8 w-16 rounded-full border border-border bg-surface px-2.5 text-center font-mono text-xs text-text-default placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/50"
                />
              </form>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
