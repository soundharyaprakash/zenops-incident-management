"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, Copy, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useIncidentStore } from "@/store/useIncidentStore";
import {
  getResetState,
  getSignupOtpState,
  startPasswordReset,
  startSignupVerification,
  verifyDemoOtp,
  verifySignupOtp,
} from "@/lib/auth/demoAuth";
import { recordAuditEvent } from "@/services/incident-service";
import { copyToClipboard, cn } from "@/utils";
import { AuthLayout } from "./AuthLayout";
import { AuthStepProgress } from "./AuthStepProgress";

const OTP_LENGTH = 6;

export function VerifyOtpScreen() {
  return (
    <Suspense fallback={<AuthLayout title="Verify your email" subtitle="Loading verification…" />}>
      <VerifyOtpInner />
    </Suspense>
  );
}

function VerifyOtpInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isSignupFlow = searchParams.get("flow") === "signup";
  const pushToast = useIncidentStore((s) => s.pushToast);
  const inputRefs = useRef([]);

  const [digits, setDigits] = useState(Array(OTP_LENGTH).fill(""));
  const [otpInfo, setOtpInfo] = useState(null);
  const [cooldown, setCooldown] = useState(30);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("idle"); // idle | loading | success | waiting

  useEffect(() => {
    if (isSignupFlow) {
      const existing = getSignupOtpState();
      if (existing && !existing.used) {
        setOtpInfo({ ...existing, otp: existing.demoOtp || existing.otp });
      } else {
        setOtpInfo(null);
        setError("No pending signup verification found. Please sign up first.");
      }
      return;
    }

    const existing = getResetState();
    if (existing && !existing.used) {
      setOtpInfo({
        ...existing,
        otp: existing.demoOtp || existing.otp,
      });
    } else {
      const fresh = startPasswordReset("admin@zendev.example");
      setOtpInfo(fresh);
    }
  }, [isSignupFlow]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const handleChange = (index, value) => {
    const clean = value.replace(/\D/g, "");
    if (!clean) {
      const next = [...digits];
      next[index] = "";
      setDigits(next);
      return;
    }
    const next = [...digits];
    next[index] = clean[clean.length - 1];
    setDigits(next);
    if (error) setError("");
    if (index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, OTP_LENGTH);
    if (!pasted) return;
    const next = Array(OTP_LENGTH).fill("");
    pasted.split("").forEach((ch, i) => { next[i] = ch; });
    setDigits(next);
    if (error) setError("");
    const focusIdx = Math.min(pasted.length, OTP_LENGTH - 1);
    inputRefs.current[focusIdx]?.focus();
  };

  const handleResend = () => {
    if (cooldown > 0) return;
    if (isSignupFlow) {
      if (!otpInfo?.email) return;
      const fresh = startSignupVerification(otpInfo.email);
      setOtpInfo(fresh);
    } else {
      const fresh = startPasswordReset(otpInfo?.email || "admin@zendev.example");
      setOtpInfo(fresh);
    }
    setDigits(Array(OTP_LENGTH).fill(""));
    setError("");
    setCooldown(30);
    inputRefs.current[0]?.focus();
  };

  const handleFillDemoOtp = () => {
    const code = otpInfo?.otp || otpInfo?.demoOtp;
    if (!code) return;
    setDigits(code.split(""));
    setError("");
    inputRefs.current[OTP_LENGTH - 1]?.focus();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const code = digits.join("");
    if (code.length < OTP_LENGTH) {
      setError("Please enter all 6 digits.");
      return;
    }
    setStatus("loading");
    setTimeout(() => {
      if (isSignupFlow) {
        const res = verifySignupOtp(code);
        if (!res.ok) {
          setStatus("idle");
          setError(res.error);
          return;
        }
        recordAuditEvent({
          actorId: res.account.userId,
          actorName: res.account.name,
          role: "Requester",
          action: "auth.signup_verified",
          targetType: "system",
          targetId: "account",
          field: "verification",
          oldValue: "unverified",
          newValue: `Email verified — waiting for Admin approval (${res.account.email})`,
          source: "ui",
        });
        setStatus("waiting");
        pushToast({
          title: "Email verified",
          description: "Your account is waiting for Admin approval.",
          variant: "success",
        });
        return;
      }

      const res = verifyDemoOtp(code);
      if (!res.ok) {
        setStatus("idle");
        setError(res.error);
        return;
      }
      setStatus("success");
      setTimeout(() => router.push("/reset-password"), 420);
    }, 320);
  };

  if (status === "waiting") {
    return (
      <AuthLayout
        title="Waiting for approval"
        subtitle="Your email has been verified."
      >
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-warning-bg text-warning border border-warning/30">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div className="space-y-1.5 text-xs text-text-secondary">
            <p className="text-sm font-semibold text-text-default">
              Account pending Admin approval
            </p>
            <p>
              <strong className="text-text-default">{otpInfo?.email}</strong> is
              verified and queued for review. An Admin must approve your account
              in <strong>Settings → Users</strong> before you can sign in.
            </p>
          </div>
          <Button asChild variant="primary" className="w-full h-9">
            <Link href="/login">Back to Sign in</Link>
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title={isSignupFlow ? "Verify your new account" : "Verify your email"}
      subtitle={`Enter the 6-digit code sent to ${otpInfo?.email || "your work email"}.`}
    >
      {!isSignupFlow && <AuthStepProgress currentStep={2} />}

      {/* Visible Demo OTP Box */}
      {otpInfo?.otp && (
        <div className="mb-4 rounded-lg border border-[#01B5F9]/35 bg-[#01B5F9]/10 px-3 py-2.5 flex items-center justify-between gap-2 text-xs">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-primary">
              {isSignupFlow ? "Demo Signup OTP" : "Demo OTP"}
            </div>
            <div className="font-mono text-base font-bold tracking-[0.22em] text-text-default tabular-nums">
              {otpInfo.otp}
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="xs"
              variant="secondary"
              onClick={() => {
                copyToClipboard(otpInfo.otp);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
            >
              <Copy className="h-3 w-3" />
              {copied ? "Copied" : "Copy"}
            </Button>
            <Button type="button" size="xs" variant="primary" onClick={handleFillDemoOtp}>
              Fill
            </Button>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        <div
          className="grid grid-cols-6 gap-2"
          onPaste={handlePaste}
          role="group"
          aria-label="6-digit verification code"
        >
          {digits.map((digit, idx) => (
            <input
              key={idx}
              ref={(el) => { inputRefs.current[idx] = el; }}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              autoFocus={idx === 0}
              aria-label={`Digit ${idx + 1}`}
              onChange={(e) => handleChange(idx, e.target.value)}
              onKeyDown={(e) => handleKeyDown(idx, e)}
              className={cn(
                "h-11 w-full rounded-lg border bg-surface text-center font-mono text-lg font-bold tabular-nums text-text-default outline-none transition-colors",
                "focus:border-primary focus:ring-2 focus:ring-primary/25",
                error ? "border-danger" : digit ? "border-primary/60" : "border-border"
              )}
            />
          ))}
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
            ? "Verifying…"
            : status === "success"
            ? "Verified"
            : "Verify code"}
        </Button>

        <div className="flex items-center justify-between text-xs pt-0.5">
          <Link
            href={isSignupFlow ? "/signup" : "/forgot-password"}
            className="inline-flex items-center gap-1 text-text-muted hover:text-text-default"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {isSignupFlow ? "Back to signup" : "Change email"}
          </Link>

          <button
            type="button"
            disabled={cooldown > 0}
            onClick={handleResend}
            className={cn(
              "inline-flex items-center gap-1 font-medium tabular-nums",
              cooldown > 0
                ? "text-text-muted cursor-not-allowed"
                : "text-primary hover:underline cursor-pointer"
            )}
          >
            <RefreshCw className="h-3 w-3" />
            {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
          </button>
        </div>
      </form>
    </AuthLayout>
  );
}
