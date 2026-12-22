"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { BrandLogo } from "@/components/itsm/BrandLogo";
import { useIncidentStore } from "@/store/useIncidentStore";
import { useLocationFilter } from "@/components/providers/LocationProvider";
import { useTicker } from "@/components/providers/TickerProvider";
import { computeSlaStatus } from "@/lib/rules/slaEngine";
import { cn } from "@/utils";
import { NAV_SECTIONS } from "./nav-config";
import { ModuleSwitcher } from "./ModuleSwitcher";
import { SidebarSection } from "./SidebarSection";
import { SidebarItem } from "./SidebarItem";
import { SavedViews } from "./SavedViews";
import { SidebarFooter } from "./SidebarFooter";

const COLLAPSE_KEY = "zenops-sidebar-collapsed-v1";

/**
 * Enterprise Left Sidebar (248px expanded / 64px icon rail / off-canvas drawer < lg).
 */
export function Sidebar({ mobileOpen = false, onMobileClose, onOpenShortcuts }) {
  const pathname = usePathname();
  const router = useRouter();
  const nowMs = useTicker();

  const { scopedIncidents: incidents, scopedAlerts: alerts } = useLocationFilter();
  const currentRole = useIncidentStore((s) => s.currentRole);
  const currentUserId = useIncidentStore((s) => s.currentUserId);

  const [collapsed, setCollapsed] = useState(false);
  const [isTablet, setIsTablet] = useState(false);
  const [urlState, setUrlState] = useState({ search: "", hash: "" });

  // Hydration-safe localStorage read & tablet detection (768–1023px => collapsed icon rail)
  useEffect(() => {
    try {
      if (window.localStorage.getItem(COLLAPSE_KEY) === "true") {
        setCollapsed(true);
      }
    } catch {
      // ignore
    }
    const checkWidth = () => {
      setIsTablet(window.innerWidth >= 768 && window.innerWidth < 1024);
    };
    checkWidth();
    window.addEventListener("resize", checkWidth);
    return () => window.removeEventListener("resize", checkWidth);
  }, []);

  // Track URL search/hash for exact active state
  useEffect(() => {
    if (typeof window === "undefined") return;
    const sync = () => {
      setUrlState({
        search: window.location.search || "",
        hash: window.location.hash || "",
      });
    };
    sync();
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, [pathname]);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(COLLAPSE_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Keyboard shortcuts: Ctrl/Cmd + B (collapse), G+D/Q/M/B (navigation), Esc (mobile drawer)
  useEffect(() => {
    let gPressed = false;
    let gTimer = null;

    const onKeyDown = (e) => {
      if (e.key === "Escape" && mobileOpen) {
        onMobileClose?.();
        return;
      }
      if ((e.key === "b" || e.key === "B") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        toggleCollapsed();
        return;
      }

      const tag = e.target?.tagName?.toLowerCase();
      if (["input", "textarea", "select"].includes(tag)) return;

      if (e.key === "g" || e.key === "G") {
        gPressed = true;
        clearTimeout(gTimer);
        gTimer = setTimeout(() => { gPressed = false; }, 800);
      } else if (gPressed) {
        const k = e.key.toLowerCase();
        if (k === "d") { e.preventDefault(); router.push("/incidents/dashboard"); }
        else if (k === "q") { e.preventDefault(); router.push("/incidents"); }
        else if (k === "m") { e.preventDefault(); router.push("/incidents?view=view-my-open"); }
        else if (k === "b") { e.preventDefault(); router.push("/incidents/board"); }
        gPressed = false;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      clearTimeout(gTimer);
    };
  }, [mobileOpen, onMobileClose, router]);

  // Live badge counts from store
  const badges = useMemo(() => {
    const open = incidents.filter((i) => !["Resolved", "Closed", "Cancelled"].includes(i.state));
    const myOpenCount = open.filter((i) => i.assignedToId === currentUserId).length;
    const activeMajorCount = open.filter((i) => i.isMajor).length;

    let breaching1h = 0;
    let breached = 0;
    open.forEach((i) => {
      const info = computeSlaStatus(i.slaResolution, nowMs);
      if (info.isBreached) breached += 1;
      else if (info.remainingMs <= 3600_000) breaching1h += 1;
    });

    const unackAlerts = alerts.filter((a) => a.status !== "Ignored").length;

    return {
      queue: {
        count: open.length,
        tone: "muted",
        tooltip: `${open.length} open incidents in queue`,
      },
      myWork: {
        count: myOpenCount,
        tone: "muted",
        tooltip: `${myOpenCount} open incidents assigned to you`,
      },
      major: {
        count: activeMajorCount,
        tone: "danger",
        pulse: activeMajorCount > 0,
        tooltip: `${activeMajorCount} active major incident(s)`,
      },
      sla: {
        count: breached > 0 ? breached : breaching1h,
        tone: breached > 0 ? "danger" : "warning",
        tooltip:
          breached > 0
            ? `${breached} SLA breached · ${breaching1h} breaching within 1h`
            : `${breaching1h} incident(s) breaching SLA within 1h`,
      },
      alerts: {
        count: unackAlerts,
        tone: "muted",
        tooltip: `${unackAlerts} active monitoring alert(s)`,
      },
    };
  }, [incidents, alerts, currentUserId, nowMs]);

  const activeViewId = useMemo(() => {
    const params = new URLSearchParams(urlState.search);
    return params.get("view") || "";
  }, [urlState.search]);

  const checkItemActive = (item) => {
    if (item.id === "my-work") {
      return pathname === "/incidents" && activeViewId === "view-my-open";
    }
    if (item.id === "queue") {
      return pathname === "/incidents" && !activeViewId;
    }
    if (item.id === "dashboard") {
      return pathname === "/incidents/dashboard" && urlState.hash !== "#reports";
    }
    if (item.id === "reports") {
      return pathname === "/incidents/dashboard" && urlState.hash === "#reports";
    }
    if (item.id === "major") {
      return pathname.startsWith("/incidents/major");
    }
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  const renderInner = (isMobileDrawer = false) => {
    const isRail = !isMobileDrawer && (collapsed || isTablet);
    return (
      <div className="flex flex-col h-full bg-surface border-r border-border">
        {/* Top Logo + Module Switcher Block (16px padding, bottom border) */}
        <div className={cn("shrink-0 border-b border-border p-4 space-y-3", isRail && "px-2 py-3")}>
          <div
            className={cn(
              "flex items-center justify-between gap-2",
              isRail && "flex-col justify-center gap-2.5"
            )}
          >
            <Link href="/incidents" onClick={onMobileClose} className="flex items-center min-w-0 shrink-0">
              <BrandLogo collapsed={isRail} />
            </Link>

            {isMobileDrawer ? (
              <button
                type="button"
                onClick={onMobileClose}
                aria-label="Close navigation menu"
                className="rounded-md p-1.5 text-text-muted hover:bg-sunken hover:text-text-default cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={toggleCollapsed}
                aria-label={isRail ? "Expand sidebar (Ctrl+B)" : "Collapse sidebar (Ctrl+B)"}
                title={isRail ? "Expand sidebar (⌘B)" : "Collapse sidebar (⌘B)"}
                className="rounded-md p-1.5 text-text-muted hover:bg-sunken hover:text-text-default cursor-pointer"
              >
                {isRail ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
              </button>
            )}
          </div>

          <ModuleSwitcher collapsed={isRail} />
        </div>

        {/* Middle Scrollable Nav */}
        <nav
          aria-label="Primary"
          className="flex-1 overflow-y-auto overflow-x-hidden px-2 py-2 space-y-1"
        >
          {NAV_SECTIONS.map((sec) => {
            const visibleItems = sec.items.filter(
              (it) => !it.adminOnly || currentRole === "Admin" || currentRole === "Incident Manager"
            );
            if (!visibleItems.length) return null;

            return (
              <SidebarSection key={sec.id} id={sec.id} label={sec.label} collapsed={isRail}>
                {visibleItems.map((item) => (
                  <SidebarItem
                    key={item.id}
                    label={item.label}
                    href={item.href}
                    icon={item.icon}
                    isActive={checkItemActive(item)}
                    collapsed={isRail}
                    badge={item.badgeKey ? badges[item.badgeKey] : undefined}
                    shortcutHint={item.shortcutHint}
                    onClick={onMobileClose}
                  />
                ))}
              </SidebarSection>
            );
          })}

          <SavedViews
            collapsed={isRail}
            activeViewId={pathname === "/incidents" ? activeViewId : ""}
            onNavigate={onMobileClose}
          />
        </nav>

        {/* Sticky Footer */}
        <SidebarFooter
          collapsed={isRail}
          onOpenShortcuts={onOpenShortcuts}
          onNavigate={onMobileClose}
        />
      </div>
    );
  };

  return (
    <>
      {/* Tablet (icon rail) & Desktop Sticky Sidebar (hidden on mobile < 768px) */}
      <aside
        style={{ height: "calc(100dvh - var(--major-banner-h, 0px))" }}
        className={cn(
          "hidden md:block sticky top-[var(--major-banner-h,0px)] shrink-0 z-20 transition-[width] duration-normal motion-reduce:transition-none",
          collapsed || isTablet ? "w-16" : "w-[248px]"
        )}
      >
        {renderInner(false)}
      </aside>

      {/* Tablet Off-Canvas Drawer (never shown on mobile < 768px) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 hidden md:flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={onMobileClose}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            className="relative z-10 w-[264px] max-w-[85vw] h-full shadow-2xl"
          >
            {renderInner(true)}
          </aside>
        </div>
      )}
    </>
  );
}
