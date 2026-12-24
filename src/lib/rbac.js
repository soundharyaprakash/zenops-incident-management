"use client";

import { useIncidentStore } from "@/store/useIncidentStore";
import {
  ROLE_PERMISSIONS,
  filterIncidentForRole,
  hasPermission,
  isOwnIncident,
  isRequesterRole,
} from "@/lib/rules/rbacRules";

export {
  ROLE_PERMISSIONS,
  filterIncidentForRole,
  hasPermission,
  isOwnIncident,
  isRequesterRole,
};

/**
 * Hook returning whether the current role has `permission`.
 * @param {string} permission
 * @returns {boolean}
 */
export function usePermission(permission) {
  const role = useIncidentStore((s) => s.currentRole);
  return hasPermission(role, permission);
}
