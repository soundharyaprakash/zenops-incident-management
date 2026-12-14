"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

const TickerContext = createContext(Date.now());

/**
 * Single shared 1-second ticker for all live SLA timers across the app
 * (avoids spawning one setInterval per table row).
 */
export function TickerProvider({ children }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  return <TickerContext.Provider value={now}>{children}</TickerContext.Provider>;
}

/**
 * Hook returning current epoch ms updated once per second.
 * @returns {number}
 */
export function useTicker() {
  return useContext(TickerContext);
}
