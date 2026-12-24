import { formatDateKeyInTimeZone } from "@/lib/timezone/timezone";

/**
 * Shared Dashboard Constants, Targets, Summary Generator, Stats Helpers & CSV Export
 */

/** ZenOps Dashboard Chart Color Tokens (sourced from CSS variables in globals.css) */
export const PRIORITY_COLORS = {
  P1: "var(--zen-p1)",
  P2: "var(--zen-p2)",
  P3: "var(--zen-p3)",
  P4: "var(--zen-p4)",
};

export const SLA_BUCKET_COLORS = {
  breached: "var(--zen-sla-breached)",
  approaching: "var(--zen-sla-approaching)",
  ongoing: "var(--zen-sla-ongoing)",
  paused: "var(--zen-sla-paused)",
};

export const BLUE_ACCENT = "var(--zen-created)";  // Created line
export const SLATE_LINE = "var(--zen-resolved)";  // Resolved line

/** KPI Target Configuration */
export const KPI_TARGETS = {
  open: {
    label: "< 45",
    threshold: 45,
    direction: "lower-better",
    definition: "Total incidents not in Resolved, Closed, or Cancelled state.",
    formula: "COUNT(state NOT IN ('Resolved','Closed','Cancelled'))",
  },
  p1p2: {
    label: "< 8",
    threshold: 8,
    direction: "lower-better",
    definition: "Active P1 Critical and P2 High priority incidents.",
    formula: "COUNT(open AND priority IN (1, 2))",
  },
  unassigned: {
    label: "< 5",
    threshold: 5,
    direction: "lower-better",
    definition: "Open incidents with no individual assignee.",
    formula: "COUNT(open AND assignedToId IS NULL)",
  },
  overdue: {
    label: "0",
    threshold: 0,
    direction: "lower-better",
    definition: "Open incidents that have passed their resolution SLA target.",
    formula: "COUNT(open AND slaResolution.remainingMs < 0)",
  },
  atRisk: {
    label: "< 4",
    threshold: 4,
    direction: "lower-better",
    definition: "Open incidents with ≥75% of SLA time elapsed and not yet breached.",
    formula: "COUNT(open AND percentElapsed >= 75 AND NOT breached)",
  },
  sla: {
    label: "95%",
    threshold: 95,
    direction: "higher-better",
    definition: "Percentage of filtered incidents whose Resolution SLA is not breached.",
    formula: "(COUNT(!slaResolution.isBreached) / COUNT(filtered)) × 100",
  },
  medResponse: {
    label: "< 15m",
    threshold: 15,
    direction: "lower-better",
    definition: "Median time from incident creation to first response.",
    formula: "MEDIAN(firstResponseAt - openedAt)",
  },
  medResolution: {
    label: "< 4h",
    threshold: 240,
    direction: "lower-better",
    definition: "Median time from incident creation to resolution.",
    formula: "MEDIAN(resolvedAt - openedAt)",
  },
  mttr: {
    label: "4h",
    threshold: 240,
    direction: "lower-better",
    definition: "Mean Time to Resolve across resolved/closed incidents.",
    formula: "AVG(resolvedAt - openedAt)",
  },
  mtta: {
    label: "15m",
    threshold: 15,
    direction: "lower-better",
    definition: "Mean Time to Acknowledge from incident opened to first response SLA stop.",
    formula: "AVG(slaResponse.stoppedAt − openedAt)",
  },
  fcr: {
    label: "70%",
    threshold: 70,
    direction: "higher-better",
    definition: "Percentage of resolved/closed incidents handled at L1 with zero reopens.",
    formula: "(COUNT(resolved AND escalationLevel='L1' AND reopenCount=0) / COUNT(resolved)) × 100",
  },
  reopen: {
    label: "< 3%",
    threshold: 3,
    direction: "lower-better",
    definition: "Percentage of resolved incidents reopened within window.",
    formula: "(Reopened / Total Resolved) × 100",
  },
  backlog: {
    label: "< 10",
    threshold: 10,
    direction: "lower-better",
    definition: "Open incidents older than 7 days.",
    formula: "COUNT(open AND age > 7 days)",
  },
};

export function computeMedian(numbers = []) {
  if (!numbers.length) return 0;
  const sorted = [...numbers].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function computeMean(numbers = []) {
  if (!numbers.length) return 0;
  return numbers.reduce((s, n) => s + n, 0) / numbers.length;
}

export function formatMinutesShort(mins) {
  const m = Math.max(0, Math.round(mins || 0));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem > 0 ? `${h}h ${rem}m` : `${h}h`;
}

/**
 * Evaluate target status ("On target" | "At risk" | "Off target").
 */
export function getTargetStatus(numericVal, targetCfg) {
  if (!targetCfg || typeof numericVal !== "number" || Number.isNaN(numericVal)) {
    return { status: "On target", tone: "good" };
  }
  const { threshold, direction } = targetCfg;
  if (direction === "higher-better") {
    if (numericVal >= threshold) return { status: "On target", tone: "good" };
    if (numericVal >= threshold - 7) return { status: "At risk", tone: "warn" };
    return { status: "Off target", tone: "bad" };
  }
  if (numericVal <= threshold) return { status: "On target", tone: "good" };
  if (numericVal <= Math.max(1, threshold) * 1.25) return { status: "At risk", tone: "warn" };
  return { status: "Off target", tone: "bad" };
}

/**
 * Determine delta arrow direction and good/bad tone from polarity.
 * @param {string} delta
 * @param {"higher-better"|"lower-better"} polarity
 */
export function getDeltaPresentation(delta, polarity = "lower-better") {
  if (!delta) return { direction: "flat", tone: "neutral" };
  const trimmed = String(delta).trim();
  const num = parseFloat(trimmed.replace(/[^0-9.-]/g, ""));
  if (Number.isNaN(num) || num === 0) {
    return { direction: "flat", tone: "neutral" };
  }
  const isUp = trimmed.startsWith("+") || num > 0;
  const direction = isUp ? "up" : "down";
  const isGood = polarity === "higher-better" ? isUp : !isUp;
  return {
    direction,
    tone: isGood ? "good" : "bad",
  };
}

/**
 * Pure function generating 1-2 short executive summary sentences from filtered stats.
 */
export function generateSummary(stats, previousStats, groupBreakdown = []) {
  if (!stats || stats.totalCount < 3) return "";
  const topGroup = [...groupBreakdown].sort((a, b) => b.open - a.open)[0];
  const groupPhrase = topGroup && topGroup.open > 0 ? `, led by ${topGroup.name} (${topGroup.open})` : "";

  let openSentence = `${stats.openCount} open incidents${groupPhrase}.`;
  if (previousStats && typeof previousStats.openCount === "number" && previousStats.openCount > 0) {
    const openDelta = Math.round(((stats.openCount - previousStats.openCount) / previousStats.openCount) * 100);
    const dirWord = openDelta > 0 ? `up ${openDelta}%` : openDelta < 0 ? `down ${Math.abs(openDelta)}%` : "unchanged";
    openSentence = `Open incidents are ${dirWord} vs prior period (${stats.openCount} open${groupPhrase}).`;
  }

  const slaSentence = `Resolution SLA compliance is ${stats.slaCompliance} with ${stats.unassignedCount ?? 0} unassigned and ${stats.overdueCount ?? 0} overdue.`;
  return `${openSentence} ${slaSentence}`;
}

export function formatEnInNumber(val) {
  if (typeof val !== "number") return String(val ?? "—");
  return new Intl.NumberFormat("en-IN").format(val);
}

export function formatEnInCurrency(amountInr) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amountInr || 0);
}

/**
 * Compact Indian currency format: ₹1.49 Cr, ₹59.4 L, ₹84 K.
 * @param {number} amountInr
 */
export function formatInrCompact(amountInr) {
  const n = Number(amountInr || 0);
  if (n >= 10_000_000) return `₹${(n / 10_000_000).toFixed(2)} Cr`;
  if (n >= 100_000) return `₹${(n / 100_000).toFixed(1)} L`;
  if (n >= 1_000) return `₹${Math.round(n / 1_000)} K`;
  return `₹${n}`;
}

/**
 * Export current KPI values + SLA watchlist (including CI, recent changes, and money at risk) to CSV.
 */
export function exportDashboardCsv(stats, watchlist = [], timeZone = "UTC") {
  const rows = [
    ["Section", "Metric / ID", "Value / Priority", "CI", "Recent Changes (7d)", "Money at Risk (INR)", "Details"],
    ["KPI", "Open incidents", stats.openCount, "", "", stats.totalCostInr || 0, "Target < 45"],
    ["KPI", "Critical (P1/P2 open)", stats.p1p2Open?.length || 0, "", "", "", "Target < 8"],
    ["KPI", "Unassigned", stats.unassignedCount || 0, "", "", "", "Target < 5"],
    ["KPI", "Overdue", stats.overdueCount || 0, "", "", "", "Target 0"],
    ["KPI", "SLA at risk", stats.atRiskCount || 0, "", "", "", "Target < 4"],
    ["KPI", "SLA compliance", stats.slaCompliance, "", "", "", "Target 95%"],
    ...watchlist.map(({ incident, slaInfo }) => {
      const ciLabel = incident.ciName ? `${incident.ciName} (${incident.ciClass || "CI"})` : "—";
      const changesLabel = (incident.recentChanges || []).map((c) => `${c.id}:${c.type}`).join("; ") || "None";
      return [
        "Watchlist",
        incident.id,
        `P${incident.priority}`,
        `"${ciLabel}"`,
        `"${changesLabel}"`,
        incident.estimatedCostInr || 0,
        `"${incident.shortDescription.replace(/"/g, '""')} (${slaInfo.formattedRemaining})"`,
      ];
    }),
  ];
  const csv = rows.map((r) => r.join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `zenops-dashboard-${formatDateKeyInTimeZone(new Date(), timeZone)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
