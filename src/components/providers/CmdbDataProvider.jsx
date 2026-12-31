"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  CMDB_CIS_KEY,
  CMDB_RELS_KEY,
  SSR_CMDB_SNAPSHOT,
  readCmdbSnapshot,
} from "@/lib/cmdb/cmdbBridge";

const CmdbDataContext = createContext({
  ...SSR_CMDB_SNAPSHOT,
  hasData: false,
  refresh: () => {},
});

/**
 * Hydration-safe read-only provider over CMDB's shared localStorage keys.
 * Starts with `status: "ssr"` on both server and initial client render,
 * hydrates after mount, and updates live on cross-tab `storage` events.
 */
export function CmdbDataProvider({ children }) {
  const [snapshot, setSnapshot] = useState(SSR_CMDB_SNAPSHOT);

  const refresh = useCallback(() => {
    setSnapshot(readCmdbSnapshot());
  }, []);

  useEffect(() => {
    refresh();
    const onStorage = (e) => {
      if (
        e.key === null ||
        e.key === CMDB_CIS_KEY ||
        e.key === CMDB_RELS_KEY
      ) {
        refresh();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [refresh]);

  const value = useMemo(
    () => ({
      ...snapshot,
      hasData: snapshot.status === "ready",
      refresh,
    }),
    [snapshot, refresh]
  );

  return (
    <CmdbDataContext.Provider value={value}>
      {children}
    </CmdbDataContext.Provider>
  );
}

export function useCmdbData() {
  return useContext(CmdbDataContext);
}
