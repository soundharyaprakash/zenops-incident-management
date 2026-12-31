"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  ArrowLeft,
  Bell,
  LogOut,
  Moon,
  PlusCircle,
  Shield,
  Sun,
  Ticket,
  User,
} from "lucide-react";
import { SessionTimeoutWatcher } from "@/components/auth/SessionTimeoutWatcher";
import { BrandLogo } from "@/components/itsm/BrandLogo";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/primitives";
import { ROLES, useIncidentStore } from "@/store/useIncidentStore";
import { filterNotificationsForRole } from "@/lib/rules/notifications";
import { isOwnIncident, isRequesterRole } from "@/lib/rules/rbacRules";
import { getUserMap, recordAuditEvent } from "@/services/incident-service";
import { clearAuthSession, getAuthSession } from "@/lib/auth/demoAuth";
import { clearCmdbLocalSession, getCmdbSession } from "@/lib/auth/cmdbSession";
import { cn, getInitials } from "@/utils";

const USER_MAP = getUserMap();

/**
 * Simple Self-Service Portal Layout used on all `/portal` routes for every role.
 * - Shows logo, "My incidents", "Report an issue", notifications, theme, and profile.
 * - No agent sidebar, breadcrumb bar, or mobile agent bottom nav.
 * - Agents see a "Back to agent view" link; Requesters never see it.
 */
export function PortalShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();

  const incidents = useIncidentStore((s) => s.incidents);
  const currentRole = useIncidentStore((s) => s.currentRole);
  const currentUserId = useIncidentStore((s) => s.currentUserId);
  const setRole = useIncidentStore((s) => s.setRole);
  const rawNotifications = useIncidentStore((s) => s.notifications || []);
  const markNotificationRead = useIncidentStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useIncidentStore((s) => s.markAllNotificationsRead);

  const isRequester = isRequesterRole(currentRole);
  const [authSession, setAuthSession] = useState(null);
  useEffect(() => {
    setAuthSession(getCmdbSession() || getAuthSession());
  }, [pathname]);
  const canSwitchRole = (authSession?.role || currentRole) === "Admin";
  const baseUser = USER_MAP[currentUserId];
  const currentUser = authSession
    ? {
        ...baseUser,
        name: authSession.name || baseUser?.name || "ZenOps User",
        email: authSession.email || baseUser?.email || "",
      }
    : baseUser || null;

  const ownIncidentIds = useMemo(
    () => new Set(incidents.filter((i) => isOwnIncident(i, currentUserId)).map((i) => i.id)),
    [incidents, currentUserId]
  );

  const notifications = useMemo(
    () => filterNotificationsForRole(rawNotifications, currentRole, ownIncidentIds),
    [rawNotifications, currentRole, ownIncidentIds]
  );

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="min-h-[100dvh] flex flex-col bg-app text-text-default">
      <header className="sticky top-0 z-40 h-14 border-b border-border bg-surface px-3 sm:px-6 flex items-center justify-between gap-3">
        {/* Left: Logo + Portal Navigation */}
        <div className="flex items-center gap-4 min-w-0">
          <Link
            href="/portal"
            aria-label="ZenOps Self-Service Portal"
            className="flex items-center shrink-0"
          >
            <BrandLogo collapsed={false} />
          </Link>

          <nav aria-label="Portal navigation" className="hidden sm:flex items-center gap-1">
            <Link
              href="/portal"
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                pathname === "/portal"
                  ? "bg-selected text-primary"
                  : "text-text-secondary hover:bg-sunken hover:text-text-default"
              )}
            >
              <Ticket className="h-3.5 w-3.5" strokeWidth={1.75} />
              My incidents
            </Link>
            <Link
              href="/portal/incidents/new"
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                pathname === "/portal/incidents/new"
                  ? "bg-selected text-primary"
                  : "text-text-secondary hover:bg-sunken hover:text-text-default"
              )}
            >
              <PlusCircle className="h-3.5 w-3.5" strokeWidth={1.75} />
              Report an issue
            </Link>
          </nav>
        </div>

        {/* Right: Back to agent view (agents only) + Notifications + Theme + Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {!isRequester && (
            <Button asChild size="sm" variant="ghost" className="hidden sm:inline-flex">
              <Link href="/incidents/dashboard">
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to agent view
              </Link>
            </Button>
          )}

          {/* Notifications */}
          <Popover>
            <PopoverTrigger asChild>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Notifications"
                className="relative h-9 w-9 sm:h-8 sm:w-8"
              >
                <Bell className="h-4 w-4" strokeWidth={1.75} />
                {unreadCount > 0 && (
                  <span className="absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-danger px-1 font-mono text-[10px] font-semibold text-white tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80 p-3 text-xs space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-text">Notifications</span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="text-meta text-primary hover:underline cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              {notifications.length === 0 ? (
                <div className="py-4 text-center text-text-muted">No notifications</div>
              ) : (
                <div className="max-h-72 overflow-y-auto divide-y divide-border rounded-md border border-border bg-surface-2">
                  {notifications.map((n) => (
                    <Link
                      key={n.id}
                      href={n.href}
                      onClick={() => markNotificationRead(n.id)}
                      className={cn(
                        "block px-2.5 py-2 hover:bg-surface-3/60 transition-colors",
                        !n.read && "bg-surface"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={cn("truncate", !n.read ? "font-semibold text-text" : "font-medium text-text-muted")}>
                          {n.title}
                        </span>
                        <span className="text-meta text-text-muted shrink-0 tabular-nums">{n.at}</span>
                      </div>
                      <div className="text-meta text-text-muted truncate mt-0.5">{n.detail}</div>
                    </Link>
                  ))}
                </div>
              )}
            </PopoverContent>
          </Popover>

          {/* Theme Toggle */}
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Toggle theme"
            title="Toggle theme"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          >
            <Moon className="h-4 w-4 dark:hidden" strokeWidth={1.5} />
            <Sun className="h-4 w-4 hidden dark:block" strokeWidth={1.5} />
          </Button>

          {/* Profile Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="User menu"
                className="relative inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-selected text-xs font-semibold text-brand-500 dark:text-brand-400 hover:border-border-strong cursor-pointer"
              >
                <span>{getInitials(currentUser?.name || "ZenOps")}</span>
                <span
                  className="absolute bottom-0 right-0 h-2 w-2 rounded-full bg-success ring-2 ring-surface"
                  aria-hidden="true"
                />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="normal-case tracking-normal">
                <div className="text-xs font-semibold text-text-default">{currentUser?.name}</div>
                <div className="text-meta font-normal text-text-muted">{currentRole}</div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => router.push("/portal")}>
                <Ticket className="h-3.5 w-3.5 text-text-muted" /> My incidents
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => router.push("/portal/incidents/new")}>
                <PlusCircle className="h-3.5 w-3.5 text-text-muted" /> Report an issue
              </DropdownMenuItem>
              {!isRequester && (
                <DropdownMenuItem onClick={() => router.push("/incidents/dashboard")}>
                  <ArrowLeft className="h-3.5 w-3.5 text-text-muted" /> Back to agent view
                </DropdownMenuItem>
              )}
              {canSwitchRole && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel>Switch Role</DropdownMenuLabel>
                  {ROLES.map((r) => (
                    <DropdownMenuItem
                      key={r}
                      onClick={() => {
                        setRole(r);
                        if (isRequesterRole(r)) {
                          router.push("/portal");
                        }
                      }}
                    >
                      <Shield className="h-3.5 w-3.5 text-text-muted" />
                      <span className="flex-1">{r}</span>
                      {currentRole === r && <span className="text-primary font-semibold">✓</span>}
                    </DropdownMenuItem>
                  ))}
                </>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => router.push("/profile")}>
                <User className="h-3.5 w-3.5 text-text-muted" /> Profile
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  recordAuditEvent({
                    action: "auth.logout",
                    targetType: "system",
                    targetId: "session",
                    field: "session",
                    oldValue: authSession?.email || currentUser?.name || "active",
                    newValue: "signed out",
                    source: "ui",
                  });
                  clearAuthSession();
                  clearCmdbLocalSession();
                  setAuthSession(null);
                  window.location.assign("/logout");
                }}
              >
                <LogOut className="h-3.5 w-3.5 text-text-muted" /> Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* Mobile secondary nav links */}
      <nav
        aria-label="Portal mobile navigation"
        className="sm:hidden flex items-center gap-1 border-b border-border bg-surface px-3 py-1.5 overflow-x-auto"
      >
        <Link
          href="/portal"
          className={cn(
            "shrink-0 inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium",
            pathname === "/portal" ? "bg-selected text-primary" : "text-text-secondary"
          )}
        >
          <Ticket className="h-3.5 w-3.5" /> My incidents
        </Link>
        <Link
          href="/portal/incidents/new"
          className={cn(
            "shrink-0 inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium",
            pathname === "/portal/incidents/new" ? "bg-selected text-primary" : "text-text-secondary"
          )}
        >
          <PlusCircle className="h-3.5 w-3.5" /> Report an issue
        </Link>
        {!isRequester && (
          <Link
            href="/incidents/dashboard"
            className="shrink-0 inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-text-secondary ml-auto"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Agent view
          </Link>
        )}
      </nav>

      <main className="flex-1 p-4 sm:p-6 min-w-0">
        {children}
      </main>
      <SessionTimeoutWatcher />
    </div>
  );
}
