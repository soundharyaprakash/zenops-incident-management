"use client";

import React from "react";

export function MatrixTab({ settings, onMatrixChange }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
      <div>
        <h2 className="text-section font-semibold">Impact × Urgency Priority Matrix</h2>
        <p className="text-secondary text-text-muted">
          Applies immediately to new incidents for this tenant. Uses standard P1–P4 matrix (Impact × Urgency).
        </p>
      </div>
      {/* Mobile stacked cards (< 768px) */}
      <div className="md:hidden space-y-3">
        {[1, 2, 3].map((imp) => (
          <div key={imp} className="rounded-lg border border-border bg-sunken/40 p-3 space-y-2.5">
            <div className="text-xs font-semibold text-text-default">
              Impact: {imp === 1 ? "1 – High" : imp === 2 ? "2 – Medium" : "3 – Low"}
            </div>
            <div className="grid grid-cols-1 gap-2">
              {[1, 2, 3].map((urg) => {
                const key = `${imp}-${urg}`;
                return (
                  <label key={urg} className="flex items-center justify-between gap-3 text-xs">
                    <span className="text-text-muted shrink-0">
                      Urgency {urg === 1 ? "1 – High" : urg === 2 ? "2 – Medium" : "3 – Low"}
                    </span>
                    <select
                      value={settings.priorityMatrix[key] ?? 4}
                      onChange={(e) => onMatrixChange(imp, urg, e.target.value)}
                      className="h-10 w-36 rounded border border-border bg-surface px-2 font-mono text-base lg:text-xs"
                    >
                      <option value={1}>P1 Critical</option>
                      <option value={2}>P2 High</option>
                      <option value={3}>P3 Moderate</option>
                      <option value={4}>P4 Low</option>
                    </select>
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <table className="hidden md:table w-full max-w-lg border-collapse text-xs">
        <thead>
          <tr className="text-text-muted">
            <th className="p-2 text-left">Impact \ Urgency</th>
            <th className="p-2">1 – High</th>
            <th className="p-2">2 – Medium</th>
            <th className="p-2">3 – Low</th>
          </tr>
        </thead>
        <tbody>
          {[1, 2, 3].map((imp) => (
            <tr key={imp} className="border-t border-border">
              <td className="p-2 font-medium">
                {imp === 1 ? "1 – High" : imp === 2 ? "2 – Medium" : "3 – Low"}
              </td>
              {[1, 2, 3].map((urg) => {
                const key = `${imp}-${urg}`;
                return (
                  <td key={urg} className="p-2">
                    <select
                      value={settings.priorityMatrix[key] ?? 4}
                      onChange={(e) => onMatrixChange(imp, urg, e.target.value)}
                      className="h-8 w-full rounded border border-border bg-surface px-2 font-mono"
                    >
                      <option value={1}>P1 Critical</option>
                      <option value={2}>P2 High</option>
                      <option value={3}>P3 Moderate</option>
                      <option value={4}>P4 Low</option>
                    </select>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
