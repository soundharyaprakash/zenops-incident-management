import test from "node:test";
import assert from "node:assert/strict";
import {
  buildLocationTreeCore,
  isActiveIncident,
  matchesLocationFilterCore,
  resolveRecordLocationIds,
} from "../src/lib/location/locationRules.js";

const SAMPLE_LOCATIONS = [
  { id: "loc-in", name: "India", type: "Country", parentId: null },
  { id: "loc-hyd", name: "Hyderabad", type: "City", parentId: "loc-in" },
  { id: "loc-hyd-dc1", name: "Hyderabad DC1", type: "Data Center", parentId: "loc-hyd" },
  { id: "loc-maa", name: "Chennai", type: "City", parentId: "loc-in" },
];

const SAMPLE_CIS = {
  "ci-1": { locationId: "loc-hyd" },
  "ci-2": { locationId: "loc-hyd-dc1" },
  "ci-3": { locationId: "loc-maa" },
};

test("counts open (active) incidents only — excludes Resolved, Closed, Cancelled", () => {
  assert.equal(isActiveIncident({ state: "New" }), true);
  assert.equal(isActiveIncident({ state: "In Progress" }), true);
  assert.equal(isActiveIncident({ state: "On Hold" }), true);
  assert.equal(isActiveIncident({ state: "Resolved" }), false);
  assert.equal(isActiveIncident({ state: "Closed" }), false);
  assert.equal(isActiveIncident({ state: "Cancelled" }), false);

  const records = [
    { id: "INC-1", state: "New", locationId: "loc-hyd" },
    { id: "INC-2", state: "Resolved", locationId: "loc-hyd" },
    { id: "INC-3", state: "Closed", locationId: "loc-hyd" },
    { id: "INC-4", state: "Cancelled", locationId: "loc-maa" },
    { id: "INC-5", state: "In Progress", locationId: null },
  ];

  const tree = buildLocationTreeCore(SAMPLE_LOCATIONS, records, { ciMap: SAMPLE_CIS });
  assert.equal(tree.nodesById.get("loc-hyd").totalCount, 1);
  assert.equal(tree.nodesById.get("loc-maa").totalCount, 0);
  assert.equal(tree.unassignedCount, 1);
});

test("parent-child rollup deduplicates incidents affecting both parent and child", () => {
  const records = [
    { id: "INC-10", state: "New", locationId: "loc-hyd", affectedCiIds: ["ci-2"] }, // hyd + hyd-dc1
    { id: "INC-11", state: "Assigned", ciIds: ["ci-1", "ci-3"] }, // hyd + maa
  ];

  const tree = buildLocationTreeCore(SAMPLE_LOCATIONS, records, { ciMap: SAMPLE_CIS });
  assert.equal(tree.nodesById.get("loc-hyd-dc1").totalCount, 1);
  assert.equal(tree.nodesById.get("loc-hyd").totalCount, 2); // INC-10 counted ONCE, INC-11 once
  assert.equal(tree.nodesById.get("loc-maa").totalCount, 1); // INC-11
  assert.equal(tree.nodesById.get("loc-in").totalCount, 2); // INC-10 + INC-11, NEVER double-counted
});

test("affectedCiIds, ciIds, and ciId all match filter without duplicates", () => {
  const rec = { id: "INC-20", state: "New", ciId: "ci-1", affectedCiIds: ["ci-3"], ciIds: ["ci-2"] };
  const ids = resolveRecordLocationIds(rec, SAMPLE_CIS);
  assert.deepEqual(ids.sort(), ["loc-hyd", "loc-hyd-dc1", "loc-maa"]);

  const tree = buildLocationTreeCore(SAMPLE_LOCATIONS, [rec], { ciMap: SAMPLE_CIS });
  assert.equal(matchesLocationFilterCore(rec, ["loc-maa"], tree.descendantsById, SAMPLE_CIS), true);
  assert.equal(matchesLocationFilterCore(rec, ["loc-hyd-dc1"], tree.descendantsById, SAMPLE_CIS), true);
  assert.equal(matchesLocationFilterCore(rec, ["loc-in"], tree.descendantsById, SAMPLE_CIS), true);
  assert.equal(matchesLocationFilterCore(rec, ["__unassigned__"], tree.descendantsById, SAMPLE_CIS), false);
});
