"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  DEFAULT_TIMEZONE_PREFS,
  formatDateKeyInTimeZone,
  formatDateOnly as formatTzDateOnly,
  formatDateTime as formatTzDateTime,
  formatShortDayLabelInTimeZone,
  getDeviceTimeZone,
  getHourInTimeZone,
  getWeekdayIndexInTimeZone,
  isValidTimeZone,
  normalizeStoredTimezonePrefs,
  resolveEffectiveTimezone,
} from "@/lib/timezone/timezone";

export const LEGACY_USER_TIMEZONE_STORAGE_KEY = "zenops_user_timezone_prefs_v1";
export const USER_TIMEZONE_STORAGE_KEY = "zenops_user_timezone_prefs_v2";
const ORG_DEFAULT_TIMEZONE = "Asia/Kolkata";

const TimezoneContext = createContext(null);

function safeReadJson(key) {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function safeWriteJson(key, value) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota / privacy errors
  }
}

export function TimezoneProvider({ children }) {
  const [prefs, setPrefs] = useState(DEFAULT_TIMEZONE_PREFS);
  const [deviceTimezone, setDeviceTimezone] = useState("UTC");
  const [hydrated, setHydrated] = useState(false);

  const tenantDefaultTimezone = ORG_DEFAULT_TIMEZONE;

  useEffect(() => {
    setDeviceTimezone(getDeviceTimeZone());
    const v2 = safeReadJson(USER_TIMEZONE_STORAGE_KEY);
    if (v2 && typeof v2 === "object") {
      setPrefs(normalizeStoredTimezonePrefs(v2, true));
    } else {
      const v1 = safeReadJson(LEGACY_USER_TIMEZONE_STORAGE_KEY);
      if (v1 && typeof v1 === "object") {
        const migrated = normalizeStoredTimezonePrefs(v1, true);
        setPrefs(migrated);
        safeWriteJson(USER_TIMEZONE_STORAGE_KEY, migrated);
      }
    }
    setHydrated(true);

    const onStorage = (e) => {
      if (e.key !== USER_TIMEZONE_STORAGE_KEY) return;
      try {
        const parsed = e.newValue ? JSON.parse(e.newValue) : null;
        setPrefs(normalizeStoredTimezonePrefs(parsed, true));
      } catch {
        setPrefs({ ...DEFAULT_TIMEZONE_PREFS });
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const persistPrefs = useCallback((next) => {
    setPrefs(next);
    safeWriteJson(USER_TIMEZONE_STORAGE_KEY, next);
  }, []);

  const effectiveTimezone = useMemo(
    () =>
      resolveEffectiveTimezone({
        mode: prefs.mode,
        userTimezone: prefs.userTimezone,
        tenantDefaultTimezone,
        deviceTimezone,
        allowOrganisationMode: true,
      }),
    [prefs.mode, prefs.userTimezone, tenantDefaultTimezone, deviceTimezone]
  );

  const setUserTimezone = useCallback(
    (tz) => {
      if (!isValidTimeZone(tz)) return;
      const clean = tz.trim();
      const nextRecent = [clean, ...prefs.recentTimezones.filter((t) => t !== clean)].slice(0, 5);
      persistPrefs({
        ...prefs,
        mode: "custom",
        userTimezone: clean,
        recentTimezones: nextRecent,
      });
    },
    [prefs, persistPrefs]
  );

  const useAutoTimezone = useCallback(() => {
    persistPrefs({ ...prefs, mode: "device", userTimezone: null });
  }, [prefs, persistPrefs]);

  const selectOrganisationTimezone = useCallback(() => {
    persistPrefs({ ...prefs, mode: "organisation", userTimezone: null });
  }, [prefs, persistPrefs]);

  const togglePinTimezone = useCallback(
    (tz) => {
      if (!isValidTimeZone(tz)) return;
      const clean = tz.trim();
      const exists = prefs.pinnedTimezones.includes(clean);
      const nextPinned = exists
        ? prefs.pinnedTimezones.filter((t) => t !== clean)
        : [clean, ...prefs.pinnedTimezones].slice(0, 3);
      persistPrefs({ ...prefs, pinnedTimezones: nextPinned });
    },
    [prefs, persistPrefs]
  );

  const setHourFormat = useCallback(
    (hourFormat) => {
      persistPrefs({ ...prefs, hourFormat: hourFormat === "24h" ? "24h" : "12h" });
    },
    [prefs, persistPrefs]
  );

  const setDateFormat = useCallback(
    (dateFormat) => {
      const valid =
        dateFormat === "MM/DD/YYYY" || dateFormat === "YYYY-MM-DD"
          ? dateFormat
          : "DD MMM YYYY";
      persistPrefs({ ...prefs, dateFormat: valid });
    },
    [prefs, persistPrefs]
  );

  const value = useMemo(
    () => ({
      timezone: effectiveTimezone,
      mode: prefs.mode,
      deviceTimezone,
      tenantDefaultTimezone,
      userTimezone: prefs.mode === "custom" ? prefs.userTimezone : null,
      isAutoDetect: prefs.mode === "device",
      hydrated,
      pinnedTimezones: prefs.pinnedTimezones,
      recentTimezones: prefs.recentTimezones,
      hourFormat: prefs.hourFormat,
      dateFormat: prefs.dateFormat,
      setUserTimezone,
      useAutoTimezone,
      selectOrganisationTimezone,
      togglePinTimezone,
      setHourFormat,
      setDateFormat,
      formatDateTime: (date, options = {}) => {
        if (!hydrated) return "—";
        return formatTzDateTime(date, {
          timeZone: options.timeZone ?? effectiveTimezone,
          hour12: options.hour12 ?? prefs.hourFormat === "12h",
          dateFormat: options.dateFormat ?? prefs.dateFormat,
          ...options,
        });
      },
      formatDateOnly: (date, options = {}) => {
        if (!hydrated) return "—";
        return formatTzDateOnly(date, {
          dateFormat: options.dateFormat ?? prefs.dateFormat,
        });
      },
      formatDateKey: (date, tz) => formatDateKeyInTimeZone(date, tz ?? effectiveTimezone),
      formatShortDayLabel: (date, tz) => formatShortDayLabelInTimeZone(date, tz ?? effectiveTimezone),
      getHour: (date, tz) => getHourInTimeZone(date, tz ?? effectiveTimezone),
      getWeekdayIndex: (date, tz) => getWeekdayIndexInTimeZone(date, tz ?? effectiveTimezone),
    }),
    [
      effectiveTimezone,
      prefs,
      deviceTimezone,
      tenantDefaultTimezone,
      hydrated,
      setUserTimezone,
      useAutoTimezone,
      selectOrganisationTimezone,
      togglePinTimezone,
      setHourFormat,
      setDateFormat,
    ]
  );

  return <TimezoneContext.Provider value={value}>{children}</TimezoneContext.Provider>;
}

export function useTimezone() {
  const ctx = useContext(TimezoneContext);
  if (!ctx) {
    return {
      timezone: "UTC",
      mode: "device",
      deviceTimezone: "UTC",
      tenantDefaultTimezone: ORG_DEFAULT_TIMEZONE,
      userTimezone: null,
      isAutoDetect: true,
      hydrated: true,
      pinnedTimezones: [],
      recentTimezones: [],
      hourFormat: "12h",
      dateFormat: "DD MMM YYYY",
      setUserTimezone: () => {},
      useAutoTimezone: () => {},
      selectOrganisationTimezone: () => {},
      togglePinTimezone: () => {},
      setHourFormat: () => {},
      setDateFormat: () => {},
      formatDateTime: (date, options = {}) => formatTzDateTime(date, options),
      formatDateOnly: (date, options = {}) => formatTzDateOnly(date, options),
      formatDateKey: (date, tz = "UTC") => formatDateKeyInTimeZone(date, tz),
      formatShortDayLabel: (date, tz = "UTC") => formatShortDayLabelInTimeZone(date, tz),
      getHour: (date, tz = "UTC") => getHourInTimeZone(date, tz),
      getWeekdayIndex: (date, tz = "UTC") => getWeekdayIndexInTimeZone(date, tz),
    };
  }
  return ctx;
}
