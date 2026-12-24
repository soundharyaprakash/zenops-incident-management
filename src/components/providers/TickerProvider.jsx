"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  checkAndApplyEscalations,
  checkAndAutoCloseResolved,
  checkAndRecordSlaEvents,
  checkAndResumeOnHold,
} from "@/services/incident-service";

const TickerContext = createContext(Date.now());

/**
 * Single shared 1-second ticker for all live SLA timers across the app
 * (avoids spawning one setInterval per table row).
 * Also runs periodic one-time escalation and SLA 75%/100% event checks.
 */
export function TickerProvider({ children }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    // Run once on mount (after hydration) so missed escalations/warnings record cleanly
    const initialMs = Date.now();
    checkAndApplyEscalations(initialMs);
    checkAndRecordSlaEvents(initialMs);
    checkAndAutoCloseResolved(initialMs);
    checkAndResumeOnHold(initialMs);

    let tick = 0;
    const id = setInterval(() => {
      const currentMs = Date.now();
      setNow(currentMs);
      tick += 1;
      if (tick % 10 === 0) {
        checkAndApplyEscalations(currentMs);
        checkAndRecordSlaEvents(currentMs);
        checkAndAutoCloseResolved(currentMs);
        checkAndResumeOnHold(currentMs);
      }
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
