/**
 * Incident-domain intent matcher with natural synonyms.
 */
const INTENT_RULES = [
  {
    intent: "create_postmortem",
    keywords: ["postmortem", "pir", "post-incident", "post incident review", "rca report"],
  },
  {
    intent: "assign_responder",
    keywords: ["assign", "allocate", "owner", "responder", "hand over", "route to"],
  },
  {
    intent: "escalate_priority",
    keywords: ["escalate", "raise", "bump priority", "upgrade priority", "make p1", "increase priority"],
  },
  {
    intent: "acknowledge_incident",
    keywords: ["acknowledge", "ack ", "pick up", "start working", "take ownership", "in progress"],
  },
  {
    intent: "sla_breach",
    keywords: ["breach", "breaching", "overdue", "at risk", "expiring", "30m", "sla risk"],
  },
  {
    intent: "sla_summary",
    keywords: ["sla compliance", "sla summary", "compliance", "sla status", "sla health", "sla"],
  },
  {
    intent: "priority_chart",
    keywords: ["by priority", "priority breakdown", "priority chart", "distribution", "p1 p2"],
  },
  {
    intent: "open_p1",
    keywords: ["p1", "critical", "major", "sev1", "outage"],
  },
  {
    intent: "unassigned",
    keywords: ["unassigned", "no owner", "without assignee", "unowned"],
  },
  {
    intent: "summarize_current",
    keywords: ["summarize", "summary", "this incident", "this ticket", "details", "status"],
  },
];

export function matchIncidentIntent(rawText = "") {
  const text = ` ${String(rawText || "").toLowerCase().trim()} `;
  const incMatch = text.match(/(inc-\d{6})/i);
  const incidentId = incMatch ? incMatch[1].toUpperCase() : null;

  for (const rule of INTENT_RULES) {
    if (rule.keywords.some((kw) => text.includes(kw))) {
      return { intent: rule.intent, incidentId };
    }
  }

  if (incidentId) {
    return { intent: "summarize_current", incidentId };
  }

  // Soft synonym fallback
  if (text.includes("incident") || text.includes("ticket") || text.includes("outage")) {
    return { intent: "open_p1", incidentId: null };
  }

  return { intent: "unknown", incidentId: null };
}
