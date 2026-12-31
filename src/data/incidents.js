import { calcPriority } from "@/lib/rules/calcPriority";
import { mapLegacyCiId } from "@/lib/cmdb/cmdbBridge";
import { CIS } from "./cis";
import { GROUPS } from "./groups";
import { BUSINESS_SERVICES, CATEGORY_TREE, CHANNELS, INCIDENT_TYPES, ON_HOLD_REASONS, RESOLUTION_CODES } from "./services";
import { USERS } from "./users";

const minsAgo = (m, base = Date.now()) => new Date(base - m * 60_000).toISOString();
const minsFromNow = (m, base = Date.now()) => new Date(base + m * 60_000).toISOString();

const SAMPLE_DESCRIPTIONS = [
  { short: "Outlook desktop freezing when opening shared finance mailbox", cat: "Software", sub: "Email", svc: "svc-mail", ci: "ci-exchange-01", grp: "grp-win" },
  { short: "SAP S/4HANA invoice posting throwing RFC timeout error", cat: "Software", sub: "ERP / SAP", svc: "svc-sap", ci: "ci-sap-prd", grp: "grp-app" },
  { short: "Bengaluru 4th floor Wi-Fi 802.1X authentication failing", cat: "Network", sub: "Wi-Fi", svc: "svc-wifi", ci: "ci-wifi-ctrl", grp: "grp-net" },
  { short: "Okta MFA push notifications delayed by 3+ minutes", cat: "Security", sub: "SSO / MFA", svc: "svc-okta", ci: "ci-okta", grp: "grp-sec" },
  { short: "Core Banking IMPS settlement latency spike > 4.2s", cat: "Software", sub: "API / Microservice", svc: "svc-banking", ci: "ci-banking-gw", grp: "grp-app" },
  { short: "Dell Latitude 7440 docking station dual-monitor flicker", cat: "Hardware", sub: "Monitor / Dock", svc: "svc-endpoint", ci: "ci-dell-fleet", grp: "grp-sd" },
  { short: "Payroll TDS calculation batch job stalled at 68%", cat: "Software", sub: "Payroll", svc: "svc-payroll", ci: "ci-payroll-01", grp: "grp-app" },
  { short: "Chennai branch secondary ISP link packet loss at 14%", cat: "Network", sub: "MPLS / ISP", svc: "svc-vpn", ci: "ci-chennai-rtr", grp: "grp-net" },
  { short: "Oracle RAC Node 2 archive log destination 90% full", cat: "Database", sub: "Oracle RAC", svc: "svc-sap", ci: "ci-oracle-rac", grp: "grp-dba" },
  { short: "GlobalProtect VPN client stuck at 'Connecting...' on macOS", cat: "Network", sub: "VPN", svc: "svc-vpn", ci: "ci-vpn-gw", grp: "grp-net" },
  { short: "New joiner laptop BitLocker recovery prompt after BIOS update", cat: "Hardware", sub: "Laptop", svc: "svc-endpoint", ci: "ci-dell-fleet", grp: "grp-sd" },
  { short: "Exchange OWA attachment preview failing for PDF files", cat: "Software", sub: "Email", svc: "svc-mail", ci: "ci-exchange-01", grp: "grp-win" },
];

function padId(n) {
  return `INC-${String(n).padStart(6, "0")}`;
}

/**
 * Build realistic initial incident dataset anchored to `nowMs`.
 * @param {number} [nowMs]
 */
export function generateSeedIncidents(nowMs = Date.now()) {
  const nonSystemUsers = USERS.filter((u) => !u.isSystem);
  const items = [];

  // 1. Generate 1..99 and 109..120 baseline incidents
  const baselineIndices = [
    ...Array.from({ length: 99 }, (_, i) => i + 1),
    ...Array.from({ length: 12 }, (_, i) => i + 109),
  ];

  baselineIndices.forEach((num, idx) => {
    const template = SAMPLE_DESCRIPTIONS[idx % SAMPLE_DESCRIPTIONS.length];
    const caller = nonSystemUsers[(idx * 3) % nonSystemUsers.length];
    const group = GROUPS.find((g) => g.id === template.grp) || GROUPS[0];
    const groupMembers = USERS.filter((u) => u.groupIds.includes(group.id));
    const assignee = idx % 7 === 0 ? null : groupMembers[idx % Math.max(1, groupMembers.length)] || null;

    const impact = ((idx % 3) + 1);
    const urgency = (((idx + 1) % 3) + 1);
    const priority = calcPriority(impact, urgency);

    const stateCycle = [
      "New",
      "Assigned",
      "In Progress",
      "In Progress",
      "On Hold",
      "Resolved",
      "Closed",
      "Closed",
      "Cancelled",
    ];
    let state = stateCycle[idx % stateCycle.length];
    if (!assignee && state === "Assigned") state = "New";

    const isResolvedOrClosed = state === "Resolved" || state === "Closed" || state === "Cancelled";
    const isPaused = state === "On Hold";

    // Distribute open incidents across 0-5, 6-15, 16-30, and >30 days
    const openAgeBuckets = [
      90, 360, 1440, 4320,         // 0-5 days
      8640, 14400, 20160,          // 6-15 days
      24480, 31680, 40320,         // 16-30 days
      46080, 54720,                // >30 days (32d, 38d)
    ];
    const ageMinutes = isResolvedOrClosed
      ? 90 + idx * 145
      : openAgeBuckets[idx % openAgeBuckets.length];
    const openedAt = minsAgo(ageMinutes, nowMs);
    const updatedAt = minsAgo(Math.max(5, Math.floor(ageMinutes / 4)), nowMs);
    const targetResMins = priority === 1 ? 240 : priority === 2 ? 480 : priority === 3 ? 1440 : 2880;
    const targetRespMins = priority === 1 ? 15 : priority === 2 ? 30 : priority === 3 ? 120 : 240;

    // Keep SLA compliance ~85-95% while providing realistic At-risk & Breached items
    let slaStartedAt = minsAgo(Math.min(ageMinutes, Math.floor(targetResMins * 0.45)), nowMs);
    if (!isResolvedOrClosed && !isPaused) {
      if (idx === 2) {
        slaStartedAt = minsAgo(targetResMins - 18, nowMs); // Breaching in 18m
      } else if (idx === 5) {
        slaStartedAt = minsAgo(targetResMins - 80, nowMs); // Breaching in 1h 20m
      } else if (idx === 14) {
        slaStartedAt = minsAgo(targetResMins - 45, nowMs); // Breaching in 45m
      } else if (idx === 9) {
        slaStartedAt = minsAgo(targetResMins + 120, nowMs); // Breached by 2h
      } else if (idx === 17) {
        slaStartedAt = minsAgo(targetResMins + 35, nowMs); // Breached by 35m
      }
    }

    const inc = {
      id: padId(num),
      shortDescription:
        num >= 88 && num <= 99
          ? `VPN unreachable from ${["Chennai", "Bengaluru", "Hyderabad", "Pune"][num % 4]} branch (${caller.department})`
          : `${template.short} (${caller.location})`,
      description: `Reported by ${caller.name} (${caller.department}, ${caller.location}).\n\nObserved issue: ${template.short}. Impacting daily operations.`,
      callerId: caller.id,
      affectedUserId: caller.id,
      channel: CHANNELS[idx % CHANNELS.length],
      incidentType: INCIDENT_TYPES[idx % 2],
      category: template.cat,
      subcategory: template.sub,
      businessServiceId: template.svc,
      serviceOffering: (BUSINESS_SERVICES.find((s) => s.id === template.svc)?.offerings[0]) || "Standard",
      ciId: template.ci,
      impact,
      urgency,
      priority,
      priorityOverridden: false,
      priorityOverrideReason: "",
      state,
      onHoldReason: state === "On Hold" ? ON_HOLD_REASONS[idx % ON_HOLD_REASONS.length] : "",
      onHoldUntil: state === "On Hold" ? minsFromNow(720, nowMs) : null,
      assignmentGroupId: group.id,
      assignedToId: assignee?.id || null,
      escalationLevel: priority === 1 ? "L2" : "L1",
      isMajor: false,
      parentId: num >= 88 && num <= 99 ? "INC-000100" : null,
      childIds: [],
      childCount: 0,
      reopenCount: 0,
      usersAffected: priority === 1 ? 45 : priority === 2 ? 12 : 1,
      openedAt,
      openedById: caller.id,
      updatedAt,
      resolvedAt: state === "Resolved" || state === "Closed" ? minsAgo(Math.max(15, Math.floor(ageMinutes / 5)), nowMs) : null,
      resolvedById: state === "Resolved" || state === "Closed" ? assignee?.id || "usr-05" : null,
      closedAt: state === "Closed" ? minsAgo(10, nowMs) : null,
      autoCloseAt: state === "Resolved" ? minsFromNow(2880, nowMs) : null,
      resolutionCode: state === "Resolved" || state === "Closed" ? RESOLUTION_CODES[idx % 2] : "",
      resolutionNotes:
        state === "Resolved" || state === "Closed"
          ? "Verified service health and confirmed with caller that normal access is restored."
          : "",
      workaround: "",
      problemId: null,
      knownErrorId: null,
      causedByChangeId: null,
      resolvedByChangeId: null,
      alertIds: [],
      knowledgeIds: [],
      tags: [caller.location.split(" ")[0].toLowerCase(), template.cat.toLowerCase()],
      watchListIds: [],
      slaResponse: {
        id: `SLA-RESP-${num}`,
        name: `P${priority} First Response`,
        type: "Response",
        targetMinutes: targetRespMins,
        startedAt: openedAt,
        pausedAt: null,
        pausedTotalMs: 0,
        isPaused: false,
        stoppedAt: state !== "New" ? minsAgo(Math.max(10, ageMinutes - 8), nowMs) : null,
        calendar: "IST 24x7",
      },
      slaResolution: {
        id: `SLA-RES-${num}`,
        name: `P${priority} Resolution${caller.isVip ? " (VIP)" : ""}`,
        type: "Resolution",
        targetMinutes: caller.isVip ? Math.floor(targetResMins * 0.7) : targetResMins,
        startedAt: slaStartedAt,
        pausedAt: isPaused ? minsAgo(30, nowMs) : null,
        pausedTotalMs: isPaused ? 15 * 60_000 : 0,
        isPaused,
        stoppedAt: isResolvedOrClosed ? minsAgo(20, nowMs) : null,
        calendar: priority <= 2 ? "IST 24x7" : "IST Business Hours (08:00-20:00)",
      },
      journal: [
        {
          id: `j-${num}-1`,
          type: "comment",
          authorId: caller.id,
          createdAt: openedAt,
          body: `Logged via ${CHANNELS[idx % CHANNELS.length]}: ${template.short}.`,
        },
        ...(assignee
          ? [
              {
                id: `j-${num}-2`,
                type: "work_note",
                authorId: assignee.id,
                createdAt: updatedAt,
                body: `Triaged and reviewing logs on ${CIS.find((c) => c.id === template.ci)?.name || "affected CI"}.`,
              },
            ]
          : []),
      ],
      audit: [
        {
          id: `a-${num}-1`,
          at: openedAt,
          actorId: caller.id,
          field: "state",
          oldValue: "—",
          newValue: "New",
        },
        ...(assignee
          ? [
              {
                id: `a-${num}-2`,
                at: updatedAt,
                actorId: assignee.id,
                field: "assignedTo",
                oldValue: "Unassigned",
                newValue: assignee.name,
              },
            ]
          : []),
      ],
    };

    items.push(inc);
  });

  // 2. Scenario 1: INC-000100 Major Incident
  items.push({
    id: "INC-000100",
    shortDescription: "Company VPN down — all branches unable to authenticate",
    description:
      "All remote and branch-to-DC GlobalProtect IPsec tunnels dropped at 16:18 IST. Users in Chennai, Bengaluru, Hyderabad, and Pune cannot reach internal ERP, Payroll, or Git.",
    callerId: "usr-08",
    affectedUserId: "usr-08",
    channel: "Monitoring alert",
    incidentType: "Service failure",
    category: "Network",
    subcategory: "VPN",
    businessServiceId: "svc-vpn",
    serviceOffering: "GlobalProtect Remote Access",
    ciId: "ci-vpn-gw",
    impact: 1,
    urgency: 1,
    priority: 1,
    priorityOverridden: false,
    priorityOverrideReason: "",
    state: "In Progress",
    onHoldReason: "",
    onHoldUntil: null,
    assignmentGroupId: "grp-net",
    assignedToId: "usr-08",
    escalationLevel: "Management",
    isMajor: true,
    majorIncidentManagerId: "usr-07",
    warRoomUrl: "https://teams.microsoft.com/l/meetup-join/zenops-mi-100",
    statusPagePublished: true,
    nextUpdateDueAt: minsFromNow(12, nowMs),
    pirId: null,
    majorRoles: {
      commsLeadId: "usr-04",
      techLeadId: "usr-08",
      scribeId: "usr-05",
    },
    stakeholderComms: [
      {
        id: "sc-1",
        template: "Initial",
        sentAt: minsAgo(48, nowMs),
        sentById: "usr-07",
        recipients: "All Employees, Executive Leadership",
        message: "We are investigating a P1 outage affecting Company VPN across all Indian branches. War room is active.",
      },
      {
        id: "sc-2",
        template: "Update",
        sentAt: minsAgo(18, nowMs),
        sentById: "usr-07",
        recipients: "IT Leadership, Branch Heads",
        message: "Root cause narrowed to BGP session flap after PAN-OS 11.1.4 hotfix. Failover tunnel provisioning in progress.",
      },
    ],
    parentId: null,
    childIds: Array.from({ length: 12 }, (_, i) => padId(88 + i)),
    childCount: 199,
    reopenCount: 0,
    usersAffected: 199,
    openedAt: minsAgo(72, nowMs),
    openedById: "usr-system",
    updatedAt: minsAgo(4, nowMs),
    resolvedAt: null,
    resolvedById: null,
    closedAt: null,
    autoCloseAt: null,
    resolutionCode: "",
    resolutionNotes: "",
    workaround: "Branch users on Airtel MPLS direct circuit can access SAP via internal URL `sap-int.zendev.in`.",
    problemId: null,
    knownErrorId: null,
    causedByChangeId: "CHG-000321",
    resolvedByChangeId: null,
    alertIds: ["ALT-90411", "ALT-90410"],
    knowledgeIds: ["KB-001088"],
    tags: ["major-incident", "vpn", "all-branches", "p1"],
    watchListIds: ["usr-01", "usr-02", "usr-04"],
    slaResponse: {
      id: "SLA-RESP-100",
      name: "P1 Major Response",
      type: "Response",
      targetMinutes: 15,
      startedAt: minsAgo(72, nowMs),
      pausedAt: null,
      pausedTotalMs: 0,
      isPaused: false,
      stoppedAt: minsAgo(68, nowMs),
      calendar: "IST 24x7",
    },
    slaResolution: {
      id: "SLA-RES-100",
      name: "P1 Major Resolution",
      type: "Resolution",
      targetMinutes: 240,
      startedAt: minsAgo(72, nowMs),
      pausedAt: null,
      pausedTotalMs: 0,
      isPaused: false,
      stoppedAt: null,
      calendar: "IST 24x7",
    },
    journal: [
      {
        id: "j-100-1",
        type: "work_note",
        authorId: "usr-07",
        createdAt: minsAgo(65, nowMs),
        body: "Promoted to Major Incident. War room opened on Teams. Arjun leading network diagnostics; Karthik handling executive comms.",
      },
      {
        id: "j-100-2",
        type: "comment",
        authorId: "usr-04",
        createdAt: minsAgo(48, nowMs),
        body: "We are aware of an enterprise-wide VPN disruption affecting all branches. Our Network Operations team is actively working on restoration.",
      },
      {
        id: "j-100-3",
        type: "work_note",
        authorId: "usr-08",
        createdAt: minsAgo(15, nowMs),
        body: "Correlated with CHG-000321 (PAN-OS 11.1.4). Rolling back IKEv2 crypto profile on Company-VPN-GW-01.",
      },
    ],
    audit: [
      { id: "a-100-1", at: minsAgo(72, nowMs), actorId: "usr-system", field: "state", oldValue: "—", newValue: "New" },
      { id: "a-100-2", at: minsAgo(68, nowMs), actorId: "usr-07", field: "isMajor", oldValue: "false", newValue: "true" },
      { id: "a-100-3", at: minsAgo(68, nowMs), actorId: "usr-07", field: "state", oldValue: "New", newValue: "In Progress" },
    ],
  });

  // 3. Scenario 2: INC-000101 Datadog-created incident
  items.push({
    id: "INC-000101",
    shortDescription: "Web-Server-PRD-03 CPU > 99% for 5 minutes (Datadog Alert)",
    description:
      "Automated alert from Datadog monitor dd-mon-882410.\nHost: Web-Server-PRD-03 (Bengaluru DC)\nMetric: system.cpu.user = 99.4% (threshold 95%).\nAuto-routed via CI support group.",
    callerId: "usr-system",
    affectedUserId: "usr-system",
    channel: "Monitoring alert",
    incidentType: "Degradation",
    category: "Software",
    subcategory: "API / Microservice",
    businessServiceId: "svc-banking",
    serviceOffering: "IMPS/NEFT Settlement Gateway",
    ciId: "ci-web-prd-03",
    impact: 1,
    urgency: 2,
    priority: 2,
    priorityOverridden: false,
    priorityOverrideReason: "",
    state: "Assigned",
    onHoldReason: "",
    onHoldUntil: null,
    assignmentGroupId: "grp-win",
    assignedToId: "usr-10",
    escalationLevel: "L2",
    isMajor: false,
    parentId: null,
    childIds: [],
    childCount: 0,
    reopenCount: 0,
    usersAffected: 85,
    openedAt: minsAgo(38, nowMs),
    openedById: "usr-system",
    updatedAt: minsAgo(12, nowMs),
    resolvedAt: null,
    resolvedById: null,
    closedAt: null,
    autoCloseAt: null,
    resolutionCode: "",
    resolutionNotes: "",
    workaround: "",
    problemId: null,
    knownErrorId: null,
    causedByChangeId: "CHG-000319",
    resolvedByChangeId: null,
    alertIds: ["ALT-90412"],
    knowledgeIds: ["KB-001103"],
    tags: ["datadog", "cpu", "auto-routed"],
    watchListIds: [],
    slaResponse: {
      id: "SLA-RESP-101",
      name: "P2 First Response",
      type: "Response",
      targetMinutes: 30,
      startedAt: minsAgo(38, nowMs),
      pausedAt: null,
      pausedTotalMs: 0,
      isPaused: false,
      stoppedAt: minsAgo(25, nowMs),
      calendar: "IST 24x7",
    },
    slaResolution: {
      id: "SLA-RES-101",
      name: "P2 Resolution",
      type: "Resolution",
      targetMinutes: 480,
      startedAt: minsAgo(38, nowMs),
      pausedAt: null,
      pausedTotalMs: 0,
      isPaused: false,
      stoppedAt: null,
      calendar: "IST 24x7",
    },
    journal: [
      {
        id: "j-101-1",
        type: "work_note",
        authorId: "usr-system",
        createdAt: minsAgo(38, nowMs),
        body: "Auto-created from Datadog alert ALT-90412. Routed to Windows Ops via CI Web-Server-PRD-03.",
      },
      {
        id: "j-101-2",
        type: "work_note",
        authorId: "usr-10",
        createdAt: minsAgo(12, nowMs),
        body: "Checking w3wp.exe worker threads after CHG-000319 .NET 8.0.11 patch.",
      },
    ],
    audit: [
      { id: "a-101-1", at: minsAgo(38, nowMs), actorId: "usr-system", field: "state", oldValue: "—", newValue: "New" },
      { id: "a-101-2", at: minsAgo(25, nowMs), actorId: "usr-10", field: "state", oldValue: "New", newValue: "Assigned" },
    ],
  });

  // 4. Scenario 3: INC-000102 VIP incident with tightened SLA
  items.push({
    id: "INC-000102",
    shortDescription: "VIP: CEO Outlook calendar sync failing on iPad & Windows laptop",
    description:
      "Vikramaditya Rao (CEO) reports board meeting invites from external partners are not syncing to Exchange mailbox.",
    callerId: "usr-01",
    affectedUserId: "usr-01",
    channel: "Phone",
    incidentType: "Degradation",
    category: "Software",
    subcategory: "Email",
    businessServiceId: "svc-mail",
    serviceOffering: "Exchange Online Hybrid",
    ciId: "ci-exchange-01",
    impact: 2,
    urgency: 1,
    priority: 2,
    priorityOverridden: false,
    priorityOverrideReason: "",
    state: "In Progress",
    onHoldReason: "",
    onHoldUntil: null,
    assignmentGroupId: "grp-win",
    assignedToId: "usr-11",
    escalationLevel: "L2",
    isMajor: false,
    parentId: null,
    childIds: [],
    childCount: 0,
    reopenCount: 0,
    usersAffected: 1,
    openedAt: minsAgo(45, nowMs),
    openedById: "usr-05",
    updatedAt: minsAgo(8, nowMs),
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
    knowledgeIds: [],
    tags: ["vip", "executive", "exchange"],
    watchListIds: ["usr-04"],
    slaResponse: {
      id: "SLA-RESP-102",
      name: "VIP P2 Response",
      type: "Response",
      targetMinutes: 15,
      startedAt: minsAgo(45, nowMs),
      pausedAt: null,
      pausedTotalMs: 0,
      isPaused: false,
      stoppedAt: minsAgo(41, nowMs),
      calendar: "IST 24x7",
    },
    slaResolution: {
      id: "SLA-RES-102",
      name: "VIP P2 Tightened Resolution",
      type: "Resolution",
      targetMinutes: 180,
      startedAt: minsAgo(45, nowMs),
      pausedAt: null,
      pausedTotalMs: 0,
      isPaused: false,
      stoppedAt: null,
      calendar: "IST 24x7",
    },
    journal: [
      {
        id: "j-102-1",
        type: "work_note",
        authorId: "usr-05",
        createdAt: minsAgo(44, nowMs),
        body: "VIP caller flagged. Escalated immediately to Windows Ops L2.",
      },
      {
        id: "j-102-2",
        type: "comment",
        authorId: "usr-11",
        createdAt: minsAgo(8, nowMs),
        body: "Hi Vikramaditya, we are re-initializing your ActiveSync device partnership and verifying calendar permissions now.",
      },
    ],
    audit: [
      { id: "a-102-1", at: minsAgo(45, nowMs), actorId: "usr-05", field: "state", oldValue: "—", newValue: "New" },
      { id: "a-102-2", at: minsAgo(41, nowMs), actorId: "usr-11", field: "state", oldValue: "New", newValue: "In Progress" },
    ],
  });

  // 5. Scenario 4: INC-000103 On Hold – Awaiting vendor (paused SLA)
  items.push({
    id: "INC-000103",
    shortDescription: "Chennai HQ secondary Airtel MPLS circuit experiencing 18% CRC errors",
    description:
      "Carrier circuit #AIR-CHN-99412 showing intermittent packet drops on backup WAN interface.",
    callerId: "usr-09",
    affectedUserId: "usr-09",
    channel: "Monitoring alert",
    incidentType: "Degradation",
    category: "Network",
    subcategory: "MPLS / ISP",
    businessServiceId: "svc-vpn",
    serviceOffering: "Site-to-Site Branch IPsec",
    ciId: "ci-airtel-mpls",
    impact: 2,
    urgency: 2,
    priority: 3,
    priorityOverridden: false,
    priorityOverrideReason: "",
    state: "On Hold",
    onHoldReason: "Awaiting vendor",
    onHoldUntil: minsFromNow(360, nowMs),
    assignmentGroupId: "grp-airtel",
    assignedToId: "usr-20",
    escalationLevel: "Vendor",
    isMajor: false,
    parentId: null,
    childIds: [],
    childCount: 0,
    reopenCount: 0,
    usersAffected: 120,
    openedAt: minsAgo(260, nowMs),
    openedById: "usr-09",
    updatedAt: minsAgo(55, nowMs),
    resolvedAt: null,
    resolvedById: null,
    closedAt: null,
    autoCloseAt: null,
    resolutionCode: "",
    resolutionNotes: "",
    workaround: "Traffic pinned to primary Tata circuit via BGP local-pref.",
    problemId: null,
    knownErrorId: null,
    causedByChangeId: null,
    resolvedByChangeId: null,
    alertIds: [],
    knowledgeIds: [],
    tags: ["vendor", "airtel", "mpls"],
    watchListIds: [],
    slaResponse: {
      id: "SLA-RESP-103",
      name: "P3 First Response",
      type: "Response",
      targetMinutes: 120,
      startedAt: minsAgo(260, nowMs),
      pausedAt: null,
      pausedTotalMs: 0,
      isPaused: false,
      stoppedAt: minsAgo(240, nowMs),
      calendar: "IST Business Hours",
    },
    slaResolution: {
      id: "SLA-RES-103",
      name: "P3 Resolution",
      type: "Resolution",
      targetMinutes: 1440,
      startedAt: minsAgo(260, nowMs),
      pausedAt: minsAgo(55, nowMs),
      pausedTotalMs: 0,
      isPaused: true,
      stoppedAt: null,
      calendar: "IST Business Hours",
    },
    journal: [
      {
        id: "j-103-1",
        type: "work_note",
        authorId: "usr-20",
        createdAt: minsAgo(55, nowMs),
        body: "Airtel NOC ticket #INC-AIR-44102 logged. Field technician dispatched to Guindy POP for fiber OTDR check.",
      },
    ],
    audit: [
      { id: "a-103-1", at: minsAgo(55, nowMs), actorId: "usr-09", field: "state", oldValue: "In Progress", newValue: "On Hold" },
    ],
  });

  // 6. Scenario 5a: INC-000104 Breaching in 9 minutes (live countdown)
  items.push({
    id: "INC-000104",
    shortDescription: "Okta SSO SAML assertion error for Hyderabad Finance team",
    description:
      "Multiple Finance users in Hyderabad receive 'SAML_INVALID_SIGNATURE' when signing into SAP Concur via Okta.",
    callerId: "usr-19",
    affectedUserId: "usr-19",
    channel: "Portal",
    incidentType: "Service failure",
    category: "Security",
    subcategory: "SSO / MFA",
    businessServiceId: "svc-okta",
    serviceOffering: "SAML App Federation",
    ciId: "ci-okta",
    impact: 2,
    urgency: 1,
    priority: 2,
    priorityOverridden: false,
    priorityOverrideReason: "",
    state: "In Progress",
    onHoldReason: "",
    onHoldUntil: null,
    assignmentGroupId: "grp-sec",
    assignedToId: "usr-18",
    escalationLevel: "L2",
    isMajor: false,
    parentId: null,
    childIds: [],
    childCount: 0,
    reopenCount: 0,
    usersAffected: 24,
    openedAt: minsAgo(231, nowMs),
    openedById: "usr-19",
    updatedAt: minsAgo(14, nowMs),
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
    knowledgeIds: [],
    tags: ["breaching-soon", "okta", "saml"],
    watchListIds: [],
    slaResponse: {
      id: "SLA-RESP-104",
      name: "P2 First Response",
      type: "Response",
      targetMinutes: 30,
      startedAt: minsAgo(231, nowMs),
      pausedAt: null,
      pausedTotalMs: 0,
      isPaused: false,
      stoppedAt: minsAgo(215, nowMs),
      calendar: "IST 24x7",
    },
    slaResolution: {
      id: "SLA-RES-104",
      name: "P2 Resolution",
      type: "Resolution",
      targetMinutes: 240, // 240 - 231 = 9 minutes remaining!
      startedAt: minsAgo(231, nowMs),
      pausedAt: null,
      pausedTotalMs: 0,
      isPaused: false,
      stoppedAt: null,
      calendar: "IST 24x7",
    },
    journal: [
      {
        id: "j-104-1",
        type: "work_note",
        authorId: "usr-18",
        createdAt: minsAgo(14, nowMs),
        body: "75% SLA warning triggered. Uploading renewed X.509 signing certificate to Concur SP metadata.",
      },
    ],
    audit: [
      { id: "a-104-1", at: minsAgo(231, nowMs), actorId: "usr-19", field: "state", oldValue: "—", newValue: "New" },
    ],
  });

  // 7. Scenario 5b: INC-000105 Already breached
  items.push({
    id: "INC-000105",
    shortDescription: "Payroll Form-16 PDF export returning 502 Bad Gateway",
    description:
      "Employees in Pune & Bengaluru unable to download Form-16 PDFs from Payroll self-service.",
    callerId: "usr-24",
    affectedUserId: "usr-24",
    channel: "Email",
    incidentType: "Service failure",
    category: "Software",
    subcategory: "Payroll",
    businessServiceId: "svc-payroll",
    serviceOffering: "Payslip Self-Service",
    ciId: "ci-payroll-01",
    impact: 2,
    urgency: 1,
    priority: 2,
    priorityOverridden: false,
    priorityOverrideReason: "",
    state: "In Progress",
    onHoldReason: "",
    onHoldUntil: null,
    assignmentGroupId: "grp-app",
    assignedToId: "usr-15",
    escalationLevel: "L3",
    isMajor: false,
    parentId: null,
    childIds: [],
    childCount: 0,
    reopenCount: 0,
    usersAffected: 310,
    openedAt: minsAgo(264, nowMs),
    openedById: "usr-24",
    updatedAt: minsAgo(19, nowMs),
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
    knowledgeIds: [],
    tags: ["breached", "payroll"],
    watchListIds: [],
    slaResponse: {
      id: "SLA-RESP-105",
      name: "P2 First Response",
      type: "Response",
      targetMinutes: 30,
      startedAt: minsAgo(264, nowMs),
      pausedAt: null,
      pausedTotalMs: 0,
      isPaused: false,
      stoppedAt: minsAgo(240, nowMs),
      calendar: "IST 24x7",
    },
    slaResolution: {
      id: "SLA-RES-105",
      name: "P2 Resolution",
      type: "Resolution",
      targetMinutes: 240, // Breached by 24m
      startedAt: minsAgo(264, nowMs),
      pausedAt: null,
      pausedTotalMs: 0,
      isPaused: false,
      stoppedAt: null,
      calendar: "IST 24x7",
    },
    journal: [
      {
        id: "j-105-1",
        type: "work_note",
        authorId: "usr-15",
        createdAt: minsAgo(19, nowMs),
        body: "100% SLA breach notification sent to App Support manager. Restarting wkhtmltopdf worker pods.",
      },
    ],
    audit: [
      { id: "a-105-1", at: minsAgo(264, nowMs), actorId: "usr-24", field: "state", oldValue: "—", newValue: "New" },
    ],
  });

  // 8. Scenario 6a: INC-000106 Resolved with auto-close countdown (2d 4h)
  items.push({
    id: "INC-000106",
    shortDescription: "Outlook add-in crashing on Windows 11 24H2 workstations",
    description:
      "Users unable to attach PDFs in Outlook desktop after Monday patch.",
    callerId: "usr-22",
    affectedUserId: "usr-22",
    channel: "Chat",
    incidentType: "Degradation",
    category: "Software",
    subcategory: "Email",
    businessServiceId: "svc-mail",
    serviceOffering: "Outlook Desktop Client",
    ciId: "ci-exchange-01",
    impact: 3,
    urgency: 2,
    priority: 4,
    priorityOverridden: false,
    priorityOverrideReason: "",
    state: "Resolved",
    onHoldReason: "",
    onHoldUntil: null,
    assignmentGroupId: "grp-win",
    assignedToId: "usr-11",
    escalationLevel: "L1",
    isMajor: false,
    parentId: null,
    childIds: [],
    childCount: 0,
    reopenCount: 0,
    usersAffected: 6,
    openedAt: minsAgo(1440, nowMs),
    openedById: "usr-22",
    updatedAt: minsAgo(1200, nowMs),
    resolvedAt: minsAgo(1200, nowMs),
    resolvedById: "usr-11",
    closedAt: null,
    autoCloseAt: minsFromNow(52 * 60, nowMs), // 2d 4h
    resolutionCode: "Workaround provided",
    resolutionNotes: "Disabled conflicting ZenDoc PDF Preview COM add-in per KB-001042 and pushed registry policy.",
    workaround: "Disable ZenDoc PDF Preview add-in.",
    problemId: null,
    knownErrorId: null,
    causedByChangeId: "CHG-000312",
    resolvedByChangeId: null,
    alertIds: [],
    knowledgeIds: ["KB-001042"],
    tags: ["outlook", "resolved"],
    watchListIds: [],
    slaResponse: {
      id: "SLA-RESP-106",
      name: "P4 Response",
      type: "Response",
      targetMinutes: 240,
      startedAt: minsAgo(1440, nowMs),
      pausedAt: null,
      pausedTotalMs: 0,
      isPaused: false,
      stoppedAt: minsAgo(1420, nowMs),
      calendar: "IST Business Hours",
    },
    slaResolution: {
      id: "SLA-RES-106",
      name: "P4 Resolution",
      type: "Resolution",
      targetMinutes: 2880,
      startedAt: minsAgo(1440, nowMs),
      pausedAt: null,
      pausedTotalMs: 0,
      isPaused: false,
      stoppedAt: minsAgo(1200, nowMs),
      calendar: "IST Business Hours",
    },
    journal: [
      {
        id: "j-106-1",
        type: "comment",
        authorId: "usr-11",
        createdAt: minsAgo(1200, nowMs),
        body: "We have disabled the conflicting PDF Preview add-in and verified Outlook stability. Ticket is marked Resolved and will auto-close in 3 days if no further issues occur.",
      },
    ],
    audit: [
      { id: "a-106-1", at: minsAgo(1200, nowMs), actorId: "usr-11", field: "state", oldValue: "In Progress", newValue: "Resolved" },
    ],
  });

  // 9. Scenario 6b: INC-000107 Reopened (reopenCount = 1)
  items.push({
    id: "INC-000107",
    shortDescription: "Chennai branch Wi-Fi dropping every 20 minutes on 3rd floor",
    description:
      "Reopened: Issue recurred after AP reboot. Clients lose DHCP lease during roaming.",
    callerId: "usr-23",
    affectedUserId: "usr-23",
    channel: "Portal",
    incidentType: "Degradation",
    category: "Network",
    subcategory: "Wi-Fi",
    businessServiceId: "svc-wifi",
    serviceOffering: "ZenDev-Corp 802.1X",
    ciId: "ci-wifi-ctrl",
    impact: 2,
    urgency: 2,
    priority: 3,
    priorityOverridden: false,
    priorityOverrideReason: "",
    state: "In Progress",
    onHoldReason: "",
    onHoldUntil: null,
    assignmentGroupId: "grp-net",
    assignedToId: "usr-09",
    escalationLevel: "L2",
    isMajor: false,
    parentId: null,
    childIds: [],
    childCount: 0,
    reopenCount: 1,
    usersAffected: 35,
    openedAt: minsAgo(900, nowMs),
    openedById: "usr-23",
    updatedAt: minsAgo(22, nowMs),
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
    knowledgeIds: [],
    tags: ["reopened", "wifi"],
    watchListIds: [],
    slaResponse: {
      id: "SLA-RESP-107",
      name: "P3 Response",
      type: "Response",
      targetMinutes: 120,
      startedAt: minsAgo(900, nowMs),
      pausedAt: null,
      pausedTotalMs: 0,
      isPaused: false,
      stoppedAt: minsAgo(880, nowMs),
      calendar: "IST Business Hours",
    },
    slaResolution: {
      id: "SLA-RES-107",
      name: "P3 Resolution",
      type: "Resolution",
      targetMinutes: 1440,
      startedAt: minsAgo(900, nowMs),
      pausedAt: null,
      pausedTotalMs: 120 * 60_000,
      isPaused: false,
      stoppedAt: null,
      calendar: "IST Business Hours",
    },
    journal: [
      {
        id: "j-107-1",
        type: "comment",
        authorId: "usr-23",
        createdAt: minsAgo(22, nowMs),
        body: "Reopening ticket — Wi-Fi disconnected again at 17:05 IST during sprint demo.",
      },
    ],
    audit: [
      { id: "a-107-1", at: minsAgo(150, nowMs), actorId: "usr-09", field: "state", oldValue: "In Progress", newValue: "Resolved" },
      { id: "a-107-2", at: minsAgo(22, nowMs), actorId: "usr-23", field: "state", oldValue: "Resolved", newValue: "Reopened" },
    ],
  });

  // 10. Scenario 7: INC-000108 Linked to Problem, Known Error, and Caused-by Change
  items.push({
    id: "INC-000108",
    shortDescription: "SAP ERP & Oracle RAC ORA-12516 listener pool exhaustion",
    description:
      "SAP Finance users receiving ORA-12516 when posting month-end journal entries. Linked to Zabbix tablespace/connection alert ALT-90409.",
    callerId: "usr-14",
    affectedUserId: "usr-14",
    channel: "Monitoring alert",
    incidentType: "Service failure",
    category: "Database",
    subcategory: "Oracle RAC",
    businessServiceId: "svc-sap",
    serviceOffering: "SAP S/4HANA Finance",
    ciId: "ci-oracle-rac",
    impact: 1,
    urgency: 2,
    priority: 2,
    priorityOverridden: false,
    priorityOverrideReason: "",
    state: "In Progress",
    onHoldReason: "",
    onHoldUntil: null,
    assignmentGroupId: "grp-dba",
    assignedToId: "usr-12",
    escalationLevel: "L3",
    isMajor: false,
    parentId: null,
    childIds: [],
    childCount: 0,
    reopenCount: 0,
    usersAffected: 90,
    openedAt: minsAgo(180, nowMs),
    openedById: "usr-system",
    updatedAt: minsAgo(10, nowMs),
    resolvedAt: null,
    resolvedById: null,
    closedAt: null,
    autoCloseAt: null,
    resolutionCode: "",
    resolutionNotes: "",
    workaround:
      "Temporarily increase PROCESSES parameter to 1500 on RAC Node 2 or run ALTER SYSTEM REGISTER; and recycle stuck SAP dialog work processes via SM50.",
    problemId: "PRB-000042",
    knownErrorId: "KE-000019",
    causedByChangeId: "CHG-000318",
    resolvedByChangeId: null,
    alertIds: ["ALT-90409"],
    knowledgeIds: ["KE-000019"],
    tags: ["known-error", "oracle", "sap", "change-related"],
    watchListIds: ["usr-03"],
    slaResponse: {
      id: "SLA-RESP-108",
      name: "P2 Response",
      type: "Response",
      targetMinutes: 30,
      startedAt: minsAgo(180, nowMs),
      pausedAt: null,
      pausedTotalMs: 0,
      isPaused: false,
      stoppedAt: minsAgo(172, nowMs),
      calendar: "IST 24x7",
    },
    slaResolution: {
      id: "SLA-RES-108",
      name: "P2 Resolution",
      type: "Resolution",
      targetMinutes: 480,
      startedAt: minsAgo(180, nowMs),
      pausedAt: null,
      pausedTotalMs: 0,
      isPaused: false,
      stoppedAt: null,
      calendar: "IST 24x7",
    },
    journal: [
      {
        id: "j-108-1",
        type: "work_note",
        authorId: "usr-12",
        createdAt: minsAgo(10, nowMs),
        body: "Linked Known Error KE-000019 and Problem PRB-000042. Caused by CHG-000318 (Oracle 19.24 PSU). Applying PROCESSES=1500 workaround.",
      },
    ],
    audit: [
      { id: "a-108-1", at: minsAgo(180, nowMs), actorId: "usr-system", field: "state", oldValue: "—", newValue: "New" },
      { id: "a-108-2", at: minsAgo(172, nowMs), actorId: "usr-12", field: "knownErrorId", oldValue: "—", newValue: "KE-000019" },
    ],
  });

  // Enrich every incident with CI metadata, recent 7d changes, and estimated money at risk
  const ciLookup = Object.fromEntries(CIS.map((c) => [c.id, c]));
  const svcLookup = Object.fromEntries(BUSINESS_SERVICES.map((s) => [s.id, s]));
  const sevenDaysAgoMs = nowMs - 7 * 86400_000;

  const enriched = items.map((inc, idx) => {
    const ci = ciLookup[inc.ciId];
    const svc = svcLookup[inc.businessServiceId];
    const baseChanges = (ci?.recentChanges || []).filter(
      (c) => new Date(c.deployedAt).getTime() >= sevenDaysAgoMs
    );
    const fallbackChanges =
      baseChanges.length > 0
        ? baseChanges
        : ci
        ? [
            {
              id: `CHG-000${330 + (idx % 40)}`,
              type: idx % 2 === 0 ? "Normal" : "Standard",
              title: `${ci.name} config & patch verification`,
              deployedAt: minsAgo(360 + (idx % 5) * 480, nowMs),
            },
          ]
        : [];

    const recentChanges = fallbackChanges.slice(0, 3).map((c, cIdx) => ({
      id: c.id,
      type: c.type || (cIdx === 0 ? "Emergency" : "Normal"),
      title: c.title,
      deployedAt: c.deployedAt,
      href: `/incidents/${inc.id}?tab=related`,
    }));

    const hrsOpen = Math.min(8, Math.max(0.5, (nowMs - new Date(inc.openedAt).getTime()) / 3600_000));
    const estimatedCostInr = Math.round(
      (svc?.costPerHourInr || 50000) * (inc.priority === 1 ? hrsOpen : inc.priority === 2 ? hrsOpen * 0.4 : hrsOpen * 0.15)
    );

    return {
      ...inc,
      ciId: inc.ciId ? mapLegacyCiId(inc.ciId) : inc.ciId,
      ciName: ci?.name || "—",
      ciClass: ci?.class || "Unknown",
      serviceId: inc.businessServiceId,
      recentChanges,
      estimatedCostInr,
    };
  });

  // Sort newest first by default
  return enriched.sort((a, b) => new Date(b.openedAt).getTime() - new Date(a.openedAt).getTime());
}
