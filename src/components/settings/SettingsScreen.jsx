"use client";

import React, { useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/itsm/PageHeader";
import { Button } from "@/components/ui/button";
import { useIncidentStore } from "@/store/useIncidentStore";
import { ConfirmDialog } from "@/components/itsm/ConfirmDialog";
import { EmptyState } from "@/components/ui/empty-state";
import { isRequesterRole } from "@/lib/rules/rbacRules";
import { DEFAULT_USER_NOTIFICATION_PREFS } from "@/lib/rules/notifications";
import { cn } from "@/utils";
import { MatrixTab } from "./MatrixTab";
import { CategoriesTab } from "./CategoriesTab";
import { SlaTab } from "./SlaTab";
import { RoutingTab } from "./RoutingTab";
import { NotificationsTab } from "./NotificationsTab";
import { LifecycleTab } from "./LifecycleTab";
import { DangerZoneTab } from "./DangerZoneTab";
import { UsersTab } from "./UsersTab";

const SETTINGS_TABS = [
  { id: "matrix", label: "Priority Matrix" },
  { id: "categories", label: "Categories" },
  { id: "sla", label: "SLA Definitions" },
  { id: "routing", label: "Routing Rules" },
  { id: "notifications", label: "Notifications" },
  { id: "lifecycle", label: "Auto-Close & On-Hold" },
  { id: "users", label: "Users", adminOnly: true },
  { id: "danger", label: "Danger Zone" },
];

export function SettingsScreen() {
  const currentRole = useIncidentStore((s) => s.currentRole);
  const settings = useIncidentStore((s) => s.settings);
  const updateSettings = useIncidentStore((s) => s.updateSettings);
  const userNotificationPrefs = useIncidentStore(
    (s) => s.userNotificationPrefs || DEFAULT_USER_NOTIFICATION_PREFS
  );
  const updateUserNotificationPrefs = useIncidentStore((s) => s.updateUserNotificationPrefs);
  const resetDemoData = useIncidentStore((s) => s.resetDemoData);
  const pushToast = useIncidentStore((s) => s.pushToast);

  const [activeTab, setActiveTab] = useState("matrix");
  const [resetOpen, setResetOpen] = useState(false);

  if (isRequesterRole(currentRole)) {
    return (
      <EmptyState
        title="Access denied"
        description="Requesters do not have permission to access incident settings."
        action={
          <Button asChild variant="primary" size="sm">
            <Link href="/incidents">Back to My Incidents</Link>
          </Button>
        }
      />
    );
  }

  const handleMatrixChange = (imp, urg, val) => {
    updateSettings({
      priorityMatrix: {
        ...settings.priorityMatrix,
        [`${imp}-${urg}`]: Number(val),
      },
    });
    pushToast({ title: "Priority matrix updated for ZenDev tenant", variant: "success" });
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <PageHeader
        title="Incident Settings"
        description="Tenant configuration for ZenDev Software Technologies (persisted in browser storage)."
      />

      <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-6 items-start">
        {/* Left-nav Tab Rail */}
        <nav
          aria-label="Settings sections"
          className="rounded-lg border border-border bg-surface p-1.5 space-y-0.5"
        >
          {SETTINGS_TABS.filter((t) => !t.adminOnly || currentRole === "Admin").map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={cn(
                "w-full text-left rounded-md px-3 py-2 text-[13px] font-medium transition-colors cursor-pointer",
                activeTab === t.id
                  ? "bg-surface-3 text-primary"
                  : t.id === "danger"
                  ? "text-danger hover:bg-danger-bg/40"
                  : "text-text-muted hover:bg-surface-2 hover:text-text"
              )}
            >
              {t.label}
            </button>
          ))}
        </nav>

        {/* Settings Panel */}
        <div className="space-y-4">
          {activeTab === "matrix" && (
            <MatrixTab settings={settings} onMatrixChange={handleMatrixChange} />
          )}

          {activeTab === "categories" && <CategoriesTab settings={settings} />}

          {activeTab === "sla" && (
            <SlaTab
              settings={settings}
              updateSettings={updateSettings}
              pushToast={pushToast}
            />
          )}

          {activeTab === "routing" && (
            <RoutingTab
              settings={settings}
              updateSettings={updateSettings}
              pushToast={pushToast}
            />
          )}

          {activeTab === "notifications" && (
            <NotificationsTab
              settings={settings}
              updateSettings={updateSettings}
              userNotificationPrefs={userNotificationPrefs}
              updateUserNotificationPrefs={updateUserNotificationPrefs}
              pushToast={pushToast}
            />
          )}

          {activeTab === "lifecycle" && (
            <LifecycleTab
              settings={settings}
              updateSettings={updateSettings}
              pushToast={pushToast}
            />
          )}

          {activeTab === "users" && currentRole === "Admin" && <UsersTab />}

          {activeTab === "danger" && (
            <DangerZoneTab onRequestReset={() => setResetOpen(true)} />
          )}
        </div>
      </div>

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset demo data?"
        description="This will restore all 120 seed incidents, alerts, saved views, and tenant settings to their initial state."
        confirmLabel="Reset demo data"
        variant="danger"
        confirmTextRequired="RESET"
        onConfirm={() => {
          resetDemoData();
          setResetOpen(false);
          pushToast({ title: "Demo data restored", variant: "success" });
        }}
      />
    </div>
  );
}
