import { matchIncidentIntent } from "./intentMatcher";
import { computeSlaStatus } from "@/lib/rules/slaEngine";
import { calcPriority } from "@/lib/rules/calcPriority";
import { isRequesterRole } from "@/lib/rules/rbacRules";
import { USER_MAP, USERS } from "@/data/users";
import { SERVICE_MAP } from "@/data/services";
import { GROUP_MAP } from "@/data/groups";
import { CI_MAP } from "@/data/cis";

const OPEN_STATES = (i) => !["Resolved", "Closed", "Cancelled"].includes(i.state);

export function previewReasoningSteps(prompt = "") {
  const { intent } = matchIncidentIntent(prompt);
  if (intent === "sla_breach" || intent === "sla_summary") {
    return [
      "Scanning active Resolution SLA clocks",
      "Applying business calendar & On-Hold pauses",
      "Building role-filtered summary",
    ];
  }
  if (["assign_responder", "escalate_priority", "acknowledge_incident", "create_postmortem"].includes(intent)) {
    return [
      "Checking target incident state & permissions",
      "Computing Before → After preview",
      "Preparing proposal for explicit confirmation",
    ];
  }
  return [
    "Querying live ZenOps incident store",
    "Applying tenant & RBAC visibility filter",
    "Composing grounded response",
  ];
}

function buildPriorityBarCard(openIncidents) {
  const bars = [1, 2, 3, 4].map((p) => ({
    label: `P${p}`,
    priority: p,
    count: openIncidents.filter((i) => i.priority === p).length,
  }));
  return {
    kind: "priority_bar",
    title: "Open Incidents by Priority",
    totalOpen: openIncidents.length,
    bars,
    href: "/incidents",
  };
}

function buildSlaRingCard(incidents, businessCalendar, nowMs) {
  const total = incidents.length;
  let breached = 0;
  let atRisk = 0;
  let paused = 0;
  let onTrack = 0;

  incidents.forEach((i) => {
    const info = computeSlaStatus(i.slaResolution, nowMs, businessCalendar);
    if (info.status === "paused") paused += 1;
    else if (info.isBreached) breached += 1;
    else if (info.isAtRisk) atRisk += 1;
    else onTrack += 1;
  });

  const compliant = total - breached;
  const compliancePct = total > 0 ? Math.round((compliant / total) * 100) : 100;

  return {
    kind: "sla_ring",
    title: "Resolution SLA Compliance",
    compliancePct,
    totalItems: total,
    onTrackCount: onTrack,
    atRiskCount: atRisk,
    pausedCount: paused,
    breachedCount: breached,
    href: "/incidents/sla",
  };
}

/**
 * Grounded Incident Copilot engine.
 * Reads ONLY from the role-filtered `incidents` array passed in by CopilotProvider.
 * Never invents IDs, people, or counts. Requesters never receive action proposal cards.
 */
export function respond({
  prompt = "",
  incidents = [],
  context = {},
  currentRole = "Service Desk Agent",
  currentUserId = "usr-04",
  businessCalendar,
  priorityMatrix,
  nowMs = Date.now(),
} = {}) {
  const trimmed = String(prompt || "").trim();
  if (trimmed === "__simulate_error__") {
    return {
      error: true,
      text: "Simulated Copilot error: could not reach the assistant pipeline. Click Retry to run again.",
      reasoning: ["Invoking assistant pipeline", "Error encountered"],
      cards: [],
      sources: [],
      followUps: [],
    };
  }

  const isRequester = isRequesterRole(currentRole);
  const { intent, incidentId } = matchIncidentIntent(trimmed);
  const reasoning = previewReasoningSteps(trimmed);

  // Active entity: explicit ID in prompt > drag-to-ask petEntity > page context entity
  const petEntity = context?.petEntity || null;
  const activeEntity = petEntity || context?.entity || null;
  const targetCi =
    !isRequester && !incidentId && activeEntity?.type === "ci"
      ? CI_MAP[activeEntity.id] || null
      : null;

  const scopedIncidents = targetCi
    ? incidents.filter((i) => i.ciId === targetCi.id)
    : incidents;
  const open = scopedIncidents.filter(OPEN_STATES);

  const targetId =
    incidentId ||
    (activeEntity?.type !== "ci" ? activeEntity?.id || null : null);
  const targetInc = targetId ? incidents.find((i) => i.id === targetId) || null : null;

  // ACTION: create_postmortem (ONLY when isMajor is already true; NEVER promotes)
  if (intent === "create_postmortem") {
    if (!targetInc) {
      return {
        text: "Open a Major Incident (`/incidents/major/[id]`) or specify its incident ID (e.g. `INC-000100`) to create a Post-Incident Review.",
        reasoning,
        cards: [],
        sources: [],
        followUps: ["Show active major incidents"],
      };
    }
    if (!targetInc.isMajor) {
      return {
        text: `**${targetInc.id}** is not a Major Incident, so a postmortem cannot be created here. Copilot does **not** promote incidents automatically — only Major Incidents (\`isMajor: true\`) qualify for a PIR.`,
        reasoning,
        cards: [{ kind: "incident", incidentId: targetInc.id }],
        sources: [{ label: targetInc.id, href: `/incidents/${targetInc.id}` }],
        followUps: ["Show active major incidents", "Summarize this incident"],
      };
    }
    if (isRequester) {
      return {
        text: "Requesters cannot create Post-Incident Reviews.",
        reasoning,
        cards: [{ kind: "incident", incidentId: targetInc.id }],
        sources: [{ label: targetInc.id, href: `/incidents/${targetInc.id}` }],
        followUps: ["Summarize this incident"],
      };
    }
    const newPirId = targetInc.pirId || `PIR-${targetInc.id.replace("INC-", "")}`;
    return {
      text: `Ready to link Post-Incident Review **${newPirId}** to Major Incident **${targetInc.id}**. Click **Apply** to confirm.`,
      reasoning,
      cards: [
        {
          kind: "action",
          proposalId: `prop-pir-${targetInc.id}-${Date.now()}`,
          actionKind: "create_postmortem",
          title: `Create Postmortem for ${targetInc.id}`,
          description: "Links a Post-Incident Review record to this active Major Incident.",
          targetId: targetInc.id,
          fieldLabel: "PIR ID",
          beforeValue: targetInc.pirId || "None",
          afterValue: newPirId,
          status: "pending",
          payload: { pirId: newPirId },
        },
      ],
      sources: [{ label: targetInc.id, href: `/incidents/major/${targetInc.id}` }],
      followUps: ["Show active major incidents", "Show SLA compliance summary"],
    };
  }

  // ACTION: assign_responder
  if (intent === "assign_responder") {
    const inc = targetInc || open.find((i) => !i.assignedToId);
    if (!inc) {
      return {
        text: "There are no unassigned open incidents in your visible scope.",
        reasoning,
        cards: [],
        sources: [],
        followUps: ["Show open P1 critical incidents", "Show SLA compliance summary"],
      };
    }
    if (isRequester) {
      return {
        text: "Requesters cannot assign responders to incidents.",
        reasoning,
        cards: [{ kind: "incident", incidentId: inc.id }],
        sources: [{ label: inc.id, href: `/incidents/${inc.id}` }],
        followUps: ["Summarize this incident"],
      };
    }
    const groupMembers = USERS.filter(
      (u) => !u.isSystem && u.groupIds?.includes(inc.assignmentGroupId)
    );
    const candidate =
      groupMembers.find((u) => u.id !== inc.assignedToId) ||
      USER_MAP[currentUserId] ||
      USERS.find((u) => !u.isSystem);
    const prevName = inc.assignedToId ? USER_MAP[inc.assignedToId]?.name || inc.assignedToId : "Unassigned";

    return {
      text: `Proposing assigning **${inc.id}** (${GROUP_MAP[inc.assignmentGroupId]?.name || "Support"}) to **${candidate?.name || "Responder"}**.`,
      reasoning,
      cards: [
        {
          kind: "action",
          proposalId: `prop-assign-${inc.id}-${Date.now()}`,
          actionKind: "assign_responder",
          title: `Assign Responder · ${inc.id}`,
          description: "Updates assignee through incident-service with audit trail and Undo.",
          targetId: inc.id,
          fieldLabel: "Assignee",
          beforeValue: prevName,
          afterValue: candidate?.name || candidate?.id,
          status: "pending",
          payload: {
            assignedToId: candidate?.id,
            prevAssignedToId: inc.assignedToId || null,
            nextState: inc.state === "New" ? "Assigned" : inc.state,
            prevState: inc.state,
          },
        },
      ],
      sources: [{ label: inc.id, href: `/incidents/${inc.id}` }],
      followUps: ["Acknowledge this incident", "Show unassigned incidents"],
    };
  }

  // ACTION: escalate_priority (derived strictly via Impact & Urgency!)
  if (intent === "escalate_priority") {
    const inc = targetInc || open.find((i) => i.priority > 1);
    if (!inc) {
      return {
        text: "Specify an incident ID (or open an incident) to escalate its priority.",
        reasoning,
        cards: [],
        sources: [],
        followUps: ["Show open P1 critical incidents"],
      };
    }
    if (isRequester) {
      return {
        text: "Requesters cannot escalate incident priority.",
        reasoning,
        cards: [{ kind: "incident", incidentId: inc.id }],
        sources: [{ label: inc.id, href: `/incidents/${inc.id}` }],
        followUps: ["Summarize this incident"],
      };
    }
    if (inc.priority <= 1) {
      return {
        text: `**${inc.id}** is already at the highest priority (**P1 Critical**).`,
        reasoning,
        cards: [{ kind: "incident", incidentId: inc.id }],
        sources: [{ label: inc.id, href: `/incidents/${inc.id}` }],
        followUps: ["Show SLA compliance summary", "Which SLAs are breaching soon?"],
      };
    }
    const prevImpact = Number(inc.impact || 2);
    const prevUrgency = Number(inc.urgency || 2);
    // Reduce urgency first (or impact if urgency is already 1) so priority escalates through the matrix
    const nextUrgency = prevUrgency > 1 ? prevUrgency - 1 : 1;
    const nextImpact = prevUrgency > 1 ? prevImpact : Math.max(1, prevImpact - 1);
    const nextPriority = calcPriority(nextImpact, nextUrgency, priorityMatrix);

    return {
      text: `Proposing escalating **${inc.id}** via Impact × Urgency (**P${inc.priority} → P${nextPriority}**). SLA clocks will recalculate automatically.`,
      reasoning,
      cards: [
        {
          kind: "action",
          proposalId: `prop-esc-${inc.id}-${Date.now()}`,
          actionKind: "escalate_priority",
          title: `Escalate Priority · ${inc.id}`,
          description: `Adjusts Impact (${prevImpact}→${nextImpact}) & Urgency (${prevUrgency}→${nextUrgency}).`,
          targetId: inc.id,
          fieldLabel: "Priority (Impact × Urgency)",
          beforeValue: `P${inc.priority} (I${prevImpact}/U${prevUrgency})`,
          afterValue: `P${nextPriority} (I${nextImpact}/U${nextUrgency})`,
          status: "pending",
          payload: {
            impact: nextImpact,
            urgency: nextUrgency,
            priority: nextPriority,
            prevImpact,
            prevUrgency,
            prevPriority: inc.priority,
          },
        },
      ],
      sources: [{ label: inc.id, href: `/incidents/${inc.id}` }],
      followUps: ["Assign a responder to this incident", "Show open P1 critical incidents"],
    };
  }

  // ACTION: acknowledge_incident
  if (intent === "acknowledge_incident") {
    const inc = targetInc || open.find((i) => i.state === "New" || i.state === "Assigned");
    if (!inc) {
      return {
        text: "All visible open incidents are already in progress or resolved.",
        reasoning,
        cards: [],
        sources: [],
        followUps: ["Show SLA compliance summary"],
      };
    }
    if (isRequester) {
      return {
        text: "Requesters cannot acknowledge incidents.",
        reasoning,
        cards: [{ kind: "incident", incidentId: inc.id }],
        sources: [{ label: inc.id, href: `/incidents/${inc.id}` }],
        followUps: ["Summarize this incident"],
      };
    }
    const me = USER_MAP[currentUserId]?.name || currentUserId;
    return {
      text: `Ready to acknowledge **${inc.id}** and move it to **In Progress** (stops First Response SLA clock).`,
      reasoning,
      cards: [
        {
          kind: "action",
          proposalId: `prop-ack-${inc.id}-${Date.now()}`,
          actionKind: "acknowledge_incident",
          title: `Acknowledge ${inc.id}`,
          description: `Assigns to ${me} and moves state to In Progress.`,
          targetId: inc.id,
          fieldLabel: "State",
          beforeValue: inc.state,
          afterValue: "In Progress",
          status: "pending",
          payload: {
            assignedToId: inc.assignedToId || currentUserId,
            prevAssignedToId: inc.assignedToId || null,
            prevState: inc.state,
          },
        },
      ],
      sources: [{ label: inc.id, href: `/incidents/${inc.id}` }],
      followUps: ["Escalate priority for this incident", "Which SLAs are breaching soon?"],
    };
  }

  // QUERIES (scoped to dragged CI when petEntity.type === "ci")
  if (intent === "sla_summary") {
    const ring = buildSlaRingCard(scopedIncidents, businessCalendar, nowMs);
    const scopeLabel = targetCi ? `linked to **${targetCi.name}**` : "visible";
    return {
      text: `Resolution SLA compliance is **${ring.compliancePct}%** across **${ring.totalItems}** ${scopeLabel} incident${ring.totalItems === 1 ? "" : "s"} (${ring.breachedCount} breached, ${ring.atRiskCount} at risk, ${ring.pausedCount} paused).`,
      reasoning,
      cards: [ring],
      sources: [{ label: targetCi ? targetCi.name : "SLA Monitor", href: targetCi ? `/incidents?ci=${targetCi.id}` : "/incidents/sla" }],
      followUps: ["Which SLAs are breaching soon?", "Show incidents by priority", "Show open P1 critical incidents"],
    };
  }

  if (intent === "sla_breach") {
    const list = open
      .map((i) => ({ inc: i, info: computeSlaStatus(i.slaResolution, nowMs, businessCalendar) }))
      .filter((x) => x.info.isBreached || (x.info.status !== "paused" && x.info.remainingMs <= 30 * 60_000))
      .sort((a, b) => a.info.remainingMs - b.info.remainingMs)
      .slice(0, 3);
    if (!list.length) {
      return {
        text: targetCi
          ? `No open incidents linked to **${targetCi.name}** are currently breached or breaching within 30 minutes.`
          : "No open incidents are currently breached or breaching within 30 minutes.",
        reasoning,
        cards: [buildSlaRingCard(scopedIncidents, businessCalendar, nowMs)],
        sources: [{ label: targetCi ? targetCi.name : "SLA Monitor", href: targetCi ? `/incidents?ci=${targetCi.id}` : "/incidents/sla" }],
        followUps: ["Show open P1 critical incidents", "Show unassigned incidents"],
      };
    }
    return {
      text: `Found **${list.length}** urgent SLA incident${list.length === 1 ? "" : "s"}${targetCi ? ` on **${targetCi.name}**` : ""} breaching within 30m or overdue:`,
      reasoning,
      cards: list.map(({ inc }) => ({ kind: "incident", incidentId: inc.id })),
      sources: list.map(({ inc }) => ({ label: inc.id, href: `/incidents/${inc.id}` })),
      followUps: ["Show SLA compliance summary", "Show open P1 critical incidents"],
    };
  }

  if (intent === "priority_chart") {
    const card = buildPriorityBarCard(open);
    return {
      text: `There are **${card.totalOpen}** open incident${card.totalOpen === 1 ? "" : "s"} across priorities P1–P4:`,
      reasoning,
      cards: [card],
      sources: [{ label: "Incident Queue", href: "/incidents" }],
      followUps: ["Show open P1 critical incidents", "Show SLA compliance summary"],
    };
  }

  if (intent === "open_p1") {
    const p1s = open.filter((i) => i.priority === 1 || i.isMajor).slice(0, 3);
    if (!p1s.length) {
      return {
        text: "There are currently **0** open P1 or Major incidents in your visible scope.",
        reasoning,
        cards: [buildPriorityBarCard(open)],
        sources: [{ label: "Incident Queue", href: "/incidents" }],
        followUps: ["Show SLA compliance summary", "Show unassigned incidents"],
      };
    }
    return {
      text: `Found **${p1s.length}** active P1 / Major incident${p1s.length === 1 ? "" : "s"}:`,
      reasoning,
      cards: p1s.map((i) => ({ kind: "incident", incidentId: i.id })),
      sources: p1s.map((i) => ({ label: i.id, href: `/incidents/${i.id}` })),
      followUps: ["Which SLAs are breaching soon?", "Show SLA compliance summary"],
    };
  }

  if (intent === "unassigned") {
    const list = open.filter((i) => !i.assignedToId).slice(0, 3);
    if (!list.length) {
      return {
        text: "All visible open incidents currently have an assigned responder.",
        reasoning,
        cards: [],
        sources: [{ label: "Incident Queue", href: "/incidents" }],
        followUps: ["Show open P1 critical incidents", "Show SLA compliance summary"],
      };
    }
    return {
      text: `Showing **${list.length}** unassigned open incident${list.length === 1 ? "" : "s"}:`,
      reasoning,
      cards: list.map((i) => ({ kind: "incident", incidentId: i.id })),
      sources: list.map((i) => ({ label: i.id, href: `/incidents/${i.id}` })),
      followUps: ["Assign a responder to this incident", "Show incidents by priority"],
    };
  }

  if (intent === "summarize_current" && targetInc) {
    const svc = SERVICE_MAP[targetInc.businessServiceId]?.name || "—";
    const assignee = targetInc.assignedToId ? USER_MAP[targetInc.assignedToId]?.name || targetInc.assignedToId : "Unassigned";
    const info = computeSlaStatus(targetInc.slaResolution, nowMs, businessCalendar);
    return {
      text: `**${targetInc.id}** is a **P${targetInc.priority}** incident in **${targetInc.state}** affecting **${svc}** (assigned to **${assignee}**). Resolution SLA: **${info.formattedRemaining}**.`,
      reasoning,
      cards: [{ kind: "incident", incidentId: targetInc.id }],
      sources: [{ label: targetInc.id, href: `/incidents/${targetInc.id}` }],
      followUps: isRequester
        ? ["Show SLA compliance summary"]
        : ["Acknowledge this incident", "Escalate priority for this incident", "Assign a responder to this incident"],
    };
  }

  // CI summary when a CI is pinned via drag-to-ask
  if (targetCi && (intent === "summarize_current" || petEntity?.type === "ci")) {
    const groupName = GROUP_MAP[targetCi.supportGroupId]?.name || "Unassigned group";
    const svcName = SERVICE_MAP[targetCi.businessServiceId]?.name || "—";
    return {
      text: `**${targetCi.name}** (${targetCi.class || "CI"}) is in **${targetCi.location || "Unassigned location"}** · Environment: **${targetCi.environment || "Unspecified"}** · Trust: **${targetCi.trustScore ?? "—"}%** · Support: **${groupName}** (${svcName}). Linked incidents: **${open.length} open** of **${scopedIncidents.length} total**.`,
      reasoning,
      cards: open.slice(0, 3).map((i) => ({ kind: "incident", incidentId: i.id })),
      sources: [{ label: targetCi.name, href: `/incidents?ci=${targetCi.id}` }],
      followUps: [
        "Show SLA compliance summary",
        "Which SLAs are breaching soon?",
        "Show open P1 critical incidents",
        "Show incidents by priority",
      ],
    };
  }

  // If user dragged an incident onto the robot and asked a freeform question, ground the reply on that incident
  if (petEntity?.type === "incident" && targetInc) {
    const svc = SERVICE_MAP[targetInc.businessServiceId]?.name || "—";
    const assignee = targetInc.assignedToId ? USER_MAP[targetInc.assignedToId]?.name || targetInc.assignedToId : "Unassigned";
    const info = computeSlaStatus(targetInc.slaResolution, nowMs, businessCalendar);
    return {
      text: `**${targetInc.id}** — ${targetInc.shortDescription}\n\nPriority **P${targetInc.priority}** · State **${targetInc.state}** · Service **${svc}** · Assignee **${assignee}** · Resolution SLA **${info.formattedRemaining}**.`,
      reasoning,
      cards: [{ kind: "incident", incidentId: targetInc.id }],
      sources: [{ label: targetInc.id, href: `/incidents/${targetInc.id}` }],
      followUps: isRequester
        ? ["Show SLA compliance summary"]
        : ["Acknowledge this incident", "Escalate priority for this incident", "Assign a responder to this incident"],
    };
  }

  return {
    text: `I couldn't match that to an incident action. Did you mean one of these?`,
    reasoning,
    cards: [],
    sources: [],
    followUps: [
      "Show open P1 critical incidents",
      "Which SLAs are breaching soon?",
      "Show unassigned incidents",
      "Show SLA compliance summary",
    ],
  };
}
