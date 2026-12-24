# ZenOps Incident Management — Backend Implementation TODO

This repository is a frontend-only prototype using Next.js 14 App Router, Zustand (`localStorage`), and deterministic rule modules under `src/lib/rules/`. The items below are intentionally deferred until a real backend service is introduced.

## 1. Authentication, Authorization & Tenant Isolation
- **Real Authentication**: Replace client-side role switching (`useIncidentStore.currentRole`) with SSO/OIDC (SAML 2.0 / OAuth 2.0) and signed HTTP-only session cookies or short-lived JWTs.
- **Server-Side Permission Checks**: Re-enforce all RBAC rules (`src/lib/rules/rbacRules.js`) and narrow Requester rules (`Resolved -> Closed`, `Resolved -> In Progress`, caller-reply resume) inside API middleware and service handlers — never trust client flags.
- **Strict Tenant Isolation**: Derive `tenantId` exclusively from the authenticated session token, enforce row-level security (RLS) in Postgres on every table, and reject cross-tenant lookups with `403`/`404`.
- **Signed Inbound Email Verification**: Verify SPF/DKIM/DMARC before trusting sender addresses for email threading, comment creation, or `On Hold` resume.

## 2. REST API & Concurrency
- **Idempotency**: Require `Idempotency-Key` on `POST /api/incidents`, alert intake, and email intake endpoints to avoid duplicate tickets on retry.
- **Optimistic Concurrency**: Return `ETag` with incident `version`, require `If-Match` on `PATCH`/`POST` transitions, and return HTTP `409 Conflict` (`VERSION_CONFLICT`) when stale.
- **System-Only Endpoints**: Restrict `Assigned -> Closed` (alert auto-close), escalation sweeps, SLA warning/breach recording, and `Resolved -> Closed` auto-close jobs to authenticated internal workers.

## 3. Database & Durability
- **Persistent Relational Schema**: Move incidents, journals, append-only audit events, SLA clocks, routing rules, business calendars, typed module links, Data Steward tasks, pending email reviews, and CSAT surveys to Postgres.
- **Append-Only Audit Log**: Enforce database-level immutability (no `UPDATE`/`DELETE`) on audit records, storing `actorId`, `source`, `ip`, `userAgent`, `oldValue`, `newValue`, and UTC timestamp.
- **Monotonic Incident Numbers**: Replace `localStorage` counter with a Postgres sequence (`INC-000001`…) that never reuses numbers across deletes or rollbacks.

## 4. Event Bus, Outbox & Background Workers
- **Transactional Outbox**: Write domain events (`incident.created`, `incident.assigned`, `incident.resolved`, `sla.warning_75`, `sla.breached`) in the same DB transaction as state changes.
- **Distributed Workers**: Move `checkAndApplyEscalations`, `checkAndRecordSlaEvents`, and `checkAndAutoCloseResolved` from `TickerProvider` into reliable server-side cron/queue workers with idempotency locks.

## 5. External Integrations
- **Email, Teams & Webhooks**: Replace simulated `notificationLog` entries with SMTP/SES, Microsoft Graph/Teams webhooks, and signed outbound webhooks with retry/dead-letter queues.
- **Monitoring Event Ingestion**: Expose authenticated webhook adapters for Datadog, Prometheus Alertmanager, and Zabbix with signature validation and rate limiting.
- **External Helpdesk & Phone/CTI**: Optional bidirectional sync with Jira Service Management / ServiceNow and telephony screen-pop integration.

## 6. Files, Search, Performance & Reliability
- **File Storage & Antivirus Scanning**: Replace metadata-only `addAttachmentMetadata()` with pre-signed S3/GCS uploads, MIME validation, size limits, and async ClamAV/malware scanning before download.
- **Search Index**: Back queue/global search, duplicate detection, and similar-incident lookup with OpenSearch/Postgres full-text + vector search.
- **Load & Availability Targets**: Define SLOs (e.g., 99.9% API availability, p95 < 250ms list/detail reads), connection pooling, caching, backups, and disaster recovery drills.
- **AI Features**: Replace deterministic `getAiCategorization()` rules with audited, privacy-safe LLM/ML classification behind feature flags and human confirmation.
