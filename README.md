# ZenOps – Incident Management Module

Pure-frontend, enterprise ITSM Incident Management module for **ZenOps** (tenant: **ZenDev Software Technologies**), built with **Next.js 14 (App Router) + React 18 + JavaScript (JSX)**.

- **Zero backend / zero env vars:** Runs entirely in the browser using static fixtures (`src/data/`), Zustand state persisted to `localStorage`, and an async service layer (`src/services/incident-service.js`).
- **Light & Dark themes:** First-class CSS-variable tokens in `src/app/globals.css`, `next-themes` (`defaultTheme="system"`), and flash-free `<BrandLogo />`.

## Getting Started

```bash
npm install
npm run dev
# or production build:
npm run build && npm start
```

## Folder Structure (aligned with ZenOps CMDB)

```text
Zenops-IncidentManagement-design/
├── package.json
├── next.config.mjs
├── tailwind.config.js
├── postcss.config.js
├── jsconfig.json                     # @/* -> ./src/*
├── public/                           # Brand logos & favicon.svg
│   └── brand/
└── src/
    ├── app/                          # Next.js App Router pages
    │   ├── globals.css               # Theme tokens (Light & Dark), focus rings, reduced motion
    │   ├── layout.jsx                # Inter + JetBrains Mono, ThemeProvider, TickerProvider, AppShell
    │   ├── page.jsx                  # Redirects to /incidents
    │   ├── dev/components/page.jsx   # Component library showcase
    │   ├── portal/incidents/new/     # Simplified caller-facing Self-Service Portal form
    │   └── incidents/
    │       ├── page.jsx              # Incident Queue (virtualized DataTable, FilterBar, bulk actions, quick peek)
    │       ├── new/page.jsx          # Create Incident (agent view + AI & duplicate Live Assist)
    │       ├── [id]/page.jsx         # Incident Workspace (sticky header, StateStepper, SLA band, 3-col body)
    │       ├── dashboard/page.jsx    # Operations Dashboard (8 KPIs, Recharts, heatmap, repeat offenders)
    │       ├── board/page.jsx        # Kanban Board (@dnd-kit/core drag-and-drop + swimlanes)
    │       ├── major/                # Major Incident list & Command Center (/incidents/major/[id])
    │       ├── sla/page.jsx          # SLA Monitor
    │       ├── alerts/page.jsx       # Monitoring Alerts (Datadog, Prometheus, Zabbix, Webhook)
    │       └── settings/page.jsx     # Admin Settings (3×3 Priority matrix, SLA, routing, Reset demo data)
    ├── components/
    │   ├── itsm/                     # Domain components (PriorityBadge, StateBadge, SlaTimer, DataTable, etc.)
    │   ├── providers/                # ThemeProvider, TickerProvider (shared 1s SLA ticker)
    │   └── ui/                       # Radix-backed UI primitives
    ├── data/                         # Plain JS fixtures (120 incidents, 25 users, 12 CIs, 7 groups, alerts, KB)
    ├── lib/
    │   └── rules/                    # Pure JS business rules (calcPriority.js, stateMachine.js, slaEngine.js)
    ├── services/
    │   └── incident-service.js       # Async service layer (swap this for real REST/GraphQL calls)
    ├── store/
    │   └── useIncidentStore.js       # Zustand store + localStorage persistence
    └── utils/
        └── index.js                  # cn, formatRelativeTime, formatExactTime, copyToClipboard, getInitials
```

## Swapping the Mock Layer for a Real API

All UI components call async functions in `src/services/incident-service.js` (`listIncidents`, `getIncident`, `createIncident`, `updateIncident`, `transitionIncident`, `addJournalEntry`, `promoteToMajor`, `sendMajorUpdate`). Replace those implementations with `fetch()` calls to your backend endpoints without modifying any page or component.
