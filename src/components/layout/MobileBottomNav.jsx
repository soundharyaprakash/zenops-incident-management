"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  Home,
  ListTodo,
  PlusSquare,
  Activity,
  Kanban,
  Flame,
  Clock,
  BarChart3,
  Settings,
  History,
  UserCheck,
  Bookmark,
  ExternalLink,
  HelpCircle,
  Sun,
  Moon,
  Shield,
  X,
  Check,
} from "lucide-react";
import { ROLES, useIncidentStore } from "@/store/useIncidentStore";
import { isRequesterRole } from "@/lib/rules/rbacRules";
import { getAuthSession } from "@/lib/auth/demoAuth";
import { useScopedCounts } from "@/lib/selectors/useSelectors";
import { getUserMap } from "@/services/incident-service";

const USER_MAP = getUserMap();
import { cn, getInitials } from "@/utils";

/**
 * Instagram-style flat mobile bottom navigation (< 768px only).
 * - Fixed to very bottom, solid theme background, thin top border, no raised button.
 * - 5 equally spaced 24px icons, no visible labels (aria-labels set), >=44x44px touch targets.
 * - Tapping the active tab scrolls to top.
 * - Auto-hides while the on-screen keyboard is open.
 */
export function MobileBottomNav({ onOpenShortcuts }) {
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();

  const currentRole = useIncidentStore((s) => s.currentRole);
  const currentUserId = useIncidentStore((s) => s.currentUserId);
  const setRole = useIncidentStore((s) => s.setRole);
  const savedViews = useIncidentStore((s) => s.savedViews || []);
  const { counts } = useScopedCounts();

  const [moreOpen, setMoreOpen] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  const currentUser = USER_MAP[currentUserId];
  const isRequester = isRequesterRole(currentRole);
  const authSession = typeof window !== "undefined" ? getAuthSession() : null;
  const canSwitchRole = (authSession?.role || currentRole) === "Admin";
  const canSeeSettings = currentRole === "Admin" || currentRole === "Incident Manager";

  // Real scoped active alert count from shared selector
  const activeAlertCount = counts.alerts;

  // Close sheet on route change
  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  // Hide bar while the on-screen keyboard is open (visualViewport API)
  useEffect(() => {
    if (typeof window === "undefined" || !window.visualViewport) return;
    const vv = window.visualViewport;
    const baseHeight = window.innerHeight;
    const onResize = () => {
      const diff = baseHeight - vv.height;
      setKeyboardOpen(diff > 150);
    };
    vv.addEventListener("resize", onResize);
    return () => vv.removeEventListener("resize", onResize);
  }, []);

  if (keyboardOpen) return null;

  const isHomeActive = pathname === "/incidents/dashboard";
  const isQueueActive = pathname === "/incidents" || pathname.startsWith("/incidents/INC-");
  const isCreateActive = pathname === "/incidents/new";
  const isAlertsActive = pathname === "/incidents/alerts";

  const handleNavClick = (e, targetPath, isActive) => {
    if (isActive) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else if (targetPath === pathname) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const navigateFromSheet = (href) => {
    setMoreOpen(false);
    router.push(href);
  };

  return (
    <>
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] no-print"
      >
        <div className={cn("grid h-12 items-center", isRequester ? "grid-cols-3" : "grid-cols-5")}>
          {/* 1. Home (Dashboard — hidden for Requester) */}
          {!isRequester && (
            <Link
              href="/incidents/dashboard"
              aria-label="Dashboard"
              aria-current={isHomeActive ? "page" : undefined}
              onClick={(e) => handleNavClick(e, "/incidents/dashboard", isHomeActive)}
              className={cn(
                "flex items-center justify-center min-h-[44px] min-w-[44px] transition-colors",
                isHomeActive ? "text-text-default" : "text-text-muted hover:text-text-default"
              )}
            >
              <Home className="h-6 w-6" strokeWidth={isHomeActive ? 2.5 : 1.75} />
            </Link>
          )}

          {/* 2. Queue / My incidents */}
          <Link
            href={isRequester ? "/incidents?view=view-my-open" : "/incidents"}
            aria-label={isRequester ? "My Incidents" : "Incident Queue"}
            aria-current={isQueueActive ? "page" : undefined}
            onClick={(e) => handleNavClick(e, "/incidents", isQueueActive)}
            className={cn(
              "flex items-center justify-center min-h-[44px] min-w-[44px] transition-colors",
              isQueueActive ? "text-text-default" : "text-text-muted hover:text-text-default"
            )}
          >
            <ListTodo className="h-6 w-6" strokeWidth={isQueueActive ? 2.5 : 1.75} />
          </Link>

          {/* 3. Create / Report issue */}
          <Link
            href={isRequester ? "/portal/incidents/new" : "/incidents/new"}
            aria-label={isRequester ? "Report an issue" : "Create Incident"}
            aria-current={isCreateActive ? "page" : undefined}
            onClick={(e) => handleNavClick(e, isRequester ? "/portal/incidents/new" : "/incidents/new", isCreateActive)}
            className={cn(
              "flex items-center justify-center min-h-[44px] min-w-[44px] transition-colors",
              isCreateActive ? "text-primary" : "text-text-muted hover:text-text-default"
            )}
          >
            <PlusSquare className="h-6 w-6" strokeWidth={isCreateActive ? 2.5 : 1.75} />
          </Link>

          {/* 4. Alerts (hidden for Requester) */}
          {!isRequester && (
            <Link
              href="/incidents/alerts"
              aria-label={`Monitoring Alerts${activeAlertCount > 0 ? ` (${activeAlertCount} active)` : ""}`}
              aria-current={isAlertsActive ? "page" : undefined}
              onClick={(e) => handleNavClick(e, "/incidents/alerts", isAlertsActive)}
              className={cn(
                "relative flex items-center justify-center min-h-[44px] min-w-[44px] transition-colors",
                isAlertsActive ? "text-text-default" : "text-text-muted hover:text-text-default"
              )}
            >
              <span className="relative inline-flex">
                <Activity className="h-6 w-6" strokeWidth={isAlertsActive ? 2.5 : 1.75} />
                {activeAlertCount > 0 && (
                  <span className="absolute -right-2 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-danger px-1 font-mono text-[9px] font-bold text-white tabular-nums">
                    {activeAlertCount > 99 ? "99+" : activeAlertCount}
                  </span>
                )}
              </span>
            </Link>
          )}

          {/* 5. Profile Avatar (opens More bottom sheet) */}
          <button
            type="button"
            aria-label="More menu and profile"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen(true)}
            className="flex items-center justify-center min-h-[44px] min-w-[44px] cursor-pointer"
          >
            <span
              className={cn(
                "inline-flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-semibold bg-selected text-brand-500 dark:text-brand-400 transition-all",
                moreOpen ? "ring-2 ring-text-default" : "ring-1 ring-border"
              )}
            >
              {getInitials(currentUser?.name || "ZenOps")}
            </span>
          </button>
        </div>
      </nav>

      {/* Avatar / More Bottom Sheet */}
      <DialogPrimitive.Root open={moreOpen} onOpenChange={setMoreOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="md:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px]" />
          <DialogPrimitive.Content
            aria-labelledby="mobile-more-title"
            className="md:hidden fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] rounded-t-2xl border-t border-border bg-surface text-text-default shadow-2xl flex flex-col outline-none pb-[env(safe-area-inset-bottom)]"
          >
            {/* Sticky Sheet Header */}
            <div className="shrink-0 flex items-center justify-between border-b border-border px-4 py-3">
              <div className="min-w-0">
                <DialogPrimitive.Title id="mobile-more-title" className="text-sm font-semibold truncate">
                  {currentUser?.name || "ZenOps User"}
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="text-[11px] text-text-muted truncate">
                  {currentRole}
                </DialogPrimitive.Description>
              </div>
              <DialogPrimitive.Close
                aria-label="Close menu"
                className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-sunken text-text-muted cursor-pointer"
              >
                <X className="h-5 w-5" />
              </DialogPrimitive.Close>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
              {/* Navigation Links */}
              <div className="space-y-0.5">
                <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-text-muted">
                  Navigation
                </div>
                {[
                  { label: "My Work", href: "/incidents?view=view-my-open", icon: UserCheck },
                  ...(!isRequester
                    ? [
                        { label: "Kanban Board", href: "/incidents/board", icon: Kanban },
                        { label: "Major Incidents", href: "/incidents/major", icon: Flame },
                        { label: "SLA Monitor", href: "/incidents/sla", icon: Clock },
                        { label: "Reports", href: "/incidents/dashboard#reports", icon: BarChart3 },
                      ]
                    : []),
                  ...(canSeeSettings
                    ? [
                        { label: "Audit Log", href: "/incidents/audit", icon: History },
                        { label: "Settings", href: "/incidents/settings", icon: Settings },
                      ]
                    : []),
                  { label: "Self-Service Portal", href: "/portal/incidents/new", icon: ExternalLink },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.href}
                      type="button"
                      onClick={() => navigateFromSheet(item.href)}
                      className="w-full flex items-center gap-3 min-h-[44px] px-3 rounded-lg text-sm font-medium text-text-default hover:bg-sunken text-left cursor-pointer"
                    >
                      <Icon className="h-5 w-5 text-text-muted shrink-0" strokeWidth={1.75} />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Saved Views (hidden for Requester) */}
              {!isRequester && savedViews.length > 0 && (
                <div className="space-y-0.5 border-t border-border pt-3">
                  <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    Saved Views
                  </div>
                  {savedViews.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => navigateFromSheet(`/incidents?view=${v.id}`)}
                      className="w-full flex items-center gap-3 min-h-[44px] px-3 rounded-lg text-sm text-text-secondary hover:bg-sunken hover:text-text-default text-left cursor-pointer"
                    >
                      <Bookmark className="h-4 w-4 text-text-muted shrink-0" strokeWidth={1.75} />
                      <span className="truncate">{v.name}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Preferences: Theme & Help */}
              <div className="space-y-0.5 border-t border-border pt-3">
                <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-text-muted">
                  Preferences
                </div>
                <button
                  type="button"
                  onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
                  className="w-full flex items-center justify-between min-h-[44px] px-3 rounded-lg text-sm text-text-default hover:bg-sunken cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <Moon className="h-5 w-5 text-text-muted dark:hidden" />
                    <Sun className="h-5 w-5 text-text-muted hidden dark:block" />
                    <span>Theme</span>
                  </span>
                  <span className="text-xs text-text-muted capitalize">
                    {resolvedTheme === "dark" ? "Dark" : "Light"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onOpenShortcuts?.();
                  }}
                  className="w-full flex items-center gap-3 min-h-[44px] px-3 rounded-lg text-sm text-text-default hover:bg-sunken text-left cursor-pointer"
                >
                  <HelpCircle className="h-5 w-5 text-text-muted" />
                  <span>Help &amp; Keyboard Shortcuts</span>
                </button>
              </div>

              {/* Role Switcher (Admin only) */}
              {canSwitchRole && (
              <div className="space-y-0.5 border-t border-border pt-3">
                <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-text-muted">
                  Switch Role
                </div>
                {ROLES.map((r) => {
                  const active = currentRole === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        setRole(r);
                        setMoreOpen(false);
                        if (isRequesterRole(r)) {
                          router.push("/portal");
                        }
                      }}
                      className={cn(
                        "w-full flex items-center justify-between min-h-[44px] px-3 rounded-lg text-sm text-left cursor-pointer",
                        active ? "bg-selected text-primary font-semibold" : "text-text-secondary hover:bg-sunken"
                      )}
                    >
                      <span className="flex items-center gap-3 truncate">
                        <Shield className="h-4 w-4 shrink-0" />
                        <span className="truncate">{r}</span>
                      </span>
                      {active && <Check className="h-4 w-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
              )}
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  );
}
