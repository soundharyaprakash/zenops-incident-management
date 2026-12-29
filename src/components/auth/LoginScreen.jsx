"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useIncidentStore } from "@/store/useIncidentStore";
import { isRequesterRole } from "@/lib/rules/rbacRules";
import {
  DEMO_ACCOUNTS,
  getAuthSession,
  saveAuthSession,
  verifyDemoCredentials,
} from "@/lib/auth/demoAuth";
import { recordAuditEvent } from "@/services/incident-service";
import { AuthLayout } from "./AuthLayout";

function GoogleIcon() {
  return (
    <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

function MicrosoftIcon() {
  return (
    <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 21 21" aria-hidden="true">
      <rect x="1" y="1" width="9" height="9" fill="#F25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
      <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
      <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
    </svg>
  );
}

export function LoginScreen() {
  const router = useRouter();
  const setSessionUser = useIncidentStore((s) => s.setSessionUser);
  const pushToast = useIncidentStore((s) => s.pushToast);

  useEffect(() => {
    const existing = getAuthSession();
    if (existing) {
      setSessionUser(existing);
      router.replace(isRequesterRole(existing.role) ? "/portal" : "/incidents/dashboard");
    }
  }, [router, setSessionUser]);

  const [email, setEmail] = useState("admin@zendev.example");
  const [password, setPassword] = useState("ZenOps@2026");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [demoOpen, setDemoOpen] = useState(false);
  const [ssoNotice, setSsoNotice] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("idle"); // idle | loading | success

  const completeSignIn = (account) => {
    saveAuthSession(account, remember);
    setSessionUser(account);
    recordAuditEvent({
      actorId: account.userId,
      actorName: account.name,
      role: account.role,
      action: "auth.login",
      targetType: "system",
      targetId: "session",
      field: "session",
      oldValue: "signed out",
      newValue: `signed in (${account.email})`,
      source: "ui",
    });
    setStatus("success");
    pushToast({
      title: `Signed in as ${account.name}`,
      description: `Role: ${account.role}`,
      variant: "success",
    });
    const dest = isRequesterRole(account.role) ? "/portal" : "/incidents/dashboard";
    setTimeout(() => router.push(dest), 380);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError("");
    setSsoNotice("");
    if (!email.trim()) {
      setError("Please enter your work email.");
      return;
    }
    if (!password) {
      setError("Please enter your password.");
      return;
    }
    setStatus("loading");
    setTimeout(() => {
      const res = verifyDemoCredentials(email, password);
      if (!res.ok) {
        setStatus("idle");
        setError(res.error);
        return;
      }
      completeSignIn(res.account);
    }, 350);
  };

  const handleSsoClick = (provider) => {
    setError("");
    setSsoNotice(
      `${provider} SSO is demo-only in this frontend build. Use a work email or pick a demo account below.`
    );
  };

  const fillAccount = (acct) => {
    setEmail(acct.email);
    setPassword(acct.password);
    setError("");
    setSsoNotice("");
  };

  return (
    <AuthLayout
      title="Sign in to ZenOps"
      subtitle="Access Incident Operations or the Self-Service Portal."
    >
      <form onSubmit={handleSubmit} className="space-y-3" noValidate>
        {/* Demo-only SSO Buttons */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handleSsoClick("Google")}
            className="h-9 rounded-lg border border-border bg-surface hover:bg-sunken px-2.5 flex items-center justify-center gap-1.5 text-xs font-medium text-text-default transition-colors cursor-pointer"
          >
            <GoogleIcon />
            <span>Google</span>
            <span className="rounded bg-sunken border border-border px-1 text-[9px] text-text-muted">
              Demo
            </span>
          </button>
          <button
            type="button"
            onClick={() => handleSsoClick("Microsoft")}
            className="h-9 rounded-lg border border-border bg-surface hover:bg-sunken px-2.5 flex items-center justify-center gap-1.5 text-xs font-medium text-text-default transition-colors cursor-pointer"
          >
            <MicrosoftIcon />
            <span>Microsoft</span>
            <span className="rounded bg-sunken border border-border px-1 text-[9px] text-text-muted">
              Demo
            </span>
          </button>
        </div>

        {ssoNotice && (
          <div role="status" className="rounded-md border border-info-border bg-info-bg px-3 py-2 text-[11px] text-info">
            {ssoNotice}
          </div>
        )}

        <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-text-muted">
          <span className="h-px flex-1 bg-border" />
          <span>or continue with email</span>
          <span className="h-px flex-1 bg-border" />
        </div>

        <div>
          <label htmlFor="login-email" className="block text-xs font-medium text-text-secondary mb-1">
            Work email
          </label>
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) setError("");
            }}
            placeholder="you@company.com"
            className="h-9 text-sm lg:text-xs"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="login-password" className="text-xs font-medium text-text-secondary">
              Password
            </label>
            <Link href="/forgot-password" className="text-[11px] text-primary hover:underline">
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError("");
              }}
              placeholder="••••••••"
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

        <label className="flex items-center gap-2 text-xs text-text-secondary cursor-pointer select-none">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="rounded border-border accent-primary"
          />
          <span>Remember this device for 30 days</span>
        </label>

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
          {status === "success" && <CheckCircle2 className="h-4 w-4" />}
          {status === "loading"
            ? "Signing in…"
            : status === "success"
            ? "Signed in"
            : "Sign in"}
        </Button>

        {/* Collapsible Demo Accounts */}
        <div className="rounded-lg border border-border bg-sunken/50 overflow-hidden">
          <button
            type="button"
            onClick={() => setDemoOpen((o) => !o)}
            aria-expanded={demoOpen}
            className="w-full px-3 py-2 flex items-center justify-between text-[11px] font-medium text-text-secondary hover:text-text-default cursor-pointer"
          >
            <span>Demo accounts (one-click fill)</span>
            {demoOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
          {demoOpen && (
            <div className="border-t border-border p-1.5 grid grid-cols-2 gap-1 max-h-32 overflow-y-auto">
              {DEMO_ACCOUNTS.map((acct) => (
                <button
                  key={acct.role}
                  type="button"
                  onClick={() => fillAccount(acct)}
                  className="text-left rounded px-2 py-1 text-[10px] hover:bg-surface border border-transparent hover:border-border transition-colors cursor-pointer"
                >
                  <div className="font-semibold text-text-default truncate">{acct.label}</div>
                  <div className="font-mono text-text-muted truncate">{acct.email}</div>
                </button>
              ))}
            </div>
          )}
        </div>

        <p className="text-center text-xs text-text-muted pt-0.5">
          New to ZenOps?{" "}
          <Link href="/signup" className="text-primary font-medium hover:underline">
            Create account
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
