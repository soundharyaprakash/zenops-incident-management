"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { generateSeedIncidents } from "@/data/incidents";
import { DEFAULT_PRIORITY_MATRIX } from "@/lib/rules/calcPriority";
import { CATEGORY_TREE, ON_HOLD_REASONS } from "@/data/services";
import { MONITORING_ALERTS } from "@/data/alerts";
import { USER_MAP } from "@/data/users";
import { readCmdbSnapshot } from "@/lib/cmdb/cmdbBridge";
import {
  formatIncidentNumber,
  migrateIncidentV2ToV3,
  migrateStoreV2ToV3,
  parseIncidentNumber,
} from "@/lib/migrations/v2ToV3";
import { migrateIncidentV3ToV4, migrateStoreV3ToV4 } from "@/lib/migrations/v3ToV4";
import { migrateStoreV4ToV5 } from "@/lib/migrations/v4ToV5";
import { migrateStoreV5ToV6 } from "@/lib/migrations/v5ToV6";
import { migrateStoreV6ToV7 } from "@/lib/migrations/v6ToV7";
import { migrateStoreV7ToV8 } from "@/lib/migrations/v7ToV8";
import { migrateStoreV8ToV9 } from "@/lib/migrations/v8ToV9";
import { migrateStoreV9ToV10 } from "@/lib/migrations/v9ToV10";
import {
  MAX_SYSTEM_AUDIT_ENTRIES,
  appendAuditEntry,
  createAuditEntry,
} from "@/lib/rules/auditLog";
import {
  DEFAULT_BUSINESS_CALENDAR,
  recalculateOpenSlasForCalendar,
} from "@/lib/rules/slaEngine";
import {
  DEFAULT_NOTIFICATION_POLICY,
  DEFAULT_USER_NOTIFICATION_PREFS,
  MAX_DELIVERY_LOG,
  MAX_NOTIFICATIONS,
  appendCapped,
  buildNotification,
  resolveEffectiveChannels,
} from "@/lib/rules/notifications";
import {
  DEFAULT_ON_CALL_SCHEDULE,
  DEFAULT_ROUTING_RULES as CANONICAL_ROUTING_RULES,
  normalizeRoutingRules,
} from "@/lib/rules/routing";

/**
 * Idempotent migration helper:
 * Keeps any existing `locationId` / `environment` on a record (including explicit null).
 * Only falls back to linked CI values when the field is undefined.
 */
export function ensureLocationAndEnvironment(record) {
  if (!record || typeof record !== "object") return record;
  const hasLoc = Object.prototype.hasOwnProperty.call(record, "locationId") && record.locationId !== undefined;
  const hasEnv = Object.prototype.hasOwnProperty.call(record, "environment") && record.environment !== undefined;
  if (hasLoc && hasEnv) return record;
  const ciMap = readCmdbSnapshot().ciMap;
  const ci = record.ciId ? ciMap[record.ciId] : null;
  return {
    ...record,
    locationId: hasLoc ? record.locationId : (ci?.locationId ?? null),
    environment: hasEnv ? record.environment : (ci?.environment ?? null),
  };
}

function hydrateSeedIncidents() {
  return generateSeedIncidents()
    .map(ensureLocationAndEnvironment)
    .map((inc) =>
      migrateIncidentV2ToV3(inc, {
        slaDefinitions: DEFAULT_SLA_DEFINITIONS,
        userMap: USER_MAP,
      })
    )
    .map(migrateIncidentV3ToV4);
}

function computeInitialNextNumber(incidents = []) {
  const maxNum = incidents.reduce(
    (max, inc) => Math.max(max, parseIncidentNumber(inc?.id), parseIncidentNumber(inc?.number)),
    0
  );
  return Math.max(maxNum + 1, 1);
}

function hydrateSeedAlerts() {
  return MONITORING_ALERTS.map(ensureLocationAndEnvironment);
}

export const ROLES = [
  "Requester",
  "Service Desk Agent",
  "Resolver",
  "Incident Manager",
  "Major Incident Manager",
  "Admin",
];

export const ROLE_DEFAULT_USER = {
  Requester: "usr-01",
  "Service Desk Agent": "usr-05",
  Resolver: "usr-08",
  "Incident Manager": "usr-04",
  "Major Incident Manager": "usr-07",
  Admin: "usr-17",
};

export const DEFAULT_SAVED_VIEWS = [
  {
    id: "view-all",
    name: "All open incidents",
    filters: { states: ["New", "Assigned", "In Progress", "On Hold"] },
  },
  {
    id: "view-all-incidents",
    name: "All incidents",
    filters: {},
  },
  {
    id: "view-my-open",
    name: "My open",
    filters: { assignedToMe: true, states: ["New", "Assigned", "In Progress", "On Hold"] },
  },
  {
    id: "view-p1-p2-unassigned",
    name: "P1/P2 unassigned",
    filters: { priorities: [1, 2], unassignedOnly: true, states: ["New", "Assigned", "In Progress", "On Hold"] },
  },
  {
    id: "view-breaching-1h",
    name: "Breaching in 1h",
    filters: { slaStatus: ["at_risk", "breached"], states: ["New", "Assigned", "In Progress"] },
  },
  {
    id: "view-on-hold-vendor",
    name: "On hold – awaiting vendor",
    filters: { states: ["On Hold"], onHoldReason: "Awaiting vendor" },
  },
];

export const DEFAULT_SLA_DEFINITIONS = [
  { id: "sla-p1", name: "P1 Critical Resolution", priority: 1, responseMin: 15, resolutionMin: 240, calendar: "IST 24x7", vipMultiplier: 0.7 },
  { id: "sla-p2", name: "P2 High Resolution", priority: 2, responseMin: 30, resolutionMin: 480, calendar: "IST 24x7", vipMultiplier: 0.7 },
  { id: "sla-p3", name: "P3 Moderate Resolution", priority: 3, responseMin: 120, resolutionMin: 1440, calendar: "IST Business Hours", vipMultiplier: 0.75 },
  { id: "sla-p4", name: "P4 Low Resolution", priority: 4, responseMin: 240, resolutionMin: 2880, calendar: "IST Business Hours", vipMultiplier: 0.8 },
];

export const DEFAULT_ROUTING_RULES = CANONICAL_ROUTING_RULES;

const safeStorage = {
  getItem: (name) => {
    if (typeof window === "undefined") return null;
    try {
      return window.localStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(name, value);
    } catch {
      // QuotaExceededError: strip bulky incidents array and persist UI prefs/settings only
      try {
        const parsed = JSON.parse(value);
        if (parsed?.state) {
          const { incidents: _drop, ...rest } = parsed.state;
          window.localStorage.setItem(name, JSON.stringify({ ...parsed, state: rest }));
        }
      } catch {
        // Ignore if storage is completely full or unavailable
      }
    }
  },
  removeItem: (name) => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(name);
    } catch {
      // Ignore
    }
  },
};

export const useIncidentStore = create(
  persist(
    (set, get) => {
      const seedIncidents = hydrateSeedIncidents();
      return {
      activeTenant: "ZenDev Software Technologies",
      incidents: seedIncidents,
      nextIncidentNumber: computeInitialNextNumber(seedIncidents),
      alerts: hydrateSeedAlerts(),
      currentRole: "Incident Manager",
      currentUserId: "usr-04",
      density: "default", // 'default' (32px) | 'comfortable' (40px) | 'compact' (28px)
      sidebarCollapsed: false,
      majorBannerDismissed: false,
      savedViews: DEFAULT_SAVED_VIEWS.map((v, i) => ({
        ...v,
        scope: "shared",
        pinned: i < 2,
        isDefault: i === 0,
      })),
      recentIncidentIds: ["INC-000100", "INC-000104", "INC-000101"],
      notifications: [
        { id: "n-1", group: "Major", incidentId: "INC-000100", title: "INC-000100 update due in 12m", detail: "Company VPN down — all branches", href: "/incidents/major/INC-000100", read: false, at: "2m ago" },
        { id: "n-2", group: "SLA", incidentId: "INC-000104", title: "SLA 75% warning · INC-000104", detail: "Okta SSO SAML assertion error", href: "/incidents/INC-000104", read: false, at: "8m ago" },
        { id: "n-3", group: "Assignments", incidentId: "INC-000101", title: "Assigned INC-000101 to Windows Ops", detail: "Web-Server-PRD-03 CPU > 99%", href: "/incidents/INC-000101", read: false, at: "14m ago" },
        { id: "n-4", group: "Mentions", incidentId: "INC-000100", title: "Suresh Babu M mentioned you in INC-000100", detail: "@Karthik handling executive comms", href: "/incidents/INC-000100", read: true, at: "45m ago" },
      ],
      notificationLog: [],
      userNotificationPrefs: { ...DEFAULT_USER_NOTIFICATION_PREFS },
      dataStewardTasks: [],
      emailRateLog: {},
      pendingEmailReviews: [],
      systemAudit: [],
      settings: {
        priorityMatrix: { ...DEFAULT_PRIORITY_MATRIX },
        categoryTree: { ...CATEGORY_TREE },
        slaDefinitions: DEFAULT_SLA_DEFINITIONS,
        businessCalendar: { ...DEFAULT_BUSINESS_CALENDAR },
        notificationPolicy: { ...DEFAULT_NOTIFICATION_POLICY },
        serviceSlaOverrides: {},
        routingRules: DEFAULT_ROUTING_RULES,
        onCallSchedule: DEFAULT_ON_CALL_SCHEDULE,
        autoCloseDays: 3,
        reopenWindowDays: 3,
        onHoldReasons: [...ON_HOLD_REASONS],
      },
      toasts: [],

      setActiveTenant: (tenantName) => set({ activeTenant: tenantName }),
      setSessionUser: (account) =>
        set((s) => {
          const nextRole = account?.role || "Requester";
          const nextUserId = account?.userId || ROLE_DEFAULT_USER[nextRole] || "usr-01";
          return {
            currentRole: nextRole,
            currentUserId: nextUserId,
          };
        }),
      setRole: (role) =>
        set((s) => {
          const prevRole = s.currentRole;
          const nextUserId = ROLE_DEFAULT_USER[role] || "usr-04";
          const entry = createAuditEntry({
            actorId: nextUserId,
            actorName: USER_MAP[nextUserId]?.name || nextUserId,
            role,
            action: "system.role_switch",
            targetType: "system",
            targetId: "session",
            field: "currentRole",
            oldValue: prevRole,
            newValue: role,
            source: "ui",
          });
          const res = appendAuditEntry(s.systemAudit, entry, MAX_SYSTEM_AUDIT_ENTRIES);
          return {
            currentRole: role,
            currentUserId: nextUserId,
            systemAudit: res.entries,
          };
        }),
      setDensity: (density) => set({ density }),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
      dismissMajorBanner: () => set({ majorBannerDismissed: true }),

      recordRecentIncident: (id) =>
        set((s) => ({
          recentIncidentIds: [id, ...s.recentIncidentIds.filter((x) => x !== id)].slice(0, 6),
        })),

      markNotificationRead: (id) =>
        set((s) => ({
          notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
        })),
      markAllNotificationsRead: () =>
        set((s) => ({
          notifications: s.notifications.map((n) => ({ ...n, read: true })),
        })),

      addSavedView: (view) =>
        set((s) => ({
          savedViews: [
            ...s.savedViews,
            { scope: "personal", pinned: false, isDefault: false, ...view, id: `view-${Date.now()}` },
          ],
        })),
      updateSavedView: (id, patch) =>
        set((s) => ({
          savedViews: s.savedViews.map((v) => (v.id === id ? { ...v, ...patch } : v)),
        })),
      setDefaultSavedView: (id) =>
        set((s) => ({
          savedViews: s.savedViews.map((v) => ({ ...v, isDefault: v.id === id })),
        })),
      removeSavedView: (id) =>
        set((s) => ({
          savedViews: s.savedViews.filter((v) => v.id !== id),
        })),

      emitNotification: (event, incident, ctx = {}) => {
        const state = get();
        const effectiveChannels = resolveEffectiveChannels(
          state.userNotificationPrefs,
          state.settings?.notificationPolicy || DEFAULT_NOTIFICATION_POLICY
        );
        const built = buildNotification(event, incident, {
          ...ctx,
          channels: effectiveChannels,
        });
        if (!built) return;
        set((s) => ({
          notifications: built.notification
            ? appendCapped(s.notifications, built.notification, MAX_NOTIFICATIONS)
            : s.notifications,
          notificationLog: built.deliveryEntries.length
            ? appendCapped(s.notificationLog, built.deliveryEntries, MAX_DELIVERY_LOG)
            : s.notificationLog,
        }));
      },

      updateUserNotificationPrefs: (prefs) =>
        set((s) => {
          const policy = s.settings?.notificationPolicy || DEFAULT_NOTIFICATION_POLICY;
          const channels = resolveEffectiveChannels(prefs, policy);
          return { userNotificationPrefs: { ...s.userNotificationPrefs, ...prefs, channels } };
        }),

      appendSystemAudit: (payload) =>
        set((s) => {
          const entry = createAuditEntry({
            actorId: payload?.actorId || s.currentUserId,
            actorName: payload?.actorName || USER_MAP[payload?.actorId || s.currentUserId]?.name || s.currentUserId,
            role: payload?.role || s.currentRole,
            ...payload,
          });
          const res = appendAuditEntry(s.systemAudit, entry, MAX_SYSTEM_AUDIT_ENTRIES);
          return { systemAudit: res.entries };
        }),

      updateSettings: (partial) =>
        set((s) => {
          const nextSettings = { ...s.settings, ...partial };
          const nextIncidents = partial.businessCalendar
            ? recalculateOpenSlasForCalendar(s.incidents, nextSettings.businessCalendar)
            : s.incidents;
          let nextAudit = s.systemAudit || [];
          Object.keys(partial || {}).forEach((key) => {
            const entry = createAuditEntry({
              actorId: s.currentUserId,
              actorName: USER_MAP[s.currentUserId]?.name || s.currentUserId,
              role: s.currentRole,
              action: `settings.${key}`,
              targetType: "setting",
              targetId: key,
              field: key,
              oldValue: JSON.stringify(s.settings?.[key] ?? null).slice(0, 180),
              newValue: JSON.stringify(partial[key] ?? null).slice(0, 180),
              source: "ui",
            });
            nextAudit = appendAuditEntry(nextAudit, entry, MAX_SYSTEM_AUDIT_ENTRIES).entries;
          });
          return {
            settings: nextSettings,
            incidents: nextIncidents,
            systemAudit: nextAudit,
          };
        }),

      setIncidents: (incidents) =>
        set((s) => ({
          incidents,
          nextIncidentNumber: Math.max(
            s.nextIncidentNumber || 1,
            computeInitialNextNumber(incidents)
          ),
        })),

      setAlerts: (alerts) => set({ alerts }),
      addDataStewardTask: (task) =>
        set((s) => ({
          dataStewardTasks: [task, ...(s.dataStewardTasks || [])].slice(0, 100),
        })),
      setEmailRateLog: (emailRateLog) => set({ emailRateLog }),
      addPendingEmailReview: (review) =>
        set((s) => ({
          pendingEmailReviews: [review, ...(s.pendingEmailReviews || [])].slice(0, 100),
        })),

      allocateIncidentNumber: () => {
        const current = get().nextIncidentNumber || 1;
        const maxFromIncidents = (get().incidents || []).reduce(
          (max, inc) => Math.max(max, parseIncidentNumber(inc?.id), parseIncidentNumber(inc?.number)),
          0
        );
        const allocated = Math.max(current, maxFromIncidents + 1, 1);
        set({ nextIncidentNumber: allocated + 1 });
        return formatIncidentNumber(allocated);
      },

      pushToast: (toast) => {
        const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const duration = toast.duration || (toast.onUndo ? 8000 : 4000);
        set((s) => ({
          toasts: [...s.toasts.slice(-2), { id, variant: "default", ...toast }],
        }));
        setTimeout(() => {
          set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
        }, duration);
        return id;
      },
      dismissToast: (id) =>
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

      resetDemoData: () => {
        const fresh = hydrateSeedIncidents();
        const prev = get();
        const resetEntry = createAuditEntry({
          actorId: prev.currentUserId,
          actorName: USER_MAP[prev.currentUserId]?.name || prev.currentUserId,
          role: prev.currentRole,
          action: "system.demo_reset",
          targetType: "system",
          targetId: "demo-store",
          field: "all",
          oldValue: `${prev.incidents?.length || 0} incidents`,
          newValue: `Reset to ${fresh.length} seed incidents`,
          source: "ui",
        });
        const nextAudit = appendAuditEntry(prev.systemAudit, resetEntry, MAX_SYSTEM_AUDIT_ENTRIES).entries;
        set({
          incidents: fresh,
          nextIncidentNumber: computeInitialNextNumber(fresh),
          alerts: hydrateSeedAlerts(),
          dataStewardTasks: [],
          emailRateLog: {},
          pendingEmailReviews: [],
          systemAudit: nextAudit,
          savedViews: DEFAULT_SAVED_VIEWS,
          majorBannerDismissed: false,
          settings: {
            priorityMatrix: { ...DEFAULT_PRIORITY_MATRIX },
            categoryTree: { ...CATEGORY_TREE },
            slaDefinitions: DEFAULT_SLA_DEFINITIONS,
            businessCalendar: { ...DEFAULT_BUSINESS_CALENDAR },
            serviceSlaOverrides: {},
            routingRules: DEFAULT_ROUTING_RULES,
            onCallSchedule: DEFAULT_ON_CALL_SCHEDULE,
            autoCloseDays: 3,
            reopenWindowDays: 3,
            onHoldReasons: [...ON_HOLD_REASONS],
          },
        });
      },
    };
    },
    {
      name: "zenops-incident-store-v1",
      version: 10,
      migrate: (persistedState) => {
        if (!persistedState || typeof persistedState !== "object") return persistedState;
        const withLocEnv = {
          ...persistedState,
          activeTenant: persistedState.activeTenant || "ZenDev Software Technologies",
          incidents: Array.isArray(persistedState.incidents)
            ? persistedState.incidents.map(ensureLocationAndEnvironment)
            : hydrateSeedIncidents(),
          alerts: Array.isArray(persistedState.alerts)
            ? persistedState.alerts.map(ensureLocationAndEnvironment)
            : hydrateSeedAlerts(),
        };
        const v3 = migrateStoreV2ToV3(withLocEnv, {
          defaultSlaDefinitions: DEFAULT_SLA_DEFINITIONS,
          userMap: USER_MAP,
        });
        const v4 = migrateStoreV3ToV4(v3);
        const v5 = migrateStoreV4ToV5({
          ...v4,
          settings: {
            ...v4.settings,
            routingRules: normalizeRoutingRules(v4.settings?.routingRules),
            onCallSchedule: v4.settings?.onCallSchedule || DEFAULT_ON_CALL_SCHEDULE,
          },
        });
        const v6 = migrateStoreV5ToV6(v5);
        const v7 = migrateStoreV6ToV7(v6);
        const v8 = migrateStoreV7ToV8(v7);
        const v9 = migrateStoreV8ToV9(v8);
        return migrateStoreV9ToV10(v9);
      },
      storage: createJSONStorage(() => safeStorage),
      partialize: (state) => ({
        activeTenant: state.activeTenant,
        incidents: state.incidents,
        nextIncidentNumber: state.nextIncidentNumber,
        alerts: state.alerts,
        dataStewardTasks: state.dataStewardTasks,
        emailRateLog: state.emailRateLog,
        pendingEmailReviews: state.pendingEmailReviews,
        systemAudit: state.systemAudit,
        notifications: state.notifications,
        notificationLog: state.notificationLog,
        userNotificationPrefs: state.userNotificationPrefs,
        currentRole: state.currentRole,
        currentUserId: state.currentUserId,
        density: state.density,
        sidebarCollapsed: state.sidebarCollapsed,
        savedViews: state.savedViews,
        settings: state.settings,
      }),
    }
  )
);
