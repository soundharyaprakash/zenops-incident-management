"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { Building2, Check, ChevronDown, Clock, Globe, Laptop, Search, Star } from "lucide-react";
import { useTimezone } from "@/components/providers/TimezoneProvider";
import {
  findTimezoneOption,
  formatDateTime,
  formatTimePart,
  getTimeZoneAbbreviation,
  getUtcOffsetString,
  isWithinBusinessHours,
  searchTimezones,
} from "@/lib/timezone/timezone";
import { cn } from "@/utils";

/**
 * Sticky sub-bar live clock & display timezone selector popover (ported from CMDB TimezoneClockPopover.tsx).
 * Hydration safe: displays "--:--" until mounted.
 */
export function TimezoneClockPopover() {
  const {
    timezone,
    mode,
    deviceTimezone,
    tenantDefaultTimezone,
    hydrated,
    pinnedTimezones,
    recentTimezones,
    hourFormat,
    dateFormat,
    setUserTimezone,
    useAutoTimezone: selectDeviceTimezone,
    selectOrganisationTimezone,
    togglePinTimezone,
    setHourFormat,
    setDateFormat,
  } = useTimezone();

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [mounted, setMounted] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const searchInputRef = useRef(null);

  useEffect(() => {
    setMounted(true);
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (open) {
      setHighlightedIndex(0);
      const t = setTimeout(() => searchInputRef.current?.focus(), 20);
      return () => clearTimeout(t);
    }
  }, [open]);

  const filteredOptions = useMemo(() => searchTimezones(search), [search]);

  const navigableItems = useMemo(() => {
    const items = [];
    const q = search.trim().toLowerCase();
    if (!q || "auto device detect".includes(q)) {
      items.push({ kind: "auto", id: "__auto__", label: "Use my device timezone (auto-detect)" });
    }
    if (
      tenantDefaultTimezone &&
      (!q || "organisation organization tenant org".includes(q) || tenantDefaultTimezone.toLowerCase().includes(q))
    ) {
      items.push({
        kind: "org",
        id: "__org__",
        label: `Use organisation timezone (${tenantDefaultTimezone})`,
      });
    }
    filteredOptions.forEach((opt) => items.push({ kind: "tz", id: opt.id, option: opt }));
    return items;
  }, [filteredOptions, search, tenantDefaultTimezone]);

  const handleSelectItem = (item) => {
    if (item.kind === "auto") selectDeviceTimezone();
    else if (item.kind === "org") selectOrganisationTimezone();
    else setUserTimezone(item.id);
    setOpen(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        navigableItems.length === 0 ? 0 : (prev + 1) % navigableItems.length
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        navigableItems.length === 0 ? 0 : (prev - 1 + navigableItems.length) % navigableItems.length
      );
    } else if (e.key === "Enter" && navigableItems[highlightedIndex]) {
      e.preventDefault();
      handleSelectItem(navigableItems[highlightedIndex]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    }
  };

  const displayTz = hydrated ? timezone : "UTC";
  const formattedClock = formatDateTime(now, {
    timeZone: displayTz,
    hour12: hourFormat === "12h",
    dateFormat,
    includeSeconds: false,
    includeAbbreviation: true,
  });
  const utcOffset = getUtcOffsetString(now, displayTz);
  const utcHover = formatDateTime(now, {
    timeZone: "UTC",
    hour12: hourFormat === "12h",
    dateFormat,
    includeSeconds: true,
    includeAbbreviation: true,
  });
  const deviceHover = formatDateTime(now, {
    timeZone: deviceTimezone,
    hour12: hourFormat === "12h",
    dateFormat,
    includeSeconds: true,
    includeAbbreviation: true,
  });

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setSearch("");
      }}
    >
      <Popover.Trigger asChild>
        <button
          type="button"
          data-testid="breadcrumb-timezone-trigger"
          title={mounted ? `UTC: ${utcHover}\nDevice (${deviceTimezone}): ${deviceHover}` : undefined}
          aria-label={
            mounted
              ? `Current time: ${formattedClock} (${utcOffset}). Click to change display timezone.`
              : "Change display timezone"
          }
          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-button border border-border/70 bg-surface/80 hover:bg-sunken text-[11px] font-medium text-text-secondary hover:text-text-default transition-colors focus:outline-none focus:ring-1 focus:ring-primary tabular-nums whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Clock className="w-3 h-3 text-primary shrink-0" />
          <span className="font-mono text-text-default" suppressHydrationWarning>
            {mounted ? formattedClock : "--:--"}
          </span>
          <span className="hidden md:inline text-[10px] font-mono text-text-muted" suppressHydrationWarning>
            ({mounted ? utcOffset : "UTC"})
          </span>
          <ChevronDown className="w-3 h-3 text-text-muted shrink-0" />
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={6}
          collisionPadding={12}
          onKeyDown={handleKeyDown}
          className="z-50 w-[calc(100vw-1.5rem)] sm:w-96 rounded-card border border-border bg-surface text-text-default shadow-dropdown p-2.5 no-print"
        >
          {/* Header & Format Controls */}
          <div className="pb-2 border-b border-border/70 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-primary" />
                Display Timezone
              </span>
              <div className="flex items-center gap-1.5">
                <div className="inline-flex rounded-md border border-border bg-sunken p-0.5 text-[10px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setHourFormat("12h")}
                    className={cn(
                      "px-1.5 py-0.5 rounded transition-colors cursor-pointer",
                      hourFormat === "12h" ? "bg-surface text-primary shadow-xs" : "text-text-muted hover:text-text-default"
                    )}
                  >
                    12h
                  </button>
                  <button
                    type="button"
                    onClick={() => setHourFormat("24h")}
                    className={cn(
                      "px-1.5 py-0.5 rounded transition-colors cursor-pointer",
                      hourFormat === "24h" ? "bg-surface text-primary shadow-xs" : "text-text-muted hover:text-text-default"
                    )}
                  >
                    24h
                  </button>
                </div>
                <select
                  aria-label="Date format"
                  value={dateFormat}
                  onChange={(e) => setDateFormat(e.target.value)}
                  className="px-1.5 py-0.5 rounded border border-border bg-sunken text-[10px] font-mono text-text-default focus:outline-none focus:border-primary"
                >
                  <option value="DD MMM YYYY">DD MMM YYYY</option>
                  <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                  <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                </select>
              </div>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setHighlightedIndex(0);
                }}
                placeholder="Search country, city, IANA zone, IST/PST..."
                aria-label="Search timezones"
                className="w-full pl-8 pr-2.5 py-1.5 rounded-input bg-sunken border border-border text-xs text-text-default placeholder:text-text-muted focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* Pinned World Clocks (up to 3) */}
          {pinnedTimezones.length > 0 && !search.trim() && (
            <div className="py-1.5 border-b border-border/70">
              <div className="px-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                Pinned World Clocks ({pinnedTimezones.length}/3)
              </div>
              <div className="grid grid-cols-1 gap-1">
                {pinnedTimezones.map((tz) => {
                  const opt = findTimezoneOption(tz);
                  const inBiz = isWithinBusinessHours(now, tz);
                  const active = mode === "custom" && timezone === tz;
                  return (
                    <div
                      key={tz}
                      className={cn(
                        "flex items-center justify-between gap-2 px-2 py-1.5 rounded-md text-xs",
                        active ? "bg-selected text-primary" : "bg-sunken/60 hover:bg-sunken"
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setUserTimezone(tz);
                          setOpen(false);
                        }}
                        className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <span
                          className={cn("h-1.5 w-1.5 rounded-full shrink-0", inBiz ? "bg-success" : "bg-text-muted")}
                          title={inBiz ? "Within business hours (09–18h)" : "Outside business hours"}
                        />
                        <span>{opt?.flag || "🌐"}</span>
                        <span className="truncate font-medium">{opt ? opt.city : tz}</span>
                      </button>
                      <span className="font-mono text-[11px] tabular-nums shrink-0">
                        {formatTimePart(now, tz, hourFormat === "12h", false)} {getTimeZoneAbbreviation(now, tz)}
                      </span>
                      <button
                        type="button"
                        aria-label={`Unpin ${tz}`}
                        onClick={() => togglePinTimezone(tz)}
                        className="text-warning hover:opacity-80 cursor-pointer shrink-0"
                      >
                        <Star className="w-3.5 h-3.5 fill-current" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Recent Timezones */}
          {recentTimezones.length > 0 && !search.trim() && (
            <div className="py-1.5 border-b border-border/70">
              <div className="px-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                Recent
              </div>
              <div className="flex flex-wrap gap-1 px-1">
                {recentTimezones.slice(0, 4).map((tz) => (
                  <button
                    key={tz}
                    type="button"
                    onClick={() => {
                      setUserTimezone(tz);
                      setOpen(false);
                    }}
                    className={cn(
                      "rounded border px-2 py-0.5 text-[10px] font-mono transition-colors cursor-pointer",
                      mode === "custom" && timezone === tz
                        ? "border-primary bg-selected text-primary"
                        : "border-border bg-sunken text-text-muted hover:text-text-default"
                    )}
                  >
                    {tz}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Options List */}
          <div role="listbox" aria-label="Timezones" className="max-h-64 overflow-y-auto py-1 space-y-0.5">
            {navigableItems.length === 0 ? (
              <div className="py-6 text-center text-xs text-text-muted">
                No matching timezones found.
              </div>
            ) : (
              navigableItems.map((item, idx) => {
                const highlighted = idx === highlightedIndex;
                if (item.kind === "auto") {
                  const isSelected = mode === "device";
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => handleSelectItem(item)}
                      className={cn(
                        "w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md text-xs text-left cursor-pointer",
                        highlighted ? "bg-sunken" : "hover:bg-sunken/70",
                        isSelected && "text-primary font-semibold"
                      )}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Laptop className="w-3.5 h-3.5 text-primary shrink-0" />
                        <span className="truncate">Device ({deviceTimezone})</span>
                      </span>
                      {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                }

                if (item.kind === "org") {
                  const isSelected = mode === "organisation";
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => handleSelectItem(item)}
                      className={cn(
                        "w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md text-xs text-left cursor-pointer",
                        highlighted ? "bg-sunken" : "hover:bg-sunken/70",
                        isSelected && "text-primary font-semibold"
                      )}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Building2 className="w-3.5 h-3.5 text-primary shrink-0" />
                        <span className="truncate">Organisation ({tenantDefaultTimezone})</span>
                      </span>
                      {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                }

                const opt = item.option;
                const isSelected = mode === "custom" && timezone === opt.id;
                const isPinned = pinnedTimezones.includes(opt.id);
                return (
                  <div
                    key={opt.id}
                    className={cn(
                      "flex items-center justify-between gap-2 px-2 py-1.5 rounded-md text-xs",
                      highlighted ? "bg-sunken" : "hover:bg-sunken/70",
                      isSelected && "bg-selected/60"
                    )}
                  >
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => handleSelectItem(item)}
                      className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <span className="shrink-0">{opt.flag}</span>
                      <div className="min-w-0">
                        <div className={cn("truncate", isSelected ? "font-semibold text-primary" : "font-medium text-text-default")}>
                          {opt.city}
                        </div>
                        <div className="text-[10px] text-text-muted font-mono truncate">
                          {opt.id} · {getUtcOffsetString(now, opt.id)}
                        </div>
                      </div>
                    </button>
                    <span className="font-mono text-[11px] tabular-nums text-text-muted shrink-0">
                      {formatTimePart(now, opt.id, hourFormat === "12h", false)}
                    </span>
                    <button
                      type="button"
                      aria-label={isPinned ? `Unpin ${opt.id}` : `Pin ${opt.id}`}
                      onClick={() => togglePinTimezone(opt.id)}
                      className={cn(
                        "p-0.5 rounded hover:bg-surface cursor-pointer shrink-0",
                        isPinned ? "text-warning" : "text-text-muted hover:text-text-default"
                      )}
                    >
                      <Star className={cn("w-3.5 h-3.5", isPinned && "fill-current")} />
                    </button>
                    {isSelected && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                  </div>
                );
              })
            )}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
