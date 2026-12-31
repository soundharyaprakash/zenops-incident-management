"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Flame,
  Search,
  Bell,
  HelpCircle,
  Sun,
  Moon,
  X,
  ArrowRight,
  Shield,
  User,
  LogOut,
  Settings,
  Menu,
} from "lucide-react";
import { Sidebar } from "@/components/layout/sidebar/Sidebar";
import { PortalShell } from "@/components/layout/PortalShell";
import { SessionTimeoutWatcher } from "@/components/auth/SessionTimeoutWatcher";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { MobileScopeSheet } from "@/components/layout/MobileScopeSheet";
import { BrandLogo } from "./BrandLogo";
import { BreadcrumbBar } from "./BreadcrumbBar";
import { LocationPicker } from "./LocationPicker";
import { EnvironmentPicker } from "./EnvironmentPicker";
import { CommandPalette } from "./CommandPalette";
import { ShortcutOverlay } from "./ShortcutOverlay";
import { IncidentPreviewProvider } from "./IncidentPreviewCard";
import { CopilotProvider } from "@/components/copilot/CopilotProvider";
import { CopilotLauncher } from "@/components/copilot/CopilotLauncher";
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
import { useTicker } from "@/components/providers/TickerProvider";
import { formatDurationMs } from "@/lib/rules/slaEngine";
import { filterNotificationsForRole } from "@/lib/rules/notifications";
import { isOwnIncident, isRequesterRole } from "@/lib/rules/rbacRules";
import { getUserMap, recordAuditEvent } from "@/services/incident-service";
import { clearAuthSession, getAuthSession } from "@/lib/auth/demoAuth";
import { clearCmdbLocalSession, getCmdbSession } from "@/lib/auth/cmdbSession";

const USER_MAP = getUserMap();
import { cn, getInitials } from "@/utils";

export function AppShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const nowMs = useTicker();

  const [cmdOpen, setCmdOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [authSession, setAuthSession] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);

  const isAuthRoute =
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/terms" ||
    pathname === "/forgot-password" ||
    pathname === "/verify-otp" ||
    pathname === "/reset-password";

  const setSessionUser = useIncidentStore((s) => s.setSessionUser);

  useEffect(() => {
    setMounted(true);
    // CMDB `zenops_session` cookie is the primary session when running behind CMDB Multi-Zones.
    // Fall back to Incident's demo session only if no CMDB cookie is present.
    const session = getCmdbSession() || getAuthSession();
    setAuthSession(session);
    if (session) {
      setSessionUser(session);
    } else if (!isAuthRoute) {
      const nextTarget = `${window.location.pathname}${window.location.search}`;
      window.location.replace(`/login?next=${encodeURIComponent(nextTarget)}`);
    }
    setAuthChecked(true);
  }, [pathname, isAuthRoute, setSessionUser]);

  const incidents = useIncidentStore((s) => s.incidents);
  const currentRole = useIncidentStore((s) => s.currentRole);
  const currentUserId = useIncidentStore((s) => s.currentUserId);
  const setRole = useIncidentStore((s) => s.setRole);
  const majorBannerDismissed = useIncidentStore((s) => s.majorBannerDismissed);
  const dismissMajorBanner = useIncidentStore((s) => s.dismissMajorBanner);
  const rawNotifications = useIncidentStore((s) => s.notifications || []);
  const markNotificationRead = useIncidentStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useIncidentStore((s) => s.markAllNotificationsRead);
  const ownIncidentIds = useMemo(
    () => new Set(incidents.filter((i) => isOwnIncident(i, currentUserId)).map((i) => i.id)),
    [incidents, currentUserId]
  );
  const notifications = useMemo(
    () => filterNotificationsForRole(rawNotifications, currentRole, ownIncidentIds),
    [rawNotifications, currentRole, ownIncidentIds]
  );
  const unreadCount = notifications.filter((n) => !n.read).length;

  const activeMajorIncidents = useMemo(
    () =>
      incidents.filter(
        (i) => i.isMajor && !["Resolved", "Closed", "Cancelled"].includes(i.state)
      ),
    [incidents]
  );

  const primaryMajor = activeMajorIncidents[0] || null;
  const showBanner = Boolean(primaryMajor && !majorBannerDismissed);
  const nextUpdateMs = primaryMajor?.nextUpdateDueAt
    ? Math.max(0, new Date(primaryMajor.nextUpdateDueAt).getTime() - nowMs)
    : 0;

  const baseUser = USER_MAP[currentUserId];
  const currentUser = authSession
    ? {
        ...baseUser,
        name: authSession.name || baseUser?.name || "ZenOps User",
        email: authSession.email || baseUser?.email || "",
      }
    : baseUser || null;
  const isRequester = isRequesterRole(currentRole);
  const canSwitchRole = (authSession?.role || currentRole) === "Admin";

  if (isAuthRoute) {
    return <>{children}</>;
  }

  // Prevent any flash of protected content before client auth check completes
  if (!mounted || !authChecked || !authSession) {
    return null;
  }

  if (pathname?.startsWith("/portal")) {
    return <PortalShell>{children}</PortalShell>;
  }

  return (
    <CopilotProvider>
    <IncidentPreviewProvider>
    <div
      style={{ "--major-banner-h": showBanner ? "36px" : "0px" }}
      className="min-h-[100dvh] flex flex-col bg-app text-text-default"
    >
      {/* Persistent Major Incident Status Strip */}
      {showBanner && (
        <div
          role="status"
          aria-live="polite"
          className="sticky top-0 z-50 h-9 bg-danger text-white pl-3 pr-1 md:px-4 text-xs flex items-center justify-between gap-2 shrink-0"
        >
          <Link
            href="/incidents/major"
            className="flex items-center gap-2 min-w-0 flex-1 hover:underline font-medium py-1.5"
          >
            <Flame className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate tabular-nums">
              MAJOR · <span className="font-mono">{primaryMajor.id}</span> ·{" "}
              {primaryMajor.shortDescription}
              <span className="hidden md:inline" suppressHydrationWarning>
                {" "}· {primaryMajor.usersAffected || 199} users ·{" "}
                {mounted
                  ? nextUpdateMs <= 0
                    ? "Update overdue"
                    : `Next update in ${formatDurationMs(nextUpdateMs)}`
                  : "--:--"}
              </span>
            </span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0 hidden sm:inline" />
          </Link>
          <button
            type="button"
            onClick={dismissMajorBanner}
            className="flex h-11 w-11 md:h-7 md:w-7 items-center justify-center rounded hover:bg-white/20 cursor-pointer shrink-0 -mr-1 md:mr-0"
            aria-label="Dismiss major incident banner"
          >
            <X className="h-4 w-4 md:h-3.5 md:w-3.5" />
          </button>
        </div>
      )}

      <div className="flex flex-1 min-h-0">
        {/* Redesigned Enterprise Sidebar */}
        <Sidebar
          mobileOpen={mobileNavOpen}
          onMobileClose={() => setMobileNavOpen(false)}
          onOpenShortcuts={() => setShortcutsOpen(true)}
        />

        {/* Main Content Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Unified Sticky Header + Breadcrumb Wrapper (eliminates subpixel gaps while scrolling) */}
          <div className="sticky top-[var(--major-banner-h,0px)] z-40 w-full bg-surface shadow-[0_-2px_0_0_var(--surface)]">
          {/* Top Bar (56px) */}
          <header className="h-14 border-b border-border bg-surface px-3 md:px-4 flex items-center justify-between gap-2 md:gap-3">
            {/* Left: Mobile Logo | Tablet/Desktop Search Trigger */}
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              {/* Mobile Logo (< md) */}
              <Link
                href="/incidents/dashboard"
                aria-label="ZenOps Home"
                className="md:hidden flex items-center min-w-0 shrink-0"
              >
                <BrandLogo collapsed={false} />
              </Link>

              {/* Tablet/Desktop Global Search Trigger */}
              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                className="hidden md:flex items-center gap-2 h-8 w-full max-w-xs rounded-input border border-border bg-sunken px-2.5 text-xs text-text-muted hover:text-text-default hover:border-border-strong cursor-pointer"
              >
                <Search className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span className="flex-1 text-left">Search ZenOps…</span>
                <kbd className="rounded border border-border bg-surface px-1 py-0.5 font-mono text-[10px]">
                  ⌘K
                </kbd>
              </button>
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-1 md:gap-2 shrink-0">
              {/* Mobile Search Icon (< md) */}
              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                aria-label="Search ZenOps"
                className="md:hidden flex h-11 w-11 items-center justify-center rounded-md text-text-secondary hover:bg-sunken hover:text-text-default cursor-pointer"
              >
                <Search className="h-5 w-5" strokeWidth={1.75} />
              </button>

              {/* Mobile Scope Filter Sheet (< md) */}
              <div className="md:hidden">
                <MobileScopeSheet />
              </div>

              {/* Tablet/Desktop Global Location Picker */}
              <div className="hidden md:block">
                <LocationPicker variant="header" />
              </div>

              {/* Tablet/Desktop Global Environment Scope */}
              <div className="hidden md:block">
                <EnvironmentPicker />
              </div>

              {/* Notifications Center (Grouped) */}
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label="Notifications"
                    className="relative h-11 w-11 md:h-8 md:w-8"
                  >
                    <Bell className="h-5 w-5 md:h-4 md:w-4" strokeWidth={1.75} />
                    {unreadCount > 0 && (
                      <span className="absolute right-1.5 top-1.5 md:-right-0.5 md:-top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-danger px-1 font-mono text-[10px] font-semibold text-white tabular-nums">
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
                  <div className="max-h-72 overflow-y-auto space-y-2">
                    {["Major", "SLA", "Assignments", "Updates", "Mentions"].map((grp) => {
                      const items = notifications.filter((n) => n.group === grp);
                      if (!items.length) return null;
                      return (
                        <div key={grp} className="space-y-1">
                          <div className="text-meta font-semibold uppercase tracking-wider text-text-muted">
                            {grp}
                          </div>
                          <div className="divide-y divide-border rounded-md border border-border bg-surface-2">
                            {items.map((n) => (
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
                        </div>
                      );
                    })}
                  </div>
                </PopoverContent>
              </Popover>

              {/* Help / Shortcuts (? trigger, tablet/desktop only — inside More sheet on mobile) */}
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Keyboard shortcuts"
                title="Keyboard shortcuts (?)"
                className="hidden md:inline-flex"
                onClick={() => setShortcutsOpen(true)}
              >
                <HelpCircle className="h-4 w-4" strokeWidth={1.5} />
              </Button>

              {/* One-Click Theme Toggle (tablet/desktop only — inside More sheet on mobile) */}
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Toggle theme"
                title="Toggle theme"
                className="hidden md:inline-flex"
                onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              >
                <Moon className="h-4 w-4 dark:hidden" strokeWidth={1.5} />
                <Sun className="h-4 w-4 hidden dark:block" strokeWidth={1.5} />
              </Button>

              {/* User Avatar Menu (tablet/desktop only — avatar is in Bottom Nav on mobile) */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label="User menu"
                    className="hidden md:inline-flex relative h-8 w-8 items-center justify-center rounded-full border border-border bg-selected text-xs font-semibold text-brand-500 dark:text-brand-400 hover:border-border-strong cursor-pointer"
                  >
                    <span>{getInitials(currentUser?.name || "Karthik Narayanan")}</span>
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
                  <DropdownMenuItem onClick={() => router.push("/profile")}>
                    <User className="h-3.5 w-3.5 text-text-muted" /> Profile
                  </DropdownMenuItem>
                  {!isRequester && (
                    <DropdownMenuItem onClick={() => router.push("/incidents/settings")}>
                      <Settings className="h-3.5 w-3.5 text-text-muted" /> Settings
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

          {/* Dedicated Breadcrumb Bar */}
          <BreadcrumbBar />
          </div>

          {/* Page Body (extra bottom padding on mobile so flat bottom bar never covers content) */}
          <main className="flex-1 p-3 sm:p-4 md:p-6 pb-[calc(68px+env(safe-area-inset-bottom))] md:pb-6 min-w-0">
            {children}
          </main>
        </div>
      </div>

      {/* Instagram-style flat bottom navigation (< 768px) */}
      <MobileBottomNav onOpenShortcuts={() => setShortcutsOpen(true)} />

      <CommandPalette open={cmdOpen} onOpenChange={setCmdOpen} />
      <ShortcutOverlay open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
      <CopilotLauncher />
      <SessionTimeoutWatcher />
    </div>
    </IncidentPreviewProvider>
    </CopilotProvider>
  );
}
