"use client";

import React from "react";
import { UserPlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/itsm/ConfirmDialog";

export function QueueBulkBar({
  selectedIds,
  items,
  GROUPS,
  setRowSelection,
  onBulkAssignMe,
  onBulkGroup,
  onBulkResolve,
  bulkPriorityModal,
  setBulkPriorityModal,
  bulkPriorityVal,
  setBulkPriorityVal,
  bulkPriorityReason,
  setBulkPriorityReason,
  bulkCommentModal,
  setBulkCommentModal,
  bulkCommentText,
  setBulkCommentText,
  bulkResolveConfirm,
  setBulkResolveConfirm,
  renameViewModal,
  setRenameViewModal,
  renameDraft,
  setRenameDraft,
  activeView,
  updateSavedView,
  updateIncident,
  addJournalEntry,
  pushToast,
}) {
  return (
    <>
      {selectedIds.length > 0 && (
        <div className="fixed bottom-[calc(54px+env(safe-area-inset-bottom))] md:bottom-5 left-1/2 -translate-x-1/2 z-30 w-[calc(100vw-24px)] md:w-auto max-w-2xl flex flex-wrap items-center justify-center gap-2 rounded-xl border border-border bg-surface px-3.5 py-2.5 text-xs shadow-xl">
          <span className="font-semibold text-primary tabular-nums">
            {selectedIds.length} selected
          </span>
          {selectedIds.length < items.length && (
            <button
              type="button"
              onClick={() => {
                const all = {};
                items.forEach((i) => { all[i.id] = true; });
                setRowSelection(all);
              }}
              className="text-primary hover:underline cursor-pointer"
            >
              Select all {items.length} matching
            </button>
          )}
          <div className="h-4 w-px bg-border" />
          <Button size="xs" variant="secondary" onClick={onBulkAssignMe}>
            <UserPlus className="h-3 w-3" /> Assign to me
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="xs" variant="secondary">Assign to group</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="center">
              {GROUPS.map((g) => (
                <DropdownMenuItem key={g.id} onClick={() => onBulkGroup(g.id)}>
                  {g.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button size="xs" variant="secondary" onClick={() => setBulkPriorityModal(true)}>
            Priority
          </Button>
          <Button size="xs" variant="secondary" onClick={() => setBulkCommentModal(true)}>
            Comment
          </Button>
          <Button size="xs" variant="primary" onClick={() => setBulkResolveConfirm(true)}>
            Resolve
          </Button>
          <button
            type="button"
            onClick={() => setRowSelection({})}
            className="rounded p-1 text-text-muted hover:text-text cursor-pointer"
            aria-label="Clear selection"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Bulk Resolve Light Confirm */}
      <ConfirmDialog
        open={bulkResolveConfirm}
        onOpenChange={setBulkResolveConfirm}
        title={`Resolve ${selectedIds.length} incidents?`}
        description="Selected incidents will transition to Resolved and stop their SLA clocks."
        confirmLabel={`Resolve ${selectedIds.length}`}
        onConfirm={onBulkResolve}
      />

      {/* Bulk Priority Modal */}
      <Dialog open={bulkPriorityModal} onOpenChange={setBulkPriorityModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change Priority ({selectedIds.length} incidents)</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-medium text-text-muted mb-1">New Priority</label>
              <select
                value={bulkPriorityVal}
                onChange={(e) => setBulkPriorityVal(Number(e.target.value))}
                className="h-8 w-full rounded-md border border-border bg-surface px-2.5 text-[13px]"
              >
                <option value={1}>P1 Critical</option>
                <option value={2}>P2 High</option>
                <option value={3}>P3 Moderate</option>
                <option value={4}>P4 Low</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-text-muted mb-1">
                Override Reason <span className="text-danger">*</span>
              </label>
              <Textarea
                value={bulkPriorityReason}
                onChange={(e) => setBulkPriorityReason(e.target.value)}
                placeholder="Reason for priority change…"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setBulkPriorityModal(false)}>Cancel</Button>
            <Button
              variant="primary"
              disabled={!bulkPriorityReason.trim()}
              onClick={async () => {
                const snapshots = selectedIds.map((id) => {
                  const inc = items.find((i) => i.id === id);
                  return { id, prevPriority: inc?.priority };
                });
                for (const id of selectedIds) {
                  await updateIncident(id, {
                    priority: bulkPriorityVal,
                    priorityOverridden: true,
                    priorityOverrideReason: bulkPriorityReason.trim(),
                  });
                }
                setBulkPriorityModal(false);
                setBulkPriorityReason("");
                setRowSelection({});
                pushToast({
                  title: "Updated priority on selected incidents",
                  variant: "success",
                  onUndo: async () => {
                    for (const s of snapshots) {
                      await updateIncident(s.id, { priority: s.prevPriority, priorityOverridden: false });
                    }
                  },
                });
              }}
            >
              Apply
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Comment Modal */}
      <Dialog open={bulkCommentModal} onOpenChange={setBulkCommentModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Comment ({selectedIds.length} incidents)</DialogTitle>
          </DialogHeader>
          <Textarea
            value={bulkCommentText}
            onChange={(e) => setBulkCommentText(e.target.value)}
            placeholder="Comment visible to callers…"
          />
          <DialogFooter>
            <Button variant="secondary" onClick={() => setBulkCommentModal(false)}>Cancel</Button>
            <Button
              variant="primary"
              disabled={!bulkCommentText.trim()}
              onClick={async () => {
                for (const id of selectedIds) {
                  await addJournalEntry(id, { type: "comment", body: bulkCommentText.trim() });
                }
                setBulkCommentModal(false);
                setBulkCommentText("");
                setRowSelection({});
                pushToast({ title: "Added comment to selected incidents", variant: "success" });
              }}
            >
              Post Comment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rename View Modal */}
      <Dialog open={renameViewModal} onOpenChange={setRenameViewModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename Saved View</DialogTitle>
          </DialogHeader>
          <Input value={renameDraft} onChange={(e) => setRenameDraft(e.target.value)} />
          <DialogFooter>
            <Button variant="secondary" onClick={() => setRenameViewModal(false)}>Cancel</Button>
            <Button
              variant="primary"
              disabled={!renameDraft.trim()}
              onClick={() => {
                if (activeView) {
                  updateSavedView(activeView.id, { name: renameDraft.trim() });
                  pushToast({ title: "View renamed", variant: "success" });
                }
                setRenameViewModal(false);
              }}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
