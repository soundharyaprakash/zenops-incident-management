const ROUTE_PROMPTS = {
  incident_detail: [
    "Summarize this incident",
    "Acknowledge this incident",
    "Escalate priority for this incident",
    "Assign a responder to this incident",
  ],
  major_detail: [
    "Create a postmortem for this major incident",
    "Summarize this incident",
    "Which SLAs are breaching soon?",
    "Show open P1 critical incidents",
  ],
  sla: [
    "Show SLA compliance summary",
    "Which SLAs are breaching soon?",
    "Show open P1 critical incidents",
    "Show unassigned incidents",
  ],
  major: [
    "Show active major incidents",
    "Show SLA compliance summary",
    "Which SLAs are breaching soon?",
    "Show open P1 critical incidents",
  ],
  dashboard: [
    "Show incidents by priority",
    "Show SLA compliance summary",
    "Show open P1 critical incidents",
    "Show unassigned incidents",
  ],
  default: [
    "Show open P1 critical incidents",
    "Which SLAs are breaching soon?",
    "Show unassigned incidents",
    "Show incidents by priority",
  ],
};

export function getSuggestedPromptsForContext(context, limit = 4) {
  const list = ROUTE_PROMPTS[context?.routeKey] || ROUTE_PROMPTS.default;
  return list.slice(0, limit);
}

export function mergeFollowUpSuggestions(followUps = [], fallback = [], limit = 4) {
  const seen = new Set();
  const out = [];
  for (const item of [...followUps, ...fallback]) {
    if (!item || seen.has(item)) continue;
    seen.add(item);
    out.push(item);
    if (out.length >= limit) break;
  }
  return out;
}
