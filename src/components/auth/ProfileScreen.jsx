"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, Loader2, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useIncidentStore } from "@/store/useIncidentStore";
import {
  DEPARTMENTS,
  changeAccountPassword,
  evaluatePasswordStrength,
  getAuthSession,
  listSafeAccounts,
  updateAccountProfile,
} from "@/lib/auth/demoAuth";
import { isRequesterRole } from "@/lib/rules/rbacRules";
import { recordAuditEvent } from "@/services/incident-service";
import { PasswordStrength } from "./PasswordStrength";

export function ProfileScreen() {
  const setSessionUser = useIncidentStore((s) => s.setSessionUser);
  const currentRole = useIncidentStore((s) => s.currentRole);
  const pushToast = useIncidentStore((s) => s.pushToast);

  const [account, setAccount] = useState(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [department, setDepartment] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [pwError, setPwError] = useState("");
  const [pwSaving, setPwSaving] = useState(false);

  useEffect(() => {
    const session = getAuthSession();
    if (!session) return;
    const found = listSafeAccounts().find(
      (a) => a.email.toLowerCase() === session.email.toLowerCase()
    );
    const resolved = found || session;
    setAccount(resolved);
    setName(resolved.name || "");
    setPhone(resolved.phone || "");
    setDepartment(resolved.department || "");
  }, []);

  const strength = evaluatePasswordStrength(newPassword);
  const hasConfirm = confirmPassword.length > 0;
  const matches = hasConfirm && newPassword === confirmPassword;

  const handleSaveProfile = (e) => {
    e.preventDefault();
    if (!account) return;
    if (!name.trim()) {
      pushToast({ title: "Name cannot be empty", variant: "danger" });
      return;
    }
    setProfileSaving(true);
    setTimeout(() => {
      const res = updateAccountProfile({
        email: account.email,
        name,
        phone,
        department,
      });
      setProfileSaving(false);
      if (!res.ok) {
        pushToast({ title: res.error, variant: "danger" });
        return;
      }
      setAccount(res.account);
      setSessionUser({ ...res.account, userId: res.account.userId || account.userId });
      recordAuditEvent({
        actorId: res.account.userId || "usr-01",
        actorName: res.account.name,
        role: res.account.role,
        action: "profile.updated",
        targetType: "system",
        targetId: res.account.email,
        field: "profile",
        oldValue: `${res.prev.name} · ${res.prev.department || "—"} · ${res.prev.phone || "—"}`,
        newValue: `${res.account.name} · ${res.account.department || "—"} · ${res.account.phone || "—"}`,
        source: "ui",
      });
      pushToast({ title: "Profile updated", variant: "success" });
    }, 250);
  };

  const handleChangePassword = (e) => {
    e.preventDefault();
    setPwError("");
    if (!account) return;
    if (!currentPassword) {
      setPwError("Please enter your current password.");
      return;
    }
    if (!strength.isValid) {
      setPwError("New password must meet at least 4 rules including 8+ characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError("New passwords do not match.");
      return;
    }
    setPwSaving(true);
    setTimeout(() => {
      const res = changeAccountPassword({
        email: account.email,
        currentPassword,
        newPassword,
      });
      setPwSaving(false);
      if (!res.ok) {
        setPwError(res.error);
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      recordAuditEvent({
        actorId: account.userId || "usr-01",
        actorName: account.name,
        role: account.role,
        action: "auth.password_changed",
        targetType: "system",
        targetId: account.email,
        field: "password",
        oldValue: "********",
        newValue: "******** (updated)",
        source: "ui",
      });
      pushToast({ title: "Password updated", variant: "success" });
    }, 250);
  };

  const backHref = isRequesterRole(currentRole) ? "/portal" : "/incidents/dashboard";

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-text-default">My Profile</h1>
          <p className="text-xs text-text-muted mt-0.5">
            Update your personal details or change your password.
          </p>
        </div>
        <Button asChild variant="secondary" size="sm">
          <Link href={backHref}>
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </Link>
        </Button>
      </div>

      {/* Profile Details Card */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-lg border border-border bg-surface p-5 space-y-4"
      >
        <h2 className="text-sm font-semibold text-text-default flex items-center gap-2">
          <User className="h-4 w-4 text-primary" />
          Account Details
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="profile-email" className="block text-xs font-medium text-text-secondary mb-1">
              Work email (read-only)
            </label>
            <Input
              id="profile-email"
              value={account?.email || ""}
              readOnly
              disabled
              className="h-9 bg-sunken text-text-muted cursor-not-allowed"
            />
          </div>
          <div>
            <label htmlFor="profile-role" className="block text-xs font-medium text-text-secondary mb-1">
              Role (read-only)
            </label>
            <Input
              id="profile-role"
              value={account?.role || currentRole || ""}
              readOnly
              disabled
              className="h-9 bg-sunken text-text-muted cursor-not-allowed"
            />
          </div>
          <div>
            <label htmlFor="profile-name" className="block text-xs font-medium text-text-secondary mb-1">
              Full name
            </label>
            <Input
              id="profile-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="h-9"
            />
          </div>
          <div>
            <label htmlFor="profile-phone" className="block text-xs font-medium text-text-secondary mb-1">
              Phone
            </label>
            <Input
              id="profile-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="h-9"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="profile-dept" className="block text-xs font-medium text-text-secondary mb-1">
              Department
            </label>
            <select
              id="profile-dept"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-surface px-2.5 text-sm text-text-default outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
            >
              <option value="">Select department</option>
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex justify-end">
          <Button type="submit" variant="primary" size="sm" disabled={profileSaving || !account}>
            {profileSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            Save changes
          </Button>
        </div>
      </form>

      {/* Change Password Card */}
      <form
        onSubmit={handleChangePassword}
        className="rounded-lg border border-border bg-surface p-5 space-y-4"
        noValidate
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-text-default flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-primary" />
            Change Password
          </h2>
          <button
            type="button"
            onClick={() => setShowPw((v) => !v)}
            className="inline-flex items-center gap-1 text-xs text-text-muted hover:text-text-default cursor-pointer"
          >
            {showPw ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {showPw ? "Hide" : "Show"}
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label htmlFor="pw-current" className="block text-xs font-medium text-text-secondary mb-1">
              Current password
            </label>
            <Input
              id="pw-current"
              type={showPw ? "text" : "password"}
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => {
                setCurrentPassword(e.target.value);
                if (pwError) setPwError("");
              }}
              className="h-9"
            />
          </div>
          <div>
            <label htmlFor="pw-new" className="block text-xs font-medium text-text-secondary mb-1">
              New password
            </label>
            <Input
              id="pw-new"
              type={showPw ? "text" : "password"}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (pwError) setPwError("");
              }}
              className="h-9"
            />
          </div>

          <PasswordStrength password={newPassword} />

          <div>
            <label htmlFor="pw-confirm" className="block text-xs font-medium text-text-secondary mb-1">
              Confirm new password
            </label>
            <Input
              id="pw-confirm"
              type={showPw ? "text" : "password"}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (pwError) setPwError("");
              }}
              className="h-9"
            />
            {hasConfirm && (
              <p className={`mt-1 text-[11px] font-medium ${matches ? "text-success" : "text-danger"}`}>
                {matches ? "Passwords match" : "Passwords do not match"}
              </p>
            )}
          </div>
        </div>

        {pwError && (
          <div role="alert" className="rounded-md border border-danger-border bg-danger-bg px-3 py-2 text-xs text-danger font-medium">
            {pwError}
          </div>
        )}

        <div className="flex justify-end">
          <Button type="submit" variant="primary" size="sm" disabled={pwSaving || !account}>
            {pwSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Update password
          </Button>
        </div>
      </form>
    </div>
  );
}
