/**
 * @typedef {Object} AssignmentGroup
 * @property {string} id
 * @property {string} name
 * @property {string} email
 * @property {string} onCallUserId
 * @property {string} onCallSchedule
 * @property {string} managerId
 * @property {string} description
 */

/** @type {AssignmentGroup[]} */
export const GROUPS = [
  {
    id: "grp-sd",
    name: "Service Desk",
    email: "servicedesk@zendev.in",
    onCallUserId: "usr-05",
    onCallSchedule: "L1 Follow-the-Sun (IST 08:00–22:00)",
    managerId: "usr-04",
    description: "First-contact triage, workplace endpoints, and access queries.",
  },
  {
    id: "grp-net",
    name: "Network Ops",
    email: "netops@zendev.in",
    onCallUserId: "usr-08",
    onCallSchedule: "Network Primary 24x7",
    managerId: "usr-07",
    description: "WAN, branch routers, VPN concentrators, firewalls, and Wi-Fi.",
  },
  {
    id: "grp-win",
    name: "Windows Ops",
    email: "winops@zendev.in",
    onCallUserId: "usr-11",
    onCallSchedule: "Infrastructure Primary 24x7",
    managerId: "usr-10",
    description: "Active Directory, Exchange/Outlook, Windows Server fleet.",
  },
  {
    id: "grp-dba",
    name: "DBA",
    email: "dba@zendev.in",
    onCallUserId: "usr-13",
    onCallSchedule: "Database On-Call 24x7",
    managerId: "usr-12",
    description: "Oracle RAC, PostgreSQL clusters, backup & replication.",
  },
  {
    id: "grp-app",
    name: "App Support",
    email: "appsupport@zendev.in",
    onCallUserId: "usr-15",
    onCallSchedule: "Core Apps Tier-2",
    managerId: "usr-14",
    description: "SAP ERP, Payroll, Core Banking API, internal microservices.",
  },
  {
    id: "grp-sec",
    name: "Security Ops",
    email: "soc@zendev.in",
    onCallUserId: "usr-18",
    onCallSchedule: "SOC Tier-2 24x7",
    managerId: "usr-17",
    description: "Okta SSO, IAM anomalies, endpoint threat response.",
  },
  {
    id: "grp-airtel",
    name: "Vendor – Airtel",
    email: "noc-enterprise@airtel.com",
    onCallUserId: "usr-20",
    onCallSchedule: "Carrier SLA Escalation",
    managerId: "usr-07",
    description: "Managed MPLS, leased lines, and branch ISP circuits.",
  },
];

export const GROUP_MAP = Object.fromEntries(GROUPS.map((g) => [g.id, g]));
