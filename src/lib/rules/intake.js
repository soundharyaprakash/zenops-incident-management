/**
 * Pure JS Alert & Inbound Email Intake Rules (Phase 6)
 * Zero path aliases or React imports so `node --test` imports it directly.
 */

const CLOSED_STATES = new Set(["Resolved", "Closed", "Cancelled"]);

export const SERVICE_CORRELATION_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
export const EMAIL_RATE_LIMIT_MAX = 5;
export const EMAIL_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes

export function mapAlertSeverityToImpactUrgency(severity = "warning") {
  const s = String(severity || "").toLowerCase();
  if (s === "critical" || s === "p1") return { impact: 1, urgency: 1 }; // P1
  if (s === "high" || s === "error" || s === "p2") return { impact: 1, urgency: 2 }; // P2
  if (s === "warning" || s === "medium" || s === "p3") return { impact: 2, urgency: 2 }; // P3
  return { impact: 3, urgency: 3 }; // P4
}

export function normalizeAlertEvent(raw = {}) {
  const source = String(raw.source || "Webhook").trim();
  const severity = String(raw.severity || "Warning").trim();
  const status = String(raw.status || "firing").toLowerCase() === "resolved" ? "resolved" : "firing";
  const hostname = String(raw.hostname || raw.host || "").trim();
  const metric = String(raw.metric || raw.title || raw.alertName || "Monitoring alert").trim();
  const businessServiceId = raw.businessServiceId || raw.serviceId || null;
  const fingerprint =
    String(raw.fingerprint || "").trim() ||
    `${source.toLowerCase()}:${(hostname || "unknown").toLowerCase()}:${metric.toLowerCase().slice(0, 64)}`;
  const receivedAt = raw.receivedAt || new Date().toISOString();

  return {
    source,
    severity,
    status,
    hostname,
    metric,
    message: String(raw.message || `${source} alert: ${metric}`).trim(),
    ciId: raw.ciId || null,
    businessServiceId,
    fingerprint,
    receivedAt,
    rawPayload: raw.rawPayload || raw,
  };
}

export function lookupCiByHostname(cis = [], hostname = "") {
  const needle = String(hostname || "").trim().toLowerCase();
  if (!needle) return null;
  return (
    cis.find(
      (ci) =>
        String(ci.id || "").toLowerCase() === needle ||
        String(ci.name || "").toLowerCase() === needle ||
        String(ci.hostname || "").toLowerCase() === needle
    ) || null
  );
}

export function findOpenByFingerprint(incidents = [], fingerprint) {
  if (!fingerprint) return null;
  return (
    incidents.find(
      (inc) => !CLOSED_STATES.has(inc.state) && inc.alertFingerprint === fingerprint
    ) || null
  );
}

export function findRecentParentByService(
  incidents = [],
  businessServiceId,
  nowMs = Date.now(),
  windowMs = SERVICE_CORRELATION_WINDOW_MS
) {
  if (!businessServiceId) return null;
  return (
    incidents
      .filter((inc) => {
        if (CLOSED_STATES.has(inc.state)) return false;
        if (inc.businessServiceId !== businessServiceId) return false;
        if (inc.parentId) return false; // attach to top-level parent only
        const openedMs = new Date(inc.openedAt).getTime();
        return Number.isFinite(openedMs) && nowMs - openedMs >= 0 && nowMs - openedMs <= windowMs;
      })
      .sort((a, b) => new Date(a.openedAt).getTime() - new Date(b.openedAt).getTime())[0] || null
  );
}

/**
 * Resolved alert may auto-close an incident ONLY if no person has accepted it.
 * Automatic on-call/routing group assignment sets `assignmentGroupId`, NOT `assignedToId`,
 * so `state === "Assigned"` with `!assignedToId` is still eligible for system auto-close.
 */
export function canAlertAutoClose(incident) {
  if (!incident) return false;
  if (incident.state === "New") return true;
  if (incident.state === "Assigned" && !incident.assignedToId) return true;
  return false;
}

/**
 * Convert untrusted HTML email body to safe plain text.
 * Never returns HTML tags or executable script/style content.
 */
export function htmlToPlainText(input = "") {
  let text = String(input || "");
  text = text.replace(/<script[\s\S]*?<\/script>/gi, " ");
  text = text.replace(/<style[\s\S]*?<\/style>/gi, " ");
  text = text.replace(/<!--[\s\S]*?-->/g, " ");
  text = text.replace(/<\s*(br|\/p|\/div|\/li|\/tr|\/h[1-6])\b[^>]*>/gi, "\n");
  text = text.replace(/<[^>]+>/g, "");
  text = text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
  text = text
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
  return stripQuotedRepliesAndSignatures(text);
}

/**
 * Strip quoted email replies (`On ... wrote:`, `> ...`) and common email signatures.
 */
export function stripQuotedRepliesAndSignatures(text = "") {
  const lines = String(text || "").split(/\r?\n/);
  const kept = [];

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();

    // Standard RFC 3676 signature delimiter ("--" or "-- ")
    if (trimmed === "--" || raw === "-- ") break;

    // Common mobile/client signatures
    if (/^sent from my (iphone|ipad|android|mobile|galaxy)/i.test(trimmed)) break;
    if (/^get outlook for (ios|android)/i.test(trimmed)) break;

    // Reply header lines
    if (/^on .+wrote:\s*$/i.test(trimmed)) break;
    if (/^-{2,}\s*original message\s*-{2,}$/i.test(trimmed)) break;
    if (/^from:\s+.+@.+$/i.test(trimmed) && i > 0) break;

    // Quoted lines
    if (trimmed.startsWith(">")) continue;

    kept.push(raw);
  }

  return kept.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function isAutoReplyEmail({ subject = "", headers = {} } = {}) {
  const autoSubmitted = String(
    headers["Auto-Submitted"] || headers["auto-submitted"] || ""
  )
    .trim()
    .toLowerCase();
  if (autoSubmitted && autoSubmitted !== "no") return true;

  const suppress = String(
    headers["X-Auto-Response-Suppress"] || headers["x-auto-response-suppress"] || ""
  )
    .trim()
    .toLowerCase();
  if (suppress) return true;

  const precedence = String(
    headers["Precedence"] || headers["precedence"] || ""
  )
    .trim()
    .toLowerCase();
  if (["bulk", "junk", "list", "auto_reply"].includes(precedence)) return true;

  const subj = String(subject || "").toLowerCase();
  if (
    /^(auto:|automatic reply:|out of office:|ooo:|autoreply:|undeliverable:)/i.test(subj.trim())
  ) {
    return true;
  }
  return false;
}

export function extractIncidentNumberFromText(text = "") {
  const match = String(text || "").match(/\[(INC-\d{6})\]/i);
  return match ? match[1].toUpperCase() : null;
}

export function checkSenderRateLimit(
  emailRateLog = {},
  senderEmail = "",
  nowMs = Date.now(),
  maxCount = EMAIL_RATE_LIMIT_MAX,
  windowMs = EMAIL_RATE_LIMIT_WINDOW_MS
) {
  const key = String(senderEmail || "").trim().toLowerCase();
  if (!key) return { allowed: true, timestamps: [] };
  const recent = (Array.isArray(emailRateLog[key]) ? emailRateLog[key] : []).filter(
    (ts) => typeof ts === "number" && nowMs - ts >= 0 && nowMs - ts <= windowMs
  );
  if (recent.length >= maxCount) {
    return { allowed: false, timestamps: recent, count: recent.length };
  }
  return { allowed: true, timestamps: [...recent, nowMs], count: recent.length + 1 };
}
