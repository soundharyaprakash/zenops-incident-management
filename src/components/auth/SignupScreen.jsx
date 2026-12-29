"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useIncidentStore } from "@/store/useIncidentStore";
import {
  evaluatePasswordStrength,
  registerDemoAccount,
  saveAuthSession,
} from "@/lib/auth/demoAuth";
import { recordAuditEvent } from "@/services/incident-service";
import { AuthLayout } from "./AuthLayout";
import { PasswordStrength } from "./PasswordStrength";

export function SignupScreen() {
  const router = useRouter();
  const setSessionUser = useIncidentStore((s) => s.setSessionUser);
  const pushToast = useIncidentStore((s) => s.pushToast);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("idle"); // idle | loading | success

  const strength = evaluatePasswordStrength(password);

  const handleSubmit = (e) => {
    e.preventDefault();
    setError("");
    if (!name.trim()) {
      setError("Please enter your full name.");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setError("Please enter a valid work email.");
      return;
    }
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
      const res = registerDemoAccount({ name, email, password });
      if (!res.ok) {
        setStatus("idle");
        setError(res.error);
        return;
      }
      saveAuthSession(res.account, true);
      setSessionUser(res.account);
      recordAuditEvent({
        actorId: res.account.userId,
        actorName: res.account.name,
        role: "Requester",
        action: "auth.login",
        targetType: "system",
        targetId: "session",
        field: "signup",
        oldValue: "—",
        newValue: `Account created & signed in (${res.account.email})`,
        source: "ui",
      });
      setStatus("success");
      pushToast({
        title: "Account created",
        description: "Welcome to ZenOps Self-Service Portal.",
        variant: "success",
      });
      setTimeout(() => router.push("/portal"), 450);
    }, 350);
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start reporting and tracking IT issues in seconds."
    >
      <form onSubmit={handleSubmit} className="space-y-3" noValidate>
        <div>
          <label htmlFor="signup-name" className="block text-xs font-medium text-text-secondary mb-1">
            Full name
          </label>
          <Input
            id="signup-name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError("");
            }}
            placeholder="Ananya Iyer"
            className="h-9 text-sm lg:text-xs"
          />
        </div>

        <div>
          <label htmlFor="signup-email" className="block text-xs font-medium text-text-secondary mb-1">
            Work email
          </label>
          <Input
            id="signup-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) setError("");
            }}
            placeholder="ananya@company.com"
            className="h-9 text-sm lg:text-xs"
          />
        </div>

        <div>
          <label htmlFor="signup-password" className="block text-xs font-medium text-text-secondary mb-1">
            Password
          </label>
          <div className="relative">
            <Input
              id="signup-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError("");
              }}
              placeholder="Create a strong password"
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
          <label htmlFor="signup-confirm" className="block text-xs font-medium text-text-secondary mb-1">
            Confirm password
          </label>
          <Input
            id="signup-confirm"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => {
              setConfirm(e.target.value);
              if (error) setError("");
            }}
            placeholder="Re-enter password"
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
          {status === "success" && <CheckCircle2 className="h-4 w-4" />}
          {status === "loading"
            ? "Creating account…"
            : status === "success"
            ? "Account created"
            : "Create account"}
        </Button>

        <p className="text-center text-xs text-text-muted pt-0.5">
          Already have an account?{" "}
          <Link href="/login" className="text-primary font-medium hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
