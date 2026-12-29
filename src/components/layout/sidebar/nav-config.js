import {
  UserCheck,
  ListTodo,
  Kanban,
  LayoutDashboard,
  Flame,
  Clock,
  Activity,
  History,
  Settings,
} from "lucide-react";

/**
 * Grouped Sidebar Navigation Configuration
 */
export const NAV_SECTIONS = [
  {
    id: "work",
    label: "WORK",
    items: [
      {
        id: "my-work",
        label: "My Work",
        href: "/incidents?view=view-my-open",
        icon: UserCheck,
        badgeKey: "myWork",
        shortcutHint: "G+M",
      },
      {
        id: "queue",
        label: "Incident Queue",
        href: "/incidents",
        icon: ListTodo,
        badgeKey: "queue",
        shortcutHint: "G+Q",
      },
      {
        id: "board",
        label: "Board",
        href: "/incidents/board",
        icon: Kanban,
        shortcutHint: "G+B",
        agentOnly: true,
      },
    ],
  },
  {
    id: "monitor",
    label: "MONITOR",
    items: [
      {
        id: "dashboard",
        label: "Dashboard",
        href: "/incidents/dashboard",
        icon: LayoutDashboard,
        shortcutHint: "G+D",
        agentOnly: true,
      },
      {
        id: "major",
        label: "Major Incidents",
        href: "/incidents/major",
        icon: Flame,
        badgeKey: "major",
        agentOnly: true,
      },
      {
        id: "sla",
        label: "SLA Monitor",
        href: "/incidents/sla",
        icon: Clock,
        badgeKey: "sla",
        agentOnly: true,
      },
      {
        id: "alerts",
        label: "Monitoring Alerts",
        href: "/incidents/alerts",
        icon: Activity,
        badgeKey: "alerts",
        agentOnly: true,
      },
      {
        id: "audit",
        label: "Audit Log",
        href: "/incidents/audit",
        icon: History,
        adminOnly: true,
      },
    ],
  },
  {
    id: "admin",
    label: "ADMIN",
    items: [
      {
        id: "settings",
        label: "Settings",
        href: "/incidents/settings",
        icon: Settings,
        adminOnly: true,
      },
    ],
  },
];

export const SYSTEM_VIEW_IDS = new Set([
  "view-all",
  "view-my-open",
  "view-p1-p2-unassigned",
  "view-breaching-1h",
  "view-on-hold-vendor",
]);

export function formatBadgeCount(n) {
  if (!n || n <= 0) return null;
  return n > 99 ? "99+" : String(n);
}
