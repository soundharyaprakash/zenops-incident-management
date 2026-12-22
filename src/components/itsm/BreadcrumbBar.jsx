"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { TimezoneClockPopover } from "./TimezoneClockPopover";

const ROUTE_LABELS = {
  incidents: "Incident Management",
  cmdb: "CMDB",
  dashboard: "Operations Dashboard",
  board: "Kanban Board",
  major: "Major Incidents",
  sla: "SLA Monitor",
  alerts: "Monitoring Alerts",
  settings: "Settings",
  new: "Create Incident",
  portal: "Self-Service Portal",
};

export function buildBreadcrumbs(pathname) {
  const crumbs = [{ label: "Home", href: "/incidents" }];
  if (!pathname || pathname === "/" || pathname === "/incidents") {
    crumbs.push({ label: "Incident Management", href: "/incidents" });
    crumbs.push({ label: "Incident Queue", href: "/incidents" });
    return crumbs;
  }

  const segs = pathname.split("/").filter(Boolean);
  let acc = "";
  segs.forEach((seg, idx) => {
    acc += `/${seg}`;
    if (segs[0] === "cmdb" && segs[1] === "ci" && idx === 2) {
      crumbs.push({ label: "CI 360", href: acc });
      return;
    }
    if (segs[0] === "cmdb" && seg === "ci") return;
    crumbs.push({
      label: ROUTE_LABELS[seg] || seg,
      href: acc,
    });
  });
  return crumbs;
}

/**
 * Sticky h-10 breadcrumb sub-bar rendered directly below the top Header.
 * Breadcrumbs on the left, live clock & timezone selector on the right.
 */
export function BreadcrumbBar() {
  const pathname = usePathname();
  const crumbs = buildBreadcrumbs(pathname);

  return (
    <div className="sticky top-[calc(56px+var(--major-banner-h,0px))] z-20 shrink-0 w-full h-10 bg-surface border-b border-border px-4 md:px-6 flex items-center no-print">
      <div className="w-full min-w-0 flex items-center justify-between gap-3">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs min-w-0 overflow-hidden">
          {crumbs.map((c, idx) => {
            const isLast = idx === crumbs.length - 1;
            return (
              <React.Fragment key={`${c.href}-${c.label}`}>
                {idx > 0 && (
                  <ChevronRight
                    className="h-3.5 w-3.5 text-text-muted shrink-0"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                )}
                {isLast ? (
                  <span className="font-semibold text-text-default truncate max-w-[200px] sm:max-w-sm">
                    {c.label}
                  </span>
                ) : (
                  <Link
                    href={c.href}
                    className="text-text-muted hover:text-text-default transition-colors truncate max-w-[140px] sm:max-w-[220px]"
                  >
                    {c.label}
                  </Link>
                )}
              </React.Fragment>
            );
          })}
        </nav>

        <TimezoneClockPopover />
      </div>
    </div>
  );
}
