"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { generateSeedIncidents } from "@/data/incidents";
import { DEFAULT_PRIORITY_MATRIX } from "@/lib/rules/calcPriority";
import { CATEGORY_TREE, ON_HOLD_REASONS } from "@/data/services";
import { MONITORING_ALERTS } from "@/data/alerts";
import { CI_MAP } from "@/data/cis";

/**
 * Idempotent migration helper:
 * Keeps any existing `locationId` / `environment` on a record (including explicit null).
 * Only falls back to linked CI values when the field is undefined.
 */
export function ensureLocationAndEnvironment(record) {
  if (!record || typeof record !== "object") return record;
  const ci = record.ciId ? CI_MAP[record.ciId] : null;
  const hasLoc = Object.prototype.hasOwnProperty.call(record, "locationId") && record.locationId !== undefined;
  const hasEnv = Object.prototype.hasOwnProperty.call(record, "environment") && record.environment !== undefined;
  if (hasLoc && hasEnv) return record;
  return {
    ...record,
    locationId: hasLoc ? record.locationId : (ci?.locationId ?? null),
    environment: hasEnv ? record.environment : (ci?.environment ?? null),
  };
}

function hydrateSeedIncidents() {
  return generateSeedIncidents().map(ensureLocationAndEnvironment);
}

function hydrateSeedAlerts() {
  return MONITORING_ALERTS.map(ensureLocationAndEnvironment);
}

export const ROLES = [
  "Service Desk Agent",
  "Resolver",
  "Incident Manager",
  "Major Incident Manager",
  "Admin",
];

export const ROLE_DEFAULT_USER = {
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
    filters: { states: ["New", "Assigned", "In Progress", "On Hold", "Reopened"] },
  },
  {
    id: "view-my-open",
    name: "My open",
    filters: { assignedToMe: true, states: ["New", "Assigned", "In Progress", "On Hold", "Reopened"] },
  },
  {
    id: "view-p1-p2-unassigned",
    name: "P1/P2 unassigned",
    filters: { priorities: [1, 2], unassignedOnly: true, states: ["New", "Assigned", "In Progress", "On Hold", "Reopened"] },
  },
  {
    id: "view-breaching-1h",
    name: "Breaching in 1h",
    filters: { slaStatus: ["at_risk", "breached"], states: ["New", "Assigned", "In Progress", "Reopened"] },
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
  { id: "sla-p5", name: "P5 Planning Resolution", priority: 5, responseMin: 480, resolutionMin: 4320, calendar: "IST Business Hours", vipMultiplier: 1.0 },
];

export const DEFAULT_ROUTING_RULES = [
  { id: "rr-1", name: "CI Support Group", condition: "CI is selected", targetGroupId: "CI.supportGroupId", priority: 1, enabled: true },
  { id: "rr-2", name: "Business Service Default", condition: "CI empty & Business Service selected", targetGroupId: "Service.defaultGroupId", priority: 2, enabled: true },
  { id: "rr-3", name: "Security Category Escalation", condition: "Category == Security", targetGroupId: "grp-sec", priority: 3, enabled: true },
  { id: "rr-4", name: "Default Triage", condition: "Fallback", targetGroupId: "grp-sd", priority: 4, enabled: true },
];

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
    (set, get) => ({
      activeTenant: "ZenDev Software Technologies",
      incidents: hydrateSeedIncidents(),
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
        { id: "n-1", group: "Major", title: "INC-000100 update due in 12m", detail: "Company VPN down — all branches", href: "/incidents/major/INC-000100", read: false, at: "2m ago" },
        { id: "n-2", group: "SLA", title: "SLA 75% warning · INC-000104", detail: "Okta SSO SAML assertion error", href: "/incidents/INC-000104", read: false, at: "8m ago" },
        { id: "n-3", group: "Assignments", title: "Assigned INC-000101 to Windows Ops", detail: "Web-Server-PRD-03 CPU > 99%", href: "/incidents/INC-000101", read: false, at: "14m ago" },
        { id: "n-4", group: "Mentions", title: "Suresh Babu M mentioned you in INC-000100", detail: "@Karthik handling executive comms", href: "/incidents/INC-000100", read: true, at: "45m ago" },
      ],
      settings: {
        priorityMatrix: { ...DEFAULT_PRIORITY_MATRIX },
        categoryTree: { ...CATEGORY_TREE },
        slaDefinitions: DEFAULT_SLA_DEFINITIONS,
        routingRules: DEFAULT_ROUTING_RULES,
        autoCloseDays: 3,
        reopenWindowDays: 3,
        onHoldReasons: [...ON_HOLD_REASONS],
      },
      toasts: [],

      setActiveTenant: (tenantName) => set({ activeTenant: tenantName }),
      setRole: (role) =>
        set({
          currentRole: role,
          currentUserId: ROLE_DEFAULT_USER[role] || "usr-04",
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

      updateSettings: (partial) =>
        set((s) => ({
          settings: { ...s.settings, ...partial },
        })),

      setIncidents: (incidents) => set({ incidents }),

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

      resetDemoData: () =>
        set({
          incidents: hydrateSeedIncidents(),
          alerts: hydrateSeedAlerts(),
          savedViews: DEFAULT_SAVED_VIEWS,
          majorBannerDismissed: false,
          settings: {
            priorityMatrix: { ...DEFAULT_PRIORITY_MATRIX },
            categoryTree: { ...CATEGORY_TREE },
            slaDefinitions: DEFAULT_SLA_DEFINITIONS,
            routingRules: DEFAULT_ROUTING_RULES,
            autoCloseDays: 3,
            reopenWindowDays: 3,
            onHoldReasons: [...ON_HOLD_REASONS],
          },
        }),
    }),
    {
      name: "zenops-incident-store-v1",
      version: 2,
      migrate: (persistedState) => {
        if (!persistedState || typeof persistedState !== "object") return persistedState;
        return {
          ...persistedState,
          activeTenant: persistedState.activeTenant || "ZenDev Software Technologies",
          incidents: Array.isArray(persistedState.incidents)
            ? persistedState.incidents.map(ensureLocationAndEnvironment)
            : hydrateSeedIncidents(),
          alerts: Array.isArray(persistedState.alerts)
            ? persistedState.alerts.map(ensureLocationAndEnvironment)
            : hydrateSeedAlerts(),
        };
      },
      storage: createJSONStorage(() => safeStorage),
      partialize: (state) => ({
        activeTenant: state.activeTenant,
        incidents: state.incidents,
        alerts: state.alerts,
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
