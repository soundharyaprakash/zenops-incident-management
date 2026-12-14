"use client";

import React from "react";
import { cn } from "@/utils";

export function Skeleton({ className }) {
  return (
    <div
      className={cn("animate-pulse rounded-md bg-surface-2 border border-border/50", className)}
    />
  );
}

export function TableSkeleton({ rows = 8 }) {
  return (
    <div className="rounded-lg border border-border bg-surface overflow-hidden">
      <div className="h-9 border-b border-border bg-surface-2 px-4 flex items-center gap-4">
        <Skeleton className="h-3.5 w-4" />
        <Skeleton className="h-3.5 w-16" />
        <Skeleton className="h-3.5 w-20" />
        <Skeleton className="h-3.5 flex-1 max-w-md" />
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-3.5 w-28" />
      </div>
      <div className="divide-y divide-border">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="h-10 px-4 flex items-center gap-4">
            <Skeleton className="h-4 w-4" />
            <Skeleton className="h-5 w-14" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 flex-1 max-w-md" />
            <Skeleton className="h-5 w-20" />
            <Skeleton className="h-4 w-28" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function WorkspaceSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-24 w-full rounded-lg" />
      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr_320px] gap-4">
        <Skeleton className="h-[460px] rounded-lg" />
        <Skeleton className="h-[460px] rounded-lg" />
        <Skeleton className="h-[460px] rounded-lg" />
      </div>
    </div>
  );
}
