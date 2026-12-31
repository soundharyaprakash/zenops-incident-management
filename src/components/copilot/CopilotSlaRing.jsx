"use client";

import React, { useEffect, useMemo, useState } from "react";
import { computeSlaStatus } from "@/lib/rules/slaEngine";

const OPEN_STATES_EXCLUDED = new Set(["Resolved", "Closed", "Cancelled"]);
const REFRESH_INTERVAL_MS = 45_000; // 45s local tick (no whole-app re-render)

/**
 * Isolated SLA countdown ring around the Copilot robot.
 * Updates on its own 45s interval so it never re-renders the entire app.
 * Handles active, at-risk, paused (dashed), and breached (full red) SLAs.
 */
export function CopilotSlaRing({ incidents = [], businessCalendar, hidden = false }) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (hidden) return;
    const id = setInterval(() => {
      setNowMs(Date.now());
    }, REFRESH_INTERVAL_MS);
    return () => clearInterval(id);
  }, [hidden]);

  const closest = useMemo(() => {
    let best = null;
    for (const inc of incidents) {
      if (!inc || OPEN_STATES_EXCLUDED.has(inc.state) || !inc.slaResolution) continue;
      const info = computeSlaStatus(inc.slaResolution, nowMs, businessCalendar);
      if (!best) {
        best = { inc, info };
        continue;
      }
      // Breached takes highest priority, then active with smallest remaining time, then paused
      const rank = (x) =>
        x.info.isBreached ? 0 : x.info.status === "paused" ? 2 : 1;
      if (rank({ info }) < rank(best)) {
        best = { inc, info };
      } else if (
        rank({ info }) === rank(best) &&
        info.remainingMs < best.info.remainingMs
      ) {
        best = { inc, info };
      }
    }
    return best;
  }, [incidents, businessCalendar, nowMs]);

  if (hidden || !closest) return null;

  const { inc, info } = closest;
  const radius = 33;
  const circumference = 2 * Math.PI * radius;

  const isBreached = info.isBreached;
  const isPaused = info.status === "paused";
  const pctElapsed = Math.max(0, Math.min(100, Number(info.percent) || 0));
  const remainingFraction = isBreached ? 1 : Math.max(0.06, 1 - pctElapsed / 100);
  const dashOffset = isBreached ? 0 : circumference * (1 - remainingFraction);

  const strokeColor = isBreached
    ? "#F4506E"
    : isPaused
    ? "#F59E0B"
    : info.isAtRisk
    ? "#F59E0B"
    : "#06DAE1";

  const tooltip = isBreached
    ? `SLA breached: ${inc.id}`
    : isPaused
    ? `SLA paused: ${inc.id} (${info.formattedRemaining})`
    : `Next SLA: ${inc.id} (${info.formattedRemaining})`;

  return (
    <svg
      width="74"
      height="74"
      viewBox="0 0 74 74"
      fill="none"
      aria-hidden="true"
      className="pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 -rotate-90 w-[56px] h-[56px] md:w-[74px] md:h-[74px]"
    >
      <title>{tooltip}</title>
      <circle
        cx="37"
        cy="37"
        r={33}
        stroke="rgba(148,163,184,0.22)"
        strokeWidth="2.2"
      />
      <circle
        cx="37"
        cy="37"
        r={33}
        stroke={strokeColor}
        strokeWidth="2.5"
        strokeLinecap={isPaused ? "butt" : "round"}
        strokeDasharray={isPaused ? "4 4" : 2 * Math.PI * 33}
        strokeDashoffset={isPaused ? 0 : 2 * Math.PI * 33 * (1 - remainingFraction)}
        style={{ transition: "stroke-dashoffset 400ms ease-out, stroke 300ms ease" }}
      />
    </svg>
  );
}
