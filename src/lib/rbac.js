"use client";

import { useIncidentStore } from "@/store/useIncidentStore";

const ROLE_PERMISSIONS = {
  "Service Desk Agent": [
    "incident:read",
    "incident:create",
    "incident:assign",
    "incident:comment",
    "incident:resolve",
  ],
  Resolver: [
    "incident:read",
    "incident:create",
    "incident:assign",
    "incident:comment",
    "incident:resolve",
    "incident:reopen",
  ],
  "Incident Manager": [
    "incident:read",
    "incident:create",
    "incident:assign",
    "incident:comment",
    "incident:resolve",
    "incident:reopen",
    "incident:cancel",
    "incident:promote_major",
    "settings:read",
  ],
  "Major Incident Manager": [
    "incident:read",
    "incident:create",
    "incident:assign",
    "incident:comment",
    "incident:resolve",
    "incident:reopen",
    "incident:cancel",
    "incident:promote_major",
    "major:command",
  ],
  Admin: [
    "incident:read",
    "incident:create",
    "incident:assign",
    "incident:comment",
    "incident:resolve",
    "incident:reopen",
    "incident:cancel",
    "incident:promote_major",
    "major:command",
    "settings:read",
    "settings:write",
  ],
};

/**
 * Check if a role has a specific permission.
 * @param {string} role
 * @param {string} permission
 * @returns {boolean}
 */
export function hasPermission(role, permission) {
  return (ROLE_PERMISSIONS[role] || []).includes(permission);
}

/**
 * Hook returning whether the current mock role has `permission`.
 * @param {string} permission
 * @returns {boolean}
 */
export function usePermission(permission) {
  const role = useIncidentStore((s) => s.currentRole);
  return hasPermission(role, permission);
}
