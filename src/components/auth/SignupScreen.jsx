"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, EyeOff, Loader2, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useIncidentStore } from "@/store/useIncidentStore";
import {
  ALLOWED_SIGNUP_EMAIL_DOMAIN,
  DEPARTMENTS,
  evaluatePasswordStrength,
  isAllowedSignupEmail,
  registerDemoAccount,
} from "@/lib/auth/demoAuth";
import { recordAuditEvent } from "@/services/incident-service";
import { AuthLayout } from "./AuthLayout";
import { PasswordStrength } from "./PasswordStrength";

export function SignupScreen() {
  const router = useRouter();
  const pushToast = useIncidentStore((s) => s.pushToast);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [department, setDepartment] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("idle"); // idle | loading | success

  const strength = evaluatePasswordStrength(password);
  const hasConfirm = confirm.length > 0;
  const passwordsMatch = hasConfirm && password === confirm;

  const handleCapsLock = (e) => {
    if (typeof e.getModifierState === "function") {
      setCapsLockOn(e.getModifierState("CapsLock"));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError("");
    if (!name.trim()) {
      setError("Please enter your full name.");
      return;
    }
    if (!isAllowedSignupEmail(email)) {
      setError(`Please use your company email ending in @${ALLOWED_SIGNUP_EMAIL_DOMAIN}.`);
      return;
    }
    if (!department.trim()) {
      setError("Please select your department.");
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
    if (!acceptedTerms) {
      setError("Please accept the Terms to continue.");
      return;
    }

    setStatus("loading");
    setTimeout(() => {
      const res = registerDemoAccount({
        name,
        email,
        department,
        phone,
        password,
        acceptedTerms,
      });
      if (!res.ok) {
        setStatus("idle");
        setError(res.error);
        return;
      }
      recordAuditEvent({
        actorId: res.account.userId,
        actorName: res.account.name,
        role: "Requester",
        action: "auth.signup",
        targetType: "system",
        targetId: "session",
        field: "verification",
        oldValue: "—",
        newValue: `Account created pending OTP verification (${res.account.email}, ${res.account.department})`,
        source: "ui",
      });
      setStatus("success");
      pushToast({
        title: "Verify your email",
        description: "Enter the 6-digit code to activate your account.",
        variant: "success",
      });
      setTimeout(() => router.push("/verify-otp?flow=signup"), 400);
    }, 350);
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start reporting and tracking IT issues in seconds."
    >
      <form onSubmit={handleSubmit} className="space-y-2.5" noValidate>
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
            placeholder={`ananya@${ALLOWED_SIGNUP_EMAIL_DOMAIN}`}
            className="h-9 text-sm lg:text-xs"
          />
        </div>

        {/* Department (required) + Phone (optional) side by side */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="signup-department" className="block text-xs font-medium text-text-secondary mb-1">
              Department <span className="text-danger">*</span>
            </label>
            <select
              id="signup-department"
              required
              value={department}
              onChange={(e) => {
                setDepartment(e.target.value);
                if (error) setError("");
              }}
              className="h-9 w-full rounded-md border border-border bg-surface px-2.5 text-sm lg:text-xs text-text-default outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/25"
            >
              <option value="">Select department</option>
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="signup-phone" className="block text-xs font-medium text-text-secondary mb-1">
              Phone <span className="text-text-muted font-normal">(optional)</span>
            </label>
            <Input
              id="signup-phone"
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (error) setError("");
              }}
              placeholder="+91 98765 43210"
              className="h-9 text-sm lg:text-xs"
            />
          </div>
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
              onKeyDown={handleCapsLock}
              onKeyUp={handleCapsLock}
              onBlur={() => setCapsLockOn(false)}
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
          {capsLockOn && (
            <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-warning">
              <ShieldAlert className="h-3 w-3 shrink-0" />
              Caps Lock is on
            </p>
          )}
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
            onKeyDown={handleCapsLock}
            onKeyUp={handleCapsLock}
            onBlur={() => setCapsLockOn(false)}
            onChange={(e) => {
              setConfirm(e.target.value);
              if (error) setError("");
            }}
            placeholder="Re-enter password"
            className="h-9 text-sm lg:text-xs"
          />
          {hasConfirm && (
            <p
              className={`mt-1 text-[11px] font-medium ${
                passwordsMatch ? "text-success" : "text-danger"
              }`}
            >
              {passwordsMatch ? "Passwords match" : "Passwords do not match"}
            </p>
          )}
        </div>

        <label
          htmlFor="signup-terms"
          className="flex items-start gap-2 pt-0.5 text-xs text-text-secondary cursor-pointer select-none"
        >
          <input
            id="signup-terms"
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => {
              setAcceptedTerms(e.target.checked);
              if (error) setError("");
            }}
            className="mt-0.5 h-3.5 w-3.5 rounded border-border text-primary focus:ring-primary cursor-pointer"
          />
          <span>
            I accept the{" "}
            <Link
              href="/terms"
              target="_blank"
              className="text-primary font-medium hover:underline"
              onClick={(e) => e.stopPropagation()}
            >
              Terms
            </Link>{" "}
            and acknowledge my account is created as a Requester.
          </span>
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
            ? "Creating account…"
            : status === "success"
            ? "Verify your email…"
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
