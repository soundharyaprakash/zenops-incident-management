"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useIncidentStore } from "@/store/useIncidentStore";
import { useCmdbData } from "@/components/providers/CmdbDataProvider";
import { filterIncidentForRole } from "@/lib/rules/rbacRules";
import {
  ENVIRONMENT_OPTIONS,
  buildLocationTree,
  filterByGlobalScope,
  formatLocationTriggerLabel,
  getLocationsForTenant,
  getTenantSlug,
  matchesEnvironmentFilter,
  matchesLocationFilter,
  validateLocationIdsForTenant,
} from "@/lib/location/locations";

const LOCATION_STORAGE_PREFIX = "zenops_inc_location_";
const ENV_STORAGE_PREFIX = "zenops_env_";

const LocationContext = createContext(null);

function safeReadIds(key) {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function safeWriteIds(key, ids) {
  if (typeof window === "undefined") return;
  try {
    if (ids && ids.length > 0) window.localStorage.setItem(key, JSON.stringify(ids));
    else window.localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function LocationProvider({ children }) {
  const pathname = usePathname();
  const activeTenant = useIncidentStore((s) => s.activeTenant || "ZenDev Software Technologies");
  const incidents = useIncidentStore((s) => s.incidents);
  const alerts = useIncidentStore((s) => s.alerts || []);
  const currentRole = useIncidentStore((s) => s.currentRole);
  const currentUserId = useIncidentStore((s) => s.currentUserId);
  const { ciMap } = useCmdbData();

  const visibleIncidents = useMemo(
    () =>
      incidents
        .map((inc) => filterIncidentForRole(inc, currentRole, currentUserId))
        .filter(Boolean),
    [incidents, currentRole, currentUserId]
  );

  const locations = useMemo(() => getLocationsForTenant(activeTenant), [activeTenant]);
  const tenantSlug = useMemo(() => getTenantSlug(activeTenant), [activeTenant]);
  const storageKey = `${LOCATION_STORAGE_PREFIX}${tenantSlug}`;
  const envStorageKey = `${ENV_STORAGE_PREFIX}${tenantSlug}`;

  const [selectedLocationIds, setSelectedLocationIdsState] = useState([]);
  const [selectedEnvironment, setSelectedEnvironmentState] = useState("All");
  const [hydratedTenant, setHydratedTenant] = useState(null);
  const consumedInitialUrlRef = useRef(false);

  // Hydrate per-tenant location & environment selections + inbound ?location= query param
  useEffect(() => {
    if (typeof window === "undefined") return;
    let nextIds = validateLocationIdsForTenant(safeReadIds(storageKey), locations);
    let nextEnv = "All";
    try {
      const savedEnv = window.localStorage.getItem(envStorageKey);
      if (savedEnv && ENVIRONMENT_OPTIONS.includes(savedEnv)) {
        nextEnv = savedEnv;
      }
    } catch {
      // ignore
    }

    if (!consumedInitialUrlRef.current) {
      consumedInitialUrlRef.current = true;
      const params = new URLSearchParams(window.location.search);
      const locParam = params.get("location");
      if (locParam !== null) {
        const requested = locParam
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        nextIds = validateLocationIdsForTenant(requested, locations);
      }
    }

    setSelectedLocationIdsState(nextIds);
    setSelectedEnvironmentState(nextEnv);
    setHydratedTenant(activeTenant);
  }, [activeTenant, storageKey, envStorageKey, locations]);

  // Listen to browser back/forward (popstate)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      const locParam = params.get("location");
      if (locParam !== null) {
        const requested = locParam
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        setSelectedLocationIdsState(validateLocationIdsForTenant(requested, locations));
      } else {
        setSelectedLocationIdsState([]);
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [locations]);

  // Sync per-tenant localStorage & ?location= URL param (preserving all other query params)
  useEffect(() => {
    if (typeof window === "undefined" || hydratedTenant !== activeTenant) return;
    const validIds = validateLocationIdsForTenant(selectedLocationIds, locations);
    safeWriteIds(storageKey, validIds);

    const url = new URL(window.location.href);
    const prevParam = url.searchParams.get("location") || "";
    const nextParam = validIds.join(",");
    if (prevParam !== nextParam) {
      if (nextParam) url.searchParams.set("location", nextParam);
      else url.searchParams.delete("location");
      window.history.replaceState(window.history.state, "", url.toString());
    }
  }, [selectedLocationIds, hydratedTenant, activeTenant, storageKey, locations, pathname]);

  const setSelectedLocationIds = useCallback(
    (ids) => {
      setSelectedLocationIdsState(validateLocationIdsForTenant(ids, locations));
    },
    [locations]
  );

  const toggleLocationId = useCallback(
    (id) => {
      setSelectedLocationIdsState((prev) => {
        const exists = prev.includes(id);
        const next = exists ? prev.filter((item) => item !== id) : [...prev, id];
        return validateLocationIdsForTenant(next, locations);
      });
    },
    [locations]
  );

  // Persist environment selection per tenant
  useEffect(() => {
    if (typeof window === "undefined" || hydratedTenant !== activeTenant) return;
    try {
      if (selectedEnvironment && selectedEnvironment !== "All") {
        window.localStorage.setItem(envStorageKey, selectedEnvironment);
      } else {
        window.localStorage.removeItem(envStorageKey);
      }
    } catch {
      // ignore
    }
  }, [selectedEnvironment, hydratedTenant, activeTenant, envStorageKey]);

  const setSelectedEnvironment = useCallback((env) => {
    setSelectedEnvironmentState(ENVIRONMENT_OPTIONS.includes(env) ? env : "All");
  }, []);

  const clearLocationFilter = useCallback(() => {
    setSelectedLocationIdsState([]);
  }, []);

  const resetScope = useCallback(() => {
    setSelectedLocationIdsState([]);
    setSelectedEnvironmentState("All");
  }, []);

  // Build tree with INCIDENT counts (not CI counts)
  const locationTree = useMemo(
    () => buildLocationTree(locations, visibleIncidents, ciMap),
    [locations, visibleIncidents, ciMap]
  );

  const validSelectedIds = useMemo(
    () => validateLocationIdsForTenant(selectedLocationIds, locations),
    [selectedLocationIds, locations]
  );

  const isLocationFilterActive = validSelectedIds.length > 0;
  const isEnvironmentFilterActive = selectedEnvironment !== "All";
  const isScopeActive = isLocationFilterActive || isEnvironmentFilterActive;

  // Single shared selector outputs: Location -> Environment (after Tenant)
  const scopedIncidents = useMemo(
    () =>
      filterByGlobalScope(
        visibleIncidents,
        validSelectedIds,
        locationTree.descendantsById,
        selectedEnvironment,
        ciMap
      ),
    [visibleIncidents, validSelectedIds, locationTree.descendantsById, selectedEnvironment, ciMap]
  );

  const scopedAlerts = useMemo(
    () =>
      filterByGlobalScope(
        alerts,
        validSelectedIds,
        locationTree.descendantsById,
        selectedEnvironment,
        ciMap
      ),
    [alerts, validSelectedIds, locationTree.descendantsById, selectedEnvironment, ciMap]
  );

  const isRecordInScope = useCallback(
    (record) =>
      matchesLocationFilter(record, validSelectedIds, locationTree.descendantsById, ciMap) &&
      matchesEnvironmentFilter(record, selectedEnvironment, ciMap),
    [validSelectedIds, locationTree.descendantsById, selectedEnvironment, ciMap]
  );

  const triggerMeta = useMemo(
    () => formatLocationTriggerLabel(validSelectedIds, locationTree),
    [validSelectedIds, locationTree]
  );

  const value = useMemo(
    () => ({
      selectedLocationIds: validSelectedIds,
      setSelectedLocationIds,
      toggleLocationId,
      clearLocationFilter,
      selectedEnvironment,
      setSelectedEnvironment,
      resetScope,
      locationTree,
      locationsById: locationTree.byId,
      isLocationFilterActive,
      isEnvironmentFilterActive,
      isScopeActive,
      isRecordInScope,
      scopedIncidents,
      scopedAlerts,
      triggerLabel: triggerMeta.label,
      triggerTooltip: triggerMeta.tooltip,
    }),
    [
      validSelectedIds,
      setSelectedLocationIds,
      toggleLocationId,
      clearLocationFilter,
      selectedEnvironment,
      setSelectedEnvironment,
      resetScope,
      locationTree,
      isLocationFilterActive,
      isEnvironmentFilterActive,
      isScopeActive,
      isRecordInScope,
      scopedIncidents,
      scopedAlerts,
      triggerMeta,
    ]
  );

  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

export function useLocationFilter() {
  const ctx = useContext(LocationContext);
  if (!ctx) {
    const incidents = [];
    return {
      selectedLocationIds: [],
      setSelectedLocationIds: () => {},
      toggleLocationId: () => {},
      clearLocationFilter: () => {},
      selectedEnvironment: "All",
      setSelectedEnvironment: () => {},
      resetScope: () => {},
      locationTree: buildLocationTree(getLocationsForTenant(), incidents),
      locationsById: new Map(),
      isLocationFilterActive: false,
      isEnvironmentFilterActive: false,
      isScopeActive: false,
      isRecordInScope: () => true,
      scopedIncidents: incidents,
      scopedAlerts: [],
      triggerLabel: "All locations",
      triggerTooltip: "Showing all locations",
    };
  }
  return ctx;
}
