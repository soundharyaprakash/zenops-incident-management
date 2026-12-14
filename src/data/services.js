/**
 * Business Services, Categories -> Subcategories, Channels, On-Hold Reasons, Resolution Codes
 */

export const BUSINESS_SERVICES = [
  {
    id: "svc-vpn",
    name: "Company VPN",
    criticality: "Tier 1 – Mission Critical",
    revenueCritical: true,
    ownerId: "usr-08",
    defaultGroupId: "grp-net",
    costPerHourInr: 420000,
    offerings: ["GlobalProtect Remote Access", "Site-to-Site Branch IPsec"],
  },
  {
    id: "svc-mail",
    name: "Outlook / Exchange",
    criticality: "Tier 1 – Business Critical",
    revenueCritical: false,
    ownerId: "usr-10",
    defaultGroupId: "grp-win",
    costPerHourInr: 185000,
    offerings: ["Exchange Online Hybrid", "Outlook Desktop Client"],
  },
  {
    id: "svc-sap",
    name: "ERP (SAP)",
    criticality: "Tier 1 – Mission Critical",
    revenueCritical: true,
    ownerId: "usr-14",
    defaultGroupId: "grp-app",
    costPerHourInr: 550000,
    offerings: ["SAP S/4HANA Finance", "SAP Procurement"],
  },
  {
    id: "svc-payroll",
    name: "Payroll",
    criticality: "Tier 2 – High",
    revenueCritical: false,
    ownerId: "usr-15",
    defaultGroupId: "grp-app",
    costPerHourInr: 140000,
    offerings: ["India Payroll Engine", "Payslip Self-Service"],
  },
  {
    id: "svc-banking",
    name: "Core Banking API",
    criticality: "Tier 1 – Mission Critical",
    revenueCritical: true,
    ownerId: "usr-16",
    defaultGroupId: "grp-app",
    costPerHourInr: 780000,
    offerings: ["IMPS/NEFT Settlement Gateway", "Customer Ledger API"],
  },
  {
    id: "svc-okta",
    name: "Okta SSO",
    criticality: "Tier 1 – Mission Critical",
    revenueCritical: true,
    ownerId: "usr-18",
    defaultGroupId: "grp-sec",
    costPerHourInr: 390000,
    offerings: ["Workforce Identity & MFA", "SAML App Federation"],
  },
  {
    id: "svc-wifi",
    name: "Corporate Wi-Fi",
    criticality: "Tier 2 – High",
    revenueCritical: false,
    ownerId: "usr-09",
    defaultGroupId: "grp-net",
    costPerHourInr: 95000,
    offerings: ["ZenDev-Corp 802.1X", "Guest Portal"],
  },
  {
    id: "svc-endpoint",
    name: "Workplace Endpoints",
    criticality: "Tier 3 – Standard",
    revenueCritical: false,
    ownerId: "usr-05",
    defaultGroupId: "grp-sd",
    costPerHourInr: 45000,
    offerings: ["Managed Dell Latitude", "VDI Virtual Desktop"],
  },
];

export const SERVICE_MAP = Object.fromEntries(BUSINESS_SERVICES.map((s) => [s.id, s]));

export const CATEGORY_TREE = {
  Network: ["VPN", "Wi-Fi", "Router", "Firewall", "MPLS / ISP"],
  Software: ["Email", "ERP / SAP", "Payroll", "Browser / Productivity", "API / Microservice"],
  Hardware: ["Laptop", "Monitor / Dock", "Server", "Storage"],
  Database: ["Oracle RAC", "PostgreSQL", "Replication", "Performance"],
  Security: ["SSO / MFA", "Account Lockout", "Phishing / Malware", "Access Control"],
};

export const CHANNELS = [
  "Portal",
  "Email",
  "Phone",
  "Chat",
  "Walk-in",
  "Monitoring alert",
  "API",
];

export const INCIDENT_TYPES = [
  "Service failure",
  "Degradation",
  "Service request query",
  "Security-related",
];

export const ON_HOLD_REASONS = [
  "Awaiting caller",
  "Awaiting vendor",
  "Awaiting change",
  "Awaiting problem fix",
];

export const RESOLUTION_CODES = [
  "Fixed",
  "Workaround provided",
  "Cannot reproduce",
  "User error",
  "Duplicate",
  "Caused by change",
  "Third-party fix",
];
