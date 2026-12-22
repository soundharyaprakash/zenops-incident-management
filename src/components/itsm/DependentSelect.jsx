"use client";

import React from "react";
import { cn } from "@/utils";

/**
 * Dependent Category -> Subcategory picklists.
 */
export function DependentSelect({
  tree,
  category,
  subcategory,
  onCategoryChange,
  onSubcategoryChange,
  className,
}) {
  const categories = Object.keys(tree || {});
  const subcategories = (tree && tree[category]) || [];

  return (
    <div className={cn("grid grid-cols-1 sm:grid-cols-2 gap-2.5", className)}>
      <div>
        <label className="block text-xs font-medium text-text-muted mb-1">
          Category
        </label>
        <select
          value={category || ""}
          onChange={(e) => {
            const nextCat = e.target.value;
            const nextSubs = tree[nextCat] || [];
            onCategoryChange(nextCat);
            onSubcategoryChange(nextSubs[0] || "");
          }}
          className="h-8 w-full rounded-input border border-border dark:ring-1 dark:ring-white/15 bg-sunken px-2.5 text-[13px] text-text"
        >
          <option value="" disabled>
            Select category…
          </option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-medium text-text-muted mb-1">
          Subcategory
        </label>
        <select
          value={subcategory || ""}
          onChange={(e) => onSubcategoryChange(e.target.value)}
          disabled={!subcategories.length}
          className="h-8 w-full rounded-input border border-border dark:ring-1 dark:ring-white/15 bg-sunken px-2.5 text-[13px] text-text disabled:opacity-50"
        >
          <option value="" disabled>
            Select subcategory…
          </option>
          {subcategories.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
