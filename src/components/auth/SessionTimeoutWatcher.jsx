"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { clearAuthSession, extendAuthSession, getAuthSession } from "@/lib/auth/demoAuth";

const WARNING_WINDOW_MS = 5 * 60_000; // warn when <= 5 minutes remain
const CHECK_INTERVAL_MS = 30_000;

export function SessionTimeoutWatcher() {
  const router = useRouter();
  const [remainingMs, setRemainingMs] = useState(null);

  useEffect(() => {
    const check = () => {
      const session = getAuthSession();
      if (!session) {
        setRemainingMs(null);
        return;
      }
      if (!session.expiresAt) return;
      const left = session.expiresAt - Date.now();
      if (left <= 0) {
        clearAuthSession();
        setRemainingMs(null);
        router.replace("/login");
        return;
      }
      setRemainingMs(left <= WARNING_WINDOW_MS ? left : null);
    };

    check();
    const id = setInterval(check, CHECK_INTERVAL_MS);
    return () => clearInterval(id);
  }, [router]);

  if (remainingMs === null) return null;
  const mins = Math.max(1, Math.ceil(remainingMs / 60_000));

  return (
    <div
      role="alertdialog"
      aria-live="assertive"
      aria-label="Session expiring soon"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[90] w-[calc(100%-2rem)] max-w-md rounded-xl border border-warning/40 bg-surface p-4 shadow-xl flex items-start gap-3"
    >
      <Clock className="h-5 w-5 text-warning shrink-0 mt-0.5" />
      <div className="min-w-0 flex-1 space-y-2">
        <div className="text-xs text-text-default">
          <strong className="font-semibold">Session expiring soon</strong>
          <p className="text-text-muted mt-0.5">
            Your session will expire in about {mins} minute{mins === 1 ? "" : "s"}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="xs"
            variant="primary"
            onClick={() => {
              extendAuthSession();
              setRemainingMs(null);
            }}
          >
            Stay signed in
          </Button>
          <Button
            type="button"
            size="xs"
            variant="secondary"
            onClick={() => {
              clearAuthSession();
              setRemainingMs(null);
              router.replace("/login");
            }}
          >
            <LogOut className="h-3 w-3" />
            Sign out
          </Button>
        </div>
      </div>
    </div>
  );
}
