import { useIncidentStore } from "@/store/useIncidentStore";
import {
  USER_MAP,
  USERS,
  GROUP_MAP,
  GROUPS,
  BUSINESS_SERVICES,
  SERVICE_MAP,
  CATEGORY_TREE,
  CHANNELS,
  INCIDENT_TYPES,
  RESOLUTION_CODES,
  ON_HOLD_REASONS,
  KNOWLEDGE_ARTICLES,
  CANNED_RESPONSES,
  MONITORING_ALERTS,
  EVENT_RULES,
} from "@/data";
import { readCmdbSnapshot } from "@/lib/cmdb/cmdbBridge";
import {
  calcPriority,
  normalizePriority,
  SHORT_DESC_MAX_LENGTH,
  validatePriorityOverride,
} from "@/lib/rules/calcPriority";
import { deriveCategoryId } from "@/lib/migrations/v2ToV3";
import {
  DEFAULT_BUSINESS_CALENDAR,
  addBusinessMinutes,
  computeSlaStatus,
  pauseSlaClock,
  recalculateSlaForPriority,
  resolveCalendarForSla,
  resumeSlaAfterReopen,
  resumeSlaClock,
  selectSlaDefinition,
} from "@/lib/rules/slaEngine";
import { canTransition } from "@/lib/rules/stateMachine";
import { resolveAssignmentGroup, evaluateEscalation } from "@/lib/rules/routing";
import { filterIncidentForRole, hasPermission, isOwnIncident, isRequesterRole } from "@/lib/rules/rbacRules";
import {
  canAlertAutoClose,
  checkSenderRateLimit,
  extractIncidentNumberFromText,
  findOpenByFingerprint,
  findRecentParentByService,
  htmlToPlainText,
  isAutoReplyEmail,
  lookupCiByHostname,
  mapAlertSeverityToImpactUrgency,
  normalizeAlertEvent,
} from "@/lib/rules/intake";
import {
  isEmailSenderAuthorized,
  removeModuleLinkFromList,
  shouldAutoCloseResolved,
  validateAndAddModuleLink,
} from "@/lib/rules/moduleLinks";
import {
  collectUnifiedAuditEntries,
  computeAuditSummary,
  filterAuditEntries,
} from "@/lib/rules/auditLog";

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
  const { incidents, currentUserId, currentRole } = useIncidentStore.getState();
  const nowMs = Date.now();

  let list = incidents
    .map((inc) => filterIncidentForRole(inc, currentRole, currentUserId))
    .filter(Boolean);

  if (filters.search) {
    const q = filters.search.toLowerCase();
    const liveCiMap = readCmdbSnapshot().ciMap;
    list = list.filter((inc) => {
      const caller = USER_MAP[inc.callerId]?.name?.toLowerCase() || "";
      const ci = liveCiMap[inc.ciId]?.name?.toLowerCase() || "";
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
  if (filters.reopenedOnly) {
    list = list.filter((i) => (i.reopenCount || 0) > 0);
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
  const { incidents, currentRole, currentUserId } = useIncidentStore.getState();
  const found = incidents.find((i) => i.id === id) || null;
  return filterIncidentForRole(found, currentRole, currentUserId);
}

/**
 * Create a new incident.
 */
export async function createIncident(payload) {
  await delay(260);
  const store = useIncidentStore.getState();
  const { incidents, currentUserId, currentRole, settings } = store;

  if (!payload.system && !hasPermission(currentRole, "incident:create")) {
    const err = new Error(`Role "${currentRole}" does not have permission to create incidents.`);
    err.code = "FORBIDDEN";
    throw err;
  }

  const shortDesc = String(payload.shortDescription || "").trim();
  if (!shortDesc) throw new Error("Short description is required.");
  if (shortDesc.length > SHORT_DESC_MAX_LENGTH) {
    throw new Error(`Short description must be at most ${SHORT_DESC_MAX_LENGTH} characters.`);
  }

  const overrideCheck = validatePriorityOverride({
    priorityOverridden: payload.priorityOverridden,
    priorityOverrideReason: payload.priorityOverrideReason,
  });
  if (!overrideCheck.valid) {
    throw new Error(overrideCheck.error);
  }

  const category = payload.category || "Software";
  const subcategory = payload.subcategory || "Email";
  const liveCiMap = readCmdbSnapshot().ciMap;
  const ciObj = payload.ciId ? liveCiMap[payload.ciId] : null;
  const serviceObj = payload.businessServiceId ? SERVICE_MAP[payload.businessServiceId] : null;

  // Always resolve assignment group via routing engine (manual selection wins)
  const routeResult = resolveAssignmentGroup({
    ci: ciObj,
    service: serviceObj,
    category,
    manualGroupId: payload.assignmentGroupId || null,
    routingRules: settings.routingRules,
  });
  const assignmentGroupId = routeResult.groupId;
  if (!assignmentGroupId) {
    throw new Error("Assignment group could not be resolved.");
  }

  const newId = store.allocateIncidentNumber();
  const seqSuffix = newId.replace("INC-", "");
  const nowIso = new Date().toISOString();

  const caller = USER_MAP[payload.callerId] || USER_MAP[currentUserId];
  const impact = Number(payload.impact || 2);
  const urgency = Number(payload.urgency || 2);
  const calculatedPriority = calcPriority(impact, urgency, settings.priorityMatrix);
  const priority =
    payload.priorityOverridden && payload.priority
      ? normalizePriority(payload.priority)
      : calculatedPriority;

  const slaDef = selectSlaDefinition(
    settings.slaDefinitions,
    priority,
    payload.businessServiceId,
    settings.serviceSlaOverrides
  );
  const vipMult = caller?.isVip ? slaDef.vipMultiplier : 1;
  const is24x7 = slaDef.is24x7 === true || String(slaDef.calendar || "").toLowerCase().includes("24x7");
  const activeCal = resolveCalendarForSla(
    { calendar: slaDef.calendar, is24x7 },
    settings.businessCalendar || DEFAULT_BUSINESS_CALENDAR
  );
  const nowMs = Date.now();
  const respTargetMin = Math.round(slaDef.responseMin * vipMult);
  const resTargetMin = Math.round(slaDef.resolutionMin * vipMult);

  // Start in "New", then transition New -> Assigned through state machine so response clock starts once
  const canAutoAssign = canTransition(
    { state: "New", assignmentGroupId },
    "Assigned",
    { assignmentGroupId }
  ).allowed;
  const initialState = canAutoAssign ? "Assigned" : "New";

  const initialAudit = [
    {
      id: `a-${Date.now()}-create`,
      at: nowIso,
      actorId: currentUserId,
      field: "state",
      oldValue: "—",
      newValue: "New",
      source: "ui",
    },
  ];
  if (canAutoAssign) {
    initialAudit.unshift({
      id: `a-${Date.now()}-route`,
      at: nowIso,
      actorId: "usr-system",
      field: "state",
      oldValue: "New",
      newValue: `Assigned (${routeResult.reason})`,
      source: "system",
    });
  }

  const resolvedCallerId = payload.callerId || currentUserId;
  const newIncident = {
    id: newId,
    number: newId,
    shortDescription: shortDesc,
    description: payload.description || "",
    callerId: resolvedCallerId,
    affectedUserId: payload.affectedUserId || resolvedCallerId,
    channel: payload.channel || "Portal",
    incidentType: payload.incidentType || "Service failure",
    category,
    subcategory,
    categoryId: payload.categoryId || deriveCategoryId(category, subcategory),
    businessServiceId: payload.businessServiceId,
    serviceOffering: payload.serviceOffering || "",
    ciId: payload.ciId || null,
    locationId:
      payload.locationId !== undefined
        ? payload.locationId || null
        : (ciObj?.locationId ?? null),
    environment:
      payload.environment !== undefined
        ? payload.environment || null
        : (ciObj?.environment ?? null),
    impact,
    urgency,
    priority,
    priorityOverridden: Boolean(payload.priorityOverridden),
    priorityOverrideReason: payload.priorityOverrideReason || "",
    alertFingerprint: payload.alertFingerprint || null,
    version: 1,
    state: initialState,
    onHoldReason: "",
    onHoldUntil: null,
    assignmentGroupId,
    routingRuleId: routeResult.ruleId,
    routingReason: routeResult.reason,
    assignedToId: payload.assignedToId || null,
    escalationLevel: "L1",
    escalationHistory: ["L1"],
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
      id: `SLA-RESP-${seqSuffix}`,
      name: `P${priority} First Response${caller?.isVip ? " (VIP)" : ""}`,
      type: "Response",
      targetMinutes: respTargetMin,
      startedAt: nowIso,
      dueAt: new Date(addBusinessMinutes(nowMs, respTargetMin, activeCal)).toISOString(),
      pausedAt: null,
      pausedTotalMs: 0,
      isPaused: false,
      stoppedAt: null,
      warned75At: null,
      breachedAt: null,
      is24x7,
      calendar: slaDef.calendar,
    },
    slaResolution: {
      id: `SLA-RES-${seqSuffix}`,
      name: `P${priority} Resolution${caller?.isVip ? " (VIP)" : ""}`,
      type: "Resolution",
      targetMinutes: resTargetMin,
      startedAt: nowIso,
      dueAt: new Date(addBusinessMinutes(nowMs, resTargetMin, activeCal)).toISOString(),
      pausedAt: null,
      pausedTotalMs: 0,
      isPaused: false,
      stoppedAt: null,
      warned75At: null,
      breachedAt: null,
      is24x7,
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
    audit: initialAudit,
  };

  store.setIncidents([newIncident, ...incidents]);
  store.emitNotification?.("created", newIncident);
  if (newIncident.assignedToId || newIncident.assignmentGroupId) {
    store.emitNotification?.("assigned", newIncident, {
      detail: `Assigned to ${GROUP_MAP[newIncident.assignmentGroupId]?.name || newIncident.assignmentGroupId}`,
    });
  }
  return newIncident;
}

/**
 * Update arbitrary fields on an incident with automatic audit trail entries.
 */
export async function updateIncident(id, patch, options = {}) {
  await delay(180);
  const store = useIncidentStore.getState();
  const { incidents, currentUserId, currentRole } = store;

  if (!options.system && !hasPermission(currentRole, "incident:update")) {
    const err = new Error(`Role "${currentRole}" does not have permission to update incidents.`);
    err.code = "FORBIDDEN";
    throw err;
  }

  const existing = incidents.find((i) => i.id === id);
  if (!existing) throw new Error("Incident not found");

  if (
    options.expectedVersion !== undefined &&
    Number(options.expectedVersion) !== Number(existing.version || 1)
  ) {
    const err = new Error(
      `This incident was updated elsewhere (expected v${options.expectedVersion}, found v${existing.version || 1}). Reload and try again.`
    );
    err.code = "VERSION_CONFLICT";
    throw err;
  }

  if (patch.shortDescription !== undefined) {
    const trimmed = String(patch.shortDescription).trim();
    if (!trimmed) throw new Error("Short description is required.");
    if (trimmed.length > SHORT_DESC_MAX_LENGTH) {
      throw new Error(`Short description must be at most ${SHORT_DESC_MAX_LENGTH} characters.`);
    }
  }
  if (patch.priorityOverridden) {
    const overrideCheck = validatePriorityOverride({
      priorityOverridden: patch.priorityOverridden,
      priorityOverrideReason: patch.priorityOverrideReason ?? existing.priorityOverrideReason,
    });
    if (!overrideCheck.valid) throw new Error(overrideCheck.error);
  }
  const normalizedPatch = {
    ...patch,
    ...(patch.priority !== undefined ? { priority: normalizePriority(patch.priority) } : {}),
  };

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const { settings } = store;

  let updated = null;
  const next = incidents.map((inc) => {
    if (inc.id !== id) return inc;
    const newAudit = [...(inc.audit || [])];
    Object.entries(normalizedPatch).forEach(([field, newValue]) => {
      const oldValue = inc[field];
      if (oldValue !== newValue && typeof newValue !== "object") {
        newAudit.unshift({
          id: `a-${Date.now()}-${field}`,
          at: nowIso,
          actorId: currentUserId,
          field,
          oldValue: String(oldValue ?? "—"),
          newValue: String(newValue ?? "—"),
          source: "ui",
        });
      }
    });

    // Recalculate SLA clocks on priority change (and audit it)
    let slaResponse = inc.slaResponse;
    let slaResolution = inc.slaResolution;
    const priorityChanged =
      normalizedPatch.priority !== undefined && normalizedPatch.priority !== inc.priority;
    if (priorityChanged && !["Resolved", "Closed", "Cancelled"].includes(inc.state)) {
      const caller = USER_MAP[inc.callerId];
      const newDef = selectSlaDefinition(
        settings.slaDefinitions,
        normalizedPatch.priority,
        normalizedPatch.businessServiceId || inc.businessServiceId,
        settings.serviceSlaOverrides
      );
      const bizCal = settings.businessCalendar || DEFAULT_BUSINESS_CALENDAR;
      const oldResMin = inc.slaResolution?.targetMinutes;
      slaResponse = recalculateSlaForPriority(inc.slaResponse, newDef, caller?.isVip, nowMs, bizCal);
      slaResolution = recalculateSlaForPriority(inc.slaResolution, newDef, caller?.isVip, nowMs, bizCal);
      newAudit.unshift({
        id: `a-${Date.now()}-sla-recalc`,
        at: nowIso,
        actorId: "usr-system",
        field: "slaResolution.targetMinutes",
        oldValue: `${oldResMin ?? "—"}m`,
        newValue: `${slaResolution?.targetMinutes ?? "—"}m (Priority P${normalizedPatch.priority})`,
        source: "system",
      });
    }

    updated = {
      ...inc,
      ...normalizedPatch,
      slaResponse,
      slaResolution,
      version: (inc.version || 1) + 1,
      updatedAt: nowIso,
      audit: newAudit,
    };
    return updated;
  });

  store.setIncidents(next);
  if (
    updated &&
    ((normalizedPatch.assignedToId !== undefined && normalizedPatch.assignedToId !== existing.assignedToId) ||
      (normalizedPatch.assignmentGroupId !== undefined && normalizedPatch.assignmentGroupId !== existing.assignmentGroupId))
  ) {
    const grpName = GROUP_MAP[updated.assignmentGroupId]?.name || updated.assignmentGroupId;
    const usrName = updated.assignedToId ? USER_MAP[updated.assignedToId]?.name || updated.assignedToId : "Unassigned";
    store.emitNotification?.("assigned", updated, {
      detail: `${grpName} · ${usrName}`,
    });
  }
  return updated;
}

/**
 * Transition incident state, handling SLA pause/resume/stop, auto-close, reopen count, and parent->child sync.
 */
export async function transitionIncident(id, toState, meta = {}) {
  await delay(240);
  const store = useIncidentStore.getState();
  const { incidents, currentUserId, currentRole, settings } = store;
  const target = incidents.find((i) => i.id === id);
  if (!target) {
    const err = new Error("Incident not found");
    err.code = "NOT_FOUND";
    throw err;
  }

  // Enforce RBAC permissions unless this is a timer/system-driven transition
  if (!meta.system) {
    const requesterOwnAllowed =
      isRequesterRole(currentRole) &&
      isOwnIncident(target, currentUserId) &&
      target.state === "Resolved" &&
      (toState === "Closed" || toState === "In Progress");

    if (!requesterOwnAllowed) {
      const neededPerm =
        toState === "Resolved"
          ? "incident:resolve"
          : toState === "Closed"
            ? "incident:close"
            : toState === "Cancelled"
              ? "incident:cancel"
              : target.state === "Resolved" && toState === "In Progress"
                ? "incident:reopen"
                : "incident:update";
      if (!hasPermission(currentRole, neededPerm)) {
        const err = new Error(`Role "${currentRole}" does not have permission to perform "${toState}".`);
        err.code = "FORBIDDEN";
        throw err;
      }
    }
  }

  if (
    meta.expectedVersion !== undefined &&
    Number(meta.expectedVersion) !== Number(target.version || 1)
  ) {
    const err = new Error(
      `This incident was updated elsewhere (expected v${meta.expectedVersion}, found v${target.version || 1}). Reload and try again.`
    );
    err.code = "VERSION_CONFLICT";
    throw err;
  }

  const reopenWindowDays = settings.reopenWindowDays || 3;
  const isReopenAttempt = target.state === "Resolved" && toState === "In Progress";
  const reopenWindowExpired =
    isReopenAttempt &&
    target.resolvedAt &&
    Date.now() - new Date(target.resolvedAt).getTime() > reopenWindowDays * 86400_000;

  const check = canTransition(target, toState, {
    ...meta,
    validateGuards: true,
    reopenWindowExpired: Boolean(meta.reopenWindowExpired ?? reopenWindowExpired),
  });
  if (!check.allowed) {
    const err = new Error(check.reason || "Invalid transition");
    err.code = check.code || "INVALID_TRANSITION";
    throw err;
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const resolveChildren = Boolean(meta.resolveChildren && target.childIds?.length);
  const actorId = meta.system ? "usr-system" : currentUserId;

  const applyTransition = (inc, newState, extra = {}) => {
    const prevState = inc.state;
    const isReopen = prevState === "Resolved" && newState === "In Progress";
    let slaRes = { ...inc.slaResolution };
    let slaResp = { ...inc.slaResponse };

    // New -> Assigned: ensure response clock is started
    if (prevState === "New" && newState === "Assigned" && !slaResp.startedAt) {
      slaResp.startedAt = nowIso;
    }

    // Assigned -> In Progress: stop response clock
    if (prevState === "Assigned" && newState === "In Progress" && !slaResp.stoppedAt) {
      slaResp.stoppedAt = nowIso;
    }

    const bizCal = settings.businessCalendar || DEFAULT_BUSINESS_CALENDAR;

    // In Progress -> On Hold: pause resolution SLA clock (business time)
    if (newState === "On Hold" && !slaRes.isPaused && !slaRes.stoppedAt) {
      slaRes = pauseSlaClock(slaRes, nowMs, bizCal);
    }

    // On Hold -> In Progress: resume resolution SLA clock (due = now + remaining business time)
    if (prevState === "On Hold" && newState !== "On Hold" && slaRes.isPaused) {
      slaRes = resumeSlaClock(slaRes, nowMs, bizCal);
    }

    // Stop clocks on Resolved / Closed / Cancelled
    if (["Resolved", "Closed", "Cancelled"].includes(newState)) {
      if (!slaRes.stoppedAt) slaRes.stoppedAt = nowIso;
      if (!slaResp.stoppedAt) slaResp.stoppedAt = nowIso;
    }

    // Reopen (Resolved -> In Progress): reopen resolution clock WITHOUT counting Resolved duration
    if (isReopen) {
      slaRes = resumeSlaAfterReopen(slaRes, nowMs, bizCal);
    }

    const journalNote = extra.journalMessage
      ? [
          {
            id: `j-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            type: "work_note",
            authorId: actorId,
            createdAt: nowIso,
            body: extra.journalMessage,
          },
          ...(inc.journal || []),
        ]
      : inc.journal;

    const auditEntry = {
      id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      at: nowIso,
      actorId,
      field: "state",
      oldValue: prevState,
      newValue: isReopen ? "In Progress (Reopened)" : newState,
      source: meta.system ? "system" : "ui",
    };

    return {
      ...inc,
      ...extra.fields,
      state: newState,
      version: (inc.version || 1) + 1,
      updatedAt: nowIso,
      slaResolution: slaRes,
      slaResponse: slaResp,
      reopenCount: isReopen ? (inc.reopenCount || 0) + 1 : inc.reopenCount,
      resolvedAt: newState === "Resolved" ? nowIso : inc.resolvedAt,
      resolvedById: newState === "Resolved" ? actorId : inc.resolvedById,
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
      if (meta.assignmentGroupId) fields.assignmentGroupId = meta.assignmentGroupId;
      if (meta.assignedToId) fields.assignedToId = meta.assignedToId;
      if (toState === "On Hold") {
        fields.onHoldReason = meta.onHoldReason || "";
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
  if (updatedTarget) {
    if (toState === "Resolved") {
      store.emitNotification?.("resolved", updatedTarget);
    } else if (toState === "Assigned") {
      store.emitNotification?.("assigned", updatedTarget, {
        detail: `Assigned to ${GROUP_MAP[updatedTarget.assignmentGroupId]?.name || updatedTarget.assignmentGroupId}`,
      });
    } else {
      store.emitNotification?.("state_changed", updatedTarget, { newState: toState });
    }
  }
  return updatedTarget;
}

/**
 * Add a Work Note (internal) or Additional Comment (public; auto-resumes On Hold if from caller).
 */
export async function addJournalEntry(id, { type, body, isCallerSimulation = false }) {
  await delay(180);
  const store = useIncidentStore.getState();
  const { incidents, currentUserId, currentRole } = store;

  if (isRequesterRole(currentRole) && type === "work_note") {
    const err = new Error("Requesters cannot add internal work notes.");
    err.code = "FORBIDDEN";
    throw err;
  }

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

    // Caller's public comment while On Hold auto-returns to In Progress (business-time resume)
    const isOwnRequesterReply =
      isRequesterRole(currentRole) && isOwnIncident(inc, currentUserId);
    if (type === "comment" && (isCallerSimulation || isOwnRequesterReply) && inc.state === "On Hold") {
      nextState = "In Progress";
      if (slaRes.isPaused) {
        const bizCal = store.settings?.businessCalendar || DEFAULT_BUSINESS_CALENDAR;
        slaRes = resumeSlaClock(slaRes, Date.now(), bizCal);
      }
      extraAudit.push({
        id: `a-${Date.now()}-resume`,
        at: nowIso,
        actorId: authorId,
        field: "state",
        oldValue: "On Hold",
        newValue: "In Progress (Caller reply)",
        source: "ui",
      });
    }

    // Always record in audit log that a comment / work note was added (append-only)
    extraAudit.unshift({
      id: `a-${Date.now()}-journal`,
      at: nowIso,
      actorId: authorId,
      field: "journal",
      oldValue: "—",
      newValue: type === "work_note" ? "Work note added" : "Public comment added",
      source: isCallerSimulation ? "email" : "ui",
    });

    updated = {
      ...inc,
      state: nextState,
      onHoldReason: nextState === "In Progress" ? "" : inc.onHoldReason,
      slaResolution: slaRes,
      version: (inc.version || 1) + 1,
      updatedAt: nowIso,
      journal: [entry, ...(inc.journal || [])],
      audit: [...extraAudit, ...(inc.audit || [])],
    };
    return updated;
  });

  store.setIncidents(next);
  if (updated && type === "comment") {
    store.emitNotification?.("comment_added", updated, {
      detail: String(body || "").slice(0, 120),
    });
  }
  return updated;
}

/**
 * Attach file metadata only (never binary/base64 content) with mock antivirus scan status.
 */
export async function addAttachmentMetadata(id, fileMeta = {}) {
  await delay(120);
  const store = useIncidentStore.getState();
  const { incidents, currentUserId } = store;
  const nowIso = new Date().toISOString();

  const safeAttachment = {
    id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: String(fileMeta.name || "attachment").slice(0, 160),
    mimeType: String(fileMeta.mimeType || "application/octet-stream").slice(0, 100),
    sizeBytes: Number(fileMeta.sizeBytes || 0),
    uploadedById: currentUserId,
    uploadedAt: nowIso,
    scanStatus: "Clean",
  };

  let updated = null;
  const next = incidents.map((inc) => {
    if (inc.id !== id) return inc;
    updated = {
      ...inc,
      attachments: [safeAttachment, ...(inc.attachments || [])],
      version: (inc.version || 1) + 1,
      updatedAt: nowIso,
      audit: [
        {
          id: `a-${Date.now()}-att`,
          at: nowIso,
          actorId: currentUserId,
          field: "attachments",
          oldValue: "—",
          newValue: `Added ${safeAttachment.name} (${safeAttachment.scanStatus})`,
          source: "ui",
        },
        ...(inc.audit || []),
      ],
    };
    return updated;
  });

  store.setIncidents(next);
  return { incident: updated, attachment: safeAttachment };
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
      audit: [
        {
          id: `a-${Date.now()}-maj-comm`,
          at: nowIso,
          actorId: currentUserId,
          field: "stakeholderComms",
          oldValue: "—",
          newValue: `Sent ${template} update to ${recipients}`,
          source: "ui",
        },
        ...(inc.audit || []),
      ],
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

/**
 * Evaluate and apply one-time escalations for unaccepted incidents past response target.
 * Persists fired levels in `escalationHistory` so each level fires at most once across reloads.
 */
export function checkAndApplyEscalations(nowMs = Date.now()) {
  const store = useIncidentStore.getState();
  const { incidents, settings } = store;
  const schedule = settings.onCallSchedule;
  const bizCal = settings.businessCalendar || DEFAULT_BUSINESS_CALENDAR;
  const nowIso = new Date(nowMs).toISOString();
  let changed = false;

  const next = incidents.map((inc) => {
    const evalResult = evaluateEscalation(inc, nowMs, schedule, bizCal);
    if (!evalResult.shouldEscalate) return inc;
    changed = true;
    return {
      ...inc,
      escalationLevel: evalResult.nextLevel,
      lastEscalatedAt: nowIso,
      escalationHistory: [...(inc.escalationHistory || [evalResult.fromLevel]), evalResult.nextLevel],
      version: (inc.version || 1) + 1,
      updatedAt: nowIso,
      audit: [
        {
          id: `a-${Date.now()}-esc-${evalResult.nextLevel}`,
          at: nowIso,
          actorId: "usr-system",
          field: "escalationLevel",
          oldValue: evalResult.fromLevel,
          newValue: `${evalResult.nextLevel} (${evalResult.reason})`,
          source: "system",
        },
        ...(inc.audit || []),
      ],
    };
  });

  if (changed) store.setIncidents(next);
  return changed;
}

/**
 * Record 75% warning and 100% breach events AT MOST ONCE per SLA clock.
 * Persists `warned75At` / `breachedAt` and appends system audit entries.
 */
export function checkAndRecordSlaEvents(nowMs = Date.now()) {
  const store = useIncidentStore.getState();
  const { incidents, settings } = store;
  const bizCal = settings.businessCalendar || DEFAULT_BUSINESS_CALENDAR;
  const nowIso = new Date(nowMs).toISOString();
  let changed = false;

  const next = incidents.map((inc) => {
    if (["Resolved", "Closed", "Cancelled"].includes(inc.state)) return inc;
    const res = inc.slaResolution;
    if (!res || res.isPaused || res.stoppedAt) return inc;

    const status = computeSlaStatus(res, nowMs, bizCal);
    let updatedRes = res;
    const newAudit = [];
    let emitWarn = false;
    let emitBreach = false;

    if (status.percent >= 75 && !res.warned75At) {
      updatedRes = { ...updatedRes, warned75At: nowIso };
      emitWarn = true;
      newAudit.push({
        id: `a-${Date.now()}-sla-warn-${inc.id}`,
        at: nowIso,
        actorId: "usr-system",
        field: "slaResolution.warned75At",
        oldValue: "—",
        newValue: "75% warning fired",
        source: "system",
      });
    }

    if (status.isBreached && !res.breachedAt) {
      updatedRes = { ...updatedRes, breachedAt: nowIso };
      emitBreach = true;
      newAudit.push({
        id: `a-${Date.now()}-sla-breach-${inc.id}`,
        at: nowIso,
        actorId: "usr-system",
        field: "slaResolution.breachedAt",
        oldValue: "—",
        newValue: "100% breach fired",
        source: "system",
      });
    }

    if (!newAudit.length) return inc;
    changed = true;
    const updatedInc = {
      ...inc,
      slaResolution: updatedRes,
      updatedAt: nowIso,
      audit: [...newAudit, ...(inc.audit || [])],
    };
    if (emitWarn) store.emitNotification?.("sla_warning", updatedInc, { nowIso });
    if (emitBreach) store.emitNotification?.("sla_breach", updatedInc, { nowIso });
    return updatedInc;
  });

  if (changed) store.setIncidents(next);
  return changed;
}

/**
 * Simulated Monitoring Alert Intake (Phase 6)
 * Uses createIncident() so routing, SLA, audit, and notifications always apply.
 */
export async function simulateAlertIntake(rawAlert = {}) {
  const store = useIncidentStore.getState();
  const alert = normalizeAlertEvent(rawAlert);
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  // CI lookup by hostname (fallback to explicit ciId if provided)
  const { cis: liveCis, ciMap: liveCiMap } = readCmdbSnapshot();
  const matchedCi =
    (alert.ciId ? liveCiMap[alert.ciId] : null) || lookupCiByHostname(liveCis, alert.hostname);
  const businessServiceId =
    alert.businessServiceId || matchedCi?.businessServiceId || "svc-banking";

  const alertRecord = {
    id: `ALT-${Date.now().toString().slice(-5)}`,
    source: alert.source,
    severity: alert.severity,
    metric: alert.metric,
    ciId: matchedCi?.id || null,
    locationId: matchedCi?.locationId ?? null,
    environment: matchedCi?.environment ?? null,
    supportGroupId: matchedCi?.supportGroupId || null,
    status: alert.status === "resolved" ? "Resolved" : "Open",
    receivedAt: alert.receivedAt,
    fingerprint: alert.fingerprint,
    routingReason: matchedCi
      ? `Matched CI ${matchedCi.name} by hostname`
      : alert.hostname
        ? `Unknown hostname "${alert.hostname}" — Data Steward task queued`
        : "No hostname provided",
    rawPayload: alert.rawPayload,
  };

  // Resolved alert: auto-close ONLY if no person accepted the incident (New or Assigned without assignedToId)
  if (alert.status === "resolved") {
    const openMatch = findOpenByFingerprint(store.incidents, alert.fingerprint);
    if (!openMatch) {
      store.setAlerts?.([alertRecord, ...(store.alerts || [])]);
      return { action: "no_open_match", alert: alertRecord, incident: null };
    }
    if (!canAlertAutoClose(openMatch)) {
      store.setAlerts?.([{ ...alertRecord, incidentId: openMatch.id }, ...(store.alerts || [])]);
      return { action: "skipped_accepted", alert: alertRecord, incident: openMatch };
    }
    const closed = await transitionIncident(openMatch.id, "Closed", {
      system: true,
      alertResolved: true,
      reason: `Monitoring alert (${alert.source}) resolved before human acceptance.`,
    });
    store.setAlerts?.([{ ...alertRecord, incidentId: closed.id }, ...(store.alerts || [])]);
    return { action: "auto_closed", alert: alertRecord, incident: closed };
  }

  // Firing alert deduplication by fingerprint
  const dup = findOpenByFingerprint(store.incidents, alert.fingerprint);
  if (dup) {
    const nextOcc = (dup.occurrenceCount || 1) + 1;
    const updatedIncidents = store.incidents.map((inc) =>
      inc.id === dup.id
        ? {
            ...inc,
            occurrenceCount: nextOcc,
            alertIds: Array.from(new Set([alertRecord.id, ...(inc.alertIds || [])])),
            updatedAt: nowIso,
            journal: [
              {
                id: `j-${Date.now()}-occ`,
                type: "work_note",
                authorId: "usr-system",
                createdAt: nowIso,
                body: `Duplicate alert occurrence #${nextOcc} received from ${alert.source} (${alert.fingerprint}).`,
              },
              ...(inc.journal || []),
            ],
            audit: [
              {
                id: `a-${Date.now()}-occ`,
                at: nowIso,
                actorId: "usr-system",
                field: "occurrenceCount",
                oldValue: String(dup.occurrenceCount || 1),
                newValue: String(nextOcc),
                source: "system",
              },
              ...(inc.audit || []),
            ],
          }
        : inc
    );
    store.setIncidents(updatedIncidents);
    store.setAlerts?.([{ ...alertRecord, incidentId: dup.id, status: "Deduplicated" }, ...(store.alerts || [])]);
    return { action: "deduplicated", alert: alertRecord, incident: updatedIncidents.find((i) => i.id === dup.id) };
  }

  // Same service within 5 minutes -> group under parent incident
  const parent = findRecentParentByService(store.incidents, businessServiceId, nowMs);
  const { impact, urgency } = mapAlertSeverityToImpactUrgency(alert.severity);

  const created = await createIncident({
    system: true,
    callerId: "usr-system",
    channel: "Alert",
    shortDescription: `[${alert.source}] ${alert.metric}`.slice(0, SHORT_DESC_MAX_LENGTH),
    description: alert.message,
    category: "Software",
    subcategory: "API / Microservice",
    businessServiceId,
    ciId: matchedCi?.id || null,
    locationId: matchedCi?.locationId ?? null,
    environment: matchedCi?.environment ?? null,
    impact,
    urgency,
    alertFingerprint: alert.fingerprint,
    parentId: parent?.id || null,
  });

  // Attach alert ID, occurrenceCount=1, and update parent child list if grouped
  const latestStore = useIncidentStore.getState();
  const patchedIncidents = latestStore.incidents.map((inc) => {
    if (inc.id === created.id) {
      return {
        ...inc,
        alertIds: [alertRecord.id],
        occurrenceCount: 1,
      };
    }
    if (parent && inc.id === parent.id) {
      const childIds = Array.from(new Set([...(inc.childIds || []), created.id]));
      return { ...inc, childIds, childCount: childIds.length };
    }
    return inc;
  });
  latestStore.setIncidents(patchedIncidents);

  // Unknown hostname -> keep incident and create Data Steward task
  let stewardTask = null;
  if (!matchedCi && alert.hostname) {
    stewardTask = {
      id: `DST-${Date.now().toString().slice(-5)}`,
      type: "unknown_ci_hostname",
      hostname: alert.hostname,
      incidentId: created.id,
      alertSource: alert.source,
      status: "Open",
      createdAt: nowIso,
    };
    latestStore.addDataStewardTask?.(stewardTask);
  }

  latestStore.setAlerts?.([{ ...alertRecord, incidentId: created.id }, ...(latestStore.alerts || [])]);
  return {
    action: parent ? "grouped_under_parent" : "created",
    incident: patchedIncidents.find((i) => i.id === created.id),
    parent,
    alert: { ...alertRecord, incidentId: created.id },
    stewardTask,
  };
}

/**
 * Simulated Inbound Email Intake (Phase 6)
 * Strips HTML to plain text, ignores auto-replies, rate-limits per sender,
 * threads by messageId or [INC-xxxxxx], creates guest requester for unknown sender.
 */
export async function simulateInboundEmail(rawEmail = {}) {
  const store = useIncidentStore.getState();
  const nowMs = Date.now();
  const senderEmail = String(rawEmail.from || "").trim().toLowerCase();
  const subject = String(rawEmail.subject || "Inbound email").trim();
  const safeBody = htmlToPlainText(rawEmail.bodyHtml || rawEmail.body || "");
  const messageId = String(rawEmail.messageId || `msg-${nowMs}@mail.local`).trim();
  const inReplyTo = String(rawEmail.inReplyTo || "").trim();

  if (isAutoReplyEmail({ subject, headers: rawEmail.headers })) {
    return { action: "ignored_auto_reply", senderEmail, subject };
  }

  const rate = checkSenderRateLimit(store.emailRateLog, senderEmail, nowMs);
  if (!rate.allowed) {
    return { action: "rate_limited", senderEmail, count: rate.count };
  }
  store.setEmailRateLog?.({
    ...(store.emailRateLog || {}),
    [senderEmail]: rate.timestamps,
  });

  // Known user lookup or guest requester
  const knownCaller = USERS.find(
    (u) => String(u.email || "").toLowerCase() === senderEmail
  );

  // Match thread by inReplyTo message ID first, then [INC-xxxxxx] in subject/body
  const byMessageId = inReplyTo
    ? store.incidents.find(
        (inc) =>
          !["Closed", "Cancelled"].includes(inc.state) &&
          (inc.emailMessageIds || []).includes(inReplyTo)
      )
    : null;

  const incNumber = extractIncidentNumberFromText(`${subject} ${safeBody}`);
  const byNumber = !byMessageId && incNumber
    ? store.incidents.find((inc) => inc.id === incNumber && !["Closed", "Cancelled"].includes(inc.state))
    : null;

  const matchedIncident = byMessageId || byNumber;
  if (matchedIncident) {
    // Phase 7 Fix A: Only caller, affected user, or agent may modify the incident via email
    if (!isEmailSenderAuthorized(matchedIncident, knownCaller)) {
      const review = {
        id: `emr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        incidentId: matchedIncident.id,
        from: senderEmail,
        subject,
        body: safeBody,
        receivedAt: new Date(nowMs).toISOString(),
        status: "Pending agent review",
        reason: "Unauthorized sender (not caller, affected user, or agent)",
      };
      store.addPendingEmailReview?.(review);
      return {
        action: "queued_for_review",
        incident: matchedIncident,
        review,
        plainTextBody: safeBody,
      };
    }

    const updated = await addJournalEntry(matchedIncident.id, {
      type: "comment",
      body: safeBody || "(empty reply)",
      isCallerSimulation: true,
    });
    const latest = useIncidentStore.getState();
    latest.setIncidents(
      latest.incidents.map((inc) =>
        inc.id === matchedIncident.id
          ? {
              ...inc,
              emailMessageIds: Array.from(new Set([...(inc.emailMessageIds || []), messageId])),
            }
          : inc
      )
    );
    return {
      action: byMessageId ? "threaded_by_message_id" : "threaded_by_number",
      incident: updated,
      plainTextBody: safeBody,
    };
  }

  const callerId = knownCaller ? knownCaller.id : "usr-guest";

  const created = await createIncident({
    system: true,
    callerId,
    channel: "Email",
    shortDescription: subject.slice(0, SHORT_DESC_MAX_LENGTH),
    description: knownCaller
      ? safeBody
      : `[Guest sender: ${senderEmail || "unknown"}]\n\n${safeBody}`,
    businessServiceId: rawEmail.businessServiceId || "svc-mail",
    category: "Software",
    subcategory: "Email",
    impact: 2,
    urgency: 2,
  });

  const latest = useIncidentStore.getState();
  latest.setIncidents(
    latest.incidents.map((inc) =>
      inc.id === created.id
        ? { ...inc, emailMessageIds: [messageId] }
        : inc
    )
  );

  return {
    action: knownCaller ? "created" : "created_guest",
    incident: latest.incidents.find((i) => i.id === created.id) || created,
    plainTextBody: safeBody,
    guestSender: knownCaller ? null : senderEmail,
  };
}

/**
 * Phase 7 Fix C: Auto-close Resolved incidents once configured autoCloseDays has elapsed.
 */
export async function checkAndAutoCloseResolved(nowMs = Date.now()) {
  const store = useIncidentStore.getState();
  const autoCloseDays = store.settings?.autoCloseDays || 3;
  const due = store.incidents.filter((inc) =>
    shouldAutoCloseResolved(inc, nowMs, autoCloseDays)
  );
  let closedCount = 0;
  for (const inc of due) {
    try {
      await transitionIncident(inc.id, "Closed", {
        system: true,
        reason: `Auto-closed after ${autoCloseDays} day(s) in Resolved state.`,
      });
      closedCount++;
    } catch {
      // skip if blocked by guard (e.g. Major without PIR)
    }
  }
  return closedCount;
}

/**
 * Auto-resume On Hold incidents whose `onHoldUntil` resume time has elapsed.
 */
export async function checkAndResumeOnHold(nowMs = Date.now()) {
  const store = useIncidentStore.getState();
  const due = store.incidents.filter((inc) => {
    if (inc.state !== "On Hold" || !inc.onHoldUntil) return false;
    const resumeMs = new Date(inc.onHoldUntil).getTime();
    return Number.isFinite(resumeMs) && nowMs >= resumeMs;
  });
  let resumedCount = 0;
  for (const inc of due) {
    try {
      await transitionIncident(inc.id, "In Progress", {
        system: true,
        reason: "Auto-resumed because scheduled On Hold resume time elapsed.",
      });
      resumedCount++;
    } catch {
      // ignore if blocked
    }
  }
  return resumedCount;
}

/**
 * Phase 7: Add a typed module link (no duplicates, no self-links, audited).
 */
export async function addModuleLink(id, payload = {}) {
  const store = useIncidentStore.getState();
  const { incidents, currentUserId, currentRole } = store;
  if (!hasPermission(currentRole, "incident:update")) {
    const err = new Error(`Role "${currentRole}" cannot edit module links.`);
    err.code = "FORBIDDEN";
    throw err;
  }
  const target = incidents.find((i) => i.id === id);
  const res = validateAndAddModuleLink(target, { ...payload, createdById: currentUserId });
  if (!res.ok) {
    const err = new Error(res.error);
    err.code = res.code;
    throw err;
  }

  const nowIso = new Date().toISOString();
  let updated = null;
  store.setIncidents(
    incidents.map((inc) => {
      if (inc.id !== id) return inc;
      updated = {
        ...inc,
        moduleLinks: res.links,
        version: (inc.version || 1) + 1,
        updatedAt: nowIso,
        audit: [
          {
            id: `a-${Date.now()}-lnk-add`,
            at: nowIso,
            actorId: currentUserId,
            field: "moduleLinks",
            oldValue: "—",
            newValue: `Added ${res.link.type} → ${res.link.targetId}`,
            source: "ui",
          },
          ...(inc.audit || []),
        ],
      };
      return updated;
    })
  );
  return { incident: updated, link: res.link };
}

/**
 * Phase 7: Remove a typed module link (audited).
 */
export async function removeModuleLink(id, linkId) {
  const store = useIncidentStore.getState();
  const { incidents, currentUserId, currentRole } = store;
  if (!hasPermission(currentRole, "incident:update")) {
    const err = new Error(`Role "${currentRole}" cannot remove module links.`);
    err.code = "FORBIDDEN";
    throw err;
  }
  const target = incidents.find((i) => i.id === id);
  if (!target) throw new Error("Incident not found");
  const res = removeModuleLinkFromList(target.moduleLinks, linkId);
  if (!res.ok) return target;

  const nowIso = new Date().toISOString();
  let updated = null;
  store.setIncidents(
    incidents.map((inc) => {
      if (inc.id !== id) return inc;
      updated = {
        ...inc,
        moduleLinks: res.links,
        version: (inc.version || 1) + 1,
        updatedAt: nowIso,
        audit: [
          {
            id: `a-${Date.now()}-lnk-rm`,
            at: nowIso,
            actorId: currentUserId,
            field: "moduleLinks",
            oldValue: `${res.removed.type} → ${res.removed.targetId}`,
            newValue: "Removed",
            source: "ui",
          },
          ...(inc.audit || []),
        ],
      };
      return updated;
    })
  );
  return updated;
}

/**
 * Phase 7: Submit mock post-close CSAT survey.
 */
export async function submitIncidentSurvey(id, { rating, comment = "" }) {
  const store = useIncidentStore.getState();
  const nowIso = new Date().toISOString();
  const numRating = Math.min(5, Math.max(1, Number(rating || 0)));
  const survey = {
    rating: numRating,
    comment: String(comment || "").trim().slice(0, 500),
    submittedAt: nowIso,
  };
  let updated = null;
  store.setIncidents(
    store.incidents.map((inc) => {
      if (inc.id !== id) return inc;
      updated = {
        ...inc,
        survey,
        updatedAt: nowIso,
        audit: [
          {
            id: `a-${Date.now()}-survey`,
            at: nowIso,
            actorId: store.currentUserId,
            field: "survey",
            oldValue: "—",
            newValue: `${numRating}/5 stars`,
            source: "ui",
          },
          ...(inc.audit || []),
        ],
      };
      return updated;
    })
  );
  return updated;
}

/**
 * Phase 7: Simulate a failed change and open an incident linked with `caused_by_change`.
 */
export async function createIncidentFromFailedChange({ changeId, title, ciId = null, businessServiceId = "svc-banking" }) {
  const created = await createIncident({
    system: true,
    callerId: "usr-system",
    channel: "API",
    shortDescription: `Failed change ${changeId}: ${title}`.slice(0, SHORT_DESC_MAX_LENGTH),
    description: `Automatically created after change ${changeId} failed implementation.`,
    category: "Software",
    subcategory: "API / Microservice",
    businessServiceId,
    ciId,
    impact: 2,
    urgency: 1,
  });
  await addModuleLink(created.id, {
    type: "caused_by_change",
    targetId: changeId,
    label: title || changeId,
  });
  return useIncidentStore.getState().incidents.find((i) => i.id === created.id) || created;
}

/**
 * Append-only system audit event helper (CSV export, etc.).
 */
export function recordAuditEvent(payload = {}) {
  const store = useIncidentStore.getState();
  store.appendSystemAudit?.(payload);
}

/**
 * Central read-only Audit Log query (enforces `audit:view` in the service layer).
 */
export function listAuditEntries(filters = {}, nowMs = Date.now()) {
  const store = useIncidentStore.getState();
  if (!hasPermission(store.currentRole, "audit:view")) {
    const err = new Error(`Role "${store.currentRole}" does not have permission to view the Audit Log.`);
    err.code = "FORBIDDEN";
    throw err;
  }
  const unified = collectUnifiedAuditEntries({
    incidents: store.incidents,
    systemAudit: store.systemAudit,
    userMap: USER_MAP,
  });
  const filtered = filterAuditEntries(unified, filters, nowMs);
  const summary = computeAuditSummary(filtered, nowMs);
  return {
    items: filtered,
    summary,
    totalSystemEntries: (store.systemAudit || []).length,
  };
}

/**
 * Read-only reference data getters (so components never import from `@/data` directly).
 */
export function getServiceMap() {
  return SERVICE_MAP;
}
export function getBusinessServices() {
  return BUSINESS_SERVICES;
}
export function getCategoryTree() {
  return CATEGORY_TREE;
}
export function getChannels() {
  return CHANNELS;
}
export function getIncidentTypes() {
  return INCIDENT_TYPES;
}
export function getResolutionCodes() {
  return RESOLUTION_CODES;
}
export function getOnHoldReasons() {
  return ON_HOLD_REASONS;
}
export function getKnowledgeArticles() {
  return KNOWLEDGE_ARTICLES;
}
export function getCannedResponses() {
  return CANNED_RESPONSES;
}
export function getMonitoringAlerts() {
  return MONITORING_ALERTS;
}
export function getGroupMap() {
  return GROUP_MAP;
}
export function getGroups() {
  return GROUPS;
}
export function getUsers() {
  return USERS;
}
export function getUserMap() {
  return USER_MAP;
}
export function getCis() {
  return readCmdbSnapshot().cis;
}
export function getCiMap() {
  return readCmdbSnapshot().ciMap;
}
export function getEventRules() {
  return EVENT_RULES;
}
