"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { startPasswordReset } from "@/lib/auth/demoAuth";
import { AuthLayout } from "./AuthLayout";
import { AuthStepProgress } from "./AuthStepProgress";

export function ForgotPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("admin@zendev.example");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("idle"); // idle | loading | success

  const handleSubmit = (e) => {
    e.preventDefault();
    setError("");
    if (!email.trim() || !email.includes("@")) {
      setError("Please enter a valid work email address.");
      return;
    }
    setStatus("loading");
    setTimeout(() => {
      startPasswordReset(email);
      setStatus("success");
      setTimeout(() => router.push("/verify-otp"), 420);
    }, 350);
  };

  return (
    <AuthLayout
      title="Forgot your password?"
      subtitle="Enter your work email and we'll generate a 6-digit verification code."
    >
      <AuthStepProgress currentStep={1} />

      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        <div>
          <label htmlFor="forgot-email" className="block text-xs font-medium text-text-secondary mb-1">
            Work email
          </label>
          <div className="relative">
            <Mail className="h-4 w-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              id="forgot-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError("");
              }}
              placeholder="you@company.com"
              className="h-9 pl-9 text-sm lg:text-xs"
            />
          </div>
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
            ? "Sending code…"
            : status === "success"
            ? "Code sent"
            : "Send verification code"}
        </Button>

        <div className="text-center pt-1">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-text-default"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to sign in
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
}
