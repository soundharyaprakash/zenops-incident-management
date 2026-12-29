"use client";

import React from "react";

export function CategoriesTab({ settings }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
      <h2 className="text-section font-semibold">Categories & Subcategories</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
        {Object.entries(settings.categoryTree).map(([cat, subs]) => (
          <div key={cat} className="rounded-md border border-border bg-surface-2 p-3">
            <div className="font-semibold text-text mb-1.5">{cat}</div>
            <ul className="space-y-1 text-text-muted">
              {subs.map((s) => (
                <li key={s}>• {s}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
