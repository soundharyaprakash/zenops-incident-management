import { useIncidentStore } from "@/store/useIncidentStore";
import { USER_MAP } from "@/data/users";
import { GROUP_MAP } from "@/data/groups";
import { CI_MAP } from "@/data/cis";
import { SERVICE_MAP } from "@/data/services";
import { KNOWLEDGE_ARTICLES } from "@/data/knowledge";
import { calcPriority } from "@/lib/rules/calcPriority";
import { computeSlaStatus } from "@/lib/rules/slaEngine";
import { canTransition } from "@/lib/rules/stateMachine";

const delay = (ms = 220) => new Promise((res) => setTimeout(res, ms));

/**
 * List incidents with filtering, sorting, and pagination.
 */
export async function listIncidents({
  filters = {},
  sortBy = "openedAt",
  sortDir = "desc",
  page = 1,
  pageSize = 50,
} = {}) {
  await delay(200);
  const { incidents, currentUserId } = useIncidentStore.getState();
  const nowMs = Date.now();

  let list = [...incidents];

  if (filters.search) {
    const q = filters.search.toLowerCase();
    list = list.filter((inc) => {
      const caller = USER_MAP[inc.callerId]?.name?.toLowerCase() || "";
      const ci = CI_MAP[inc.ciId]?.name?.toLowerCase() || "";
      const svc = SERVICE_MAP[inc.businessServiceId]?.name?.toLowerCase() || "";
      return (
        inc.id.toLowerCase().includes(q) ||
        inc.shortDescription.toLowerCase().includes(q) ||
        caller.includes(q) ||
        ci.includes(q) ||
        svc.includes(q)
      );
    });
  }

  if (filters.states?.length) {
    list = list.filter((i) => filters.states.includes(i.state));
  }
  if (filters.priorities?.length) {
    list = list.filter((i) => filters.priorities.includes(i.priority));
  }
  if (filters.groupIds?.length) {
    list = list.filter((i) => filters.groupIds.includes(i.assignmentGroupId));
  }
  if (filters.assignedToId) {
    list = list.filter((i) => i.assignedToId === filters.assignedToId);
  }
  if (filters.assignedToMe) {
    list = list.filter((i) => i.assignedToId === currentUserId);
  }
  if (filters.unassignedOnly) {
    list = list.filter((i) => !i.assignedToId);
  }
  if (filters.categories?.length) {
    list = list.filter((i) => filters.categories.includes(i.category));
  }
  if (filters.serviceIds?.length) {
    list = list.filter((i) => filters.serviceIds.includes(i.businessServiceId));
  }
  if (filters.ciIds?.length) {
    list = list.filter((i) => filters.ciIds.includes(i.ciId));
  }
  if (filters.channels?.length) {
    list = list.filter((i) => filters.channels.includes(i.channel));
  }
  if (filters.onHoldReason) {
    list = list.filter((i) => i.onHoldReason === filters.onHoldReason);
  }
  if (filters.vipOnly) {
    list = list.filter((i) => USER_MAP[i.callerId]?.isVip);
  }
  if (filters.majorOnly) {
    list = list.filter((i) => i.isMajor);
  }
  if (filters.slaStatus?.length) {
    list = list.filter((i) => {
      const s = computeSlaStatus(i.slaResolution, nowMs).status;
      return filters.slaStatus.includes(s);
    });
  }

  // Sort
  list.sort((a, b) => {
    let va = a[sortBy];
    let vb = b[sortBy];
    if (sortBy === "openedAt" || sortBy === "updatedAt") {
      va = new Date(va).getTime();
      vb = new Date(vb).getTime();
    }
    if (va == null) va = "";
    if (vb == null) vb = "";
    if (va < vb) return sortDir === "asc" ? -1 : 1;
    if (va > vb) return sortDir === "asc" ? 1 : -1;
    return 0;
  });

  const total = list.length;
  const start = (page - 1) * pageSize;
  const items = list.slice(start, start + pageSize);

  return { items, total, page, pageSize };
}

/**
 * Fetch single incident by ID.
 */
export async function getIncident(id) {
  await delay(180);
  const { incidents } = useIncidentStore.getState();
  return incidents.find((i) => i.id === id) || null;
}

/**
 * Create a new incident.
 */
export async function createIncident(payload) {
  await delay(260);
  const store = useIncidentStore.getState();
  const { incidents, currentUserId, settings } = store;

  const maxNum = incidents.reduce((max, i) => {
    const n = parseInt(i.id.replace("INC-", ""), 10);
    return Number.isNaN(n) ? max : Math.max(max, n);
  }, 120);
  const newId = `INC-${String(maxNum + 1).padStart(6, "0")}`;
  const nowIso = new Date().toISOString();

  const caller = USER_MAP[payload.callerId] || USER_MAP[currentUserId];
  const impact = Number(payload.impact || 2);
  const urgency = Number(payload.urgency || 2);
  const calculatedPriority = calcPriority(impact, urgency, settings.priorityMatrix);
  const priority = payload.priorityOverridden && payload.priority ? Number(payload.priority) : calculatedPriority;

  const slaDef = settings.slaDefinitions.find((d) => d.priority === priority) || settings.slaDefinitions[2];
  const vipMult = caller?.isVip ? slaDef.vipMultiplier : 1;

  const initialState = payload.assignedToId ? "Assigned" : "New";

  const newIncident = {
    id: newId,
    shortDescription: payload.shortDescription,
    description: payload.description || "",
    callerId: payload.callerId,
    affectedUserId: payload.affectedUserId || payload.callerId,
    channel: payload.channel || "Portal",
    incidentType: payload.incidentType || "Service failure",
    category: payload.category || "Software",
    subcategory: payload.subcategory || "Email",
    businessServiceId: payload.businessServiceId,
    serviceOffering: payload.serviceOffering || "",
    ciId: payload.ciId || null,
    locationId:
      payload.locationId !== undefined
        ? payload.locationId || null
        : (CI_MAP[payload.ciId]?.locationId ?? null),
    environment:
      payload.environment !== undefined
        ? payload.environment || null
        : (CI_MAP[payload.ciId]?.environment ?? null),
    impact,
    urgency,
    priority,
    priorityOverridden: Boolean(payload.priorityOverridden),
    priorityOverrideReason: payload.priorityOverrideReason || "",
    state: initialState,
    onHoldReason: "",
    onHoldUntil: null,
    assignmentGroupId: payload.assignmentGroupId || "grp-sd",
    assignedToId: payload.assignedToId || null,
    escalationLevel: priority === 1 ? "L2" : "L1",
    isMajor: false,
    parentId: payload.parentId || null,
    childIds: [],
    childCount: 0,
    reopenCount: 0,
    usersAffected: 1,
    openedAt: nowIso,
    openedById: currentUserId,
    updatedAt: nowIso,
    resolvedAt: null,
    resolvedById: null,
    closedAt: null,
    autoCloseAt: null,
    resolutionCode: "",
    resolutionNotes: "",
    workaround: "",
    problemId: null,
    knownErrorId: null,
    causedByChangeId: null,
    resolvedByChangeId: null,
    alertIds: [],
    knowledgeIds: payload.knowledgeIds || [],
    tags: payload.tags || [],
    watchListIds: [],
    slaResponse: {
      id: `SLA-RESP-${maxNum + 1}`,
      name: `P${priority} First Response${caller?.isVip ? " (VIP)" : ""}`,
      type: "Response",
      targetMinutes: Math.round(slaDef.responseMin * vipMult),
      startedAt: nowIso,
      pausedAt: null,
      pausedTotalMs: 0,
      isPaused: false,
      stoppedAt: null,
      calendar: slaDef.calendar,
    },
    slaResolution: {
      id: `SLA-RES-${maxNum + 1}`,
      name: `P${priority} Resolution${caller?.isVip ? " (VIP)" : ""}`,
      type: "Resolution",
      targetMinutes: Math.round(slaDef.resolutionMin * vipMult),
      startedAt: nowIso,
      pausedAt: null,
      pausedTotalMs: 0,
      isPaused: false,
      stoppedAt: null,
      calendar: slaDef.calendar,
    },
    journal: [
      {
        id: `j-${Date.now()}`,
        type: "comment",
        authorId: currentUserId,
        createdAt: nowIso,
        body: `Incident created via ${payload.channel || "Portal"}.`,
      },
    ],
    audit: [
      {
        id: `a-${Date.now()}`,
        at: nowIso,
        actorId: currentUserId,
        field: "state",
        oldValue: "—",
        newValue: initialState,
      },
    ],
  };

  store.setIncidents([newIncident, ...incidents]);
  return newIncident;
}

/**
 * Update arbitrary fields on an incident with automatic audit trail entries.
 */
export async function updateIncident(id, patch) {
  await delay(180);
  const store = useIncidentStore.getState();
  const { incidents, currentUserId } = store;
  const nowIso = new Date().toISOString();

  let updated = null;
  const next = incidents.map((inc) => {
    if (inc.id !== id) return inc;
    const newAudit = [...(inc.audit || [])];
    Object.entries(patch).forEach(([field, newValue]) => {
      const oldValue = inc[field];
      if (oldValue !== newValue && typeof newValue !== "object") {
        newAudit.unshift({
          id: `a-${Date.now()}-${field}`,
          at: nowIso,
          actorId: currentUserId,
          field,
          oldValue: String(oldValue ?? "—"),
          newValue: String(newValue ?? "—"),
        });
      }
    });
    updated = { ...inc, ...patch, updatedAt: nowIso, audit: newAudit };
    return updated;
  });

  store.setIncidents(next);
  return updated;
}

/**
 * Transition incident state, handling SLA pause/resume/stop, auto-close, reopen count, and parent->child sync.
 */
export async function transitionIncident(id, toState, meta = {}) {
  await delay(240);
  const store = useIncidentStore.getState();
  const { incidents, currentUserId, settings } = store;
  const target = incidents.find((i) => i.id === id);
  if (!target) throw new Error("Incident not found");

  const check = canTransition(target, toState);
  if (!check.allowed) throw new Error(check.reason || "Invalid transition");

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const resolveChildren = Boolean(meta.resolveChildren && target.childIds?.length);

  const applyTransition = (inc, newState, extra = {}) => {
    let slaRes = { ...inc.slaResolution };
    let slaResp = { ...inc.slaResponse };

    // Pause on On Hold
    if (newState === "On Hold" && !slaRes.isPaused && !slaRes.stoppedAt) {
      slaRes.isPaused = true;
      slaRes.pausedAt = nowIso;
    }

    // Resume from On Hold
    if (inc.state === "On Hold" && newState !== "On Hold" && slaRes.isPaused) {
      const pausedStart = slaRes.pausedAt ? new Date(slaRes.pausedAt).getTime() : nowMs;
      slaRes.pausedTotalMs = (slaRes.pausedTotalMs || 0) + Math.max(0, nowMs - pausedStart);
      slaRes.isPaused = false;
      slaRes.pausedAt = null;
    }

    // Stop on Resolved / Closed / Cancelled
    if (["Resolved", "Closed", "Cancelled"].includes(newState)) {
      if (!slaRes.stoppedAt) slaRes.stoppedAt = nowIso;
      if (!slaResp.stoppedAt) slaResp.stoppedAt = nowIso;
    }

    // Reopen
    if (newState === "Reopened") {
      slaRes.stoppedAt = null;
    }

    const journalNote = extra.journalMessage
      ? [
          {
            id: `j-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            type: "work_note",
            authorId: currentUserId,
            createdAt: nowIso,
            body: extra.journalMessage,
          },
          ...(inc.journal || []),
        ]
      : inc.journal;

    const auditEntry = {
      id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      at: nowIso,
      actorId: currentUserId,
      field: "state",
      oldValue: inc.state,
      newValue: newState,
    };

    return {
      ...inc,
      ...extra.fields,
      state: newState,
      updatedAt: nowIso,
      slaResolution: slaRes,
      slaResponse: slaResp,
      reopenCount: newState === "Reopened" ? (inc.reopenCount || 0) + 1 : inc.reopenCount,
      resolvedAt: newState === "Resolved" ? nowIso : inc.resolvedAt,
      resolvedById: newState === "Resolved" ? currentUserId : inc.resolvedById,
      closedAt: newState === "Closed" ? nowIso : inc.closedAt,
      autoCloseAt:
        newState === "Resolved"
          ? new Date(nowMs + (settings.autoCloseDays || 3) * 86400_000).toISOString()
          : null,
      journal: journalNote,
      audit: [auditEntry, ...(inc.audit || [])],
    };
  };

  let updatedTarget = null;
  const nextIncidents = incidents.map((inc) => {
    if (inc.id === id) {
      const fields = {};
      if (toState === "On Hold") {
        fields.onHoldReason = meta.onHoldReason || "Awaiting caller";
        fields.onHoldUntil = meta.onHoldUntil || null;
      } else {
        fields.onHoldReason = "";
        fields.onHoldUntil = null;
      }
      if (toState === "Resolved") {
        if (meta.resolutionCode) fields.resolutionCode = meta.resolutionCode;
        if (meta.resolutionNotes) fields.resolutionNotes = meta.resolutionNotes;
      }
      updatedTarget = applyTransition(inc, toState, {
        fields,
        journalMessage:
          meta.reason
            ? `State changed to ${toState}. Reason: ${meta.reason}`
            : `State changed to ${toState}.`,
      });
      return updatedTarget;
    }

    if (resolveChildren && target.childIds.includes(inc.id) && inc.state !== "Resolved" && inc.state !== "Closed") {
      return applyTransition(inc, "Resolved", {
        fields: {
          resolutionCode: meta.resolutionCode || target.resolutionCode || "Fixed",
          resolutionNotes: `[Synced from parent ${target.id}] ${meta.resolutionNotes || target.resolutionNotes || ""}`,
        },
        journalMessage: `Automatically resolved via parent incident ${target.id}.`,
      });
    }

    return inc;
  });

  store.setIncidents(nextIncidents);
  return updatedTarget;
}

/**
 * Add a Work Note (internal) or Additional Comment (public; auto-resumes On Hold if from caller).
 */
export async function addJournalEntry(id, { type, body, isCallerSimulation = false }) {
  await delay(180);
  const store = useIncidentStore.getState();
  const { incidents, currentUserId } = store;
  const nowIso = new Date().toISOString();

  let updated = null;
  const next = incidents.map((inc) => {
    if (inc.id !== id) return inc;
    const authorId = isCallerSimulation ? inc.callerId : currentUserId;
    const entry = {
      id: `j-${Date.now()}`,
      type,
      authorId,
      createdAt: nowIso,
      body,
    };

    let nextState = inc.state;
    let slaRes = { ...inc.slaResolution };
    let extraAudit = [];

    // Caller's public comment while On Hold auto-returns to In Progress
    if (type === "comment" && isCallerSimulation && inc.state === "On Hold") {
      nextState = "In Progress";
      if (slaRes.isPaused && slaRes.pausedAt) {
        slaRes.pausedTotalMs = (slaRes.pausedTotalMs || 0) + Math.max(0, Date.now() - new Date(slaRes.pausedAt).getTime());
        slaRes.isPaused = false;
        slaRes.pausedAt = null;
      }
      extraAudit.push({
        id: `a-${Date.now()}-resume`,
        at: nowIso,
        actorId: authorId,
        field: "state",
        oldValue: "On Hold",
        newValue: "In Progress (Caller reply)",
      });
    }

    updated = {
      ...inc,
      state: nextState,
      onHoldReason: nextState === "In Progress" ? "" : inc.onHoldReason,
      slaResolution: slaRes,
      updatedAt: nowIso,
      journal: [entry, ...(inc.journal || [])],
      audit: [...extraAudit, ...(inc.audit || [])],
    };
    return updated;
  });

  store.setIncidents(next);
  return updated;
}

/**
 * Promote incident to Major Incident.
 */
export async function promoteToMajor(id, { majorIncidentManagerId, warRoomUrl, nextUpdateMinutes = 30 }) {
  await delay(240);
  const nowMs = Date.now();
  return updateIncident(id, {
    isMajor: true,
    priority: 1,
    majorIncidentManagerId,
    warRoomUrl: warRoomUrl || `https://teams.microsoft.com/l/meetup-join/zenops-${id.toLowerCase()}`,
    nextUpdateDueAt: new Date(nowMs + nextUpdateMinutes * 60_000).toISOString(),
    statusPagePublished: false,
    majorRoles: {
      commsLeadId: majorIncidentManagerId,
      techLeadId: null,
      scribeId: null,
    },
    stakeholderComms: [],
  });
}

/**
 * Send Major Incident stakeholder communication.
 */
export async function sendMajorUpdate(id, { template, recipients, message, nextUpdateMinutes = 30 }) {
  await delay(200);
  const store = useIncidentStore.getState();
  const { incidents, currentUserId } = store;
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  let updated = null;
  const next = incidents.map((inc) => {
    if (inc.id !== id) return inc;
    const comm = {
      id: `sc-${Date.now()}`,
      template,
      sentAt: nowIso,
      sentById: currentUserId,
      recipients,
      message,
    };
    updated = {
      ...inc,
      updatedAt: nowIso,
      nextUpdateDueAt: new Date(nowMs + nextUpdateMinutes * 60_000).toISOString(),
      stakeholderComms: [comm, ...(inc.stakeholderComms || [])],
    };
    return updated;
  });

  store.setIncidents(next);
  return updated;
}

/**
 * Simulated AI categorization helper.
 */
export function getAiCategorization(shortDescription = "") {
  const q = shortDescription.toLowerCase();
  if (!q || q.length < 6) return null;
  if (q.includes("outlook") || q.includes("mail") || q.includes("attach")) {
    return { category: "Software", subcategory: "Email", confidence: 92, serviceId: "svc-mail" };
  }
  if (q.includes("vpn") || q.includes("tunnel") || q.includes("globalprotect")) {
    return { category: "Network", subcategory: "VPN", confidence: 95, serviceId: "svc-vpn" };
  }
  if (q.includes("wifi") || q.includes("wi-fi") || q.includes("wireless")) {
    return { category: "Network", subcategory: "Wi-Fi", confidence: 91, serviceId: "svc-wifi" };
  }
  if (q.includes("sap") || q.includes("erp") || q.includes("invoice")) {
    return { category: "Software", subcategory: "ERP / SAP", confidence: 89, serviceId: "svc-sap" };
  }
  if (q.includes("okta") || q.includes("sso") || q.includes("mfa") || q.includes("login")) {
    return { category: "Security", subcategory: "SSO / MFA", confidence: 90, serviceId: "svc-okta" };
  }
  if (q.includes("oracle") || q.includes("database") || q.includes("ora-")) {
    return { category: "Database", subcategory: "Oracle RAC", confidence: 93, serviceId: "svc-sap" };
  }
  if (q.includes("cpu") || q.includes("server") || q.includes("502")) {
    return { category: "Software", subcategory: "API / Microservice", confidence: 86, serviceId: "svc-banking" };
  }
  return null;
}

/**
 * Find suggested knowledge articles & possible duplicate incidents.
 */
export function getCreateAssistSuggestions({ shortDescription = "", callerId, ciId }) {
  const { incidents } = useIncidentStore.getState();
  const q = shortDescription.toLowerCase().trim();
  const words = q.split(/\s+/).filter((w) => w.length > 2);

  const knowledge = KNOWLEDGE_ARTICLES.filter((kb) => {
    if (!words.length) return false;
    return kb.keywords.some((kw) => q.includes(kw)) || words.some((w) => kb.title.toLowerCase().includes(w));
  });

  const duplicates = incidents
    .filter((inc) => {
      if (["Closed", "Cancelled"].includes(inc.state)) return false;
      const matchCi = ciId && inc.ciId === ciId;
      const matchCaller = callerId && inc.callerId === callerId;
      const matchText = words.length > 0 && words.some((w) => inc.shortDescription.toLowerCase().includes(w));
      return (matchText && (matchCi || matchCaller)) || (words.length >= 2 && matchText);
    })
    .slice(0, 4);

  const majorMatches = incidents.filter(
    (inc) => inc.isMajor && !["Resolved", "Closed", "Cancelled"].includes(inc.state)
  );

  return { knowledge, duplicates, majorMatches };
}
