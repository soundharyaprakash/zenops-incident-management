"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { generateSeedIncidents } from "@/data/incidents";
import { DEFAULT_PRIORITY_MATRIX } from "@/lib/rules/calcPriority";
import { CATEGORY_TREE, ON_HOLD_REASONS } from "@/data/services";
import { MONITORING_ALERTS } from "@/data/alerts";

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

export const useIncidentStore = create(
  persist(
    (set, get) => ({
      incidents: generateSeedIncidents(),
      alerts: MONITORING_ALERTS,
      currentRole: "Incident Manager",
      currentUserId: "usr-04",
      density: "default", // 'default' (32px) | 'comfortable' (40px) | 'compact' (28px)
      sidebarCollapsed: false,
      majorBannerDismissed: false,
      savedViews: DEFAULT_SAVED_VIEWS,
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

      setRole: (role) =>
        set({
          currentRole: role,
          currentUserId: ROLE_DEFAULT_USER[role] || "usr-04",
        }),
      setDensity: (density) => set({ density }),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
      dismissMajorBanner: () => set({ majorBannerDismissed: true }),

      addSavedView: (view) =>
        set((s) => ({
          savedViews: [...s.savedViews, { ...view, id: `view-${Date.now()}` }],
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
        set((s) => ({
          toasts: [...s.toasts, { id, variant: "default", ...toast }],
        }));
        setTimeout(() => {
          set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
        }, toast.duration || 4000);
        return id;
      },
      dismissToast: (id) =>
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

      resetDemoData: () =>
        set({
          incidents: generateSeedIncidents(),
          alerts: MONITORING_ALERTS,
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
      partialize: (state) => ({
        incidents: state.incidents,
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
