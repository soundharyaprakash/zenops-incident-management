"use client";

import React from "react";
import { cn } from "@/utils";

export const Table = React.forwardRef(function Table({ className, ...props }, ref) {
  return (
    <div className="relative w-full overflow-auto rounded-card border border-border bg-surface shadow-card dark:shadow-none">
      <table
        ref={ref}
        className={cn("w-full caption-bottom text-[13px]", className)}
        {...props}
      />
    </div>
  );
});

export const TableHeader = React.forwardRef(function TableHeader(
  { className, ...props },
  ref
) {
  return (
    <thead
      ref={ref}
      className={cn("bg-sunken [&_tr]:border-b [&_tr]:border-black/[0.06] dark:[&_tr]:border-white/[0.08]", className)}
      {...props}
    />
  );
});

export const TableBody = React.forwardRef(function TableBody(
  { className, ...props },
  ref
) {
  return (
    <tbody
      ref={ref}
      className={cn(
        "divide-y divide-black/[0.06] dark:divide-white/[0.06] [&_tr:last-child]:border-0",
        className
      )}
      {...props}
    />
  );
});

export const TableFooter = React.forwardRef(function TableFooter(
  { className, ...props },
  ref
) {
  return (
    <tfoot
      ref={ref}
      className={cn(
        "border-t border-black/[0.06] dark:border-white/[0.08] bg-sunken font-medium",
        className
      )}
      {...props}
    />
  );
});

export const TableRow = React.forwardRef(function TableRow(
  { className, ...props },
  ref
) {
  return (
    <tr
      ref={ref}
      className={cn(
        "transition-colors hover:bg-surface-2 data-[state=selected]:bg-selected",
        className
      )}
      {...props}
    />
  );
});

export const TableHead = React.forwardRef(function TableHead(
  { className, ...props },
  ref
) {
  return (
    <th
      ref={ref}
      className={cn(
        "h-9 px-3 text-left align-middle text-[11px] font-semibold uppercase tracking-wider text-text-muted [&:has([role=checkbox])]:pr-0",
        className
      )}
      {...props}
    />
  );
});

export const TableCell = React.forwardRef(function TableCell(
  { className, ...props },
  ref
) {
  return (
    <td
      ref={ref}
      className={cn(
        "px-3 py-2 align-middle text-text-default [&:has([role=checkbox])]:pr-0",
        className
      )}
      {...props}
    />
  );
});

export const TableCaption = React.forwardRef(function TableCaption(
  { className, ...props },
  ref
) {
  return (
    <caption
      ref={ref}
      className={cn("mt-3 text-xs text-text-muted", className)}
      {...props}
    />
  );
});
