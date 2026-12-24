/**
 * Pure JS Business-Calendar SLA Engine (Phase 4)
 * Zero path aliases & zero external dependencies so Node's `node --test` imports it directly.
 *
 * Uses explicit `calendar.timezone` via Intl.DateTimeFormat — the user's DISPLAY timezone
 * NEVER affects any SLA calculation, due time, warning, or breach state.
 */

export const DEFAULT_BUSINESS_CALENDAR = {
  id: "cal-ist-biz",
  name: "IST Business Hours",
  is24x7: false,
  timezone: "Asia/Kolkata",
  workDays: [1, 2, 3, 4, 5], // 0=Sun .. 6=Sat (Mon-Fri)
  startHour: 9,
  endHour: 17,
  holidays: ["2026-01-26", "2026-08-15", "2026-10-02", "2026-12-25"],
};

export const CALENDAR_24X7 = {
  id: "cal-24x7",
  name: "IST 24x7",
  is24x7: true,
  timezone: "Asia/Kolkata",
  workDays: [0, 1, 2, 3, 4, 5, 6],
  startHour: 0,
  endHour: 24,
  holidays: [],
};

const WEEKDAY_NUM = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const fmtCache = new Map();

function getFmt(timeZone) {
  let fmt = fmtCache.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    fmtCache.set(timeZone, fmt);
  }
  return fmt;
}

function getZonedParts(ms, timeZone) {
  const parts = getFmt(timeZone).formatToParts(new Date(ms));
  const get = (t) => parts.find((p) => p.type === t)?.value;
  let hour = Number(get("hour"));
  if (hour === 24) hour = 0;
  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    weekday: WEEKDAY_NUM[get("weekday")] ?? 0,
    hour,
    minute: Number(get("minute")),
    second: Number(get("second")),
    dateKey: `${get("year")}-${get("month")}-${get("day")}`,
  };
}

function zonedWallToUtcMs(year, month, day, hour, minute, second, timeZone) {
  const targetWallMs = Date.UTC(year, month - 1, day, hour, minute, second, 0);
  let guess = targetWallMs;
  for (let i = 0; i < 3; i++) {
    const p = getZonedParts(guess, timeZone);
    const wallMs = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second, 0);
    const diff = targetWallMs - wallMs;
    if (diff === 0) break;
    guess += diff;
  }
  return guess;
}

export function resolveCalendarForSla(sla, businessCalendar = DEFAULT_BUSINESS_CALENDAR) {
  if (sla?.is24x7 === true || String(sla?.calendar || "").toLowerCase().includes("24x7")) {
    return CALENDAR_24X7;
  }
  return businessCalendar || DEFAULT_BUSINESS_CALENDAR;
}

function isWorkingDay(parts, calendar) {
  if (!calendar.workDays.includes(parts.weekday)) return false;
  if (Array.isArray(calendar.holidays) && calendar.holidays.includes(parts.dateKey)) return false;
  return true;
}

/**
 * Add business minutes to `startMs` under `calendar`.
 */
export function addBusinessMinutes(startMs, minutes, calendar = DEFAULT_BUSINESS_CALENDAR) {
  const minsToAdd = Math.max(0, Number(minutes) || 0);
  if (calendar?.is24x7) {
    return startMs + minsToAdd * 60_000;
  }
  if (minsToAdd === 0) return startMs;

  const tz = calendar.timezone || "UTC";
  let remainingMs = minsToAdd * 60_000;
  let cursor = startMs;
  let safety = 0;

  while (remainingMs > 0 && safety < 2000) {
    safety += 1;
    const p = getZonedParts(cursor, tz);
    const dayStartMs = zonedWallToUtcMs(p.year, p.month, p.day, calendar.startHour, 0, 0, tz);
    const dayEndMs = zonedWallToUtcMs(p.year, p.month, p.day, calendar.endHour, 0, 0, tz);

    if (isWorkingDay(p, calendar) && cursor < dayEndMs) {
      const effectiveStart = Math.max(cursor, dayStartMs);
      const availMs = dayEndMs - effectiveStart;
      if (remainingMs <= availMs) {
        return effectiveStart + remainingMs;
      }
      remainingMs -= availMs;
    }

    // Advance to next calendar day startHour in calendar timezone
    const nextDay = new Date(Date.UTC(p.year, p.month - 1, p.day + 1));
    cursor = zonedWallToUtcMs(
      nextDay.getUTCFullYear(),
      nextDay.getUTCMonth() + 1,
      nextDay.getUTCDate(),
      calendar.startHour,
      0,
      0,
      tz
    );
  }

  return cursor;
}

/**
 * Calculate elapsed business minutes between `startMs` and `endMs` under `calendar`.
 */
export function diffBusinessMinutes(startMs, endMs, calendar = DEFAULT_BUSINESS_CALENDAR) {
  if (endMs <= startMs) return 0;
  if (calendar?.is24x7) {
    return (endMs - startMs) / 60_000;
  }

  const tz = calendar.timezone || "UTC";
  let totalMs = 0;
  let cursor = startMs;
  let safety = 0;

  while (cursor < endMs && safety < 2000) {
    safety += 1;
    const p = getZonedParts(cursor, tz);
    const dayStartMs = zonedWallToUtcMs(p.year, p.month, p.day, calendar.startHour, 0, 0, tz);
    const dayEndMs = zonedWallToUtcMs(p.year, p.month, p.day, calendar.endHour, 0, 0, tz);

    if (isWorkingDay(p, calendar) && cursor < dayEndMs) {
      const effectiveStart = Math.max(cursor, dayStartMs);
      const effectiveEnd = Math.min(endMs, dayEndMs);
      if (effectiveEnd > effectiveStart) {
        totalMs += effectiveEnd - effectiveStart;
      }
    }

    const nextDay = new Date(Date.UTC(p.year, p.month - 1, p.day + 1));
    cursor = zonedWallToUtcMs(
      nextDay.getUTCFullYear(),
      nextDay.getUTCMonth() + 1,
      nextDay.getUTCDate(),
      calendar.startHour,
      0,
      0,
      tz
    );
  }

  return totalMs / 60_000;
}

/**
 * Single shared SLA computation function used by SlaTimer, SLA page, dashboard, and board.
 */
export function computeSlaStatus(sla, nowMs = Date.now(), businessCalendar = DEFAULT_BUSINESS_CALENDAR) {
  if (!sla) {
    return {
      status: "on_track",
      percent: 0,
      remainingMs: 0,
      elapsedMs: 0,
      targetMs: 1,
      dueAt: null,
      formattedRemaining: "—",
      isBreached: false,
      isAtRisk: false,
      isPaused: false,
      isStopped: false,
      breachRiskPercent: 0,
    };
  }

  const calendar = resolveCalendarForSla(sla, businessCalendar);
  const targetMinutes = Math.max(1, Number(sla.targetMinutes) || 1);
  const targetMs = targetMinutes * 60_000;
  const startMs = new Date(sla.startedAt).getTime();

  const isPaused = Boolean(sla.isPaused && !sla.stoppedAt);
  const isStopped = Boolean(sla.stoppedAt);

  let effectiveEndMs = nowMs;
  if (isStopped) {
    effectiveEndMs = new Date(sla.stoppedAt).getTime();
  } else if (isPaused && sla.pausedAt) {
    effectiveEndMs = new Date(sla.pausedAt).getTime();
  }

  let elapsedMs;
  if (calendar.is24x7) {
    const pausedMs = sla.pausedTotalMs || 0;
    elapsedMs = Math.max(0, effectiveEndMs - startMs - pausedMs);
  } else if (typeof sla.remainingMinutesAtPause === "number" && isPaused) {
    elapsedMs = Math.max(0, targetMs - sla.remainingMinutesAtPause * 60_000);
  } else if (sla.resumedAt && typeof sla.remainingMinutesAtResume === "number") {
    const resumedMs = new Date(sla.resumedAt).getTime();
    const afterResumeMins = diffBusinessMinutes(resumedMs, effectiveEndMs, calendar);
    const remainingMins = sla.remainingMinutesAtResume - afterResumeMins;
    elapsedMs = Math.max(0, targetMs - remainingMins * 60_000);
  } else {
    const rawElapsedMins = diffBusinessMinutes(startMs, effectiveEndMs, calendar);
    elapsedMs = Math.max(0, rawElapsedMins * 60_000 - (sla.pausedBusinessMs || 0));
  }

  const remainingMs = targetMs - elapsedMs;
  const percent = Math.round((elapsedMs / targetMs) * 100);
  const isBreached = remainingMs < 0;
  const isAtRisk = !isBreached && percent >= 75;

  let status = "on_track";
  if (isStopped) {
    status = isBreached ? "breached" : "met";
  } else if (isPaused) {
    status = "paused";
  } else if (isBreached) {
    status = "breached";
  } else if (isAtRisk) {
    status = "at_risk";
  }

  let dueAt = sla.dueAt || null;
  if (!dueAt && !isPaused && !isStopped) {
    const remMins = Math.max(0, remainingMs / 60_000);
    dueAt = new Date(addBusinessMinutes(nowMs, remMins, calendar)).toISOString();
  }

  const formattedRemaining = isBreached
    ? `Breached by ${formatDurationMs(Math.abs(remainingMs))}`
    : `${formatDurationMs(remainingMs)}`;

  return {
    status,
    percent: Math.min(100, Math.max(0, percent)),
    remainingMs,
    elapsedMs,
    targetMs,
    dueAt,
    formattedRemaining,
    isBreached,
    isAtRisk,
    isPaused,
    isStopped,
    breachRiskPercent: Math.min(100, Math.max(0, percent)),
  };
}

export function pauseSlaClock(sla, nowMs = Date.now(), businessCalendar = DEFAULT_BUSINESS_CALENDAR) {
  if (!sla || sla.isPaused || sla.stoppedAt) return sla;
  const status = computeSlaStatus(sla, nowMs, businessCalendar);
  return {
    ...sla,
    isPaused: true,
    pausedAt: new Date(nowMs).toISOString(),
    remainingMinutesAtPause: Math.max(0, status.remainingMs / 60_000),
  };
}

export function resumeSlaClock(sla, nowMs = Date.now(), businessCalendar = DEFAULT_BUSINESS_CALENDAR) {
  if (!sla || !sla.isPaused) return sla;
  const calendar = resolveCalendarForSla(sla, businessCalendar);
  const pausedStart = sla.pausedAt ? new Date(sla.pausedAt).getTime() : nowMs;
  const pausedDeltaMs = Math.max(0, nowMs - pausedStart);
  const remMins =
    typeof sla.remainingMinutesAtPause === "number"
      ? sla.remainingMinutesAtPause
      : Math.max(0, computeSlaStatus(sla, pausedStart, businessCalendar).remainingMs / 60_000);
  const dueAt = new Date(addBusinessMinutes(nowMs, remMins, calendar)).toISOString();

  return {
    ...sla,
    isPaused: false,
    pausedAt: null,
    pausedTotalMs: (sla.pausedTotalMs || 0) + pausedDeltaMs,
    resumedAt: new Date(nowMs).toISOString(),
    remainingMinutesAtResume: remMins,
    remainingMinutesAtPause: undefined,
    dueAt,
  };
}

/**
 * Reopen a stopped resolution SLA clock without counting the time spent in Resolved.
 */
export function resumeSlaAfterReopen(sla, nowMs = Date.now(), businessCalendar = DEFAULT_BUSINESS_CALENDAR) {
  if (!sla) return sla;
  const calendar = resolveCalendarForSla(sla, businessCalendar);
  const pausedTotalMs = sla.pausedTotalMs || 0;
  const stoppedMs = sla.stoppedAt ? new Date(sla.stoppedAt).getTime() : nowMs;
  const extraPausedMs = Math.max(0, nowMs - stoppedMs);
  const remMins = Math.max(
    0,
    computeSlaStatus(sla, stoppedMs, businessCalendar).remainingMs / 60_000
  );
  const dueAt = new Date(addBusinessMinutes(nowMs, remMins, calendar)).toISOString();

  return {
    ...sla,
    pausedTotalMs: pausedTotalMs + extraPausedMs,
    stoppedAt: null,
    isPaused: false,
    pausedAt: null,
    resumedAt: new Date(nowMs).toISOString(),
    remainingMinutesAtResume: remMins,
    dueAt,
  };
}

/**
 * Select SLA definition by priority, with optional business service override.
 */
export function selectSlaDefinition(
  slaDefinitions = [],
  priority,
  businessServiceId = null,
  serviceSlaOverrides = {}
) {
  const baseDef =
    slaDefinitions.find((d) => d.priority === Number(priority)) ||
    slaDefinitions[slaDefinitions.length - 1] ||
    { priority: 4, responseMin: 240, resolutionMin: 2880, calendar: "IST Business Hours", vipMultiplier: 0.8 };

  const svcOverride = businessServiceId ? serviceSlaOverrides?.[businessServiceId] : null;
  if (!svcOverride) return baseDef;

  return {
    ...baseDef,
    responseMin: svcOverride.responseMin ?? baseDef.responseMin,
    resolutionMin: svcOverride.resolutionMin ?? baseDef.resolutionMin,
    calendar: svcOverride.calendar ?? baseDef.calendar,
    is24x7: svcOverride.is24x7 ?? baseDef.is24x7,
  };
}

/**
 * Recalculate an SLA instance when priority changes.
 */
export function recalculateSlaForPriority(
  sla,
  slaDef,
  callerIsVip = false,
  nowMs = Date.now(),
  businessCalendar = DEFAULT_BUSINESS_CALENDAR
) {
  if (!sla || !slaDef) return sla;
  const vipMult = callerIsVip ? (slaDef.vipMultiplier ?? 1) : 1;
  const targetMinutes = Math.round(
    (sla.type === "Response" ? slaDef.responseMin : slaDef.resolutionMin) * vipMult
  );
  const is24x7 = slaDef.is24x7 === true || String(slaDef.calendar || "").toLowerCase().includes("24x7");
  const calendar = is24x7 ? CALENDAR_24X7 : businessCalendar;
  const startMs = sla.startedAt ? new Date(sla.startedAt).getTime() : nowMs;
  const dueAt = new Date(addBusinessMinutes(startMs, targetMinutes, calendar)).toISOString();

  return {
    ...sla,
    name: `P${slaDef.priority} ${sla.type === "Response" ? "First Response" : "Resolution"}${callerIsVip ? " (VIP)" : ""}`,
    targetMinutes,
    calendar: slaDef.calendar,
    is24x7,
    dueAt,
  };
}

/**
 * Format milliseconds into compact human duration: e.g. "2d 4h", "1h 12m", "9m 42s".
 */
export function formatDurationMs(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

/**
 * Recalculate `dueAt` for all open, non-24x7, non-paused SLA clocks after
 * the business calendar (hours, days, timezone, holidays) is edited.
 * Leaves Resolved, Closed, and Cancelled incident history untouched.
 */
export function recalculateOpenSlasForCalendar(
  incidents = [],
  businessCalendar = DEFAULT_BUSINESS_CALENDAR
) {
  const CLOSED = new Set(["Resolved", "Closed", "Cancelled"]);
  const recalcOne = (sla) => {
    if (!sla || sla.stoppedAt || sla.isPaused) return sla;
    const is24x7 =
      sla.is24x7 === true || String(sla.calendar || "").toLowerCase().includes("24x7");
    if (is24x7) return sla;

    const startMs = sla.resumedAt
      ? new Date(sla.resumedAt).getTime()
      : sla.startedAt
      ? new Date(sla.startedAt).getTime()
      : null;
    if (!startMs || Number.isNaN(startMs)) return sla;

    const minutes =
      sla.resumedAt && typeof sla.remainingMinutesAtResume === "number"
        ? sla.remainingMinutesAtResume
        : sla.targetMinutes || 60;

    return {
      ...sla,
      dueAt: new Date(addBusinessMinutes(startMs, minutes, businessCalendar)).toISOString(),
    };
  };

  return incidents.map((inc) => {
    if (!inc || CLOSED.has(inc.state)) return inc;
    return {
      ...inc,
      slaResponse: recalcOne(inc.slaResponse),
      slaResolution: recalcOne(inc.slaResolution),
    };
  });
}

/**
 * Return a human-readable explanation of how an SLA due time was calculated:
 * calendar mode, timezone, working hours, holidays falling in window, and paused minutes.
 */
export function explainSlaCalculation(sla, businessCalendar = DEFAULT_BUSINESS_CALENDAR, nowMs = Date.now()) {
  if (!sla) return null;
  const is24x7 =
    sla.is24x7 === true || String(sla.calendar || "").toLowerCase().includes("24x7");
  const cal = is24x7 ? CALENDAR_24X7 : businessCalendar || DEFAULT_BUSINESS_CALENDAR;
  const startMs = sla.startedAt ? new Date(sla.startedAt).getTime() : null;
  const dueMs = sla.dueAt ? new Date(sla.dueAt).getTime() : null;

  const holidaysInWindow = [];
  if (!is24x7 && Array.isArray(cal.holidays) && Number.isFinite(startMs) && Number.isFinite(dueMs)) {
    const startKey = new Date(startMs).toISOString().slice(0, 10);
    const dueKey = new Date(dueMs).toISOString().slice(0, 10);
    for (const h of cal.holidays) {
      if (typeof h === "string" && h >= startKey && h <= dueKey) {
        holidaysInWindow.push(h);
      }
    }
  }

  let pausedMs = sla.pausedTotalMs || 0;
  if (sla.isPaused && sla.pausedAt) {
    pausedMs += Math.max(0, nowMs - new Date(sla.pausedAt).getTime());
  }

  return {
    modeLabel: is24x7 ? "24×7 (all hours)" : "Business Hours",
    calendarTimezone: cal.timezone || "Asia/Kolkata",
    workingHoursLabel: is24x7
      ? "00:00–24:00 daily"
      : `${cal.startTime || "09:00"}–${cal.endTime || "17:00"}`,
    holidaysInWindow,
    pausedMinutes: Math.round(pausedMs / 60_000),
    targetMinutes: sla.targetMinutes || 0,
    startedAt: sla.startedAt || null,
    dueAt: sla.dueAt || null,
    isPaused: Boolean(sla.isPaused),
  };
}
