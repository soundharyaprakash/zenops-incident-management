"use client";

import React, { useMemo } from "react";
import { Eye, Flame, GitBranch, MoreHorizontal } from "lucide-react";
import { PriorityBadge } from "@/components/itsm/PriorityBadge";
import { StateBadge } from "@/components/itsm/StateBadge";
import { SlaTimer } from "@/components/itsm/SlaTimer";
import { RecordId } from "@/components/itsm/RecordId";
import { UserChip } from "@/components/itsm/UserChip";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/primitives";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { computeSlaStatus } from "@/lib/rules/slaEngine";
import { formatRelativeTime, cn } from "@/utils";

export function useQueueColumns({
  USER_MAP,
  GROUP_MAP,
  SERVICE_MAP,
  CI_MAP,
  nowMs,
  router,
  currentUserId,
  pushToast,
  formatDateTime,
  updateIncident,
  onPeekIndex,
}) {
  return useMemo(
    () => [
      {
        id: "select",
        size: 44,
        meta: { align: "center" },
        enableSorting: false,
        enableResizing: false,
        header: ({ table }) => (
          <Checkbox
            checked={table.getIsAllPageRowsSelected()}
            onCheckedChange={(v) => table.toggleAllPageRowsSelected(Boolean(v))}
            aria-label="Select current page"
          />
        ),
        cell: ({ row }) => (
          <div onClick={(e) => e.stopPropagation()}>
            <Checkbox
              checked={row.getIsSelected()}
              onCheckedChange={(v) => row.toggleSelected(Boolean(v))}
              aria-label={`Select ${row.original.id}`}
            />
          </div>
        ),
      },
      {
        accessorKey: "priority",
        header: "Priority",
        size: 112,
        cell: ({ row }) => (
          <div className="pr-1">
            <PriorityBadge priority={row.original.priority} compact />
          </div>
        ),
      },
      {
        accessorKey: "id",
        header: "ID",
        size: 148,
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <RecordId id={row.original.id} />
            {row.original.isMajor && (
              <span title="Major Incident" className="text-danger">
                <Flame className="h-3.5 w-3.5" strokeWidth={1.5} />
              </span>
            )}
            {(row.original.parentId || row.original.childCount > 0) && (
              <span
                title={
                  row.original.childCount > 0
                    ? `Parent of ${row.original.childCount} children`
                    : `Child of ${row.original.parentId}`
                }
                className="inline-flex items-center gap-0.5 text-meta font-mono text-text-muted tabular-nums"
              >
                <GitBranch className="h-3 w-3" strokeWidth={1.5} />
                {row.original.childCount > 0 && row.original.childCount}
              </span>
            )}
          </div>
        ),
      },
      {
        accessorKey: "shortDescription",
        header: "Short description",
        size: 280,
        meta: { flex: true },
        cell: ({ row }) => {
          const inc = row.original;
          const caller = USER_MAP[inc.callerId];
          const ci = CI_MAP[inc.ciId];
          const slaInfo = computeSlaStatus(inc.slaResolution, nowMs);
          return (
            <div className="min-w-0 w-full" title={inc.shortDescription}>
              <div className="flex items-center gap-1.5">
                {(slaInfo.isAtRisk || slaInfo.isBreached) && (
                  <span
                    className={cn(
                      "h-2 w-2 rounded-full shrink-0",
                      slaInfo.isBreached ? "bg-danger" : "bg-warning"
                    )}
                    title={slaInfo.isBreached ? "SLA Breached" : "SLA At Risk"}
                  />
                )}
                <span className="truncate font-medium text-text">
                  {inc.shortDescription}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-secondary text-text-muted truncate mt-0.5">
                <span>{caller?.name || "Unknown"}</span>
                {caller?.isVip && <span className="text-warning font-semibold text-meta">VIP</span>}
                {ci && (
                  <>
                    <span>·</span>
                    <span className="font-mono text-meta">{ci.name}</span>
                  </>
                )}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "state",
        header: "State",
        size: 124,
        cell: ({ row }) => <StateBadge state={row.original.state} variant="dot" />,
      },
      {
        accessorKey: "businessServiceId",
        header: "Business service",
        size: 160,
        cell: ({ row }) => (
          <span className="text-secondary text-text truncate block">
            {SERVICE_MAP[row.original.businessServiceId]?.name || "—"}
          </span>
        ),
      },
      {
        accessorKey: "assignmentGroupId",
        header: "Assignment group",
        size: 155,
        cell: ({ row }) => (
          <span className="text-secondary text-text-muted truncate block">
            {GROUP_MAP[row.original.assignmentGroupId]?.name || "—"}
          </span>
        ),
      },
      {
        accessorKey: "assignedToId",
        header: "Assigned to",
        size: 165,
        cell: ({ row }) => <UserChip userId={row.original.assignedToId} compact />,
      },
      {
        id: "sla",
        header: "SLA",
        size: 184,
        enableSorting: false,
        cell: ({ row }) => <SlaTimer sla={row.original.slaResolution} compact />,
      },
      {
        accessorKey: "updatedAt",
        header: "Updated",
        size: 112,
        cell: ({ row }) => (
          <span
            title={formatDateTime(row.original.updatedAt, { includeAbbreviation: true })}
            className="text-secondary text-text-muted tabular-nums"
          >
            {formatRelativeTime(row.original.updatedAt)}
          </span>
        ),
      },
      // Optional columns
      {
        accessorKey: "channel",
        header: "Channel",
        size: 110,
        cell: ({ row }) => <span className="text-secondary text-text-muted">{row.original.channel}</span>,
      },
      {
        accessorKey: "category",
        header: "Category",
        size: 130,
        cell: ({ row }) => (
          <span className="text-secondary text-text-muted">
            {row.original.category} › {row.original.subcategory}
          </span>
        ),
      },
      {
        id: "location",
        header: "Location",
        size: 110,
        cell: ({ row }) => (
          <span className="text-secondary text-text-muted">
            {USER_MAP[row.original.callerId]?.location || "—"}
          </span>
        ),
      },
      {
        accessorKey: "reopenCount",
        header: "Reopens",
        size: 88,
        meta: { align: "right" },
        cell: ({ row }) => (
          <span className="block text-right text-secondary font-mono tabular-nums">
            {row.original.reopenCount || 0}
          </span>
        ),
      },
      {
        accessorKey: "usersAffected",
        header: "Users",
        size: 88,
        meta: { align: "right" },
        cell: ({ row }) => (
          <span className="block text-right text-secondary font-mono tabular-nums">
            {row.original.usersAffected || 1}
          </span>
        ),
      },
      {
        id: "actions",
        header: "",
        size: 72,
        meta: { align: "right" },
        enableSorting: false,
        enableResizing: false,
        cell: ({ row }) => (
          <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
            <Button
              size="icon-sm"
              variant="ghost"
              title="Quick peek"
              onClick={() => onPeekIndex(row.index)}
            >
              <Eye className="h-3.5 w-3.5 text-text-muted" strokeWidth={1.5} />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon-sm" variant="ghost" aria-label="Row actions">
                  <MoreHorizontal className="h-3.5 w-3.5" strokeWidth={1.5} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => router.push(`/incidents/${row.original.id}`)}>
                  Open workspace
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    const prev = row.original.assignedToId;
                    updateIncident(row.original.id, {
                      assignedToId: currentUserId,
                      state: row.original.state === "New" ? "Assigned" : row.original.state,
                    }).then(() =>
                      pushToast({
                        title: `Assigned ${row.original.id} to you`,
                        variant: "success",
                        onUndo: () => updateIncident(row.original.id, { assignedToId: prev }),
                      })
                    );
                  }}
                >
                  Assign to me
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ),
      },
    ],
    [USER_MAP, GROUP_MAP, SERVICE_MAP, CI_MAP, nowMs, router, currentUserId, pushToast, formatDateTime, updateIncident, onPeekIndex]
  );
}
