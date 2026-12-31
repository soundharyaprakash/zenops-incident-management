"use client";

import React, { useMemo, useState } from "react";
import { Check, Search, Shield, UserCheck, UserX, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ROLES, useIncidentStore } from "@/store/useIncidentStore";
import {
  APPROVAL_STATUSES,
  approveAccount,
  clearAuthSession,
  getAuthSession,
  listSafeAccounts,
  rejectAccount,
  setAccountEnabled,
  updateAccountRole,
} from "@/lib/auth/demoAuth";
import { recordAuditEvent } from "@/services/incident-service";
import { cn } from "@/utils";

function getStatusBadge(acct) {
  if (acct.enabled === false) {
    return { label: "Disabled", cls: "bg-sunken text-text-muted border-border" };
  }
  if (acct.verified === false) {
    return { label: "Unverified OTP", cls: "bg-warning-bg text-warning border-warning/30" };
  }
  if (acct.approvalStatus === APPROVAL_STATUSES.PENDING) {
    return { label: "Pending approval", cls: "bg-warning-bg text-warning border-warning/30" };
  }
  if (acct.approvalStatus === APPROVAL_STATUSES.REJECTED) {
    return { label: "Rejected", cls: "bg-danger-bg text-danger border-danger-border" };
  }
  return { label: "Active", cls: "bg-success-bg text-success border-success/30" };
}

export function UsersTab() {
  const currentRole = useIncidentStore((s) => s.currentRole);
  const currentUserId = useIncidentStore((s) => s.currentUserId);
  const pushToast = useIncidentStore((s) => s.pushToast);

  const [accounts, setAccounts] = useState(() => listSafeAccounts());
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all"); // all | pending | active | disabled

  const refresh = () => setAccounts(listSafeAccounts());

  const actor = useMemo(() => {
    const session = getAuthSession();
    return {
      actorId: session?.userId || currentUserId || "usr-17",
      actorName: session?.name || "Admin",
      role: currentRole || "Admin",
    };
  }, [currentRole, currentUserId]);

  const audit = (targetEmail, field, oldValue, newValue) => {
    recordAuditEvent({
      ...actor,
      action: "user.management",
      targetType: "system",
      targetId: targetEmail,
      field,
      oldValue: String(oldValue ?? "—"),
      newValue: String(newValue ?? "—"),
      source: "ui",
    });
  };

  const pendingCount = useMemo(
    () =>
      accounts.filter(
        (a) => a.approvalStatus === APPROVAL_STATUSES.PENDING && a.enabled !== false
      ).length,
    [accounts]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accounts.filter((a) => {
      if (filter === "pending" && a.approvalStatus !== APPROVAL_STATUSES.PENDING) return false;
      if (filter === "disabled" && a.enabled !== false) return false;
      if (
        filter === "active" &&
        (a.enabled === false ||
          a.verified === false ||
          a.approvalStatus === APPROVAL_STATUSES.PENDING ||
          a.approvalStatus === APPROVAL_STATUSES.REJECTED)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        String(a.name || "").toLowerCase().includes(q) ||
        String(a.email || "").toLowerCase().includes(q) ||
        String(a.department || "").toLowerCase().includes(q) ||
        String(a.role || "").toLowerCase().includes(q)
      );
    });
  }, [accounts, search, filter]);

  const handleApprove = (email) => {
    const res = approveAccount(email);
    if (!res.ok) {
      pushToast({ title: res.error, variant: "danger" });
      return;
    }
    audit(email, "approvalStatus", res.oldValue, res.newValue);
    refresh();
    pushToast({ title: `Approved ${email}`, variant: "success" });
  };

  const handleReject = (email) => {
    const res = rejectAccount(email);
    if (!res.ok) {
      pushToast({ title: res.error, variant: "danger" });
      return;
    }
    audit(email, "approvalStatus", res.oldValue, res.newValue);
    refresh();
    pushToast({ title: `Rejected ${email}`, variant: "warning" });
  };

  const handleRoleChange = (email, nextRole) => {
    const res = updateAccountRole(email, nextRole);
    if (!res.ok) {
      pushToast({ title: res.error, variant: "danger" });
      return;
    }
    audit(email, "role", res.oldValue, res.newValue);
    refresh();
    pushToast({ title: `Updated role for ${email} to ${nextRole}`, variant: "success" });
  };

  const handleToggleEnabled = (acct) => {
    const nextEnabled = acct.enabled === false;
    const res = setAccountEnabled(acct.email, nextEnabled);
    if (!res.ok) {
      pushToast({ title: res.error, variant: "danger" });
      return;
    }
    audit(acct.email, "enabled", res.oldValue, res.newValue);
    // If Admin disabled their own active account, sign out immediately
    const active = getAuthSession();
    if (!nextEnabled && active && active.email.toLowerCase() === acct.email.toLowerCase()) {
      clearAuthSession();
      window.location.href = "/login";
      return;
    }
    refresh();
    pushToast({
      title: nextEnabled ? `Enabled ${acct.email}` : `Disabled ${acct.email}`,
      variant: nextEnabled ? "success" : "warning",
    });
  };

  return (
    <div className="rounded-lg border border-border bg-surface overflow-hidden">
      <div className="p-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-text-default flex items-center gap-2">
            <Shield className="h-4 w-4 text-primary" />
            User Management
            {pendingCount > 0 && (
              <span className="inline-flex items-center rounded-full bg-warning-bg border border-warning/30 px-2 py-0.5 text-[11px] font-medium text-warning">
                {pendingCount} pending
              </span>
            )}
          </h3>
          <p className="text-xs text-text-muted mt-0.5">
            Approve or reject signups, change roles, and enable or disable accounts. All changes are audited.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search users…"
              className="h-8 pl-8 w-44 text-xs"
            />
          </div>
          <select
            aria-label="Filter users"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="h-8 rounded-md border border-border bg-surface px-2 text-xs text-text-default outline-none focus:border-primary"
          >
            <option value="all">All ({accounts.length})</option>
            <option value="pending">Pending ({pendingCount})</option>
            <option value="active">Active</option>
            <option value="disabled">Disabled</option>
          </select>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-sunken text-text-muted border-b border-border">
            <tr>
              <th className="px-3 py-2 font-semibold">User</th>
              <th className="px-3 py-2 font-semibold">Department</th>
              <th className="px-3 py-2 font-semibold">Status</th>
              <th className="px-3 py-2 font-semibold">Role</th>
              <th className="px-3 py-2 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-text-muted">
                  No matching users found.
                </td>
              </tr>
            ) : (
              filtered.map((acct) => {
                const badge = getStatusBadge(acct);
                const isPending = acct.approvalStatus === APPROVAL_STATUSES.PENDING;
                const isEnabled = acct.enabled !== false;
                return (
                  <tr key={acct.email} className="hover:bg-sunken/50">
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-text-default">{acct.name}</div>
                      <div className="text-[11px] text-text-muted font-mono">{acct.email}</div>
                      {acct.phone && (
                        <div className="text-[11px] text-text-muted">{acct.phone}</div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-text-secondary">
                      {acct.department || "—"}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap",
                          badge.cls
                        )}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <select
                        aria-label={`Role for ${acct.email}`}
                        value={acct.role}
                        onChange={(e) => handleRoleChange(acct.email, e.target.value)}
                        className="h-7 rounded-md border border-border bg-surface px-1.5 text-xs text-text-default outline-none focus:border-primary"
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {isPending && (
                          <>
                            <Button
                              type="button"
                              size="xs"
                              variant="primary"
                              onClick={() => handleApprove(acct.email)}
                              title="Approve user"
                            >
                              <Check className="h-3 w-3" />
                              Approve
                            </Button>
                            <Button
                              type="button"
                              size="xs"
                              variant="danger"
                              onClick={() => handleReject(acct.email)}
                              title="Reject user"
                            >
                              <X className="h-3 w-3" />
                              Reject
                            </Button>
                          </>
                        )}
                        <Button
                          type="button"
                          size="xs"
                          variant="secondary"
                          onClick={() => handleToggleEnabled(acct)}
                          title={isEnabled ? "Disable account" : "Enable account"}
                        >
                          {isEnabled ? (
                            <>
                              <UserX className="h-3 w-3" />
                              Disable
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3 w-3" />
                              Enable
                            </>
                          )}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
