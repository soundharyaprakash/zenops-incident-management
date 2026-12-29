"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export function SourceChips({ sources = [] }) {
  if (!sources?.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5 pt-1">
      {sources.map((src, i) => (
        <Link
          key={`${src.href}-${i}`}
          href={src.href}
          className="inline-flex items-center gap-0.5 rounded-full border border-border bg-surface px-2 py-0.5 font-mono text-[10px] font-medium text-primary hover:bg-selected transition-colors"
        >
          <span>{src.label}</span>
          <ArrowUpRight className="h-2.5 w-2.5" />
        </Link>
      ))}
    </div>
  );
}
