"use client";

import React, { useMemo } from "react";
import { ReactFlow, Background, Controls, MarkerType } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useCmdbData } from "@/components/providers/CmdbDataProvider";

/**
 * Mini CI Dependency Graph (1 hop upstream + current CI + 1 hop downstream).
 * Affected CI node is tinted red.
 * @param {{ ciId: string, height?: number }} props
 */
export function MiniDependencyGraph({ ciId, height = 210 }) {
  const { status, ciMap } = useCmdbData();
  const ci = ciId ? ciMap[ciId] : null;

  const { nodes, edges } = useMemo(() => {
    if (!ci) return { nodes: [], edges: [] };

    const ups = (ci.upstreamIds || []).map((id) => ciMap[id]).filter(Boolean);
    const downs = (ci.downstreamIds || []).map((id) => ciMap[id]).filter(Boolean);

    const n = [];
    const e = [];

    ups.forEach((u, idx) => {
      n.push({
        id: u.id,
        position: { x: 10, y: idx * 54 + 10 },
        data: { label: `${u.name}` },
        style: {
          fontSize: "10px",
          fontFamily: "var(--font-jetbrains-mono)",
          padding: "5px 8px",
          borderRadius: "6px",
          background: "var(--surface)",
          color: "var(--text)",
          border: "1px solid var(--border)",
          width: 135,
        },
      });
      e.push({
        id: `${u.id}-${ci.id}`,
        source: u.id,
        target: ci.id,
        markerEnd: { type: MarkerType.ArrowClosed, width: 12, height: 12 },
        style: { stroke: "var(--text-muted)" },
      });
    });

    n.push({
      id: ci.id,
      position: { x: 175, y: Math.max(10, ((Math.max(ups.length, downs.length) - 1) * 54) / 2 + 10) },
      data: { label: `● ${ci.name}` },
      style: {
        fontSize: "10px",
        fontWeight: 600,
        fontFamily: "var(--font-jetbrains-mono)",
        padding: "6px 9px",
        borderRadius: "6px",
        background: "var(--danger-bg)",
        color: "var(--danger)",
        border: "1.5px solid var(--danger)",
        width: 150,
      },
    });

    downs.forEach((d, idx) => {
      n.push({
        id: d.id,
        position: { x: 355, y: idx * 54 + 10 },
        data: { label: `${d.name}` },
        style: {
          fontSize: "10px",
          fontFamily: "var(--font-jetbrains-mono)",
          padding: "5px 8px",
          borderRadius: "6px",
          background: "var(--surface)",
          color: "var(--text)",
          border: "1px solid var(--border)",
          width: 135,
        },
      });
      e.push({
        id: `${ci.id}-${d.id}`,
        source: ci.id,
        target: d.id,
        markerEnd: { type: MarkerType.ArrowClosed, width: 12, height: 12 },
        style: { stroke: "var(--danger)" },
      });
    });

    return { nodes: n, edges: e };
  }, [ci, ciMap]);

  if (!ci) {
    const emptyMsg =
      status === "missing"
        ? "Open CMDB first to load CIs"
        : ciId && status === "ready"
        ? "CI not found"
        : "No Configuration Item linked.";
    return (
      <div className="rounded-md border border-dashed border-border p-4 text-center text-xs text-text-muted">
        {emptyMsg}
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div
        style={{ height }}
        className="w-full rounded-md border border-border bg-surface-2 overflow-hidden"
      >
        <ReactFlow
          nodes={nodes}
          edges={edges}
          fitView
          fitViewOptions={{ padding: 0.25 }}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          panOnDrag
          zoomOnScroll={false}
          proOptions={{ hideAttribution: true }}
        >
          <Background gap={16} size={1} color="var(--border)" />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
      <div className="flex items-center gap-3 text-meta text-text-muted px-0.5">
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-danger" /> Affected CI
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full border border-border bg-surface" /> Upstream / Downstream
        </span>
      </div>
    </div>
  );
}
