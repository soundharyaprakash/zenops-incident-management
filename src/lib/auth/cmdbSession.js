"use client";

import { USERS } from "@/data/users";
import { ROLE_DEFAULT_USER, ROLES } from "@/store/useIncidentStore";

export const CMDB_SESSION_COOKIE_NAME = "zenops_session";
export const CMDB_AUTH_STORAGE_KEY = "zenops_auth_session";

const ROLE_MAP = {
  Admin: "Admin",
  "CMDB Administrator": "Admin",
  "Break-glass Administrator": "Admin",
  "CMDB Manager": "Incident Manager",
  "CMDB Owner": "Incident Manager",
  "Data Steward": "Incident Manager",
  "Change Manager": "Incident Manager",
  "Service Owner": "Incident Manager",
  "Incident Manager": "Incident Manager",
  "Major Incident Manager": "Major Incident Manager",
  "Service Desk Agent": "Service Desk Agent",
  "Support Group Manager": "Resolver",
  "Incident / Problem Analyst": "Resolver",
  "Discovery / Integration Admin": "Resolver",
  Editor: "Resolver",
  Resolver: "Resolver",
  Auditor: "Requester",
  "Executive / Report Viewer": "Requester",
  Viewer: "Requester",
  Requester: "Requester",
};

function getCookie(name) {
  if (typeof document === "undefined") return null;
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop()?.split(";").shift() || null;
  return null;
}

function mapCmdbRoleToIncidentRole(rawRole) {
  if (!rawRole || typeof rawRole !== "string") return "Incident Manager";
  const trimmed = rawRole.trim();
  if (ROLES.includes(trimmed)) return trimmed;
  return ROLE_MAP[trimmed] || "Incident Manager";
}

function matchIncidentUserId(email, name, mappedRole) {
  const emailLower = String(email || "").trim().toLowerCase();
  const nameLower = String(name || "").trim().toLowerCase();

  if (emailLower) {
    const byEmail = USERS.find((u) => String(u.email || "").toLowerCase() === emailLower);
    if (byEmail) return byEmail.id;
  }
  if (nameLower) {
    const byName = USERS.find((u) => String(u.name || "").toLowerCase() === nameLower);
    if (byName) return byName.id;
  }
  return ROLE_DEFAULT_USER[mappedRole] || "usr-04";
}

/**
 * Read CMDB's `zenops_session` cookie (same source of truth as CMDB middleware).
 * Returns null if the cookie is absent, malformed, or expired.
 */
export function getCmdbSession() {
  if (typeof window === "undefined") return null;
  const rawCookie = getCookie(CMDB_SESSION_COOKIE_NAME);
  if (!rawCookie) return null;

  try {
    const normalized = decodeURIComponent(rawCookie).replace(/^"(.*)"$/, "$1");
    const decoded = JSON.parse(decodeURIComponent(escape(atob(normalized))));
    if (
      !decoded ||
      typeof decoded.expiresAt !== "number" ||
      decoded.expiresAt <= Date.now()
    ) {
      return null;
    }

    const mappedRole = mapCmdbRoleToIncidentRole(decoded.role);
    const name = String(decoded.name || decoded.email || "ZenOps User").trim();
    const email = String(decoded.email || "").trim();
    const userId = matchIncidentUserId(email, name, mappedRole);

    return {
      userId,
      cmdbUserId: decoded.userId || null,
      email,
      name,
      role: mappedRole,
      cmdbRole: decoded.role || mappedRole,
      tenantId: decoded.tenantId || null,
      tenantName: decoded.tenantName || null,
      expiresAt: decoded.expiresAt,
      isCmdbSession: true,
    };
  } catch {
    return null;
  }
}

/**
 * Clear CMDB's localStorage auth session entry when the user explicitly clicks Sign out.
 * The `zenops_session` cookie is expired by navigating to CMDB's `/logout` route.
 */
export function clearCmdbLocalSession() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(CMDB_AUTH_STORAGE_KEY);
  } catch {
    // ignore
  }
}
