/**
 * Pure JS Notification Templates & Delivery Log Helper (Phase 5)
 * Zero path aliases so Node's built-in `node --test` imports it directly.
 */

export const MAX_NOTIFICATIONS = 50;
export const MAX_DELIVERY_LOG = 100;

export const ALL_NOTIFICATION_CHANNELS = ["in_app", "email", "teams"];

export const DEFAULT_NOTIFICATION_POLICY = {
  allowedChannels: ["in_app", "email", "teams"],
  maxChannelsPerUser: 3,
};

export const DEFAULT_USER_NOTIFICATION_PREFS = {
  channels: ["in_app", "email", "teams"],
};

/**
 * Intersect user-chosen notification channels with admin-allowed channels
 * and enforce `maxChannelsPerUser`.
 */
export function resolveEffectiveChannels(userPrefs, adminPolicy) {
  const allowed = Array.isArray(adminPolicy?.allowedChannels)
    ? adminPolicy.allowedChannels.filter((c) => ALL_NOTIFICATION_CHANNELS.includes(c))
    : ALL_NOTIFICATION_CHANNELS;
  const maxAllowed = Math.max(
    0,
    Math.min(
      ALL_NOTIFICATION_CHANNELS.length,
      Number(adminPolicy?.maxChannelsPerUser ?? ALL_NOTIFICATION_CHANNELS.length)
    )
  );
  const requested = Array.isArray(userPrefs?.channels)
    ? userPrefs.channels.filter((c) => allowed.includes(c))
    : allowed;
  return Array.from(new Set(requested)).slice(0, maxAllowed);
}

export const NOTIFICATION_TEMPLATES = {
  created: {
    group: "Assignments",
    title: (inc) => `${inc.id} created`,
    detail: (inc) => inc.shortDescription,
    emailSubject: (inc) => `[ZenOps] New Incident ${inc.id}: ${inc.shortDescription}`,
    teamsText: (inc) => `🆕 **${inc.id}** created — ${inc.shortDescription}`,
  },
  assigned: {
    group: "Assignments",
    title: (inc) => `${inc.id} assigned`,
    detail: (inc, ctx) => ctx?.detail || inc.shortDescription,
    emailSubject: (inc) => `[ZenOps] Assigned ${inc.id}: ${inc.shortDescription}`,
    teamsText: (inc, ctx) => `👤 **${inc.id}** assigned — ${ctx?.detail || inc.shortDescription}`,
  },
  state_changed: {
    group: "Updates",
    title: (inc, ctx) => `${inc.id} moved to ${ctx?.newState || inc.state}`,
    detail: (inc, ctx) => ctx?.detail || inc.shortDescription,
    emailSubject: (inc, ctx) => `[ZenOps] ${inc.id} is now ${ctx?.newState || inc.state}`,
    teamsText: (inc, ctx) => `🔄 **${inc.id}** → **${ctx?.newState || inc.state}**`,
  },
  comment_added: {
    group: "Mentions",
    title: (inc, ctx) => `New reply on ${inc.id}`,
    detail: (inc, ctx) => ctx?.detail || "Public comment added",
    emailSubject: (inc) => `[ZenOps] Update on ${inc.id}`,
    teamsText: (inc, ctx) => `💬 Reply on **${inc.id}**: ${ctx?.detail || ""}`,
  },
  sla_warning: {
    group: "SLA",
    title: (inc) => `SLA 75% warning · ${inc.id}`,
    detail: (inc) => inc.shortDescription,
    emailSubject: (inc) => `[ZenOps SLA Warning] ${inc.id} reached 75%`,
    teamsText: (inc) => `⚠️ SLA 75% warning on **${inc.id}** — ${inc.shortDescription}`,
  },
  sla_breach: {
    group: "SLA",
    title: (inc) => `SLA breached · ${inc.id}`,
    detail: (inc) => inc.shortDescription,
    emailSubject: (inc) => `[ZenOps SLA BREACH] ${inc.id}`,
    teamsText: (inc) => `🚨 SLA BREACHED on **${inc.id}** — ${inc.shortDescription}`,
  },
  resolved: {
    group: "Updates",
    title: (inc) => `${inc.id} resolved`,
    detail: (inc) => inc.resolutionNotes || inc.shortDescription,
    emailSubject: (inc) => `[ZenOps] Resolved ${inc.id}: ${inc.shortDescription}`,
    teamsText: (inc) => `✅ **${inc.id}** resolved — ${inc.shortDescription}`,
  },
};

export function buildNotification(event, incident, ctx = {}) {
  const tpl = NOTIFICATION_TEMPLATES[event];
  if (!tpl || !incident) return null;
  const nowIso = ctx.nowIso || new Date().toISOString();
  const id = `n-${event}-${incident.id}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  const effectiveChannels = Array.isArray(ctx.channels)
    ? ctx.channels
    : ALL_NOTIFICATION_CHANNELS;

  const notification = effectiveChannels.includes("in_app")
    ? {
        id,
        event,
        group: tpl.group,
        incidentId: incident.id,
        title: tpl.title(incident, ctx),
        detail: tpl.detail(incident, ctx),
        href: incident.isMajor ? `/incidents/major/${incident.id}` : `/incidents/${incident.id}`,
        read: false,
        at: "just now",
        createdAt: nowIso,
      }
    : null;

  const deliveryEntries = [];
  if (effectiveChannels.includes("email")) {
    deliveryEntries.push({
      id: `${id}-email`,
      channel: "email",
      event,
      incidentId: incident.id,
      to: ctx.to || "assigned-group@zendev.in",
      subject: tpl.emailSubject(incident, ctx),
      sentAt: nowIso,
      status: "simulated",
    });
  }
  if (effectiveChannels.includes("teams")) {
    deliveryEntries.push({
      id: `${id}-teams`,
      channel: "teams",
      event,
      incidentId: incident.id,
      to: ctx.teamsChannel || "#incident-ops",
      subject: tpl.teamsText(incident, ctx),
      sentAt: nowIso,
      status: "simulated",
    });
  }

  return { notification, deliveryEntries, effectiveChannels };
}

export function appendCapped(list = [], itemsToPrepend = [], max = MAX_NOTIFICATIONS) {
  const additions = Array.isArray(itemsToPrepend) ? itemsToPrepend : [itemsToPrepend];
  return [...additions.filter(Boolean), ...(Array.isArray(list) ? list : [])].slice(0, max);
}

/**
 * Filter notifications so a Requester only sees notifications for their own incidents.
 */
export function filterNotificationsForRole(notifications = [], role, ownIncidentIds = new Set()) {
  if (role !== "Requester") return notifications;
  return notifications.filter((n) => n.incidentId && ownIncidentIds.has(n.incidentId));
}
