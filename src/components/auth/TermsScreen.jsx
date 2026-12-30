"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AuthLayout } from "./AuthLayout";

export function TermsScreen() {
  return (
    <AuthLayout
      title="Terms of Use"
      subtitle="ZenOps Incident Management — Demo Environment"
    >
      <div className="space-y-3 text-xs text-text-secondary leading-relaxed">
        <p>
          By creating an account, you agree to use this platform strictly for
          authorized IT incident reporting and tracking within your organization.
        </p>
        <ul className="list-disc pl-4 space-y-1.5">
          <li>
            Self-service accounts are created with the{" "}
            <strong className="text-text-default">Requester</strong> role and
            require email OTP verification and Admin approval before sign-in.
          </li>
          <li>
            You must register using your company email domain and keep your
            password confidential.
          </li>
          <li>
            Account actions and status changes are recorded in the system Audit
            Log for governance and security review.
          </li>
          <li>
            This is a frontend-only demonstration app using browser{" "}
            <code className="font-mono text-[11px]">localStorage</code>. Do not
            enter real passwords or sensitive production data.
          </li>
        </ul>
        <div className="pt-2">
          <Link
            href="/signup"
            className="inline-flex items-center gap-1.5 text-primary font-medium hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Create account
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}
