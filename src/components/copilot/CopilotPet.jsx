"use client";

import React from "react";
import { cn } from "@/utils";

const SEVERITY_STYLES = {
  critical: {
    ring: "ring-rose-500/50",
    badge: "bg-rose-600 text-white",
    antenna: "#F4506E",
    label: "critical",
  },
  warning: {
    ring: "ring-amber-500/50",
    badge: "bg-amber-500 text-slate-950",
    antenna: "#F59E0B",
    label: "warning",
  },
  info: {
    ring: "ring-[#01B5F9]/50",
    badge: "bg-[#0166FC] text-white",
    antenna: "#06DAE1",
    label: "info",
  },
};

/**
 * Original ~64px SVG mini robot launcher for ZenOps Copilot.
 * Uses var(--brand-gradient), supports light/dark mode and all 6 states:
 * idle | thinking | talking | success | error | sleeping.
 * Always displays numeric insight count alongside severity color.
 */
export function CopilotPet({
  state = "idle",
  insightCount = 0,
  highestSeverity = null,
  dnd = false,
  isOpen = false,
  isDragging = false,
}) {
  const sev = !dnd && highestSeverity ? SEVERITY_STYLES[highestSeverity] || SEVERITY_STYLES.info : null;
  const antennaColor =
    state === "error"
      ? "#F4506E"
      : state === "success"
      ? "#34F4B8"
      : sev?.antenna || "#06DAE1";

  const showBadge = !dnd && !isOpen && insightCount > 0 && sev;

  return (
    <div
      className={cn(
        "relative w-16 h-16 flex items-center justify-center select-none",
        !isDragging && !isOpen && state === "idle" && "animate-copilot-float motion-reduce:animate-none",
        state === "error" && "animate-pet-shake motion-reduce:animate-none",
        state === "thinking" && "animate-pet-think motion-reduce:animate-none",
        isDragging && "scale-110"
      )}
    >
      {/* Soft ambient shadow underneath robot */}
      <span
        aria-hidden="true"
        className={cn(
          "absolute bottom-0.5 w-10 h-2 rounded-full blur-[3px] transition-opacity duration-200",
          "bg-slate-900/20 dark:bg-[#01B5F9]/30",
          isDragging ? "opacity-40 scale-110" : "opacity-80"
        )}
      />

      {/* Original Mini Robot SVG */}
      <svg
        width="60"
        height="60"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={cn(
          "relative drop-shadow-md transition-transform duration-150",
          state === "success" && "drop-shadow-[0_0_12px_rgba(52,244,184,0.65)]",
          state === "error" && "drop-shadow-[0_0_12px_rgba(244,80,110,0.65)]"
        )}
      >
        <defs>
          <linearGradient id="zen-pet-grad" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0166FC" />
            <stop offset="40%" stopColor="#01B5F9" />
            <stop offset="72%" stopColor="#06DAE1" />
            <stop offset="100%" stopColor="#34F4B8" />
          </linearGradient>
          <linearGradient id="zen-pet-shell" x1="12" y1="16" x2="52" y2="52" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="var(--surface)" />
            <stop offset="100%" stopColor="var(--raised)" />
          </linearGradient>
        </defs>

        {/* Antenna stem + glowing orb */}
        <line
          x1="32"
          y1="16"
          x2="32"
          y2="8"
          stroke="url(#zen-pet-grad)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle
          cx="32"
          cy="6.5"
          r="4"
          fill={antennaColor}
          className={cn(
            (state === "thinking" || state === "talking") &&
              "animate-pet-pulse motion-reduce:animate-none"
          )}
        />

        {/* Side Ear Pods */}
        <rect x="6" y="27" width="6" height="12" rx="3" fill="url(#zen-pet-grad)" />
        <rect x="52" y="27" width="6" height="12" rx="3" fill="url(#zen-pet-grad)" />

        {/* Rounded Robot Head Shell */}
        <rect
          x="11"
          y="16"
          width="42"
          height="34"
          rx="14"
          fill="url(#zen-pet-shell)"
          stroke="url(#zen-pet-grad)"
          strokeWidth="2.75"
        />

        {/* Inner Dark Visor Screen */}
        <rect x="17" y="23" width="30" height="19" rx="8" fill="#0B1426" />

        {/* Face Expressions by State */}
        {state === "sleeping" ? (
          <>
            {/* Closed curved eyes */}
            <path d="M22.5 32.5C23.7 34.2 26.3 34.2 27.5 32.5" stroke="#94A3B8" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M36.5 32.5C37.7 34.2 40.3 34.2 41.5 32.5" stroke="#94A3B8" strokeWidth="2.2" strokeLinecap="round" />
            {/* Tiny floating z */}
            <text x="45" y="20" fill="#94A3B8" fontSize="9" fontWeight="700" fontFamily="monospace">
              z
            </text>
          </>
        ) : state === "success" ? (
          <>
            {/* Happy check visor */}
            <path
              d="M24 32.5L29.5 37.5L40 27"
              stroke="#34F4B8"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        ) : state === "error" ? (
          <>
            {/* X eyes */}
            <path d="M23 29L27 33M27 29L23 33" stroke="#F4506E" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M37 29L41 33M41 29L37 33" stroke="#F4506E" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M27.5 37.5C29 36 35 36 36.5 37.5" stroke="#F4506E" strokeWidth="1.8" strokeLinecap="round" />
          </>
        ) : state === "thinking" ? (
          <>
            {/* Scanning dots */}
            <circle cx="25" cy="32.5" r="2.2" fill="#06DAE1" className="animate-copilot-dot motion-reduce:animate-none" />
            <circle cx="32" cy="32.5" r="2.2" fill="#01B5F9" className="animate-copilot-dot motion-reduce:animate-none" style={{ animationDelay: "150ms" }} />
            <circle cx="39" cy="32.5" r="2.2" fill="#34F4B8" className="animate-copilot-dot motion-reduce:animate-none" style={{ animationDelay: "300ms" }} />
          </>
        ) : state === "talking" ? (
          <>
            {/* Bright eyes + animated mouth wave */}
            <circle cx="25" cy="30" r="2.6" fill="#06DAE1" />
            <circle cx="39" cy="30" r="2.6" fill="#06DAE1" />
            <rect x="26" y="35.5" width="12" height="3" rx="1.5" fill="#34F4B8" className="animate-pet-pulse motion-reduce:animate-none" />
          </>
        ) : (
          <>
            {/* Idle / open eyes with blink */}
            <g className="animate-pet-blink motion-reduce:animate-none" style={{ transformOrigin: "32px 32px" }}>
              <circle cx="25.5" cy="32" r="3" fill="#06DAE1" />
              <circle cx="38.5" cy="32" r="3" fill="#06DAE1" />
              <circle cx="26.5" cy="30.8" r="1" fill="#FFFFFF" />
              <circle cx="39.5" cy="30.8" r="1" fill="#FFFFFF" />
            </g>
            {/* Subtle smile */}
            <path
              d="M28.5 36.8C30 38.2 34 38.2 35.5 36.8"
              stroke="#34F4B8"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </>
        )}

        {/* Small Infinity Chest Chin Accent */}
        <path
          d="M26 53.5H38"
          stroke="url(#zen-pet-grad)"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>

      {/* Numeric Insight Count Badge (color + count, never color only) */}
      {showBadge && (
        <span
          aria-hidden="true"
          className={cn(
            "absolute top-0.5 right-0.5 min-w-[20px] h-5 px-1 rounded-full border-2 border-surface flex items-center justify-center font-mono text-[10px] font-bold leading-none tabular-nums shadow-sm",
            sev.badge
          )}
        >
          {insightCount > 99 ? "99+" : insightCount}
        </span>
      )}

      {/* Subtle DND Moon Dot when Do Not Disturb is active */}
      {dnd && !isOpen && (
        <span
          aria-hidden="true"
          className="absolute top-1 right-1 w-3.5 h-3.5 rounded-full bg-slate-500 border-2 border-surface flex items-center justify-center text-[8px] font-bold text-white leading-none"
          title="Do not disturb"
        >
          –
        </span>
      )}
    </div>
  );
}
