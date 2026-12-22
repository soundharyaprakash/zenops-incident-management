"use client";

import React from "react";
import {
  AlertCircle,
  Flame,
  Clock,
  User,
  Users,
  Server,
  Layers,
  Lock,
  Mail,
  ShieldCheck,
  BookOpen,
  Wrench,
  GitBranch,
  Activity,
  Settings,
  Kanban,
  LayoutDashboard,
  ListTodo,
  History,
  Crown,
} from "lucide-react";

/**
 * Canonical Icon Mapping (Lucide, 16px default, 1.5 stroke)
 * One icon per concept across all ZenOps Incident screens.
 */
export const ICON_MAP = {
  incident: { icon: AlertCircle, label: "Incident" },
  major: { icon: Flame, label: "Major Incident" },
  sla: { icon: Clock, label: "SLA / Timer" },
  caller: { icon: User, label: "Caller / Assignee" },
  group: { icon: Users, label: "Assignment Group" },
  vip: { icon: Crown, label: "VIP Caller" },
  ci: { icon: Server, label: "Configuration Item" },
  service: { icon: Layers, label: "Business Service" },
  workNote: { icon: Lock, label: "Work Note (Internal)" },
  comment: { icon: Mail, label: "Additional Comment (Public)" },
  audit: { icon: History, label: "Audit Trail" },
  knowledge: { icon: BookOpen, label: "Knowledge / Known Error" },
  problem: { icon: Wrench, label: "Problem" },
  relation: { icon: GitBranch, label: "Parent / Child Link" },
  alert: { icon: Activity, label: "Monitoring Alert" },
  security: { icon: ShieldCheck, label: "RBAC / Security" },
  queue: { icon: ListTodo, label: "Incident Queue" },
  board: { icon: Kanban, label: "Kanban Board" },
  dashboard: { icon: LayoutDashboard, label: "Operations Dashboard" },
  settings: { icon: Settings, label: "Settings" },
};

/**
 * @param {{ name: keyof typeof ICON_MAP, className?: string }} props
 */
export function AppIcon({ name, className = "h-4 w-4 shrink-0" }) {
  const entry = ICON_MAP[name];
  if (!entry) return null;
  const Icon = entry.icon;
  return <Icon className={className} strokeWidth={1.5} aria-hidden="true" />;
}
