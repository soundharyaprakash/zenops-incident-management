/**
 * Master Location Hierarchy, Tree Builder & Shared Location Filter Selector
 *
 * Mirrors CMDB `locations.ts` IDs for ZenDev Software Technologies (CMP_1001_ZENDEV).
 * NOTE: Per approved decision, `loc-in-hyd-dc1` ("Hyderabad DC1", Data Center) is added
 * under `loc-in-hyd`. The CMDB repo's `locations.ts` should add the same node to stay aligned.
 */

import { CI_MAP } from "@/data/cis";

export const LOCATION_UNASSIGNED_ID = "__unassigned__";
export const LOCATION_REMOTE_ID = "loc-remote-cloud";

export const ENVIRONMENT_OPTIONS = [
  "All",
  "Production",
  "Staging/QA",
  "Test",
  "Development",
  "DR",
];

/**
 * Single shared environment matcher.
 * Records without an environment (null/undefined/"") appear ONLY under "All".
 */
export function matchesEnvironmentFilter(record, selectedEnvironment = "All") {
  if (!selectedEnvironment || selectedEnvironment === "All") return true;
  const env = resolveRecordEnvironment(record);
  if (!env) return false;
  return env === selectedEnvironment;
}

/**
 * Single shared scope selector: Location -> Environment (after Tenant).
 */
export function filterByGlobalScope(
  records = [],
  selectedLocationIds = [],
  descendantsById = null,
  selectedEnvironment = "All"
) {
  return records.filter(
    (rec) =>
      matchesLocationFilter(rec, selectedLocationIds, descendantsById) &&
      matchesEnvironmentFilter(rec, selectedEnvironment)
  );
}

export const AVAILABLE_TENANTS = [
  { id: "CMP_1001_ZENDEV", name: "ZenDev Software Technologies", shortName: "ZenDev" },
];

export function getTenantSlug(tenantName = "ZenDev Software Technologies") {
  return String(tenantName).trim().replace(/\s+/g, "_");
}

/**
 * Approved ZenDev location tree (CMDB `locations.ts` IDs + `loc-in-hyd-dc1`).
 */
export const ZENDEV_LOCATION_NODES = [
  { id: "loc-reg-apac", name: "Asia Pacific", code: "REG-APAC", type: "Region", parentId: null },
  { id: "loc-reg-emea", name: "Middle East & Europe", code: "REG-EMEA", type: "Region", parentId: null },
  { id: "loc-reg-na", name: "North America", code: "REG-NA", type: "Region", parentId: null },
  { id: "loc-reg-cloud", name: "Cloud Regions", code: "REG-CLOUD", type: "Region", parentId: null },

  { id: "loc-ctry-in", name: "India", code: "CTRY-IN", type: "Country", parentId: "loc-reg-apac", country: "India" },
  { id: "loc-ctry-us", name: "United States", code: "CTRY-US", type: "Country", parentId: "loc-reg-na", country: "United States" },

  { id: "loc-zone-in-south", name: "South India", code: "ZONE-IN-SOUTH", type: "Zone", parentId: "loc-ctry-in" },
  { id: "loc-zone-in-west", name: "West India", code: "ZONE-IN-WEST", type: "Zone", parentId: "loc-ctry-in" },
  { id: "loc-zone-in-north", name: "North India", code: "ZONE-IN-NORTH", type: "Zone", parentId: "loc-ctry-in" },

  { id: "loc-in-maa", name: "Chennai", code: "CITY-IN-MAA", type: "City", parentId: "loc-zone-in-south", city: "Chennai", country: "India", latitude: 13.0827, longitude: 80.2707 },
  { id: "loc-in-blr", name: "Bangalore", code: "CITY-IN-BLR", type: "City", parentId: "loc-zone-in-south", city: "Bangalore", country: "India", latitude: 12.9716, longitude: 77.5946 },
  { id: "loc-in-hyd", name: "Hyderabad", code: "CITY-IN-HYD", type: "City", parentId: "loc-zone-in-south", city: "Hyderabad", country: "India", latitude: 17.385, longitude: 78.4867 },
  { id: "loc-in-bom", name: "Mumbai", code: "CITY-IN-BOM", type: "City", parentId: "loc-zone-in-west", city: "Mumbai", country: "India", latitude: 19.076, longitude: 72.8777 },
  { id: "loc-in-pnq", name: "Pune", code: "CITY-IN-PNQ", type: "City", parentId: "loc-zone-in-west", city: "Pune", country: "India", latitude: 18.5204, longitude: 73.8567 },
  { id: "loc-in-del", name: "Delhi NCR", code: "CITY-IN-DEL", type: "City", parentId: "loc-zone-in-north", city: "Delhi NCR", country: "India", latitude: 28.6139, longitude: 77.209 },

  // Physical sites & data centers
  { id: "loc-in-maa-office", name: "Chennai Office", code: "IN-MAA-OFF1", type: "Office", parentId: "loc-in-maa", city: "Chennai", country: "India", latitude: 12.9896, longitude: 80.2485 },
  { id: "loc-in-maa-dc1", name: "Chennai DC1 (Siruseri)", code: "CHN-DC1", type: "Data Center", parentId: "loc-in-maa", city: "Chennai", country: "India", latitude: 12.8235, longitude: 80.22 },
  { id: "loc-in-blr-office", name: "Bangalore Office", code: "BLR-OFC", type: "Office", parentId: "loc-in-blr", city: "Bangalore", country: "India", latitude: 12.9716, longitude: 77.5946 },
  { id: "loc-in-blr-dc1", name: "Bangalore DC1", code: "BLR-DC1", type: "Data Center", parentId: "loc-in-blr", city: "Bangalore", country: "India", latitude: 12.9279, longitude: 77.6762 },
  { id: "loc-in-hyd-office", name: "Hyderabad Office", code: "HYD-OFC", type: "Office", parentId: "loc-in-hyd", city: "Hyderabad", country: "India", latitude: 17.385, longitude: 78.4867 },
  { id: "loc-in-hyd-dc1", name: "Hyderabad DC1", code: "HYD-DC1", type: "Data Center", parentId: "loc-in-hyd", city: "Hyderabad", country: "India", latitude: 17.4504, longitude: 78.3808 },
  { id: "loc-in-bom-dc1", name: "Mumbai DC1", code: "IN-BOM-DC1", type: "Data Center", parentId: "loc-in-bom", city: "Mumbai", country: "India", latitude: 19.1136, longitude: 72.8997 },
  { id: "loc-in-pnq-office", name: "Pune Office", code: "PUN-OFC", type: "Office", parentId: "loc-in-pnq", city: "Pune", country: "India", latitude: 18.5204, longitude: 73.8567 },
  { id: "loc-in-del-ggn", name: "Gurgaon Office", code: "GGN-OFC", type: "Office", parentId: "loc-in-del", city: "Gurgaon", country: "India", latitude: 28.4595, longitude: 77.0266 },

  // Cloud regions
  { id: "loc-aws-ap-south-1", name: "AWS ap-south-1", code: "AWS-AP-SOUTH-1", type: "Cloud Region", parentId: "loc-reg-cloud", city: "Mumbai", country: "India", cloudProvider: "AWS", regionCode: "ap-south-1", latitude: 19.076, longitude: 72.8777 },
  { id: "loc-azure-central-india", name: "Azure Central India", code: "AZ-CENTRAL-IN", type: "Cloud Region", parentId: "loc-reg-cloud", city: "Pune", country: "India", cloudProvider: "Azure", regionCode: "centralindia", latitude: 18.5204, longitude: 73.8567 },
  { id: "loc-aws-us-east-1", name: "AWS us-east-1", code: "AWS-US-EAST-1", type: "Cloud Region", parentId: "loc-reg-cloud", city: "Ashburn", country: "United States", cloudProvider: "AWS", regionCode: "us-east-1", latitude: 39.0438, longitude: -77.4874 },
  { id: "loc-gcp-us-central1", name: "GCP us-central1", code: "GCP-US-C1", type: "Cloud Region", parentId: "loc-reg-cloud", city: "Council Bluffs", country: "United States", cloudProvider: "GCP", regionCode: "us-central1", latitude: 41.2619, longitude: -95.8608 },

  // Remote
  { id: "loc-remote-cloud", name: "Remote / Work From Home", code: "REMOTE", type: "Remote", parentId: null, city: "Multi-Region", country: "Remote & Global" },
];

export const LOCATION_BY_ID = new Map(ZENDEV_LOCATION_NODES.map((l) => [l.id, l]));

export function getLocationsForTenant() {
  return ZENDEV_LOCATION_NODES;
}

/**
 * Resolve effective locationId for an incident or alert:
 * 1. If record already has its own `locationId` (not undefined), keep it (null = explicitly Unassigned).
 * 2. Otherwise fall back to linked CI's `locationId`.
 * 3. Missing / unknown => null (Unassigned).
 */
export function resolveRecordLocationId(record) {
  if (!record) return null;
  if (Object.prototype.hasOwnProperty.call(record, "locationId") && record.locationId !== undefined) {
    return record.locationId || null;
  }
  const ci = record.ciId ? CI_MAP[record.ciId] : null;
  return ci?.locationId || null;
}

/**
 * Resolve effective environment for an incident or alert:
 * 1. If record already has its own `environment` (not undefined), keep it.
 * 2. Otherwise inherit strictly from linked CI's `environment` (null if none).
 */
export function resolveRecordEnvironment(record) {
  if (!record) return null;
  if (Object.prototype.hasOwnProperty.call(record, "environment") && record.environment !== undefined) {
    return record.environment || null;
  }
  const ci = record.ciId ? CI_MAP[record.ciId] : null;
  return ci?.environment || null;
}

export function buildLocationTree(locations = ZENDEV_LOCATION_NODES, records = []) {
  const byId = new Map();
  const childrenMap = new Map();
  const directCounts = new Map();

  locations.forEach((loc) => {
    byId.set(loc.id, loc);
    childrenMap.set(loc.id, []);
    directCounts.set(loc.id, 0);
  });

  locations.forEach((loc) => {
    if (loc.parentId && childrenMap.has(loc.parentId)) {
      childrenMap.get(loc.parentId).push(loc);
    }
  });

  let unassignedCount = 0;
  records.forEach((rec) => {
    const locId = resolveRecordLocationId(rec);
    if (locId && byId.has(locId)) {
      directCounts.set(locId, (directCounts.get(locId) || 0) + 1);
    } else {
      unassignedCount += 1;
    }
  });

  const nodesById = new Map();
  const descendantsById = new Map();

  function buildNode(loc, depth) {
    const childLocs = childrenMap.get(loc.id) || [];
    const children = childLocs.map((c) => buildNode(c, depth + 1));
    const descendantSet = new Set([loc.id]);
    let totalCount = directCounts.get(loc.id) || 0;

    children.forEach((child) => {
      totalCount += child.totalCount;
      descendantsById.get(child.location.id)?.forEach((dId) => descendantSet.add(dId));
    });

    descendantsById.set(loc.id, descendantSet);
    const node = {
      location: loc,
      depth,
      directCount: directCounts.get(loc.id) || 0,
      totalCount,
      children,
      descendantIds: Array.from(descendantSet),
    };
    nodesById.set(loc.id, node);
    return node;
  }

  const roots = locations
    .filter((loc) => !loc.parentId || !byId.has(loc.parentId))
    .map((loc) => buildNode(loc, 0));

  const validLocationIds = new Set([...byId.keys(), LOCATION_UNASSIGNED_ID]);

  return {
    roots,
    byId,
    nodesById,
    descendantsById,
    validLocationIds,
    unassignedCount,
    remoteNode: nodesById.get(LOCATION_REMOTE_ID) || null,
  };
}

export function validateLocationIdsForTenant(ids = [], locations = ZENDEV_LOCATION_NODES) {
  const valid = new Set([...locations.map((l) => l.id), LOCATION_UNASSIGNED_ID]);
  return Array.from(new Set((Array.isArray(ids) ? ids : []).filter((id) => valid.has(id))));
}

/**
 * Single shared location matcher.
 * Empty `selectedIds` means "All locations".
 * Selecting a parent node matches all of its descendants.
 */
export function matchesLocationFilter(record, selectedIds = [], descendantsById = null) {
  if (!selectedIds || selectedIds.length === 0) return true;
  const locId = resolveRecordLocationId(record);

  if (!locId) {
    return selectedIds.includes(LOCATION_UNASSIGNED_ID);
  }

  for (const sel of selectedIds) {
    if (sel === LOCATION_UNASSIGNED_ID) continue;
    if (sel === locId) return true;
    const desc = descendantsById?.get(sel);
    if (desc && desc.has(locId)) return true;
  }
  return false;
}

/**
 * Single shared selector to filter incidents or alerts by active Location scope.
 */
export function filterByLocationScope(records = [], selectedIds = [], descendantsById = null) {
  if (!selectedIds || selectedIds.length === 0) return records;
  return records.filter((rec) => matchesLocationFilter(rec, selectedIds, descendantsById));
}

export function getLocationLabel(locId, byId = LOCATION_BY_ID) {
  if (!locId) return "Unassigned";
  if (locId === LOCATION_UNASSIGNED_ID) return "Unassigned";
  return byId.get(locId)?.name || locId;
}

export function formatLocationTriggerLabel(selectedIds = [], tree) {
  if (!selectedIds || selectedIds.length === 0) {
    return { label: "All Locations", tooltip: "Showing incidents from all locations" };
  }
  if (selectedIds.length === 1) {
    const label = getLocationLabel(selectedIds[0], tree?.byId);
    return { label, tooltip: `Filtered to ${label}` };
  }
  const names = selectedIds.map((id) => getLocationLabel(id, tree?.byId));
  return {
    label: `${selectedIds.length} locations`,
    tooltip: names.join(", "),
  };
}
