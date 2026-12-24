/**
 * Idempotent v5 -> v6 store migration (Phase 5).
 * Pure JS with zero path aliases so Node's built-in `node --test` imports it directly.
 *
 * Rules:
 * - Ensure every audit entry has a `source` field (default "legacy").
 * - Ensure `attachments` array exists on incidents (metadata only, strip any stray `data`/`content`/`base64`).
 * - Cap `notifications` (max 50) and `notificationLog` (max 100).
 * - Do NOT generate retroactive notifications for already-recorded warnings/breaches.
 */

import { MAX_DELIVERY_LOG, MAX_NOTIFICATIONS } from "../rules/notifications.js";

function sanitizeAttachmentMeta(att) {
  if (!att || typeof att !== "object") return null;
  return {
    id: att.id || `att-${Math.random().toString(36).slice(2, 8)}`,
    name: String(att.name || "attachment"),
    size: Number(att.size) || 0,
    type: String(att.type || "application/octet-stream"),
    uploadedAt: att.uploadedAt || new Date().toISOString(),
    uploadedBy: att.uploadedBy || "usr-system",
    scanStatus: ["Pending", "Clean", "Quarantined"].includes(att.scanStatus)
      ? att.scanStatus
      : "Clean",
  };
}

export function migrateStoreV5ToV6(persistedState) {
  if (!persistedState || typeof persistedState !== "object") return persistedState;

  const incidents = Array.isArray(persistedState.incidents)
    ? persistedState.incidents.map((inc) => {
        if (!inc || typeof inc !== "object") return inc;
        return {
          ...inc,
          audit: Array.isArray(inc.audit)
            ? inc.audit.map((a) => (a && !a.source ? { ...a, source: "legacy" } : a))
            : [],
          attachments: Array.isArray(inc.attachments)
            ? inc.attachments.map(sanitizeAttachmentMeta).filter(Boolean)
            : [],
        };
      })
    : [];

  const notifications = Array.isArray(persistedState.notifications)
    ? persistedState.notifications.slice(0, MAX_NOTIFICATIONS)
    : [];

  const notificationLog = Array.isArray(persistedState.notificationLog)
    ? persistedState.notificationLog.slice(0, MAX_DELIVERY_LOG)
    : [];

  return {
    ...persistedState,
    incidents,
    notifications,
    notificationLog,
  };
}
