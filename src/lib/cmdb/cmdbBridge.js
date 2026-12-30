/**
 * Read-only CMDB bridge for Next.js Multi-Zones shared localStorage.
 *
 * Strictly READ-ONLY: never writes or deletes any CMDB localStorage key.
 * All UI consumers should read via `useCmdbData()` from `CmdbDataProvider`
 * to stay hydration-safe and reactive to `storage` events.
 */

import { GROUPS } from "@/data/groups";
import { USERS } from "@/data/users";

export const CMDB_CIS_KEY = "zenops_cmdb_cis_ZenDev_Software_Technologies";
export const CMDB_RELS_KEY = "zenops_cmdb_rels_ZenDev_Software_Technologies";

/**
 * Phase 2A mapping from legacy Incident `ci-*` IDs to CMDB ZenDev IDs.
 * Mirrors `Zenops-frontend-desgin/src/lib/cmdb/seed-incident-cis.ts`.
 */
export const INCIDENT_TO_CMDB_CI_ID_MAP = {
  "ci-okta": "CI-1007",
  "ci-vpn-gw": "CI-2001",
  "ci-airtel-mpls": "CI-2002",
  "ci-chennai-rtr": "CI-2003",
  "ci-wifi-ctrl": "CI-2004",
  "ci-web-prd-03": "CI-2005",
  "ci-oracle-rac": "CI-2006",
  "ci-exchange-01": "CI-2007",
  "ci-sap-prd": "CI-2008",
  "ci-payroll-01": "CI-2009",
  "ci-banking-gw": "CI-2010",
  "ci-dell-fleet": "CI-2011",
};

const SUPPORT_GROUP_NAME_TO_ID = {
  "database administration (dba)": "grp-dba",
  "network & security operations": "grp-net",
  "identity & access management": "grp-sec",
  "enterprise workplace systems": "grp-win",
  "core infrastructure & cloud ops": "grp-app",
  "platform reliability engineering": "grp-app",
  "enterprise billing & finops": "grp-app",
  "enterprise applications": "grp-app",
  "digital channels engineering": "grp-app",
  "incident management tier 3": "grp-sd",
};

const INCIDENT_GROUP_BY_NAME = Object.fromEntries(
  GROUPS.map((g) => [g.name.trim().toLowerCase(), g.id])
);

const INCIDENT_USER_BY_NAME = Object.fromEntries(
  USERS.map((u) => [u.name.trim().toLowerCase(), u.id])
);

function normalizePersonName(raw) {
  return String(raw || "")
    .replace(/\s*\([^)]*\)\s*/g, "")
    .trim()
    .toLowerCase();
}

export function mapLegacyCiId(ciId) {
  if (!ciId || typeof ciId !== "string") return ciId;
  return INCIDENT_TO_CMDB_CI_ID_MAP[ciId] || ciId;
}

function mapCiClass(rawCi) {
  const cls = String(rawCi?.ciClass || rawCi?.class || "").trim();
  const nameLower = String(rawCi?.name || "").toLowerCase();
  switch (cls) {
    case "Network Device":
    case "Network":
    case "Security Devices":
      return "Network";
    case "Server/VM":
    case "Container/Pod":
    case "Cloud Resource":
    case "Server":
      return "Server";
    case "Database":
      return "Database";
    case "Endpoint":
      return "Endpoint";
    case "Identity":
      return "Identity";
    case "SaaS Subscription":
      return rawCi?.id === "CI-1007" ||
        nameLower.includes("okta") ||
        nameLower.includes("sso") ||
        nameLower.includes("identity")
        ? "Identity"
        : "Application";
    case "Application":
    case "Business Service":
    case "Service Offering":
    default:
      return cls || "Application";
  }
}

function mapEnvironment(env) {
  if (!env || typeof env !== "string") return null;
  const trimmed = env.trim();
  if (trimmed === "Production") return "Production";
  if (trimmed === "Staging" || trimmed === "Staging/QA") return "Staging/QA";
  if (trimmed === "QA / Test" || trimmed === "Test") return "Test";
  if (trimmed === "Development") return "Development";
  if (trimmed === "DR / Disaster Recovery" || trimmed === "DR") return "DR";
  return trimmed;
}

function mapOwner(rawOwner) {
  if (!rawOwner || typeof rawOwner !== "string") {
    return { ownerId: null, ownerName: "" };
  }
  const normalized = normalizePersonName(rawOwner);
  const ownerId = INCIDENT_USER_BY_NAME[normalized] || null;
  return { ownerId, ownerName: rawOwner };
}

function mapSupportGroup(rawCi) {
  // Approved override: Dell Latitude fleet routes to Service Desk (`grp-sd`)
  if (
    rawCi?.id === "CI-2011" ||
    rawCi?.attributes?.incidentCiId === "ci-dell-fleet"
  ) {
    return {
      supportGroupId: "grp-sd",
      supportGroupName: rawCi?.supportGroup || "Service Desk",
    };
  }

  // Prefer explicit original Incident group stored in CMDB attributes when present
  const attrGroup = rawCi?.attributes?.incidentSupportGroup;
  if (attrGroup && typeof attrGroup === "string") {
    const matched = INCIDENT_GROUP_BY_NAME[attrGroup.trim().toLowerCase()];
    if (matched) {
      return {
        supportGroupId: matched,
        supportGroupName: rawCi?.supportGroup || attrGroup,
      };
    }
  }

  const rawGroup = String(rawCi?.supportGroup || "").trim();
  if (!rawGroup) {
    return { supportGroupId: null, supportGroupName: "" };
  }
  const mappedId = SUPPORT_GROUP_NAME_TO_ID[rawGroup.toLowerCase()] || null;
  return { supportGroupId: mappedId, supportGroupName: rawGroup };
}

function buildAdjacencyFromRelationships(rels = []) {
  const upstreamById = new Map();
  const downstreamById = new Map();

  const add = (map, fromId, toId) => {
    if (!fromId || !toId || fromId === toId) return;
    if (!map.has(fromId)) map.set(fromId, new Set());
    map.get(fromId).add(toId);
  };

  for (const rel of rels) {
    if (!rel || rel.status === "retired") continue;
    const parent = rel.parentCiId;
    const child = rel.childCiId;
    const type = rel.relationshipType;
    if (!parent || !child) continue;

    switch (type) {
      case "Contains":
      case "Provides to":
        // child depends on parent
        add(upstreamById, child, parent);
        add(downstreamById, parent, child);
        break;
      case "Connects to":
        // bidirectional dependency
        add(upstreamById, parent, child);
        add(downstreamById, child, parent);
        add(upstreamById, child, parent);
        add(downstreamById, parent, child);
        break;
      case "Depends on":
      case "Hosted on":
      case "Runs on":
      case "Managed by":
      case "Owned by":
      default:
        // parent depends on child (CMDB impact-logic.ts convention)
        add(upstreamById, parent, child);
        add(downstreamById, child, parent);
        break;
    }
  }

  return { upstreamById, downstreamById };
}

function mapRecentChanges(rawCi) {
  if (Array.isArray(rawCi?.recentChanges)) return rawCi.recentChanges;
  if (!Array.isArray(rawCi?.related_records)) return [];
  return rawCi.related_records
    .filter((r) => r && r.type === "Change")
    .map((r) => ({
      id: r.number || r.id,
      title: r.shortDescription || r.title || r.number || r.id,
      state: r.state || "Implemented",
      deployedAt: r.openedAt || r.deployedAt || "",
    }));
}

export function adaptCmdbCi(rawCi, upstreamIds = [], downstreamIds = []) {
  const { ownerId, ownerName } = mapOwner(rawCi?.owner);
  const { supportGroupId, supportGroupName } = mapSupportGroup(rawCi);
  const locationText =
    rawCi?.location && typeof rawCi.location === "object"
      ? rawCi.location.name || ""
      : String(rawCi?.location || "");

  return {
    id: rawCi.id,
    name: rawCi.name || rawCi.id,
    class: mapCiClass(rawCi),
    ciClass: rawCi.ciClass || rawCi.class || "",
    environment: mapEnvironment(rawCi.environment),
    location: locationText,
    locationId: rawCi.locationId ?? null,
    businessServiceId: rawCi.attributes?.incidentServiceId || null,
    businessCriticality: rawCi.businessCriticality || null,
    operationalStatus: rawCi.operationalStatus || null,
    supportGroupId,
    supportGroupName,
    ownerId,
    ownerName,
    trustScore: typeof rawCi.trustScore === "number" ? rawCi.trustScore : 0,
    hostname: rawCi.attributes?.hostname || rawCi.identificationKeys?.fqdn || rawCi.fqdn || "",
    upstreamIds,
    downstreamIds,
    recentChanges: mapRecentChanges(rawCi),
  };
}

export const SSR_CMDB_SNAPSHOT = Object.freeze({
  status: "ssr",
  cis: [],
  ciMap: {},
  rels: [],
});

/**
 * Read-only snapshot from CMDB's ZenDev localStorage keys.
 * Never writes or deletes any key.
 * @returns {{ status: "ssr" | "missing" | "ready", cis: Array, ciMap: Object, rels: Array }}
 */
export function readCmdbSnapshot() {
  if (typeof window === "undefined") {
    return SSR_CMDB_SNAPSHOT;
  }

  let rawCisText = null;
  let rawRelsText = null;
  try {
    rawCisText = window.localStorage.getItem(CMDB_CIS_KEY);
    rawRelsText = window.localStorage.getItem(CMDB_RELS_KEY);
  } catch {
    return { status: "missing", cis: [], ciMap: {}, rels: [] };
  }

  if (rawCisText === null) {
    return { status: "missing", cis: [], ciMap: {}, rels: [] };
  }

  let parsedCis = null;
  try {
    parsedCis = JSON.parse(rawCisText);
  } catch {
    return { status: "missing", cis: [], ciMap: {}, rels: [] };
  }

  if (!Array.isArray(parsedCis)) {
    return { status: "missing", cis: [], ciMap: {}, rels: [] };
  }

  let parsedRels = [];
  if (rawRelsText) {
    try {
      const candidate = JSON.parse(rawRelsText);
      if (Array.isArray(candidate)) parsedRels = candidate;
    } catch {
      parsedRels = [];
    }
  }

  const { upstreamById, downstreamById } = buildAdjacencyFromRelationships(parsedRels);

  const cis = parsedCis
    .filter((c) => c && typeof c === "object" && c.id)
    .map((rawCi) =>
      adaptCmdbCi(
        rawCi,
        Array.from(upstreamById.get(rawCi.id) || []),
        Array.from(downstreamById.get(rawCi.id) || [])
      )
    );

  const ciMap = Object.fromEntries(cis.map((c) => [c.id, c]));

  return {
    status: "ready",
    cis,
    ciMap,
    rels: parsedRels,
  };
}
