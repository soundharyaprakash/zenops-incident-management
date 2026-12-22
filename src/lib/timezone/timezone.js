/**
 * Enterprise Timezone & Date Formatting Engine (ported from CMDB timezone.ts)
 *
 * Uses built-in Intl.DateTimeFormat and IANA timezone IDs.
 * Timestamps are stored in UTC ISO-8601 (ending in Z) internally and converted only for display.
 * Date-only values are YYYY-MM-DD and formatted without timezone shifting.
 */

export const DEFAULT_TIMEZONE_PREFS = {
  mode: "device", // "device" | "organisation" | "custom"
  userTimezone: null,
  recentTimezones: [],
  pinnedTimezones: [],
  hourFormat: "12h", // "12h" | "24h"
  dateFormat: "DD MMM YYYY", // "DD MMM YYYY" | "MM/DD/YYYY" | "YYYY-MM-DD"
};

export const TIMEZONE_CATALOG = [
  { id: "UTC", country: "Coordinated Universal Time", countryCode: "UN", flag: "🌐", city: "UTC", abbreviations: ["UTC", "GMT", "Z"] },
  { id: "Asia/Kolkata", country: "India", countryCode: "IN", flag: "🇮🇳", city: "Kolkata / Mumbai / Delhi / Chennai", abbreviations: ["IST"] },
  { id: "Asia/Kathmandu", country: "Nepal", countryCode: "NP", flag: "🇳🇵", city: "Kathmandu", abbreviations: ["NPT"] },
  { id: "Europe/London", country: "United Kingdom", countryCode: "GB", flag: "🇬🇧", city: "London", abbreviations: ["GMT", "BST"] },
  { id: "Europe/Berlin", country: "Germany", countryCode: "DE", flag: "🇩🇪", city: "Berlin / Frankfurt", abbreviations: ["CET", "CEST"] },
  { id: "Europe/Paris", country: "France", countryCode: "FR", flag: "🇫🇷", city: "Paris", abbreviations: ["CET", "CEST"] },
  { id: "Europe/Amsterdam", country: "Netherlands", countryCode: "NL", flag: "🇳🇱", city: "Amsterdam", abbreviations: ["CET", "CEST"] },
  { id: "Europe/Zurich", country: "Switzerland", countryCode: "CH", flag: "🇨🇭", city: "Zurich", abbreviations: ["CET", "CEST"] },
  { id: "Europe/Dublin", country: "Ireland", countryCode: "IE", flag: "🇮🇪", city: "Dublin", abbreviations: ["GMT", "IST"] },
  { id: "America/New_York", country: "United States", countryCode: "US", flag: "🇺🇸", city: "New York (Eastern)", abbreviations: ["EST", "EDT", "ET"] },
  { id: "America/Chicago", country: "United States", countryCode: "US", flag: "🇺🇸", city: "Chicago (Central)", abbreviations: ["CST", "CDT", "CT"] },
  { id: "America/Denver", country: "United States", countryCode: "US", flag: "🇺🇸", city: "Denver (Mountain)", abbreviations: ["MST", "MDT", "MT"] },
  { id: "America/Phoenix", country: "United States", countryCode: "US", flag: "🇺🇸", city: "Phoenix (Arizona)", abbreviations: ["MST"] },
  { id: "America/Los_Angeles", country: "United States", countryCode: "US", flag: "🇺🇸", city: "Los Angeles (Pacific)", abbreviations: ["PST", "PDT", "PT"] },
  { id: "America/Anchorage", country: "United States", countryCode: "US", flag: "🇺🇸", city: "Anchorage (Alaska)", abbreviations: ["AKST", "AKDT"] },
  { id: "Pacific/Honolulu", country: "United States", countryCode: "US", flag: "🇺🇸", city: "Honolulu (Hawaii)", abbreviations: ["HST"] },
  { id: "America/Toronto", country: "Canada", countryCode: "CA", flag: "🇨🇦", city: "Toronto (Eastern)", abbreviations: ["EST", "EDT"] },
  { id: "America/Vancouver", country: "Canada", countryCode: "CA", flag: "🇨🇦", city: "Vancouver (Pacific)", abbreviations: ["PST", "PDT"] },
  { id: "America/Edmonton", country: "Canada", countryCode: "CA", flag: "🇨🇦", city: "Edmonton / Calgary", abbreviations: ["MST", "MDT"] },
  { id: "America/Winnipeg", country: "Canada", countryCode: "CA", flag: "🇨🇦", city: "Winnipeg (Central)", abbreviations: ["CST", "CDT"] },
  { id: "America/Halifax", country: "Canada", countryCode: "CA", flag: "🇨🇦", city: "Halifax (Atlantic)", abbreviations: ["AST", "ADT"] },
  { id: "America/St_Johns", country: "Canada", countryCode: "CA", flag: "🇨🇦", city: "St. John's (Newfoundland)", abbreviations: ["NST", "NDT"] },
  { id: "America/Sao_Paulo", country: "Brazil", countryCode: "BR", flag: "🇧🇷", city: "São Paulo", abbreviations: ["BRT"] },
  { id: "Asia/Dubai", country: "United Arab Emirates", countryCode: "AE", flag: "🇦🇪", city: "Dubai / Abu Dhabi", abbreviations: ["GST"] },
  { id: "Asia/Riyadh", country: "Saudi Arabia", countryCode: "SA", flag: "🇸🇦", city: "Riyadh", abbreviations: ["AST"] },
  { id: "Asia/Qatar", country: "Qatar", countryCode: "QA", flag: "🇶🇦", city: "Doha", abbreviations: ["AST"] },
  { id: "Asia/Singapore", country: "Singapore", countryCode: "SG", flag: "🇸🇬", city: "Singapore", abbreviations: ["SGT"] },
  { id: "Asia/Kuala_Lumpur", country: "Malaysia", countryCode: "MY", flag: "🇲🇾", city: "Kuala Lumpur", abbreviations: ["MYT"] },
  { id: "Asia/Tokyo", country: "Japan", countryCode: "JP", flag: "🇯🇵", city: "Tokyo", abbreviations: ["JST"] },
  { id: "Asia/Seoul", country: "South Korea", countryCode: "KR", flag: "🇰🇷", city: "Seoul", abbreviations: ["KST"] },
  { id: "Asia/Shanghai", country: "China", countryCode: "CN", flag: "🇨🇳", city: "Shanghai / Beijing", abbreviations: ["CST"] },
  { id: "Asia/Hong_Kong", country: "Hong Kong", countryCode: "HK", flag: "🇭🇰", city: "Hong Kong", abbreviations: ["HKT"] },
  { id: "Australia/Sydney", country: "Australia", countryCode: "AU", flag: "🇦🇺", city: "Sydney / Melbourne", abbreviations: ["AEST", "AEDT"] },
  { id: "Australia/Brisbane", country: "Australia", countryCode: "AU", flag: "🇦🇺", city: "Brisbane", abbreviations: ["AEST"] },
  { id: "Australia/Adelaide", country: "Australia", countryCode: "AU", flag: "🇦🇺", city: "Adelaide", abbreviations: ["ACST", "ACDT"] },
  { id: "Australia/Perth", country: "Australia", countryCode: "AU", flag: "🇦🇺", city: "Perth", abbreviations: ["AWST"] },
  { id: "Pacific/Auckland", country: "New Zealand", countryCode: "NZ", flag: "🇳🇿", city: "Auckland", abbreviations: ["NZST", "NZDT"] },
  { id: "Europe/Moscow", country: "Russia", countryCode: "RU", flag: "🇷🇺", city: "Moscow", abbreviations: ["MSK"] },
];

const formatterCache = new Map();

function getCachedFormatter(locale, options) {
  const key = `${locale}|${JSON.stringify(options)}`;
  let fmt = formatterCache.get(key);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(locale, options);
    formatterCache.set(key, fmt);
  }
  return fmt;
}

export function isValidTimeZone(tz) {
  if (!tz || typeof tz !== "string" || !tz.trim()) return false;
  try {
    getCachedFormatter("en-US", { timeZone: tz.trim() });
    return true;
  } catch {
    return false;
  }
}

export function normalizeTimeZone(tz) {
  if (isValidTimeZone(tz)) return tz.trim();
  return "UTC";
}

export function getDeviceTimeZone() {
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return isValidTimeZone(resolved) ? resolved : "UTC";
  } catch {
    return "UTC";
  }
}

export function normalizeStoredTimezonePrefs(raw, allowOrganisationMode = true) {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_TIMEZONE_PREFS };
  const rawMode = raw.mode;
  let mode = "device";
  if (rawMode === "custom") mode = "custom";
  else if (rawMode === "organisation" && allowOrganisationMode) mode = "organisation";
  else if (rawMode === "auto" || rawMode === "device") mode = "device";

  const userTimezone =
    mode === "custom" && isValidTimeZone(raw.userTimezone) ? raw.userTimezone.trim() : null;
  if (mode === "custom" && !userTimezone) mode = "device";

  return {
    mode,
    userTimezone,
    recentTimezones: Array.isArray(raw.recentTimezones)
      ? raw.recentTimezones.filter((t) => isValidTimeZone(t)).slice(0, 5)
      : [],
    pinnedTimezones: Array.isArray(raw.pinnedTimezones)
      ? raw.pinnedTimezones.filter((t) => isValidTimeZone(t)).slice(0, 3)
      : [],
    hourFormat: raw.hourFormat === "24h" ? "24h" : "12h",
    dateFormat:
      raw.dateFormat === "MM/DD/YYYY" || raw.dateFormat === "YYYY-MM-DD"
        ? raw.dateFormat
        : "DD MMM YYYY",
  };
}

export function resolveEffectiveTimezone({
  mode,
  userTimezone,
  tenantDefaultTimezone,
  deviceTimezone,
  allowOrganisationMode = true,
}) {
  if (mode === "custom" && isValidTimeZone(userTimezone)) {
    return userTimezone.trim();
  }
  if (mode === "organisation" && allowOrganisationMode && isValidTimeZone(tenantDefaultTimezone)) {
    return tenantDefaultTimezone.trim();
  }
  if (!mode && isValidTimeZone(userTimezone)) {
    return userTimezone.trim();
  }
  if (isValidTimeZone(deviceTimezone)) {
    return deviceTimezone.trim();
  }
  if (allowOrganisationMode && isValidTimeZone(tenantDefaultTimezone)) {
    return tenantDefaultTimezone.trim();
  }
  return "UTC";
}

export function findTimezoneOption(tz) {
  if (!tz) return undefined;
  return TIMEZONE_CATALOG.find((item) => item.id.toLowerCase() === String(tz).trim().toLowerCase());
}

export function searchTimezones(query) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return [...TIMEZONE_CATALOG];
  return TIMEZONE_CATALOG.filter(
    (opt) =>
      opt.country.toLowerCase().includes(q) ||
      opt.city.toLowerCase().includes(q) ||
      opt.id.toLowerCase().includes(q) ||
      opt.countryCode.toLowerCase() === q ||
      opt.abbreviations.some((abbr) => abbr.toLowerCase().includes(q))
  );
}

function toDate(input) {
  if (input instanceof Date) return Number.isNaN(input.getTime()) ? null : input;
  if (typeof input === "number") {
    const d = new Date(input);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof input === "string") {
    const trimmed = input.trim();
    if (!trimmed) return null;
    const d = new Date(trimmed);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

export function toUtcIsoString(input) {
  const d = toDate(input);
  return d ? d.toISOString() : null;
}

export function getUtcOffsetString(date, timeZone) {
  const d = toDate(date) || new Date();
  const tz = normalizeTimeZone(timeZone);
  if (tz === "UTC") return "UTC+00:00";
  try {
    const parts = getCachedFormatter("en-US", {
      timeZone: tz,
      timeZoneName: "longOffset",
      hour: "2-digit",
      minute: "2-digit",
    }).formatToParts(d);
    const tzPart = parts.find((p) => p.type === "timeZoneName")?.value || "";
    if (tzPart === "GMT" || tzPart === "UTC") return "UTC+00:00";
    if (tzPart.startsWith("GMT")) return `UTC${tzPart.slice(3)}`;
    if (tzPart.startsWith("UTC")) return tzPart;
  } catch {
    // ignore
  }
  return "UTC+00:00";
}

export function getTimeZoneAbbreviation(date, timeZone) {
  const d = toDate(date) || new Date();
  const tz = normalizeTimeZone(timeZone);
  if (tz === "UTC") return "UTC";
  if (tz === "Asia/Kolkata") return "IST";
  try {
    const parts = getCachedFormatter("en-US", {
      timeZone: tz,
      timeZoneName: "short",
    }).formatToParts(d);
    const val = parts.find((p) => p.type === "timeZoneName")?.value;
    if (val) return val;
  } catch {
    // ignore
  }
  return findTimezoneOption(tz)?.abbreviations[0] || tz;
}

export function getHourInTimeZone(input, timeZone) {
  const date = toDate(input);
  if (!date) return 0;
  const tz = normalizeTimeZone(timeZone);
  try {
    const parts = getCachedFormatter("en-GB", {
      timeZone: tz,
      hour: "2-digit",
      hour12: false,
    }).formatToParts(date);
    const hour = Number(parts.find((p) => p.type === "hour")?.value);
    if (!Number.isFinite(hour)) return 0;
    return hour === 24 ? 0 : hour;
  } catch {
    return 0;
  }
}

const WEEKDAY_MAP = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };

export function getWeekdayIndexInTimeZone(input, timeZone) {
  const date = toDate(input);
  if (!date) return 0;
  const tz = normalizeTimeZone(timeZone);
  try {
    const wd = getCachedFormatter("en-US", { timeZone: tz, weekday: "short" }).format(date);
    return WEEKDAY_MAP[wd] ?? 0;
  } catch {
    return 0;
  }
}

export function isWithinBusinessHours(date, timeZone) {
  const h = getHourInTimeZone(date, timeZone);
  return h >= 9 && h < 18;
}

function formatDatePart(date, timeZone, dateFormat = "DD MMM YYYY") {
  const parts = getCachedFormatter("en-GB", {
    timeZone,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).formatToParts(date);
  const day = parts.find((p) => p.type === "day")?.value || "01";
  const monthShort = parts.find((p) => p.type === "month")?.value || "Jan";
  const year = parts.find((p) => p.type === "year")?.value || "2026";

  if (dateFormat === "DD MMM YYYY") return `${day} ${monthShort} ${year}`;

  const numParts = getCachedFormatter("en-US", {
    timeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(date);
  const mm = numParts.find((p) => p.type === "month")?.value || "01";
  const dd = numParts.find((p) => p.type === "day")?.value || "01";
  const yyyy = numParts.find((p) => p.type === "year")?.value || year;
  if (dateFormat === "MM/DD/YYYY") return `${mm}/${dd}/${yyyy}`;
  return `${yyyy}-${mm}-${dd}`;
}

export function formatTimePart(date, timeZone, hour12 = true, includeSeconds = false) {
  return getCachedFormatter("en-US", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    ...(includeSeconds ? { second: "2-digit" } : {}),
    hour12,
  }).format(date);
}

const MONTH_SHORT_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export function formatDateOnly(input, options = {}) {
  if (input === null || input === undefined || input === "") return "—";
  const dateFormat = options.dateFormat ?? "DD MMM YYYY";
  if (typeof input === "string") {
    const match = input.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      const [, yyyy, mm, dd] = match;
      const monthIdx = Number(mm) - 1;
      if (monthIdx >= 0 && monthIdx < 12) {
        if (dateFormat === "YYYY-MM-DD") return `${yyyy}-${mm}-${dd}`;
        if (dateFormat === "MM/DD/YYYY") return `${mm}/${dd}/${yyyy}`;
        return `${dd} ${MONTH_SHORT_NAMES[monthIdx]} ${yyyy}`;
      }
    }
  }
  const date = toDate(input);
  if (!date) return typeof input === "string" ? input : "—";
  return formatDatePart(date, "UTC", dateFormat);
}

export function formatDateKeyInTimeZone(input, timeZone) {
  const date = toDate(input);
  if (!date) return "";
  return formatDatePart(date, normalizeTimeZone(timeZone), "YYYY-MM-DD");
}

export function formatShortDayLabelInTimeZone(input, timeZone) {
  const date = toDate(input);
  if (!date) return "";
  return getCachedFormatter("en-US", {
    timeZone: normalizeTimeZone(timeZone),
    month: "short",
    day: "numeric",
  }).format(date);
}

export function formatDateTime(input, options = {}) {
  if (input === null || input === undefined || input === "") return "—";
  const dateFormat = options.dateFormat ?? "DD MMM YYYY";
  const style = options.style ?? "datetime";
  const date = toDate(input);
  if (!date) return typeof input === "string" ? input : "—";

  const tz = normalizeTimeZone(options.timeZone ?? "UTC");
  const hour12 = options.hour12 ?? true;

  if (style === "time") {
    const timeStr = formatTimePart(date, tz, hour12, options.includeSeconds);
    const abbr = options.includeAbbreviation ? ` ${getTimeZoneAbbreviation(date, tz)}` : "";
    const offset = options.includeOffset ? ` (${getUtcOffsetString(date, tz)})` : "";
    return `${timeStr}${abbr}${offset}`;
  }

  const dateStr = formatDatePart(date, tz, dateFormat);
  if (style === "date") return dateStr;

  const timeStr = formatTimePart(date, tz, hour12, options.includeSeconds);
  const abbr = options.includeAbbreviation ? ` ${getTimeZoneAbbreviation(date, tz)}` : "";
  const offset = options.includeOffset ? ` (${getUtcOffsetString(date, tz)})` : "";
  const main = `${dateStr}, ${timeStr}${abbr}${offset}`;

  if (options.includeUtc && tz !== "UTC") {
    const utcStr = `${formatDatePart(date, "UTC", "YYYY-MM-DD")} ${formatTimePart(
      date,
      "UTC",
      false,
      options.includeSeconds
    )} UTC`;
    return `${main} (${utcStr})`;
  }
  return main;
}

export function formatUtcIsoCompact(input) {
  if (input === null || input === undefined || input === "") return "—";
  const date = toDate(input);
  if (!date) return typeof input === "string" ? input : "—";
  return `${formatDatePart(date, "UTC", "YYYY-MM-DD")} ${formatTimePart(date, "UTC", false, true)} UTC`;
}
