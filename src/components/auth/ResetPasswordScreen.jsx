"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  canResetPasswordNow,
  completePasswordReset,
  evaluatePasswordStrength,
} from "@/lib/auth/demoAuth";
import { recordAuditEvent } from "@/services/incident-service";
import { AuthLayout } from "./AuthLayout";
import { AuthStepProgress } from "./AuthStepProgress";
import { PasswordStrength } from "./PasswordStrength";

export function ResetPasswordScreen() {
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("idle"); // idle | loading | done

  useEffect(() => {
    if (!canResetPasswordNow()) {
      router.replace("/forgot-password");
      return;
    }
    setAllowed(true);
  }, [router]);

  const strength = evaluatePasswordStrength(password);

  const handleSubmit = (e) => {
    e.preventDefault();
    setError("");
    if (!strength.isValid) {
      setError("Please meet at least 4 password rules including 8+ characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setStatus("loading");
    setTimeout(() => {
      const res = completePasswordReset(password);
      if (!res.ok) {
        setStatus("idle");
        setError(res.error);
        return;
      }
      recordAuditEvent({
        action: "auth.password_reset",
        targetType: "system",
        targetId: "session",
        field: "password",
        oldValue: "—",
        newValue: `Password reset completed (${res.email})`,
        source: "ui",
      });
      setStatus("done");
    }, 380);
  };

  if (!allowed) {
    return null;
  }

  if (status === "done") {
    return (
      <AuthLayout>
        <div className="py-4 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success-bg border border-success-border text-success animate-scale-in">
            <CheckCircle2 className="h-7 w-7" strokeWidth={2.25} />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-text-default">Password updated</h2>
            <p className="text-xs text-text-muted">
              Your demo password has been reset. You can sign in now with your new password.
            </p>
          </div>
          <Button asChild variant="primary" className="w-full h-9">
            <Link href="/login">Return to sign in</Link>
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Set a new password"
      subtitle="Choose a strong password to secure your ZenOps account."
    >
      <AuthStepProgress currentStep={3} />

      <form onSubmit={handleSubmit} className="space-y-3" noValidate>
        <div>
          <label htmlFor="reset-password" className="block text-xs font-medium text-text-secondary mb-1">
            New password
          </label>
          <div className="relative">
            <Input
              id="reset-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError("");
              }}
              placeholder="Enter new password"
              className="h-9 pr-9 text-sm lg:text-xs"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-default cursor-pointer"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <PasswordStrength password={password} />

        <div>
          <label htmlFor="reset-confirm" className="block text-xs font-medium text-text-secondary mb-1">
            Confirm new password
          </label>
          <Input
            id="reset-confirm"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => {
              setConfirm(e.target.value);
              if (error) setError("");
            }}
            placeholder="Re-enter new password"
            className="h-9 text-sm lg:text-xs"
          />
        </div>

        {error && (
          <div role="alert" className="rounded-md border border-danger-border bg-danger-bg px-3 py-2 text-xs text-danger font-medium">
            {error}
          </div>
        )}

        <Button
          type="submit"
          variant="primary"
          disabled={status !== "idle"}
          className="w-full h-9"
        >
          {status === "loading" && <Loader2 className="h-4 w-4 animate-spin" />}
          {status === "loading" ? "Updating password…" : "Reset password"}
        </Button>
      </form>
    </AuthLayout>
  );
}
