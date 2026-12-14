"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  LayoutDashboard,
  ListTodo,
  UserCheck,
  Kanban,
  Flame,
  Clock,
  Activity,
  BarChart3,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Plus,
  Bell,
  HelpCircle,
  Sun,
  Moon,
  Monitor,
  ChevronDown,
  Building2,
  Bookmark,
  X,
  ArrowRight,
  Layers,
  Shield,
} from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { CommandPalette } from "./CommandPalette";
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
import { USER_MAP } from "@/data/users";
import { cn } from "@/utils";

const MODULES = [
  { id: "incident", label: "Incident", live: true, href: "/incidents" },
  { id: "problem", label: "Problem", live: false },
  { id: "change", label: "Change", live: false },
  { id: "request", label: "Service Request", live: false },
  { id: "cmdb", label: "CMDB", live: true, href: "/incidents/alerts" },
];

const NAV_ITEMS = [
  { label: "Dashboard", href: "/incidents/dashboard", icon: LayoutDashboard },
  { label: "Incident Queue", href: "/incidents", icon: ListTodo },
  { label: "My Work", href: "/incidents?view=view-my-open", icon: UserCheck },
  { label: "Board", href: "/incidents/board", icon: Kanban },
  { label: "Major Incidents", href: "/incidents/major", icon: Flame, majorBadge: true },
  { label: "SLA Monitor", href: "/incidents/sla", icon: Clock },
  { label: "Monitoring Alerts", href: "/incidents/alerts", icon: Activity },
  { label: "Reports", href: "/incidents/dashboard#reports", icon: BarChart3 },
  { label: "Settings", href: "/incidents/settings", icon: Settings, adminOnly: true },
];

function buildBreadcrumbs(pathname) {
  if (!pathname || pathname === "/") return [{ label: "Incident", href: "/incidents" }];
  const segs = pathname.split("/").filter(Boolean);
  const crumbs = [];
  let acc = "";
  segs.forEach((seg) => {
    acc += `/${seg}`;
    const labelMap = {
      incidents: "Incident Queue",
      dashboard: "Operations Dashboard",
      board: "Kanban Board",
      major: "Major Incidents",
      sla: "SLA Monitor",
      alerts: "Monitoring Alerts",
      settings: "Settings",
      new: "Create Incident",
      portal: "Self-Service Portal",
      dev: "Developer",
      components: "Component Library",
    };
    crumbs.push({
      label: labelMap[seg] || seg,
      href: acc,
    });
  });
  return crumbs;
}

export function AppShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const nowMs = useTicker();

  const [cmdOpen, setCmdOpen] = useState(false);

  const incidents = useIncidentStore((s) => s.incidents);
  const currentRole = useIncidentStore((s) => s.currentRole);
  const currentUserId = useIncidentStore((s) => s.currentUserId);
  const setRole = useIncidentStore((s) => s.setRole);
  const sidebarCollapsed = useIncidentStore((s) => s.sidebarCollapsed);
  const setSidebarCollapsed = useIncidentStore((s) => s.setSidebarCollapsed);
  const majorBannerDismissed = useIncidentStore((s) => s.majorBannerDismissed);
  const dismissMajorBanner = useIncidentStore((s) => s.dismissMajorBanner);
  const savedViews = useIncidentStore((s) => s.savedViews);

  const activeMajorIncidents = useMemo(
    () =>
      incidents.filter(
        (i) => i.isMajor && !["Resolved", "Closed", "Cancelled"].includes(i.state)
      ),
    [incidents]
  );

  const primaryMajor = activeMajorIncidents[0] || null;
  const nextUpdateMs = primaryMajor?.nextUpdateDueAt
    ? Math.max(0, new Date(primaryMajor.nextUpdateDueAt).getTime() - nowMs)
    : 0;

  const currentUser = USER_MAP[currentUserId];
  const crumbs = buildBreadcrumbs(pathname);

  return (
    <div className="min-h-screen flex flex-col bg-bg text-text">
      {/* Persistent Major Incident Status Strip */}
      {primaryMajor && !majorBannerDismissed && (
        <div
          role="status"
          aria-live="polite"
          className="bg-danger text-white px-4 py-1.5 text-xs flex items-center justify-between gap-3"
        >
          <Link
            href={`/incidents/major/${primaryMajor.id}`}
            className="flex items-center gap-2 min-w-0 hover:underline font-medium"
          >
            <Flame className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate tabular-nums">
              MAJOR INCIDENT · <span className="font-mono">{primaryMajor.id}</span> ·{" "}
              {primaryMajor.shortDescription} · {primaryMajor.usersAffected || 199} users · Next
              update in {formatDurationMs(nextUpdateMs)}
            </span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" />
          </Link>
          <button
            type="button"
            onClick={dismissMajorBanner}
            className="rounded p-0.5 hover:bg-white/20 cursor-pointer shrink-0"
            aria-label="Dismiss major incident banner"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="flex flex-1 min-h-0">
        {/* Left Sidebar */}
        <aside
          className={cn(
            "sticky top-0 h-screen shrink-0 border-r border-border bg-surface flex flex-col transition-all duration-normal z-20",
            sidebarCollapsed ? "w-16" : "w-[248px]"
          )}
        >
          {/* Logo Header */}
          <div className="h-14 px-3 border-b border-border flex items-center justify-between gap-2">
            <Link href="/incidents" className="flex items-center min-w-0">
              <BrandLogo collapsed={sidebarCollapsed} />
            </Link>
            <button
              type="button"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="rounded-md p-1.5 text-text-muted hover:bg-surface-2 hover:text-text cursor-pointer"
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          </div>

          {/* Module Switcher */}
          <div className="px-2.5 py-2 border-b border-border">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className={cn(
                    "flex w-full items-center justify-between rounded-md border border-border bg-surface-2 px-2.5 py-1.5 text-xs font-medium text-text hover:bg-surface-3/60 cursor-pointer",
                    sidebarCollapsed && "justify-center px-0"
                  )}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Layers className="h-3.5 w-3.5 text-primary shrink-0" />
                    {!sidebarCollapsed && <span className="truncate">Incident Management</span>}
                  </span>
                  {!sidebarCollapsed && <ChevronDown className="h-3.5 w-3.5 text-text-muted" />}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56">
                <DropdownMenuLabel>ZenOps Modules</DropdownMenuLabel>
                {MODULES.map((m) => (
                  <DropdownMenuItem
                    key={m.id}
                    disabled={!m.live}
                    onClick={() => m.href && router.push(m.href)}
                    className="justify-between"
                  >
                    <span>{m.label}</span>
                    {!m.live && (
                      <span className="rounded bg-surface-2 border border-border px-1.5 py-0.5 text-[10px] text-text-muted">
                        Coming soon
                      </span>
                    )}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Primary Nav */}
          <nav className="flex-1 overflow-y-auto px-2 py-2.5 space-y-0.5" aria-label="Incident navigation">
            {NAV_ITEMS.map((item) => {
              if (item.adminOnly && currentRole !== "Admin" && currentRole !== "Incident Manager") {
                return null;
              }
              const Icon = item.icon;
              const isActive =
                item.href === "/incidents"
                  ? pathname === "/incidents"
                  : pathname.startsWith(item.href.split("?")[0].split("#")[0]);

              return (
                <Link
                  key={item.label}
                  href={item.href}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors duration-fast",
                    isActive
                      ? "bg-surface-3 text-primary"
                      : "text-text-muted hover:bg-surface-2 hover:text-text",
                    sidebarCollapsed && "justify-center px-0"
                  )}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!sidebarCollapsed && item.majorBadge && activeMajorIncidents.length > 0 && (
                    <span className="rounded-full bg-danger px-1.5 py-0.5 text-[10px] font-semibold text-white tabular-nums leading-none">
                      {activeMajorIncidents.length}
                    </span>
                  )}
                </Link>
              );
            })}

            {/* Saved Views */}
            {!sidebarCollapsed && (
              <div className="pt-4 mt-3 border-t border-border">
                <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                  Saved Views
                </div>
                <div className="space-y-0.5">
                  {savedViews.map((v) => (
                    <Link
                      key={v.id}
                      href={`/incidents?view=${v.id}`}
                      className="flex items-center gap-2 rounded-md px-2.5 py-1 text-xs text-text-muted hover:bg-surface-2 hover:text-text"
                    >
                      <Bookmark className="h-3 w-3 shrink-0" />
                      <span className="truncate">{v.name}</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </nav>

          {/* Dev Component Library link at bottom */}
          {!sidebarCollapsed && (
            <div className="border-t border-border p-2.5 space-y-1">
              <Link
                href="/portal/incidents/new"
                className="flex items-center gap-2 rounded-md px-2 py-1 text-xs text-text-muted hover:bg-surface-2 hover:text-text"
              >
                Self-Service Portal View →
              </Link>
              <Link
                href="/dev/components"
                className="flex items-center gap-2 rounded-md px-2 py-1 text-xs text-text-muted hover:bg-surface-2 hover:text-text font-mono"
              >
                /dev/components
              </Link>
            </div>
          )}
        </aside>

        {/* Main Content Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Top Bar (56px) */}
          <header className="sticky top-0 z-10 h-14 border-b border-border bg-surface px-4 flex items-center justify-between gap-3">
            {/* Breadcrumb */}
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs min-w-0">
              {crumbs.map((c, idx) => (
                <React.Fragment key={c.href}>
                  {idx > 0 && <span className="text-text-muted">/</span>}
                  <Link
                    href={c.href}
                    className={cn(
                      "truncate",
                      idx === crumbs.length - 1
                        ? "font-semibold text-text"
                        : "text-text-muted hover:text-text"
                    )}
                  >
                    {c.label}
                  </Link>
                </React.Fragment>
              ))}
            </nav>

            {/* Right Controls */}
            <div className="flex items-center gap-2 shrink-0">
              {/* Global Search Trigger */}
              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                className="hidden md:flex items-center gap-2 h-8 w-56 rounded-md border border-border bg-surface-2 px-2.5 text-xs text-text-muted hover:text-text cursor-pointer"
              >
                <Search className="h-3.5 w-3.5" />
                <span className="flex-1 text-left">Search ZenOps…</span>
                <kbd className="rounded border border-border bg-surface px-1 py-0.5 font-mono text-[10px]">
                  ⌘K
                </kbd>
              </button>

              <Button asChild size="sm" variant="primary">
                <Link href="/incidents/new">
                  <Plus className="h-3.5 w-3.5" />
                  New Incident
                </Link>
              </Button>

              {/* Notifications */}
              <Popover>
                <PopoverTrigger asChild>
                  <Button size="icon-sm" variant="ghost" aria-label="Notifications" className="relative">
                    <Bell className="h-4 w-4" />
                    <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-danger" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-80 p-3 text-xs space-y-2">
                  <div className="font-semibold text-text">Notifications</div>
                  <div className="divide-y divide-border">
                    <Link href="/incidents/INC-000104" className="block py-2 hover:text-primary">
                      <div className="font-medium">SLA 75% Warning · INC-000104</div>
                      <div className="text-text-muted">Okta SSO SAML assertion error — breaching soon</div>
                    </Link>
                    <Link href="/incidents/INC-000100" className="block py-2 hover:text-primary">
                      <div className="font-medium">Major Incident Update Due · INC-000100</div>
                      <div className="text-text-muted">Company VPN down — stakeholder update due</div>
                    </Link>
                  </div>
                </PopoverContent>
              </Popover>

              {/* Help / Shortcuts */}
              <Popover>
                <PopoverTrigger asChild>
                  <Button size="icon-sm" variant="ghost" aria-label="Keyboard shortcuts">
                    <HelpCircle className="h-4 w-4" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-64 p-3 text-xs space-y-1.5">
                  <div className="font-semibold text-text mb-1">Keyboard Shortcuts</div>
                  <div className="flex justify-between"><span>Command Palette</span><kbd className="font-mono">⌘K</kbd></div>
                  <div className="flex justify-between"><span>Focus Search</span><kbd className="font-mono">/</kbd></div>
                  <div className="flex justify-between"><span>Move Row Up/Down</span><kbd className="font-mono">k / j</kbd></div>
                  <div className="flex justify-between"><span>Select Row</span><kbd className="font-mono">x</kbd></div>
                  <div className="flex justify-between"><span>Assign to Me</span><kbd className="font-mono">a</kbd></div>
                  <div className="flex justify-between"><span>New Incident</span><kbd className="font-mono">c</kbd></div>
                </PopoverContent>
              </Popover>

              {/* Theme Toggle */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="icon-sm" variant="ghost" aria-label="Toggle theme">
                    <Sun className="h-4 w-4 dark:hidden" />
                    <Moon className="h-4 w-4 hidden dark:block" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>Theme</DropdownMenuLabel>
                  <DropdownMenuItem onClick={() => setTheme("light")}>
                    <Sun className="h-3.5 w-3.5" /> Light {theme === "light" && "✓"}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setTheme("dark")}>
                    <Moon className="h-3.5 w-3.5" /> Dark {theme === "dark" && "✓"}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setTheme("system")}>
                    <Monitor className="h-3.5 w-3.5" /> System {theme === "system" && "✓"}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Tenant Chip */}
              <span className="hidden xl:inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-2 px-2 py-1 text-[11px] font-medium text-text-muted">
                <Building2 className="h-3 w-3" />
                ZenDev Software Technologies
              </span>

              {/* User & Role Switcher */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="flex items-center gap-2 rounded-md border border-border bg-surface px-2 py-1 text-xs hover:bg-surface-2 cursor-pointer"
                  >
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-surface-3 text-[10px] font-semibold text-primary">
                      {currentUser?.name?.slice(0, 2).toUpperCase() || "KN"}
                    </span>
                    <span className="hidden sm:inline font-medium text-text max-w-[110px] truncate">
                      {currentRole}
                    </span>
                    <ChevronDown className="h-3 w-3 text-text-muted" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel>
                    Signed in as {currentUser?.name}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel>Switch Mock Role</DropdownMenuLabel>
                  {ROLES.map((r) => (
                    <DropdownMenuItem key={r} onClick={() => setRole(r)}>
                      <Shield className="h-3.5 w-3.5 text-text-muted" />
                      <span className="flex-1">{r}</span>
                      {currentRole === r && <span className="text-primary font-semibold">✓</span>}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>

          {/* Page Body */}
          <main className="flex-1 p-4 md:p-5 min-w-0">{children}</main>
        </div>
      </div>

      <CommandPalette open={cmdOpen} onOpenChange={setCmdOpen} />
    </div>
  );
}
