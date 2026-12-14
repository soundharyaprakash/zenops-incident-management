/**
 * Knowledge Base Articles, Known Errors, and Canned Responses
 */

export const KNOWLEDGE_ARTICLES = [
  {
    id: "KB-001042",
    type: "Knowledge",
    title: "Outlook desktop crashes when attaching files (>5 MB or SharePoint links)",
    category: "Software",
    subcategory: "Email",
    keywords: ["outlook", "crash", "crashing", "attach", "attachment", "files"],
    summary:
      "Disable hardware graphics acceleration in Outlook Options > Advanced and clear the SecureTemp folder cache.",
    workaround:
      "1. Close Outlook.\n2. Run `outlook.exe /safe` to verify add-in conflict.\n3. Disable 'ZenDoc PDF Preview' COM add-in under File > Options > Add-ins.\n4. Restart Outlook normally.",
    helpfulCount: 148,
  },
  {
    id: "KE-000019",
    type: "Known Error",
    problemId: "PRB-000042",
    title: "SAP ERP & Oracle RAC intermittent ORA-12516 listener pool exhaustion after RU 19.24",
    category: "Database",
    subcategory: "Oracle RAC",
    keywords: ["sap", "oracle", "ora-12516", "timeout", "connection", "pool", "erp"],
    summary:
      "Following Oracle 19.24 PSU, idle connections from SAP work processes are not reaped within 120s.",
    workaround:
      "Temporarily increase `PROCESSES` parameter to 1500 on RAC Node 2 or run `ALTER SYSTEM REGISTER;` and recycle stuck SAP dialog work processes via SM50.",
    helpfulCount: 64,
  },
  {
    id: "KB-001088",
    type: "Knowledge",
    title: "GlobalProtect VPN tunnel drops or fails SAML handshake",
    category: "Network",
    subcategory: "VPN",
    keywords: ["vpn", "globalprotect", "tunnel", "saml", "disconnect", "branch"],
    summary:
      "Clear cached GlobalProtect portal cookies and switch gateway selection to Chennai-Primary.",
    workaround:
      "Ask user to click GlobalProtect > Settings > Sign Out, then reconnect using `vpn-chennai.zendev.in`.",
    helpfulCount: 215,
  },
  {
    id: "KB-001103",
    type: "Knowledge",
    title: "Web-Server-PRD-03 high CPU due to IIS w3wp.exe memory leak",
    category: "Software",
    subcategory: "API / Microservice",
    keywords: ["cpu", "99%", "w3wp", "web-server", "iis", "datadog", "memory"],
    summary:
      "Recycle the `CoreBankingApiPool` application pool gracefully to drain active requests before reset.",
    workaround:
      "Run `appcmd recycle apppool /apppool.name:CoreBankingApiPool` on Web-Server-PRD-03 and monitor Datadog CPU for 5 minutes.",
    helpfulCount: 39,
  },
];

export const CANNED_RESPONSES = [
  {
    id: "can-1",
    label: "Acknowledge & investigating",
    text: "Hi, we have received your incident and our engineering team is actively investigating. We will share an update shortly.",
  },
  {
    id: "can-2",
    label: "Requesting screenshot / logs",
    text: "Could you please share a screenshot of the exact error message and the approximate time it occurred so we can trace the logs?",
  },
  {
    id: "can-3",
    label: "Workaround applied — verify",
    text: "We have applied a temporary workaround on our side. Please test the service and let us know if you are able to proceed.",
  },
  {
    id: "can-4",
    label: "Resolved — confirmation",
    text: "This issue has been resolved. If you continue to experience any trouble, please reply to this ticket within 3 days to reopen it.",
  },
];
