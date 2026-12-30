/**
 * Pure JS Location Tree, Active Incident Counting & Multi-CI Matching Rules.
 * Zero path aliases, zero React imports — runs in both browser and `node --test`.
 */

export const LOCATION_UNASSIGNED_ID = "__unassigned__";
export const LOCATION_REMOTE_ID = "loc-remote-cloud";
const CLOSED_STATES = new Set(["Resolved", "Closed", "Cancelled"]);

export function isActiveIncident(record) {
  if (!record || !record.state) return true;
  return !CLOSED_STATES.has(record.state);
}

/**
 * Resolve ALL unique locationIds associated with a record:
 * own `locationId`, linked `ciId`, plus any `affectedCiIds` / `ciIds` arrays.
 */
export function resolveRecordLocationIds(record, ciMap = {}) {
  if (!record) return [];
  const ids = new Set();

  if (record.locationId) {
    ids.add(record.locationId);
  }
  if (record.ciId && ciMap?.[record.ciId]?.locationId) {
    ids.add(ciMap[record.ciId].locationId);
  }
  const extraCis = [
    ...(Array.isArray(record.affectedCiIds) ? record.affectedCiIds : []),
    ...(Array.isArray(record.ciIds) ? record.ciIds : []),
  ];
  for (const ciId of extraCis) {
    const locId = ciMap?.[ciId]?.locationId;
    if (locId) ids.add(locId);
  }
  return Array.from(ids);
}

/**
 * Build hierarchical location tree with deduplicated ACTIVE (open) incident counts.
 * An incident matching multiple CIs under the same location or parent is counted ONLY ONCE.
 */
export function buildLocationTreeCore(
  locations = [],
  records = [],
  { ciMap = {}, activeOnly = true } = {}
) {
  const byId = new Map();
  const childrenMap = new Map();
  const directRecordSets = new Map();
  const directP1Sets = new Map();

  locations.forEach((loc) => {
    byId.set(loc.id, loc);
    childrenMap.set(loc.id, []);
    directRecordSets.set(loc.id, new Set());
    directP1Sets.set(loc.id, new Set());
  });

  locations.forEach((loc) => {
    if (loc.parentId && childrenMap.has(loc.parentId)) {
      childrenMap.get(loc.parentId).push(loc);
    }
  });

  const unassignedSet = new Set();
  records.forEach((rec, idx) => {
    if (activeOnly && !isActiveIncident(rec)) return;
    const recKey = rec?.id || `__idx_${idx}`;
    const locIds = resolveRecordLocationIds(rec, ciMap).filter((id) => byId.has(id));
    if (locIds.length === 0) {
      unassignedSet.add(recKey);
      return;
    }
    locIds.forEach((locId) => {
      directRecordSets.get(locId).add(recKey);
      if (Number(rec?.priority) === 1 && isActiveIncident(rec)) {
        directP1Sets.get(locId).add(recKey);
      }
    });
  });

  const nodesById = new Map();
  const descendantsById = new Map();
  const totalRecordSets = new Map();
  const totalP1Sets = new Map();

  function buildNode(loc, depth) {
    const childLocs = childrenMap.get(loc.id) || [];
    const children = childLocs.map((c) => buildNode(c, depth + 1));
    const descendantSet = new Set([loc.id]);
    const recSet = new Set(directRecordSets.get(loc.id));
    const p1Set = new Set(directP1Sets.get(loc.id));

    children.forEach((child) => {
      descendantsById.get(child.location.id)?.forEach((dId) => descendantSet.add(dId));
      totalRecordSets.get(child.location.id)?.forEach((rKey) => recSet.add(rKey));
      totalP1Sets.get(child.location.id)?.forEach((rKey) => p1Set.add(rKey));
    });

    descendantsById.set(loc.id, descendantSet);
    totalRecordSets.set(loc.id, recSet);
    totalP1Sets.set(loc.id, p1Set);

    const node = {
      location: loc,
      depth,
      directCount: directRecordSets.get(loc.id).size,
      totalCount: recSet.size,
      hasOpenP1: p1Set.size > 0,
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
    unassignedCount: unassignedSet.size,
    remoteNode: nodesById.get(LOCATION_REMOTE_ID) || null,
  };
}

/**
 * Matches if ANY of the record's locations (own or affected CIs) falls inside
 * `selectedIds` or their descendants.
 */
export function matchesLocationFilterCore(
  record,
  selectedIds = [],
  descendantsById = null,
  ciMap = {}
) {
  if (!selectedIds || selectedIds.length === 0) return true;
  const locIds = resolveRecordLocationIds(record, ciMap);

  if (locIds.length === 0) {
    return selectedIds.includes(LOCATION_UNASSIGNED_ID);
  }

  for (const sel of selectedIds) {
    if (sel === LOCATION_UNASSIGNED_ID) continue;
    const desc = descendantsById?.get(sel);
    for (const locId of locIds) {
      if (sel === locId) return true;
      if (desc && desc.has(locId)) return true;
    }
  }
  return false;
}
